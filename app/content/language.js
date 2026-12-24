// Module 11 · NLP and transformers — tokenisation, embeddings, self-attention and causal masking.
(()=>{
const {f,stats,bars,grid,note,esc,softmax,table,plot,V,limit}=LabKit;
function bpe(text,merges){
  const freq={};for(const w of text.toLowerCase().split(/\s+/).filter(Boolean))freq[w]=(freq[w]||0)+1;
  let words=Object.entries(freq).map(([w,c])=>({sym:[...w,"_"],c}));const learned=[];
  for(let m=0;m<merges;m++){
    const pairs=new Map();
    for(const {sym,c} of words)for(let i=0;i<sym.length-1;i++){const k=sym[i]+"\u0000"+sym[i+1];pairs.set(k,(pairs.get(k)||0)+c);}
    if(!pairs.size)break;
    let best=null,bc=0;for(const [k,c] of pairs)if(c>bc){best=k;bc=c;}
    if(bc<2)break;
    const [a,b]=best.split("\u0000");learned.push([a+b,bc]);
    words=words.map(({sym,c})=>{const out=[];for(let i=0;i<sym.length;i++){if(i<sym.length-1&&sym[i]===a&&sym[i+1]===b){out.push(a+b);i++;}else out.push(sym[i]);}return {sym:out,c};});
  }
  const pairs=new Map();for(const {sym,c} of words)for(let i=0;i<sym.length-1;i++){const k=sym[i]+"\u0000"+sym[i+1];pairs.set(k,(pairs.get(k)||0)+c);}
  let next=null;for(const [k,c] of pairs)if(c>=2&&(!next||c>next[2]))next=[...k.split("\u0000"),c];
  return {words,learned,freq,next};
}

(globalThis.COURSE_CONTENT??={}).language={
overview:"Transformers power today's language models, search engines and assistants. This module rebuilds the key ideas from first principles: how text becomes tokens and vectors, how self-attention lets every token gather information from the others, and how causal masking turns that machinery into a text generator.",
outcomes:["Explain subword tokenisation (BPE) and compute embedding-table sizes","Compute scaled dot-product attention weights and outputs by hand","Construct causal masks, count attention entries and explain the KV cache"],
rubric:[["Annotation","Annotates a sentence with its tokens and identifies the query token studied."],["Attention weights","Computes or reads off attention weights and explains which tokens receive the most weight."],["Masking","Draws the causal mask and states which positions each token can see."],["Insight","Explains one way masking changes what the model can compute."]],
lessons:[
{
body:"Models never see text. They see sequences of token IDs, each mapped to a learned vector. Learn how subword tokenisers are built and how embedding tables work.",
goals:["Compare word, character and subword tokenisation, and explain the trade-offs","Run byte-pair encoding (BPE) merges by hand","Compute embedding-table parameter counts and explain the lookup as a matrix product"],
theory:`
<h3>From text to token IDs</h3>
<p>A <b>tokeniser</b> splits text into units from a fixed vocabulary and maps each to an integer ID. There are three broad choices:</p>
<table><thead><tr><th>Scheme</th><th>Pros</th><th>Cons</th></tr></thead><tbody>
<tr><td>Word-level</td><td>Short sequences, intuitive units</td><td>Huge vocabulary, and unknown words become [UNK]</td></tr>
<tr><td>Character-level</td><td>Tiny vocabulary, never unknown</td><td>Very long sequences, so the model must learn spelling</td></tr>
<tr><td><b>Subword</b> (BPE, WordPiece, Unigram)</td><td>A balance: common words stay whole, rare words split into pieces</td><td>Splits can be unintuitive across languages</td></tr></tbody></table>
<h3>Byte-pair encoding</h3>
<p>BPE starts from characters and repeatedly <b>merges the most frequent adjacent pair</b> into a new symbol, recording each merge. After tens of thousands of merges, frequent words such as "the" become single tokens while a rare word such as "tokenisation" might become "token", "isation". At inference time, the learned merges are replayed in order on new text. Production tokenisers usually run BPE over bytes, so any string, emoji or code can be encoded.</p>
<p>Token counts matter: context windows, costs and latency are all measured in tokens. A common rough guide for English is about four characters per token, but code, numbers and many non-English languages use more tokens per word.</p>
<h3>Embeddings: lookup as matrix multiplication</h3>
<p>Each token ID indexes a row of an <b>embedding matrix</b> E of shape V × d (vocabulary size × model dimension). Looking up ID <i>i</i> is mathematically the same as multiplying a one-hot vector by E:</p>
<div class="eq">eᵢ = onehot(i)ᵀ · E &nbsp;&nbsp;&nbsp; params = V × d</div>
<p>The rows are learned by gradient descent. Tokens used in similar contexts end up with similar vectors, so cosine similarity (Module 4) becomes meaningful.</p>
<h3>Order needs to be injected</h3>
<p>Self-attention (next lesson) treats its input as a set. Without extra information, "dog bites man" and "man bites dog" look the same. Transformers add <b>positional information</b>: learned position embeddings, fixed sinusoids, or rotary embeddings (RoPE), which rotate query and key vectors by position-dependent angles and are used in many modern LLMs.</p>`,
example:{title:"Three BPE merges",setup:"Corpus: \"low lower lowest\". Each word starts as characters plus an end marker \"_\".",
steps:["Start: l o w _ · l o w e r _ · l o w e s t _.","Pair counts: (l, o) = 3 and (o, w) = 3 are the most frequent. Merge <b>l + o → lo</b>.","Recount: (lo, w) = 3. Merge <b>lo + w → low</b>. Now we have low _ · low e r _ · low e s t _.","The next pairs, (low, e) = 2 and others, give merge 3: <b>low + e → lowe</b>.","Embedding table: with V = 50,000 and d = 768, E has 50,000 × 768 = <b>38.4 million</b> parameters."],
result:"Tokenisation decides what the model can \"see\" cheaply. Frequent strings become single tokens, and everything else is composed from pieces."},
lab:{title:"Train a tiny BPE tokeniser",ask:"How does a tokeniser decide which pieces of text get their own token?",intro:"Type a small corpus and step through the merges. Each step glues together the most frequent adjacent pair. The pair highlighted in gold is the one the next merge will join.",
inputs:[{id:"txt",label:"Corpus",area:"low lower lowest newer newest wider widest low low",rows:3},{id:"m",label:"Number of merges",min:0,max:20,value:4,play:true}],
run:({txt,m})=>{
  const {words,learned,freq,next}=bpe(txt,m);
  if(!words.length)return note("Type some words.","warn");
  const vocab=new Set(words.flatMap(w=>w.sym)),tokens=words.reduce((a,w)=>a+w.sym.length*w.c,0),chars=words.reduce((a,w)=>a+w.sym.join("").length*w.c,0);
  const keys=Object.keys(freq),mark=sym=>{let h="";for(let i=0;i<sym.length;i++){
    if(next&&i<sym.length-1&&sym[i]===next[0]&&sym[i+1]===next[1]){h+=`<span class="tok-pair"><span class="tok next">${esc(sym[i])}</span><span class="tok next">${esc(sym[i+1])}</span></span>`;i++;}
    else h+=`<span class="tok">${esc(sym[i])}</span>`;}return h;};
  const curve=[...Array(21)].map((_,k)=>{const r=bpe(txt,k);return [k,r.words.reduce((a,w)=>a+w.sym.length*w.c,0),r.learned.length];});
  const done=curve.findIndex(([k,,n])=>n<k);
  const read=`<p class="viz-read">After <b>${learned.length}</b> merge${learned.length===1?"":"s"} the corpus is <b>${tokens} tokens</b> for ${chars} characters. ${next?`Next merge: <b>${esc(next[0])} + ${esc(next[1])} → ${esc(next[0]+next[1])}</b>, a pair that appears ${next[2]} times.`:"No adjacent pair appears twice any more, so BPE stops here."}</p>`;
  const fig=`<figure class="viz tok-viz"><div class="tok-rows">${words.map(({sym,c},i)=>`<span class="tok-word">${esc(keys[i])}${c>1?` <small>×${c}</small>`:""}</span><span>${mark(sym)}</span>`).join("")}</div><figcaption>Each word is a row of its current tokens; “_” marks the end of a word.${next?` <b>Gold</b> = the pair the next merge joins.`:""}</figcaption></figure>`;
  return read+fig+plot([{pts:curve.map(([k,t])=>[k,t]),cls:"a",dots:true,label:"Tokens in the corpus"},{pts:[[learned.length,tokens]],cls:"hl",dots:true,line:false,r:6,label:"Now"}],{x:[0,20],vlines:done>0?[{x:done-1,label:"no pair repeats",cls:"b"}]:[],xl:"Merges learned",label:"Compression: corpus length in tokens after each merge"})+
  stats([["Merges learned",String(learned.length)],["Distinct symbols in use",String(vocab.size)],["Tokens in corpus",String(tokens),"from "+chars+" characters"],["Characters per token",f(chars/tokens,2)]])+
  (learned.length?"<p><b>Merges in order</b></p><p>"+learned.map(([s,c],i)=>`<span class="tok alt">${i+1}. ${esc(s)} <small>×${c}</small></span>`).join(" ")+"</p>":"")+
  note("Merging stops early when no pair occurs at least twice. Real tokenisers learn tens of thousands of merges from billions of words.");
},
presets:[["Worked example: low lower lowest",{txt:"low lower lowest",m:3},"example"],["Shared suffixes",{txt:"newest widest lowest fastest tallest biggest newer wider",m:6}],["Nothing repeats",{txt:"cat dog fox",m:4}],["One frequent word",{txt:"the the the the cat sat on the mat",m:5}]],
try:["With 0 merges every character is a token. Increase merges one at a time. Which pieces appear first?","Add the word \"lowly\" to the corpus. How is it split?","Why do common suffixes such as \"est_\" become tokens?"]},
code:{title:"Tokens and embeddings",src:String.raw`import numpy as np

vocab = {"the": 0, "pump": 1, "fail": 2, "s": 3, "<unk>": 4}
tokens = ["the", "pump", "fail", "s"]          # "the pump fails" in subwords
ids = np.array([vocab[t] for t in tokens])     # [0 1 2 3]

V, d = len(vocab), 4
E = np.random.randn(V, d) * 0.1                # embedding matrix (learned)
X = E[ids]                                     # lookup -> shape (4, 4)
one_hot = np.eye(V)[ids]
assert np.allclose(one_hot @ E, X)             # lookup == one-hot @ E
print(X.shape, X.size)                         # (4, 4) 16

print(f"{50_000 * 768:,} embedding parameters")  # 38,400,000

# Real tokenisers, for example: pip install tiktoken
# enc = tiktoken.get_encoding("cl100k_base"); enc.encode("tokenisation")`},
insight:"Tokenisation has direct business consequences: API pricing, context limits and latency are counted in tokens, and many languages need more tokens than English for the same content. Teams building multilingual products measure tokens per word for their target languages early, because it affects cost estimates and how much context fits in a prompt.",
pitfalls:["Estimating cost or context in words instead of tokens.","Using a different tokeniser at inference than the one the model was trained with.","Forgetting that numbers and code often split into many tokens, which affects arithmetic and formatting."],
terms:[["Token","A unit of text from the tokeniser's vocabulary, mapped to an integer ID."],["BPE","Byte-pair encoding, which builds a vocabulary by merging frequent adjacent pairs."],["Embedding matrix","A V × d table of learned vectors, one row per token."],["Positional encoding","Information added so attention can use word order."]],
quiz:[
{q:"Three tokens, each represented by a vector of length 4. How many embedding values are used?",n:12,why:"3 × 4 = 12."},
{q:"A model has vocabulary 32,000 and dimension 4,096. How many parameters are in its embedding table, in millions? (±0.01)",n:131.072,tol:.01,why:"32,000 × 4,096 = 131,072,000 ≈ 131.07 million."},
{q:"What does multiplying a one-hot vector by the embedding matrix E do?",o:["Selects the row of E for that token","Sums all rows","Computes attention","Normalises E"],a:0,why:"The one-hot vector has a single 1, so the product picks out exactly one row."},
{q:"Why do modern language models use subword tokenisation?",o:["It handles rare and new words with a fixed vocabulary while keeping sequences short","It always produces one token per word","It avoids the need for embeddings","It is required for GPUs"],a:0,why:"Subwords compromise between huge word vocabularies and very long character sequences."},
{q:"Without positional information, what can't self-attention do?",o:["Distinguish word order, such as \"dog bites man\" from \"man bites dog\"","Compute dot products","Use embeddings","Process more than one token"],a:0,why:"Attention is permutation-invariant, so order must be injected with positional encodings."}
]},
{
body:"Self-attention lets each token build a new representation as a weighted mix of all tokens' values, with weights from query–key similarity. Compute it by hand, scaling included.",
goals:["Compute queries, keys and values, scaled dot-product scores, softmax weights and outputs","Explain why scores are divided by √d<sub>k</sub>","Describe multi-head attention and the O(n²) cost of attention"],
theory:`
<h3>Queries, keys and values</h3>
<p>Each token's embedding <b>x</b> is projected into three vectors by learned matrices: a <b>query</b> q = xW<sub>Q</sub> ("what am I looking for?"), a <b>key</b> k = xW<sub>K</sub> ("what do I contain?") and a <b>value</b> v = xW<sub>V</sub> ("what do I pass on?"). The query of each token is compared with the keys of every token.</p>
<h3>Scaled dot-product attention</h3>
<div class="eq">Attention(Q, K, V) = softmax( Q Kᵀ / √d<sub>k</sub> ) V</div>
<ol><li><b>Scores:</b> the dot product of the query with each key, a measure of relevance (Module 4).</li>
<li><b>Scale:</b> divide by √d<sub>k</sub>, the square root of the key dimension.</li>
<li><b>Softmax:</b> turn each row of scores into positive weights that sum to 1: wᵢ = e^{sᵢ} / Σⱼ e^{sⱼ}.</li>
<li><b>Mix:</b> the output is the weighted average of the value vectors.</li></ol>
<h3>Why scale by √d<sub>k</sub>?</h3>
<p>If query and key components are independent with mean 0 and variance 1, their dot product has variance d<sub>k</sub>. With d<sub>k</sub> = 64, raw scores have a standard deviation of about 8. The softmax then saturates into an almost one-hot distribution with tiny gradients. Dividing by √d<sub>k</sub> restores unit variance and keeps learning healthy.</p>
<h3>Multi-head attention</h3>
<p>Instead of one attention, the model runs <i>h</i> heads in parallel, each with its own W<sub>Q</sub>, W<sub>K</sub> and W<sub>V</sub> projecting to a smaller dimension (for example d/h). Different heads can specialise: one tracks the previous token, another links pronouns to nouns, another follows syntax. The head outputs are concatenated and projected back to dimension <i>d</i>.</p>
<h3>Cost</h3>
<p>For a sequence of <i>n</i> tokens, each head computes an <i>n</i> × <i>n</i> score matrix, so time and memory grow as <b>O(n²)</b>. Doubling the context length quadruples the attention cost, which is why long-context models use techniques such as FlashAttention, sliding windows and KV caching.</p>`,
example:{title:"Attention for one query",setup:"A query q = [1, 0] attends over two tokens with keys k₁ = [2, 0] and k₂ = [0, 2] and scalar values v₁ = 4 and v₂ = 8. d<sub>k</sub> = 2.",
steps:["Raw scores: q·k₁ = 2 and q·k₂ = 0.","Scale by √2 ≈ 1.414: scores become 1.414 and 0.","Softmax: e^1.414 ≈ 4.11 and e⁰ = 1, so the weights are 4.113/5.113 ≈ <b>0.804</b> and 1/5.113 ≈ <b>0.196</b>.","Output = 0.804 × 4 + 0.196 × 8 = 3.218 + 1.565 ≈ <b>4.78</b>, mostly token 1's value because its key matches the query.","Check with given weights 0.75 and 0.25: 0.75 × 4 + 0.25 × 8 = <b>5</b>."],
result:"Attention is a soft, differentiable lookup: queries find matching keys, and the output blends their values in proportion to the match."},
lab:{title:"Attention weights explorer",ask:"How does one token decide how much to listen to each of the others?",intro:"Start with the worked example's two tokens, then switch to three. Set each raw query–key score and value, choose the key dimension for scaling, and watch softmax share out the attention. Link width shows the weight.",
inputs:[{id:"n",label:"Tokens attended to",options:[[2,"2 (as in the worked example)"],[3,"3"]],value:3},{id:"dk",label:"Key dimension d<sub>k</sub> (scale by 1/√d<sub>k</sub>)",options:[[1,"1 (no scaling)"],[2,"2"],[4,"4"],[16,"16"],[64,"64"]],value:4},{id:"s1",label:"Score q·k₁",min:-6,max:12,step:.5,value:4},{id:"s2",label:"Score q·k₂",min:-6,max:12,step:.5,value:2},{id:"s3",label:"Score q·k₃",min:-6,max:12,step:.5,value:0,when:{n:3}},{id:"v1",label:"Value v₁",min:-5,max:10,step:.5,value:4},{id:"v2",label:"Value v₂",min:-5,max:10,step:.5,value:8},{id:"v3",label:"Value v₃",min:-5,max:10,step:.5,value:-2,when:{n:3}}],
run:({n,s1,s2,s3,v1,v2,v3,dk})=>{
  const N=Number(n),raw=[s1,s2,s3].slice(0,N),val=[v1,v2,v3].slice(0,N),s=raw.map(x=>x/Math.sqrt(dk)),w=softmax(s),ex=s.map(Math.exp),Z=ex.reduce((a,b)=>a+b,0);
  const con=w.map((p,i)=>p*val[i]),out=con.reduce((a,b)=>a+b,0),H=-w.reduce((a,p)=>a+(p>0?p*Math.log2(p):0),0),top=w.indexOf(Math.max(...w));
  const read=`<p class="viz-read">Scaled scores [${s.map(x=>f(x,2)).join(", ")}] → softmax weights [${w.map(p=>f(p,3)).join(", ")}] → output ${w.map((p,i)=>f(p,3)+" × "+f(val[i],1)).join(" + ")} = <b>${f(out,2)}</b>.</p>`;
  const fig=V.links([{label:"query q",sub:"d_k = "+dk,cls:"hl"}],w.map((p,i)=>({label:"key "+(i+1)+" · v = "+f(val[i],1),sub:"weight "+f(p,3),cls:i===top?"hl":""})),
    w.map((p,i)=>({i:0,j:i,w:p,label:f(p,2),cls:i===top?"hl":"a"})),{alt:"Query linked to each key; link width is the attention weight",heads:["Query","Keys and values"],rowH:42});
  return read+fig+stats([["Output",f(out,3),"Σ wᵢ vᵢ"],["Max weight",f(Math.max(...w),3),"token "+(top+1)],["Entropy",f(H,2)+" bits","log₂"+N+" = "+f(Math.log2(N),2)+" is uniform",H<.3?"warn":""]])+
  table(["Token","q·k","÷ √d<sub>k</sub>","e<sup>s</sup>","Weight w","Value v","w × v"],[...raw.map((r,i)=>[String(i+1),f(r,1),f(s[i],3),f(ex[i],3),f(w[i],3),f(val[i],1),f(con[i],3)]),["Σ","","",f(Z,3),f(w.reduce((a,b)=>a+b,0),3),"","<b>"+f(out,3)+"</b>"]],"math")+
  note(H<.3?"Nearly one-hot: the softmax has saturated, and gradients to the other tokens are tiny.":N===2?"This is the worked example's calculation. Switch to 3 tokens: the third key now takes a share of the weight, so tokens 1 and 2 both receive less.":"Raise all scores by the same amount. The weights don't change, because softmax depends only on differences.",H<.3?"warn":"");
},
presets:[["Worked example (two tokens)",{n:2,dk:2,s1:2,s2:0,v1:4,v2:8},"example"],["Equal scores",{n:3,dk:4,s1:2,s2:2,s3:2}],["Add 5 to every score",{n:3,dk:4,s1:9,s2:7,s3:5,v1:4,v2:8,v3:-2}],["Large scores, no scaling",{n:3,dk:1,s1:12,s2:2,s3:0}],["Same scores, d_k = 64",{n:3,dk:64,s1:12,s2:2,s3:0}]],
try:["Load the worked example, then switch to 3 tokens. Why do tokens 1 and 2 both lose weight?","Set d<sub>k</sub> = 1 with scores 12, 2 and 0. What does the distribution look like? Now set d<sub>k</sub> = 64.","Add 5 to every score. Do the weights change?","Make all three scores equal. What is the output?"]},
code:{title:"Scaled dot-product attention in NumPy",src:String.raw`import numpy as np

def softmax(z, axis=-1):
    z = z - z.max(axis=axis, keepdims=True)        # numerical stability
    e = np.exp(z)
    return e / e.sum(axis=axis, keepdims=True)

def attention(Q, K, V, mask=None):
    d_k = Q.shape[-1]
    scores = Q @ K.T / np.sqrt(d_k)                # (n, n)
    if mask is not None:
        scores = np.where(mask, scores, -np.inf)
    W = softmax(scores)                            # rows sum to 1
    return W @ V, W

rng = np.random.default_rng(0)
n, d = 4, 8
X = rng.normal(size=(n, d))
Wq, Wk, Wv = (rng.normal(size=(d, d)) / np.sqrt(d) for _ in range(3))
out, weights = attention(X @ Wq, X @ Wk, X @ Wv)
print(out.shape, weights.sum(axis=1))              # (4, 8) [1. 1. 1. 1.]`},
insight:"Interpretability researchers study attention heads to understand what models compute. Some heads reliably copy tokens from earlier in the context (\"induction heads\"), a mechanism linked to in-context learning. Attention weights alone are not a full explanation of model behaviour, but they are a useful window into it.",
pitfalls:["Forgetting the 1/√d<sub>k</sub> scaling, which causes saturated softmax and poor training.","Computing softmax without subtracting the maximum, which overflows on large scores.","Reading attention weights as a complete, faithful explanation of a prediction."],
terms:[["Query / key / value","Learned projections used to match (Q·K) and to mix (V)."],["Softmax","exp(sᵢ)/Σexp(sⱼ), which turns scores into a probability distribution."],["Multi-head attention","Several attention operations in parallel subspaces."],["O(n²)","Attention cost grows with the square of the sequence length."]],
quiz:[
{q:"Attention weights are 0.75 and 0.25, and the scalar values are 4 and 8. What is the output?",n:5,why:"0.75 × 4 + 0.25 × 8 = 3 + 2 = 5."},
{q:"Two scores [2, 0] go through softmax. What weight does the first token receive? (±0.005)",n:.881,tol:.005,why:"e²/(e² + 1) = 7.389/8.389 ≈ 0.881."},
{q:"Why are attention scores divided by √d<sub>k</sub>?",o:["To keep the score variance around 1 so softmax doesn't saturate","To make the weights sum to 1","To reduce memory use","To mask future tokens"],a:0,why:"Dot products of random vectors have variance d<sub>k</sub>. Scaling restores unit variance and healthy gradients."},
{q:"A single head attends over a sequence of 1,000 tokens. How many query–key scores does it compute?",n:1000000,why:"n × n = 1,000 × 1,000 = 1,000,000. This is the quadratic cost of attention."},
{q:"What is the main purpose of multiple attention heads?",o:["Different heads can learn different relationships in separate subspaces","They make the output deterministic","They replace the feed-forward layer","They remove the need for positional encoding"],a:0,why:"Each head has its own projections and can specialise, for example in syntax, position or coreference."}
]},
{
body:"To generate text left to right, a token must not see the future. A causal mask blocks attention to later positions, which enables parallel training and efficient generation with a KV cache.",
goals:["Write the autoregressive factorisation of a sequence's probability","Build a causal mask and count the allowed attention entries","Contrast encoder (bidirectional) and decoder (causal) models, and explain the KV cache"],
theory:`
<h3>Autoregressive language modelling</h3>
<p>A language model assigns probabilities to sequences using the chain rule of probability:</p>
<div class="eq">P(x₁, x₂, …, xₙ) = ∏<sub>t=1..n</sub> P(xₜ | x₁, …, xₜ₋₁)</div>
<p>To learn each factor, the prediction at position <i>t</i> must depend only on tokens up to <i>t</i>. If position 2 could attend to position 3 during training, the model would learn to copy the answer it is supposed to predict.</p>
<h3>The causal mask</h3>
<p>Before the softmax, set every score where key position <i>j</i> &gt; query position <i>i</i> to −∞. Since e^{−∞} = 0, future tokens receive exactly zero weight. The allowed entries form a <b>lower-triangular</b> matrix:</p>
<div class="eq">allowed entries = 1 + 2 + … + n = n(n + 1)/2</div>
<p>Token <i>i</i> (counting from 1) can see <i>i</i> positions: itself and everything before it.</p>
<h3>Parallel training, sequential generation</h3>
<p>With the mask, one forward pass over a training sequence of length <i>n</i> produces <i>n</i> next-token predictions at once, each using only its legitimate prefix. This is called <b>teacher forcing</b>, and it is a major reason transformers train efficiently. At generation time, tokens are produced one at a time and each new token is appended to the input.</p>
<h3>The KV cache</h3>
<p>When generating token <i>t</i> + 1, the keys and values of tokens 1…<i>t</i> are unchanged. Caching them means each new step computes the query, key and value only for the newest token. The trade-off is memory: the cache grows linearly with context length, layers and heads, and often limits how many requests a server can handle at once.</p>
<h3>Encoders, decoders and windows</h3>
<ul><li><b>Encoder</b> models (BERT-style) use <b>bidirectional</b> attention. They are good for understanding tasks such as classification, retrieval embeddings and tagging.</li>
<li><b>Decoder</b> models (GPT-style) use <b>causal</b> attention. They are used for generation.</li>
<li><b>Sliding-window</b> attention restricts each token to the last <i>w</i> positions, cutting the cost from O(n²) to O(n·w) for very long contexts.</li></ul>`,
example:{title:"Masking a four-token sequence",setup:"The sequence \"the pump will fail\" has positions 1–4.",
steps:["Row 1 (\"the\") sees only position 1. Row 2 (\"pump\") sees positions 1–2. Row 3 sees 1–3. Row 4 sees 1–4.","Allowed entries: 1 + 2 + 3 + 4 = <b>10</b> of 16, matching n(n + 1)/2 = 4·5/2 = 10.","Masked scores become −∞. In row 2, for example, scores [1.2, 0.4, −∞, −∞] give weights softmax([1.2, 0.4]) ≈ [0.69, 0.31, 0, 0].","Training: one pass produces four predictions: P(pump | the), P(will | the pump), and so on.","Generating a 5th token with a KV cache: compute q, k and v for the new token only and reuse the cached k, v for positions 1–4."],
result:"The causal mask is a single triangular pattern, yet it is what makes a transformer a generative model and what makes large-scale training efficient."},
lab:{title:"Mask designer",ask:"How does a model learn to predict the next word without seeing it?",intro:"Choose a sequence length and a mask type. Cells show the attention weight each query (row) would give each key (column) if all allowed scores were equal.",
inputs:[{id:"n",label:"Sequence length n",min:2,max:10,value:5},{id:"type",label:"Mask",options:[["causal","Causal (decoder)"],["bi","Bidirectional (encoder)"],["window","Causal sliding window"]],value:"causal"},{id:"w",label:"Window size w",min:1,max:6,value:3,when:{type:"window"}},{id:"q",label:"Inspect query row",min:1,max:10,value:3,play:true}],
run:({n,type,w,q})=>{
  const words=["the","pump","will","fail","at","the","next","load","peak","today"];
  limit("q",n);const qi=Math.min(q,n)-1;
  const ok=(i,j)=>type==="bi"||(j<=i&&(type!=="window"||i-j<w));
  const cells=[...Array(n)].map((_,i)=>{const cnt=[...Array(n)].filter((_,j)=>ok(i,j)).length;return [...Array(n)].map((_,j)=>ok(i,j)?1/cnt:null);});
  const allowed=cells.flat().filter(v=>v!==null).length,seen=[...Array(n).keys()].filter(j=>ok(qi,j)),hid=n-seen.length;
  const span=seen.length===1?"k"+(seen[0]+1):"k"+(seen[0]+1)+"–k"+(seen.at(-1)+1);
  const read=`<p class="viz-read">Query q${qi+1} (“${words[qi]}”) attends to <b>${span}</b> with weight ${f(1/seen.length,2)} each. ${hid?`The other ${hid} key${hid===1?" is":"s are"} set to −∞ before the softmax, so ${hid===1?"it gets":"they get"} weight 0.`:"Nothing is masked."}</p>`;
  return read+`<figure class="viz mask-viz">`+grid(cells,{rows:[...Array(n)].map((_,i)=>"q"+(i+1)+" "+words[i]),cols:[...Array(n)].map((_,j)=>"k"+(j+1)),text:v=>f(v,2),hlRow:qi})+`<figcaption>Rows are queries, columns are keys. <b>·</b> = masked (score −∞, weight 0). Each row sums to 1.</figcaption></figure>`+
  stats([["Allowed entries",allowed+" / "+n*n],["Formula",type==="causal"?"n(n+1)/2 = "+n*(n+1)/2:type==="bi"?"n² = "+n*n:"≈ n·w"],["Query q"+(qi+1)+" sees",seen.length+" position"+(seen.length===1?"":"s")]])+
  note(type==="causal"?"Each row sums to 1 over the allowed (past and present) positions. Future cells are excluded before the softmax.":type==="bi"?"Every token sees every other token. Good for understanding, but it cannot generate left to right.":"Each token sees only the last w positions, so cost grows linearly with n instead of quadratically.");
},
presets:[["Worked example: 4 tokens, causal",{n:4,type:"causal",q:2},"example"],["Encoder (bidirectional)",{n:6,type:"bi",q:3}],["Sliding window, w = 2",{n:10,type:"window",w:2,q:8}],["Long causal sequence",{n:10,type:"causal",q:10}]],
try:["For n = 4 with a causal mask, confirm 10 allowed entries. Press ▶ to walk down the rows: how many keys does each new row add?","Why does the first token's row always have weight 1.00 on itself?","With a sliding window w = 2 and n = 10, how many entries are allowed? Compare with the full causal mask."]},
code:{title:"Causal attention with a mask",src:String.raw`import numpy as np

n = 4
mask = np.tril(np.ones((n, n), dtype=bool))     # lower triangular
print(mask.astype(int))
print(mask.sum())                               # 10 = n(n+1)/2

scores = np.random.randn(n, n)
scores = np.where(mask, scores, -np.inf)        # block the future
weights = np.exp(scores - scores.max(axis=1, keepdims=True))
weights /= weights.sum(axis=1, keepdims=True)
print(weights.round(2))                         # zeros above the diagonal

# In PyTorch:
# torch.nn.functional.scaled_dot_product_attention(q, k, v, is_causal=True)`},
insight:"KV-cache memory is often the main constraint on serving large language models: it grows with context length × layers × heads × batch size. Inference engines use techniques such as paged attention, grouped-query attention (fewer key/value heads) and cache quantisation to fit more concurrent users on the same GPU.",
pitfalls:["Applying the mask after the softmax instead of before, which leaves future weights non-zero.","Using bidirectional attention for a generation task, so the model learns to peek at the answer.","Ignoring KV-cache memory when estimating the cost of serving long contexts."],
terms:[["Autoregressive","Generating one token at a time, each conditioned on all previous ones."],["Causal mask","Blocks attention from each position to later positions."],["Teacher forcing","Training on all next-token predictions of a sequence in parallel."],["KV cache","Stored keys and values of past tokens, reused during generation."]],
quiz:[
{q:"Under a causal mask, how many positions can token 2 attend to (including itself)?",n:2,why:"Token 2 sees positions 1 and 2."},
{q:"How many attention entries does a causal mask allow for a sequence of 5 tokens?",n:15,why:"5·6/2 = 15."},
{q:"What does the mask set future scores to before the softmax?",o:["−∞, so their weights become exactly 0","0, so they get average weight","1","A random value"],a:0,why:"e^{−∞} = 0, so masked positions receive no attention."},
{q:"Which pairing is correct?",o:["BERT-style encoders use bidirectional attention, and GPT-style decoders use causal attention","Both use causal attention","Encoders use causal attention, and decoders use bidirectional attention","Neither uses masks"],a:0,why:"Encoders model understanding with full context. Decoders generate left to right."},
{q:"What does the KV cache store during generation?",o:["The keys and values of previous tokens, so they aren't recomputed","The final output text","The gradients of the model","The tokeniser's vocabulary"],a:0,why:"Past keys and values don't change, so caching them makes each new step cheaper."}
]}
]};
})();
