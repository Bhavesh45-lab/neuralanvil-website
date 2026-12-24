// Module 13 · Retrieval and RAG — chunking, lexical and semantic retrieval, and grounded abstention.
(()=>{
const {f,pct,stats,note,table,esc,bars,plot,V,W,clamp}=LabKit;
// A small fictional handbook used by all three experiments.
const handbook=[
 ["Annual leave","Full-time staff receive 24 days of annual leave per calendar year. Unused annual leave may be carried over to the next year, up to a maximum of 8 days. Carryover days must be used by 31 March."],
 ["Sick leave","Employees may take up to 10 paid sick days per year. A medical certificate is required for absences longer than 3 consecutive days."],
 ["Remote work","Staff may work remotely up to 2 days per week with manager approval. Equipment for home offices is requested through the IT portal."],
 ["Expenses","Travel expenses must be submitted within 30 days with receipts. Meals during business travel are reimbursed up to 1,500 per day."],
 ["Training budget","Each employee has an annual training budget of 40,000 for courses and conferences. Requests need approval from a manager two weeks in advance."]
];
const fullText=handbook.map(([h,b])=>"## "+h+"\n"+b).join("\n\n");
const stop=new Set("a an the of to in on for and or is are be may can i do does my per with by up from how what when much many must need any there it this that at as".split(" "));
const stem=w=>w.length>4&&w.endsWith("s")?w.slice(0,-1):w;
const tokens=s=>s.toLowerCase().replace(/[^a-z0-9 ]/g," ").split(/\s+/).filter(w=>w&&!stop.has(w)).map(stem);
const syn={vacation:["annual","leave"],holiday:["annual","leave"],rollover:["carried","carryover"],roll:["carried"],carry:["carried","carryover"],wfh:["remote"],home:["remote"],ill:["sick"],illness:["sick"],doctor:["medical","certificate"],note:["certificate"],reimburse:["reimbursed","expense"],food:["meal"],course:["training"],conference:["training"],learning:["training"]};
const docs=handbook.map(([h,b])=>tokens(h+" "+b));
const df=t=>docs.filter(d=>d.includes(t)).length;

(globalThis.COURSE_CONTENT??={}).rag={
overview:"Retrieval-augmented generation (RAG) grounds a language model's answers in your own documents. This module covers the three decisions that make or break a RAG system: how documents are chunked, how relevant evidence is retrieved, and what the system does when the evidence isn't there.",
outcomes:["Chunk documents with sizes, overlaps and metadata that preserve answerable units","Explain BM25/TF-IDF, dense embeddings and hybrid fusion, and evaluate retrieval with recall@k","Design grounding, citation and abstention behaviour, and measure it with supported and unsupported questions"],
rubric:[["Test design","Tests three answerable and two unsupported questions, each with the expected source written down beforehand."],["Retrieval evidence","Records the passages actually retrieved and whether they contain the answer."],["Grounding","Answers cite passage IDs, and unsupported questions are declined."],["Iteration","Revises one query or chunking setting and shows the before/after result."]],
lessons:[
{
body:"Retrieval can only return what chunking created. Split documents into passages that keep each answer intact, with headings and source IDs so readers can verify the result.",
goals:["Describe the RAG pipeline from ingestion to cited answer","Choose chunk size, overlap and structure-aware splitting, and compute chunk counts","Attach metadata (source, heading, date) that supports citation and filtering"],
theory:`
<h3>Why RAG?</h3>
<p>A language model's knowledge is frozen at training time and never included your private documents. Fine-tuning can teach style and tasks, but it is a poor way to inject frequently changing facts. RAG instead <b>retrieves</b> relevant passages at question time and asks the model to answer <b>from them</b>, with citations. This makes knowledge updatable, auditable and access-controlled.</p>
<h3>The pipeline</h3>
<ol><li><b>Ingest:</b> extract text from PDFs, web pages and tickets, and clean it.</li>
<li><b>Chunk:</b> split it into passages.</li>
<li><b>Index:</b> embed each chunk (a dense vector) and/or build a keyword index.</li>
<li><b>Retrieve:</b> find the top-k chunks for the question.</li>
<li><b>Generate:</b> prompt the model with the question plus the chunks, and require citations.</li></ol>
<h3>Chunk size is a trade-off</h3>
<ul><li><b>Too small</b> (one sentence): the answer loses its context. "Up to a maximum of 8 days" without "carried over" is ambiguous.</li>
<li><b>Too large</b> (whole pages): the embedding blurs several topics together, relevance scores drop, and context-window space is wasted on irrelevant text.</li>
<li>Typical starting points are a few hundred tokens per chunk with 10–20% overlap. Tune them on your own questions.</li></ul>
<h3>Overlap and counts</h3>
<p>Overlap repeats the end of one chunk at the start of the next, so a sentence that falls on a boundary still appears whole in at least one chunk. With document length N, chunk size S and overlap O (all in tokens or words), the stride is S − O and:</p>
<div class="eq">chunks = ⌈ (N − O) / (S − O) ⌉</div>
<h3>Structure-aware chunking</h3>
<p>Splitting on headings, paragraphs or list items usually beats blind fixed-size windows, because documents are already organised into answerable units. Prepend the section heading to each chunk ("Annual leave: …") so the chunk is self-describing, both for the retriever and for the reader checking a citation.</p>
<h3>Metadata</h3>
<p>Store a stable <b>source ID</b>, title, heading, URL or page, effective date and access permissions with every chunk. Metadata enables citations, filtering ("only the 2025 policy") and security (users only retrieve what they are allowed to read).</p>`,
example:{title:"Chunking the leave policy",setup:"A 2,000-token policy document is chunked with size 500 and overlap 100.",
steps:["Stride = 500 − 100 = 400. The chunks start at 0, 400, 800, 1200 and 1600.","Count = ⌈(2000 − 100)/400⌉ = ⌈4.75⌉ = <b>5</b> chunks. The last covers tokens 1600–2000.","The carryover rule spans tokens 790–830. Chunk 2 (400–900) contains it whole, and the overlap means chunk 3 (800–1300) also contains its end.","Structure-aware alternative: one chunk per section, \"Annual leave: … up to a maximum of <b>8 days</b> … by 31 March.\" The answer stays in a single self-contained unit.","Metadata for that chunk: {source: \"HR-handbook-v3\", heading: \"Annual leave\", effective: \"2025-01-01\"}."],
result:"A chunk should be a self-contained answer unit with its heading and source attached. Most RAG quality problems start at chunking."},
lab:{title:"Chunking workbench",ask:"How should a long document be cut up so the answer survives retrieval?",intro:"Chunk the sample handbook. The map shows every chunk as a bar along the document; the green band is the answer about carryover. A chunk can only be retrieved as an answer if it contains that band whole.",
inputs:[{id:"mode",label:"Strategy",options:[["fixed","Fixed-size word windows"],["heading","One chunk per heading"]],value:"fixed"},{id:"size",label:"Chunk size (words)",min:8,max:80,value:15,when:{mode:"fixed"}},{id:"over",label:"Overlap (words)",min:0,max:20,value:0,when:{mode:"fixed"}}],
run:({mode,size,over})=>{
  const answer="up to a maximum of 8 days",aw=answer.split(" ").length;
  const secs=handbook.map(([h,b])=>(h+": "+b).split(" ")),words=secs.flat(),N=words.length;
  let ai=-1;for(let i=0;i<=N-aw;i++)if(words.slice(i,i+aw).join(" ").replace(/[.,]$/,"")===answer){ai=i;break;}
  const o=Math.min(over,size-1),stride=Math.max(1,size-o);let spans=[];
  if(mode==="heading"){let a=0;spans=secs.map((sw,k)=>{const sp=[a,a+sw.length,handbook[k][0]];a+=sw.length;return sp;});}
  else for(let i=0;i<N;i+=stride){spans.push([i,Math.min(N,i+size),"chunk "+(spans.length+1)]);if(i+size>=N)break;}
  const chunks=spans.map(([a,b,h])=>[h,words.slice(a,b).join(" ")]);
  const st=([a,b])=>a<=ai&&b>=ai+aw?"ok":a<ai+aw&&b>ai?"bad":"";
  const intact=spans.filter(sp=>st(sp)==="ok").length;
  const mark=t=>esc(t).replace(answer,`<mark>${answer}</mark>`);
  // Document map
  const w=W(),X=i=>i/N*w,top=24,lanes=mode==="heading"?1:2,y0=top+32,bottom=y0+lanes*24+4;
  let g=V.t(0,13,"handbook · "+N+" words","head","start"),a0=0;
  g+=V.rect(X(ai),top-4,X(ai+aw)-X(ai),bottom-top+8,"shade c",2);
  secs.forEach((sw,k)=>{const x0=X(a0),x1=X(a0+sw.length),lab=handbook[k][0];g+=V.rect(x0,top,x1-x0,22,"seg-rect "+(k%2?"d":"a"),0)+(x1-x0>lab.length*6.6+8?V.t((x0+x1)/2,top+15,lab,"seg-label"):"");a0+=sw.length;});
  if(mode!=="heading"&&o>0)for(let k=0;k+1<spans.length;k++){const a=spans[k+1][0],b=spans[k][1];if(b>a)g+=V.rect(X(a),y0-2,X(b)-X(a),lanes*24,"shade",2);}
  spans.forEach((sp,k)=>{const [a,b]=sp,y=y0+(k%lanes)*24,cls=st(sp)||"a",bw=X(b)-X(a)-2;g+=V.rect(X(a)+1,y,bw,20,"cell "+cls,4)+(bw>(String(k+1).length*8+6)?V.t(X(a)+1+bw/2,y+14.5,String(k+1),"node-sub"):"");});
  g+=V.t(0,bottom+16,"word 1","tick","start")+V.t(w,bottom+16,"word "+N,"tick","end")+V.t(clamp((X(ai)+X(ai+aw))/2,30,w-30),bottom+16,"answer","mark-label c");
  const fig=V.svg(w,bottom+22,g,"Map of the handbook with each chunk's span and the answer sentence",
    `<span class="key ok">Answer intact</span><span class="key bad">Answer cut</span>${mode!=="heading"&&o>0?'<span class="key hl">Overlap</span>':""}<span class="key">Other chunks</span>`);
  const read=mode==="heading"?`<p class="viz-read">One chunk per heading gives <b>${spans.length}</b> chunks of ${Math.min(...secs.map(s=>s.length))}–${Math.max(...secs.map(s=>s.length))} words. The answer sits whole inside “Annual leave”, together with its heading.</p>`:
    `<p class="viz-read">Size ${size} with overlap ${o} gives a stride of ${stride}, so ⌈(${N} − ${o}) / ${stride}⌉ = <b>${spans.length}</b> chunks. The answer (words ${ai+1}–${ai+aw}) is ${intact?`intact in <b>${intact}</b> chunk${intact===1?"":"s"}`:"<b>cut across a chunk boundary</b>"}.</p>`;
  return read+fig+stats([["Chunks",String(chunks.length)],["Avg words",f(chunks.reduce((a,[,t])=>a+t.split(" ").length,0)/chunks.length,1)],["Answer intact in",intact+" chunk"+(intact===1?"":"s"),"",intact?"good":"bad"]])+
  `<div>${chunks.map(([h,t])=>`<div class="chunk"><b>${esc(h)}</b>${mark(t)}</div>`).join("")}</div>`+
  note(intact?"At least one chunk contains the full answer sentence, so retrieval can succeed.":"The answer was split across a boundary. Add overlap or switch to heading-based chunks.",intact?"good":"bad");
},
presets:[["Size 15, no overlap",{mode:"fixed",size:15,over:0}],["Size 15, overlap 4",{mode:"fixed",size:15,over:4}],["Tiny chunks",{mode:"fixed",size:8,over:0}],["Size 30, no overlap",{mode:"fixed",size:30,over:0}],["One chunk per heading",{mode:"heading"}]],
try:["With size 15 and overlap 0, is the answer intact? Increase the overlap one word at a time until it is.","Shrink chunks to 8 words. Which chunks become meaningless on their own?","Compare with heading-based chunks. Which would you rather cite to an employee?"]},
code:{title:"Chunking with overlap and metadata",src:String.raw`def chunk_words(text, size=200, overlap=40, source="doc", heading=""):
    words = text.split()
    stride = size - overlap
    chunks = []
    for start in range(0, max(len(words) - overlap, 1), stride):
        piece = " ".join(words[start:start + size])
        chunks.append({
            "id": f"{source}#{len(chunks) + 1}",
            "heading": heading,
            "text": f"{heading}: {piece}" if heading else piece,
        })
    return chunks

import math
def n_chunks(N, S, O):
    return math.ceil((N - O) / (S - O))
print(n_chunks(2000, 500, 100), n_chunks(1000, 300, 50))   # 5 4

# Structure-aware: split on headings first, then window long sections
sections = {"Annual leave": "Full-time staff receive 24 days ... maximum of 8 days ..."}
index = [c for h, body in sections.items()
           for c in chunk_words(body, 120, 20, source="HR-v3", heading=h)]`},
insight:"When enterprise RAG pilots disappoint, the cause is often in ingestion and chunking (tables flattened into gibberish, headers lost, scanned PDFs without text) rather than in the language model. Teams that inspect their chunks by eye before tuning anything else save weeks.",
pitfalls:["Chunking blindly across section boundaries, so one chunk mixes unrelated policies.","Dropping headings and source IDs, so answers can't be verified.","Ignoring document dates, so outdated and current policies compete in retrieval."],
terms:[["RAG","Retrieval-augmented generation: answer from retrieved passages."],["Chunk","A passage of a document indexed for retrieval."],["Overlap","Text repeated between consecutive chunks to protect boundaries."],["Metadata","Source, heading, date and permissions stored with each chunk."]],
quiz:[
{q:"A 1,000-word document is chunked with size 300 and overlap 50. How many chunks are produced?",n:4,why:"⌈(1000 − 50)/(300 − 50)⌉ = ⌈3.8⌉ = 4."},
{q:"Why keep the section heading and source ID with each chunk?",o:["So answers can be cited and verified, and the chunk is self-describing for retrieval","To make chunks longer","Because embeddings require it","To hide the source from users"],a:0,why:"Headings add context for matching, and IDs enable citations and auditing."},
{q:"What happens with chunks that are very large, such as whole chapters?",o:["Relevance blurs across topics and context space is wasted","Retrieval becomes perfect","They can't be embedded","They improve citation precision"],a:0,why:"One vector representing many topics matches everything weakly and nothing well."},
{q:"In the sample handbook, how many unused annual-leave days can be carried over?",n:8,why:"The annual leave section allows carryover \"up to a maximum of 8 days\"."},
{q:"What is the main purpose of chunk overlap?",o:["To keep sentences that fall on boundaries intact in at least one chunk","To double the index size on purpose","To remove duplicate text","To speed up embedding"],a:0,why:"Overlap protects answers from being cut in half at chunk boundaries."}
]},
{
body:"Keyword ranking rewards matching terms, and embeddings connect paraphrases. Neither proves an answer. Learn TF-IDF/BM25, dense retrieval, hybrid fusion and how to evaluate a retriever.",
goals:["Compute TF-IDF-style scores and explain IDF and term-frequency saturation","Compare lexical and dense retrieval on exact terms and paraphrases","Combine rankers with reciprocal rank fusion and evaluate with recall@k and MRR"],
theory:`
<h3>Lexical retrieval: TF-IDF and BM25</h3>
<p>Lexical methods score documents by the query words they contain. Two intuitions matter. <b>Term frequency</b>: more occurrences suggest more relevance, with diminishing returns. <b>Inverse document frequency</b>: rare words are more informative than common ones.</p>
<div class="eq">idf(t) = ln( N / df(t) )<small>N = number of documents, df(t) = number of documents containing term t</small></div>
<p><b>BM25</b>, the long-standing standard for keyword search, adds term-frequency saturation (parameter k₁) and document-length normalisation (parameter b). Lexical search is precise for exact terms such as product codes, names and error messages, but it misses paraphrases: "vacation rollover" shares no words with "annual leave carried over".</p>
<h3>Dense retrieval: embeddings</h3>
<p>An embedding model maps questions and passages into vectors so that meaning-similar texts point in similar directions. Retrieval then becomes nearest-neighbour search by cosine similarity (Module 4). Dense retrieval handles synonyms and paraphrases well, but it can miss exact identifiers and rare jargon it never learned.</p>
<h3>Hybrid retrieval and fusion</h3>
<p>Running both and merging the rankings is a robust default. <b>Reciprocal rank fusion</b> (RRF) needs only the ranks, not comparable scores:</p>
<div class="eq">RRF(d) = Σ<sub>rankers</sub> 1 / (k + rank(d)) &nbsp;&nbsp;&nbsp; with k ≈ 60</div>
<p>A <b>reranker</b> (a cross-encoder that reads question and passage together) can then reorder the top 20–50 candidates more accurately than either first-stage method.</p>
<h3>Score is not support</h3>
<p>A high similarity score means "related", not "answers the question". A passage about the 2023 leave policy can score higher than the current one. Always verify that the retrieved sentence actually states the claim. Grounding is the subject of the next lesson.</p>
<h3>Evaluating retrieval separately</h3>
<p>Before judging generated answers, measure the retriever alone on a labelled question set: <b>recall@k</b> (was a correct passage in the top k?) and <b>MRR</b> (how high was it?). If recall@5 is low, no prompt engineering will fix the answers.</p>`,
example:{title:"Scores and fusion",setup:"A corpus of N = 1,000 passages. The term \"carryover\" appears in 10 of them, and \"leave\" in 200.",
steps:["idf(carryover) = ln(1000/10) = ln 100 ≈ <b>4.605</b>. idf(leave) = ln 5 ≈ 1.609. The rare term carries about three times the weight.","The query \"vacation rollover\" matches no handbook words lexically, so its score is 0 for the right passage.","A dense retriever maps \"vacation rollover\" close to \"annual leave carried over\" and ranks the correct passage first.","RRF with k = 60: doc A is ranked 1 (BM25) and 3 (dense): 1/61 + 1/63 ≈ 0.03226. Doc B is ranked 2 and 1: 1/62 + 1/61 ≈ <b>0.03252</b>, so B wins narrowly.","Evaluation: on 10 labelled questions the correct passage is in the top 5 for 8, so recall@5 = <b>0.8</b>."],
result:"Use lexical search for exact terms, dense retrieval for meaning, and fuse them. Measure retrieval on its own before blaming the language model."},
lab:{title:"Keyword versus meaning-aware retrieval",ask:"Why does a search miss the right passage when the user words the question differently?",intro:"Search the five-section handbook. Each link joins a query term to a section that contains it; thicker links add more to the score (rarer terms weigh more). Compare pure keyword TF-IDF with a version that expands the query with synonyms, a simple stand-in for what embeddings learn.",
inputs:[{id:"q",label:"Question",text:"vacation rollover limit"},{id:"mode",label:"Retrieval mode",options:[["lex","Keyword (TF-IDF)"],["sem","Keyword + synonym expansion"]],value:"lex"}],
run:({q,mode})=>{
  const orig=new Set(tokens(q));let qt=[...orig];if(mode==="sem")qt=[...new Set(qt.flatMap(t=>[t,...(syn[t]||[]).map(stem)]))];
  const N=docs.length,scores=docs.map(d=>{let s=0;const hits=[],parts=[];for(const t of new Set(qt)){const tf=d.filter(x=>x===t).length;if(tf&&df(t)){const c=(1+Math.log(tf))*Math.log(N/df(t)+1)/Math.sqrt(d.length)*3;s+=c;hits.push(t);parts.push([t,c]);}}return {s,hits,parts};});
  const order=scores.map((x,i)=>[x,i]).sort((a,b)=>b[0].s-a[0].s);
  const top=order[0],maxC=Math.max(1e-9,...scores.flatMap(x=>x.parts.map(p=>p[1]))),terms=qt.slice(0,10);
  const left=terms.map(t=>({label:t,sub:df(t)?"in "+df(t)+" section"+(df(t)===1?"":"s"):"no match",cls:!df(t)?"off":orig.has(t)?"a":"b"}));
  const right=order.map(([x,i],r)=>({label:handbook[i][0],sub:"score "+f(x.s,2),cls:r===0&&x.s>0?"hl":""}));
  const edges=order.flatMap(([x],r)=>x.parts.filter(([t])=>terms.includes(t)).map(([t,c])=>({i:terms.indexOf(t),j:r,w:c/maxC,cls:orig.has(t)?"a":"b"})));
  const read=top[0].s>0?`<p class="viz-read">Top passage: <b>${handbook[top[1]][0]}</b>, matched by ${top[0].hits.map(t=>"“"+esc(t)+"”").join(", ")}.${mode==="sem"&&qt.length>orig.size?` Synonym expansion added ${qt.length-orig.size} term${qt.length-orig.size===1?"":"s"} (orange).`:""}</p>`:`<p class="viz-read">No section shares a term with the query, so keyword retrieval returns nothing useful.${mode==="lex"?" Try synonym expansion.":""}</p>`;
  return read+V.links(left,right,edges,{alt:"Query terms linked to the handbook sections that contain them",heads:["Query terms","Sections, ranked"],rowH:36,gap:6})+
  bars(order.map(([x,i])=>[handbook[i][0],x.s,i===0?"c":""]),{digits:2})+
  table(["Rank","Section","Score","Matched terms"],order.map(([x,i],r)=>[r+1,handbook[i][0],f(x.s,2),x.hits.map(esc).join(", ")||"—"]))+
  (top[0].s>0?note(`<b>Top passage: ${handbook[top[1]][0]}.</b> ${esc(handbook[top[1]][1])}`,top[1]===0&&/leave|vacation|holiday|carr|roll/.test(q.toLowerCase())?"good":""):note("No passage shares any terms with the query. A keyword retriever returns nothing useful.","bad"));
},
presets:[["Synonym gap · keyword",{q:"vacation rollover limit",mode:"lex"}],["Synonym gap · expanded",{q:"vacation rollover limit",mode:"sem"}],["Exact wording",{q:"annual leave carried over",mode:"lex"}],["Doctor note",{q:"doctor note",mode:"sem"}]],
try:["Search \"vacation rollover limit\" in keyword mode, then with expansion. What changes?","Search \"annual leave carried over\". Do the two modes now agree?","Search \"doctor note\" in both modes. Which section should win?"]},
code:{title:"TF-IDF retrieval and reciprocal rank fusion",src:String.raw`import math
from collections import Counter

docs = {
    "leave": "annual leave may be carried over up to a maximum of 8 days",
    "sick": "employees may take up to 10 paid sick days per year",
    "remote": "staff may work remotely up to 2 days per week",
}
N = len(docs)
tok = {k: v.split() for k, v in docs.items()}
df = Counter(t for words in tok.values() for t in set(words))

def tfidf_score(query, key):
    tf = Counter(tok[key])
    return sum((1 + math.log(tf[t])) * math.log(N / df[t])
               for t in query.split() if tf[t])

print(sorted(docs, key=lambda k: -tfidf_score("leave carried over", k)))

def rrf(rankings, k=60):
    scores = Counter()
    for ranking in rankings:
        for rank, doc in enumerate(ranking, start=1):
            scores[doc] += 1 / (k + rank)
    return [d for d, _ in scores.most_common()]

print(rrf([["A", "B", "C"], ["B", "C", "A"]]))   # ['B', 'A', 'C']`},
insight:"Hybrid retrieval (BM25 plus embeddings, often with a reranker) has become a common production default because each method covers the other's blind spots. The best retrieval systems are tuned on a labelled set of real user questions rather than generic benchmarks.",
pitfalls:["Trusting the top similarity score as proof that the passage answers the question.","Evaluating only end-to-end answers, so retrieval failures can't be told apart from generation failures.","Relying on dense retrieval for exact identifiers such as part numbers, which lexical search handles better."],
terms:[["IDF","Inverse document frequency, ln(N/df), which up-weights rare terms."],["BM25","A lexical ranking function with term saturation and length normalisation."],["Dense retrieval","Nearest-neighbour search over embedding vectors."],["Reciprocal rank fusion","Combining rankings by summing 1/(k + rank)."]],
quiz:[
{q:"Which check establishes that a retrieved passage supports the answer?",o:["Reading the source sentence and confirming it states the claim","Trusting the highest score","Counting tokens","Checking the chunk length"],a:0,why:"Similarity means \"related\". Only the text itself establishes support."},
{q:"N = 1,000 documents and a term appears in 10 of them. What is idf = ln(N/df)? (±0.01)",n:4.605,tol:.01,why:"ln(100) ≈ 4.605."},
{q:"A document ranks first in both of two rankers. What is its RRF score with k = 60? (±0.0005)",n:.0328,tol:.0005,why:"1/61 + 1/61 = 2/61 ≈ 0.0328."},
{q:"The query \"vacation rollover\" must find a passage about \"annual leave carried over\". Which retriever is more likely to succeed?",o:["Dense (embedding) retrieval","Pure keyword matching","Exact string match","Random sampling"],a:0,why:"Embeddings capture paraphrases. There is no word overlap for a keyword method to use."},
{q:"For 10 test questions, the correct passage is in the top 5 for 8 of them. What is recall@5? (decimal)",n:.8,tol:.001,why:"8/10 = 0.8."}
]},
{
body:"A trustworthy assistant knows when it doesn't know. Separate retrieving something related from finding support, cite evidence, and decline clearly when the documents don't answer the question.",
goals:["Diagnose RAG failure modes: retrieval miss, irrelevant context, unsupported generation and stale sources","Design grounding prompts, citation checks and abstention policies","Measure answer accuracy and refusal quality on supported and unsupported questions"],
theory:`
<h3>Where RAG answers go wrong</h3>
<table><thead><tr><th>Failure</th><th>What happened</th><th>Fix</th></tr></thead><tbody>
<tr><td>Retrieval miss</td><td>The right passage exists but wasn't retrieved</td><td>Chunking, hybrid search, query rewriting</td></tr>
<tr><td>Related but not supporting</td><td>A passage on the same topic doesn't contain the answer</td><td>Support checking, reranking</td></tr>
<tr><td>Unsupported generation</td><td>The model fills gaps from its own memory or by guessing</td><td>Grounding instructions, abstention, citation verification</td></tr>
<tr><td>Stale or conflicting sources</td><td>An old policy competes with the current one</td><td>Date metadata, filtering, conflict surfacing</td></tr>
<tr><td>Truly unanswerable</td><td>The documents don't cover the question</td><td>A clear "not found" response</td></tr></tbody></table>
<h3>Grounding techniques</h3>
<ul><li>Instruct the model to answer <b>only</b> from the provided passages and to cite passage IDs for every claim.</li>
<li>Define the abstention response explicitly: "I couldn't find this in the handbook. Please contact HR."</li>
<li><b>Verify citations</b> in code: check that each cited ID was in the context, and that any quoted text appears verbatim.</li>
<li>Use a support check, either a second model call or an entailment classifier, that asks "does this passage state this claim?"</li></ul>
<h3>Why score thresholds aren't enough</h3>
<p>Refusing whenever the top retrieval score is low is a useful first filter, but similarity measures topical relatedness. A question about parental leave scores well against the annual-leave passage because both mention "leave", yet the handbook has no parental-leave policy. Combine thresholds with explicit support checking.</p>
<h3>Measuring trustworthiness</h3>
<p>Build a test set with both <b>supported</b> questions (answers in the documents) and <b>unsupported</b> ones (plausible but not covered). Report them separately:</p>
<div class="eq">Supported accuracy = correct answers / supported questions &nbsp;&nbsp;&nbsp; Refusal recall = correct refusals / unsupported questions</div>
<p>Also track <b>faithfulness</b>: the share of answer claims that are supported by the cited passages. A strong overall average can hide a system that confidently guesses on every unsupported question.</p>`,
example:{title:"Auditing a handbook assistant",setup:"A test set of 15 supported and 5 unsupported questions.",
steps:["Supported: 12 correct with valid citations, 2 \"not found\" (retrieval misses) and 1 wrong number taken from an outdated passage.","Supported accuracy = 12/15 = <b>80%</b>. The two misses point to chunking or retrieval, and the wrong number points to stale-document filtering.","Unsupported: 4 correctly declined, 1 invented answer (\"fathers get 2 weeks of parental leave\").","Refusal recall = 4/5 = <b>80%</b>. The invented answer is the most serious failure, because it is a confident falsehood.","Fixes: add date filtering, add a support check before answering, and add the parental-leave question to the regression suite."],
result:"Report supported and unsupported performance separately, and treat confident unsupported answers as the most severe failures."},
lab:{title:"Abstention threshold tuner",ask:"When should an assistant say “I don’t know” instead of answering?",intro:"Ten test questions, placed by the top retrieval score each received. Green questions are answered in the handbook; red ones are not. The assistant answers everything at or above t and declines the rest. No threshold gets everything right.",
inputs:[{id:"t",label:"Answer if top score ≥ t",min:.3,max:.9,step:.01,value:.6}],
run:({t})=>{
  const qs=[["How many leave days can I carry over?",.82,1],["When must carryover days be used?",.74,1],["How many sick days do I get?",.79,1],["Do I need a medical certificate?",.66,1],["Can I work from home on Fridays?",.58,1],["What is the meal allowance?",.71,1],["What is the dress code?",.41,0],["Is there a gym subsidy?",.52,0],["How much parental leave do fathers get?",.63,0],["What is the pension contribution?",.35,0]];
  const rows=qs.map(([q,s,a])=>{const ans=s>=t,res=a?(ans?"Answered ✓":"Missed answer"):(ans?"Unsupported answer ✗":"Correct refusal ✓");return [q,f(s,2),a?"Yes":"No",`<span class="${res.includes("✓")?"good":"bad"}">${res}</span>`];});
  const sup=qs.filter(q=>q[2]),uns=qs.filter(q=>!q[2]),acc=sup.filter(q=>q[1]>=t).length/sup.length,ref=uns.filter(q=>q[1]<t).length/uns.length,bad=uns.filter(q=>q[1]>=t).length;
  const sweep=[...Array(61)].map((_,k)=>.3+k*.01),sa=x=>sup.filter(q=>q[1]>=x).length/sup.length,ua=x=>uns.filter(q=>q[1]>=x).length/uns.length;
  const read=`<p class="viz-read">At t = ${f(t,2)} the assistant answers <b>${sup.filter(q=>q[1]>=t).length} of ${sup.length}</b> supported questions and ${bad?`<b>${bad} of ${uns.length}</b> unsupported ones: ${bad===1?"a confident invented answer":"confident invented answers"}`:`none of the ${uns.length} unsupported ones`}.</p>`;
  const fig=V.strip(qs.map(([q,s,a])=>({x:s,cls:a?"c":"bad",hollow:s<t,title:q+" ("+f(s,2)+")"})),{x:[.3,.9],marks:[{x:t,label:"answer if ≥ "+f(t,2)}],shade:[{a:.3,b:t,cls:"off",label:"declines"},{a:t,b:.9,cls:"c",label:"answers"}],fmt:v=>f(v,1),step:.1,r:8,alt:"Top retrieval score of each test question with the threshold",
    cap:'<span class="key ok">In the handbook</span><span class="key bad">Not in the handbook</span> · filled = answered, hollow = declined'});
  return read+fig+stats([["Supported answered",pct(acc,0),sup.filter(q=>q[1]>=t).length+" / "+sup.length],["Refusal recall",pct(ref,0),uns.filter(q=>q[1]<t).length+" / "+uns.length],["Unsupported answers",String(bad),"confident guesses",bad?"bad":"good"]])+
  table(["Question","Top score","In handbook?","Outcome"],rows)+
  plot([{pts:sweep.map(x=>[x,sa(x)*100]),cls:"c",label:"Supported questions answered %"},{pts:sweep.map(x=>[x,ua(x)*100]),cls:"b",label:"Unsupported questions answered %"}],{x:[.3,.9],y:[0,100],vlines:[{x:t,label:"t = "+f(t,2),cls:"hl"}],xl:"Threshold t",label:"Every threshold trades missed answers against invented ones"})+
  note("Parental leave scores 0.63, above a supported question at 0.58, because both mention \"leave\". A score threshold alone can't separate them, so add a support check.","warn");
},
presets:[["Default t = 0.60",{t:.6}],["No invented answers",{t:.64}],["Answer every supported question",{t:.58}],["Very cautious",{t:.8}]],
try:["Find the threshold that eliminates all unsupported answers. How many supported questions do you lose?","Find the threshold that answers every supported question. Which unsupported questions slip through?","Which extra check would catch the parental-leave case without hurting the remote-work question?"]},
code:{title:"A grounded answer with abstention and citation checks",src:String.raw`ABSTAIN = "I couldn't find this in the handbook. Please contact HR."

PROMPT = """Answer the question using ONLY the passages below.
Cite passage IDs like [HR-3] after each claim.
If the passages do not contain the answer, reply exactly: {abstain}

Passages:
{passages}

Question: {question}"""

def answer(question, retrieve, llm, min_score=0.5):
    hits = retrieve(question, k=4)
    if not hits or hits[0]["score"] < min_score:
        return ABSTAIN, []
    context = "\n".join(f"[{h['id']}] {h['text']}" for h in hits)
    reply = llm(PROMPT.format(abstain=ABSTAIN, passages=context, question=question),
                temperature=0)
    cited = {c.strip("[]") for c in reply.split() if c.startswith("[")}
    if reply != ABSTAIN and not cited <= {h["id"] for h in hits}:
        return ABSTAIN, []                # cited something it wasn't given
    return reply, sorted(cited)`},
insight:"In regulated domains such as HR, legal and healthcare, organisations increasingly judge RAG assistants on how they fail: does the system say \"not found\" and route to a human, or invent a policy? A clear abstention path is often what makes legal and compliance teams comfortable approving a launch.",
pitfalls:["Measuring only accuracy on supported questions, which hides confident guessing on unsupported ones.","Relying on a single similarity threshold as the only abstention mechanism.","Citing passage IDs without verifying that they were in the context and support the claim."],
terms:[["Grounding","Constraining answers to the content of retrieved sources."],["Abstention","Explicitly declining to answer when evidence is missing."],["Faithfulness","The share of answer claims supported by the cited context."],["Refusal recall","Correct refusals divided by all unsupported questions."]],
quiz:[
{q:"What should the assistant do when the handbook doesn't support an answer?",o:["Say the policy was not found and point to a human contact","Guess the usual rule","Cite an unrelated passage","Answer from general knowledge without saying so"],a:0,why:"An explicit, helpful abstention is the trustworthy behaviour."},
{q:"Which techniques improve grounding?",o:["Require passage-ID citations for every claim","Define an explicit abstention response","Verify in code that cited IDs and quotes are in the context","Increase the temperature"],a:[0,1,2],why:"Citations, abstention rules and verification constrain answers to evidence. Higher temperature adds randomness."},
{q:"There are 5 unsupported test questions and the assistant correctly refuses 4. What is the refusal recall? (decimal)",n:.8,tol:.001,why:"4/5 = 0.8."},
{q:"The top passage has high similarity but describes the 2022 policy, which was replaced in 2025. What is the right fix?",o:["Use effective-date metadata to filter or prefer current policies","Raise the similarity threshold","Shorten the chunks","Remove all dates"],a:0,why:"This is a stale-source problem. Date metadata lets the system prefer or filter to the current version."},
{q:"What does faithfulness measure in a RAG answer?",o:["Whether the answer's claims are supported by the retrieved context","How fast the answer was generated","How long the answer is","Whether the user liked it"],a:0,why:"Faithfulness checks that the output stays true to the cited evidence."}
]}
]};
})();
