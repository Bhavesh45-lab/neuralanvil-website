// Module 4 · Linear algebra — vectors, similarity and matrices as transformations.
(()=>{
const {f,stats,plane,note,table,pair}=LabKit;
const rad=d=>d*Math.PI/180;

(globalThis.COURSE_CONTENT??={}).vectors={
overview:"Modern AI represents everything (words, images, users, products) as vectors, and computes with them using matrices. This module builds geometric intuition for lengths, angles and linear transformations, the exact operations behind semantic search, embeddings and every neural network layer.",
outcomes:["Compute vector norms, distances and unit vectors, and interpret them geometrically","Use dot products and cosine similarity to compare directions and rank documents","Read a matrix as a linear transformation, predict output shapes and count layer parameters"],
rubric:[["Similarity method","Explains why cosine similarity suits embeddings and shows one computed example."],["Retrieval results","Reports the top passages for two phrasings, with their scores and retrieval mode."],["Evidence","Quotes the passage that supports the eight-day carryover limit."],["Analysis","Explains a case where the top score was not the supporting passage."]],
lessons:[
{
body:"A vector is an ordered list of numbers that can be drawn as an arrow. Learn addition, scaling, norms and distance: the geometry underneath every embedding.",
goals:["Add and scale vectors, both algebraically and geometrically","Compute L2 and L1 norms, unit vectors and Euclidean distance","Explain what it means for a 768-dimensional embedding to have a length and a direction"],
theory:`
<h3>Vectors as lists and as arrows</h3>
<p>A vector <b>v</b> ∈ ℝⁿ is an ordered list of <i>n</i> real numbers: <b>v</b> = [v₁, v₂, …, vₙ]. In two dimensions we can draw it as an arrow from the origin to the point (v₁, v₂). In AI, the same idea scales to hundreds or thousands of dimensions. A sentence embedding might be a vector in ℝ³⁸⁴ or ℝ⁷⁶⁸. We cannot draw it, but every geometric idea from 2D still applies.</p>
<h3>Addition and scaling</h3>
<p>Vectors add component-wise, <b>u</b> + <b>v</b> = [u₁+v₁, …, uₙ+vₙ]. Geometrically, you place <b>v</b> at the tip of <b>u</b>. Multiplying by a scalar <i>c</i> stretches the arrow by |<i>c</i>| and flips it if <i>c</i> &lt; 0. These two operations define a <b>linear combination</b> <i>a</i><b>u</b> + <i>b</i><b>v</b>, the building block of all of linear algebra.</p>
<h3>Length: the norm</h3>
<p>The Euclidean (L2) norm generalises Pythagoras' theorem:</p>
<div class="eq">‖v‖₂ = √( v₁² + v₂² + … + vₙ² )</div>
<p>The L1 (Manhattan) norm sums absolute values: ‖v‖₁ = Σ |vᵢ|. It is the distance travelled on a city grid. Both satisfy the <b>triangle inequality</b> ‖u + v‖ ≤ ‖u‖ + ‖v‖: a detour is never shorter than the direct route.</p>
<h3>Direction: unit vectors</h3>
<p>Dividing a nonzero vector by its length gives a <b>unit vector</b> with length 1 pointing the same way: <b>v̂</b> = <b>v</b> / ‖<b>v</b>‖. Normalising separates <i>how much</i> (length) from <i>which way</i> (direction). Many embedding models output normalised vectors so that only direction carries meaning.</p>
<h3>Distance</h3>
<p>The Euclidean distance between two points is the length of their difference:</p>
<div class="eq">d(u, v) = ‖u − v‖₂ = √( Σ (uᵢ − vᵢ)² )</div>
<p>Nearest-neighbour search, clustering (k-means) and many anomaly detectors are built on this one formula.</p>`,
example:{title:"Lengths and distances",setup:"Let <b>v</b> = [3, 4], <b>p</b> = [1, 2] and <b>q</b> = [4, 6].",
steps:["‖<b>v</b>‖₂ = √(3² + 4²) = √25 = <b>5</b>.","‖<b>v</b>‖₁ = |3| + |4| = <b>7</b>, longer than the straight-line length.","Unit vector <b>v̂</b> = [3/5, 4/5] = <b>[0.6, 0.8]</b>. Check: 0.36 + 0.64 = 1 ✓.","Scaling: 2<b>v</b> = [6, 8] has length 10. Doubling a vector doubles its norm but leaves its unit vector unchanged.","d(<b>p</b>, <b>q</b>) = ‖[−3, −4]‖ = <b>5</b>."],
result:"Every vector splits into a length and a direction: v = ‖v‖ · v̂. Similarity measures choose which of the two they care about."},
lab:{title:"Vector playground",ask:"How far is a point from the origin, and why is that Pythagoras?",intro:"Drag the components of <b>u</b> and <b>v</b>. The plane shows u, v and their sum placed tip-to-tail.",
inputs:[{id:"ux",label:"u₁",min:-5,max:5,step:.5,value:3},{id:"uy",label:"u₂",min:-5,max:5,step:.5,value:1},{id:"vx",label:"v₁",min:-5,max:5,step:.5,value:1},{id:"vy",label:"v₂",min:-5,max:5,step:.5,value:3}],
run:({ux,uy,vx,vy})=>{
  const nu=Math.hypot(ux,uy),nv=Math.hypot(vx,vy),ns=Math.hypot(ux+vx,uy+vy),d=Math.hypot(ux-vx,uy-vy);
  const legs=[{line:[[0,0],[ux,0]],cls:"hl",dash:true},{line:[[ux,0],[ux,uy]],cls:"hl",dash:true},{text:[ux/2,uy>=0?-1.1:1.1],label:"|u₁| = "+f(Math.abs(ux),1),cls:"hl"},{text:[ux+(ux>=0?1.6:-1.6),uy/2],label:"|u₂| = "+f(Math.abs(uy),1),cls:"hl"}];
  return `<p class="viz-read">‖u‖ = √(${f(ux,1)}² + ${f(uy,1)}²) = √${f(ux*ux+uy*uy,2)} = <b>${f(nu,3)}</b>. The two dashed legs and u form a right triangle.</p>`+
  pair(()=>plane([...legs,{v:[ux,uy],cls:"a",label:"u"}],{r:6,title:"u with its right triangle"}),
  ()=>plane([{v:[ux,uy],cls:"a",label:"u"},{v:[vx,vy],cls:"b",label:"v"},{v:[vx,vy],from:[ux,uy],cls:"b",dash:true},{v:[ux+vx,uy+vy],cls:"c",label:"u+v"}],{r:10,title:"u, v and their sum tip to tail"}))+
  stats([["‖u‖₂",f(nu,3)],["‖u‖₁",f(Math.abs(ux)+Math.abs(uy),2)],["û",nu?`[${f(ux/nu,2)}, ${f(uy/nu,2)}]`:"undefined"],["‖u + v‖",f(ns,3),"≤ ‖u‖+‖v‖ = "+f(nu+nv,3)],["d(u, v)",f(d,3)]])+
  note(Math.abs(ns-(nu+nv))<1e-9&&nu&&nv?"Equality in the triangle inequality: u and v point the same way.":"The sum is shorter than ‖u‖ + ‖v‖ unless the vectors point in the same direction.");
},
presets:[["u = [3, 4]",{ux:3,uy:4}],["v = 2u",{ux:2,uy:1,vx:4,vy:2}],["v = −u",{ux:3,uy:1,vx:-3,vy:-1}]],
try:["Make u = [3, 4]. Confirm ‖u‖₂ = 5 and ‖u‖₁ = 7.","Make v a positive multiple of u. When does ‖u + v‖ equal ‖u‖ + ‖v‖?","Make v = −u. What are u + v and d(u, v)?"]},
code:{title:"Vectors with NumPy",src:String.raw`import numpy as np

v = np.array([3.0, 4.0])
print(np.linalg.norm(v))          # 5.0   (L2)
print(np.linalg.norm(v, ord=1))   # 7.0   (L1)
v_hat = v / np.linalg.norm(v)     # [0.6 0.8]

p, q = np.array([1, 2]), np.array([4, 6])
print(np.linalg.norm(p - q))      # 5.0   Euclidean distance

# Embeddings: same maths, more dimensions
rng = np.random.default_rng(0)
emb = rng.normal(size=(1000, 384))            # 1000 vectors in R^384
emb /= np.linalg.norm(emb, axis=1, keepdims=True)  # normalise each row
print(np.linalg.norm(emb, axis=1)[:3])        # [1. 1. 1.]`},
insight:"Vector databases that power semantic search store millions of embeddings and answer \"nearest neighbour\" queries in milliseconds. They rely on approximate indexes such as HNSW graphs rather than comparing against every vector. Underneath, every one of those comparisons is a norm or dot product from this lesson.",
pitfalls:["Normalising the zero vector, which divides by zero. Guard against it.","Mixing up L1 and L2 norms when a library's default differs from your intention.","Comparing raw distances between embeddings from different models. Their scales are not comparable."],
terms:[["Norm","A measure of vector length. L2 is Euclidean, L1 is the sum of absolute values."],["Unit vector","A vector of length 1, v / ‖v‖."],["Linear combination","a·u + b·v, a weighted sum of vectors."],["Embedding","A learned vector representation of an item such as a word, image or user."]],
quiz:[
{q:"What is the L2 length of [6, 8]?",n:10,why:"√(36 + 64) = √100 = 10. It is exactly twice [3, 4], so it is twice as long."},
{q:"What is the L1 norm of [3, −4]?",n:7,why:"|3| + |−4| = 7."},
{q:"What is the L2 length of [1, 2, 2]?",n:3,why:"√(1 + 4 + 4) = √9 = 3."},
{q:"What is the unit vector in the direction of [0, 5]?",o:["[0, 1]","[0, 5]","[1, 0]","[0, 0.2]"],a:0,why:"[0, 5] / 5 = [0, 1]."},
{q:"What is the Euclidean distance between [1, 1] and [4, 5]?",n:5,why:"The difference is [3, 4], whose length is 5."}
]},
{
body:"The dot product measures how much two vectors point the same way. Normalised, it becomes cosine similarity, the score behind semantic search and recommendation.",
goals:["Compute dot products algebraically and relate them to angles geometrically","Calculate cosine similarity and explain its scale invariance","Rank documents against a query embedding and relate cosine to Euclidean distance"],
theory:`
<h3>The dot product, two ways</h3>
<p>Algebraically, multiply matching components and add:</p>
<div class="eq">u · v = u₁v₁ + u₂v₂ + … + uₙvₙ</div>
<p>Geometrically, the same number equals the product of the lengths times the cosine of the angle θ between the vectors:</p>
<div class="eq">u · v = ‖u‖ ‖v‖ cos θ</div>
<p>So the sign tells you about direction: positive when the angle is under 90°, zero when the vectors are <b>orthogonal</b> (perpendicular), and negative when they point in opposing directions.</p>
<h3>Cosine similarity</h3>
<p>Rearranging isolates the angle and removes the effect of length:</p>
<div class="eq">cos θ = (u · v) / (‖u‖ ‖v‖) &nbsp;&nbsp; ∈ [−1, 1]</div>
<p>Scaling either vector by a positive factor scales numerator and denominator equally, so cosine is unchanged. That is <b>scale invariance</b>. For text embeddings this is what we want: a long document and a short one about the same topic should look similar, even if their raw vectors have different magnitudes.</p>
<table><thead><tr><th>cos θ</th><th>Angle</th><th>Interpretation</th></tr></thead><tbody>
<tr><td>1</td><td>0°</td><td>Same direction (same meaning)</td></tr><tr><td>0</td><td>90°</td><td>Orthogonal (unrelated)</td></tr><tr><td>−1</td><td>180°</td><td>Opposite directions</td></tr></tbody></table>
<h3>When vectors are normalised</h3>
<p>If ‖u‖ = ‖v‖ = 1, cosine similarity is just the dot product, which is the cheapest possible computation. Squared Euclidean distance also becomes a simple function of cosine:</p>
<div class="eq">‖u − v‖² = ‖u‖² + ‖v‖² − 2 u·v = 2 − 2 cos θ</div>
<p>So for normalised embeddings, ranking by highest cosine and ranking by smallest Euclidean distance give <b>the same order</b>.</p>
<h3>Semantic search in one line</h3>
<p>Stack the normalised document embeddings as rows of a matrix <b>D</b>. For a normalised query <b>q</b>, the vector of similarity scores is <b>D q</b>, one dot product per document. Sort it, and you have retrieval.</p>`,
example:{title:"Cosine similarity by hand",setup:"Compare <b>a</b> = [1, 2, 3] and <b>b</b> = [2, 0, 1].",
steps:["Dot product: 1·2 + 2·0 + 3·1 = <b>5</b>.","Lengths: ‖a‖ = √14 ≈ 3.742 and ‖b‖ = √5 ≈ 2.236.","cos θ = 5 / (3.742 × 2.236) = 5 / 8.367 ≈ <b>0.598</b>, so θ ≈ 53°.","Scale b by 10: the dot product becomes 50 and ‖10b‖ ≈ 22.36. Cosine = 50 / (3.742 × 22.36) ≈ <b>0.598</b>, unchanged.","If both vectors were normalised first, the dot product alone would give 0.598."],
result:"Cosine compares only direction. Normalise once at indexing time and every similarity becomes a single dot product."},
lab:{title:"Angles, dot products and cosine",ask:"How alike are two directions, whatever their lengths?",intro:"Set the directions of <b>a</b> and <b>b</b> and the length of b. Notice which quantities change with length and which do not.",
inputs:[{id:"ta",label:"Angle of a (degrees)",min:0,max:360,step:5,value:20},{id:"tb",label:"Angle of b (degrees)",min:0,max:360,step:5,value:80},{id:"lb",label:"Length of b",min:.5,max:5,step:.25,value:3}],
run:({ta,tb,lb})=>{
  const a=[4*Math.cos(rad(ta)),4*Math.sin(rad(ta))],b=[lb*Math.cos(rad(tb)),lb*Math.sin(rad(tb))];
  const dot=a[0]*b[0]+a[1]*b[1],cos=dot/(4*lb);let ang=Math.abs(ta-tb)%360;if(ang>180)ang=360-ang;
  const pl=dot/16,proj=[a[0]*pl,a[1]*pl],lo=Math.min(ta,tb),hi=Math.max(ta,tb),sweep=hi-lo<=180?[lo,hi]:[hi,lo+360];
  return `<p class="viz-read">a · b = ‖a‖ ‖b‖ cos θ = 4 × ${f(lb,2)} × ${f(cos,3)} = <b>${f(dot,2)}</b>. The dashed foot shows b's shadow on a: ${f(dot/4,2)}${dot<0?" (pointing backwards)":""}.</p>`+
  plane([{arc:{r:1.2,a0:sweep[0],a1:sweep[1]},cls:"hl",label:"θ = "+f(ang,0)+"°"},{line:[b,proj],cls:"d",dash:true},{line:[[0,0],proj],cls:"hl"},{pt:proj,cls:"hl",r:4},{v:a,cls:"a",label:"a"},{v:b,cls:"b",label:"b"}],{r:6,title:"Two vectors, the angle between them and the projection of b on a"})+
  stats([["a · b",f(dot,3),"depends on length"],["cos θ",f(cos,3),"length-invariant",cos>.7?"good":cos<-.3?"bad":""],["Angle between",f(ang,0)+"°"],["‖a − b‖",f(Math.hypot(a[0]-b[0],a[1]-b[1]),3)]])+
  note(Math.abs(cos)<.02?"Orthogonal: the dot product is zero, so the vectors share no direction.":cos<0?"Negative cosine: the vectors point in broadly opposite directions.":"Change the length of b. The dot product changes but the cosine does not.");
},
presets:[["Parallel",{ta:30,tb:30}],["Perpendicular",{ta:0,tb:90}],["Opposite",{ta:20,tb:200}],["60° apart",{ta:10,tb:70}]],
try:["Set an angle difference of exactly 90°. What are the dot product and cosine?","Keep the angles fixed and change the length of b from 0.5 to 5. Which values change?","At what angle difference is cosine 0.5?"]},
code:{title:"Ranking documents by cosine similarity",src:String.raw`import numpy as np

def cosine(u, v):
    return u @ v / (np.linalg.norm(u) * np.linalg.norm(v))

a, b = np.array([1, 2, 3]), np.array([2, 0, 1])
print(round(cosine(a, b), 3))          # 0.598
print(round(cosine(a, 10 * b), 3))     # 0.598  (scale invariant)

# Toy semantic search: rows are document embeddings
docs = np.array([[0.9, 0.1, 0.0],      # "annual leave carryover"
                 [0.1, 0.9, 0.2],      # "expense claims"
                 [0.7, 0.2, 0.6]])     # "holiday calendar"
docs = docs / np.linalg.norm(docs, axis=1, keepdims=True)
query = np.array([0.8, 0.0, 0.3]); query /= np.linalg.norm(query)

scores = docs @ query                  # one dot product per document
for i in np.argsort(-scores):
    print(i, round(scores[i], 3))`},
insight:"Retrieval systems usually normalise embeddings when they build the index, so a similarity is a single dot product that hardware such as GPUs and SIMD instructions computes extremely fast. If retrieval quality suddenly drops after a pipeline change, a classic culprit is a missing normalisation step on either the query or the documents.",
pitfalls:["Comparing embeddings from two different models. Their vector spaces are not aligned.","Assuming a cosine of 0.8 means \"80% relevant\". Scores are only comparable within one model and corpus.","Forgetting to normalise the query when the index stores unit vectors."],
terms:[["Dot product","Σ uᵢvᵢ = ‖u‖‖v‖cos θ."],["Cosine similarity","The dot product divided by both lengths. It measures directional agreement."],["Orthogonal","Perpendicular, with a dot product of zero."],["Scale invariance","Unchanged when a vector is multiplied by a positive constant."]],
quiz:[
{q:"What is the dot product of [1, 2] and [3, 4]?",n:11,why:"1·3 + 2·4 = 3 + 8 = 11."},
{q:"What is the cosine similarity between [1, 0] and [0, 1]?",n:0,why:"Their dot product is 0. The vectors are orthogonal."},
{q:"What is the cosine similarity between [1, 2] and [2, 4]?",o:["1","0.5","2","0"],a:0,why:"[2, 4] = 2 × [1, 2], the same direction, so cos θ = 1."},
{q:"Two unit vectors have cosine similarity 0.5. What is their squared Euclidean distance?",n:1,tol:.001,why:"‖u − v‖² = 2 − 2cos θ = 2 − 1 = 1."},
{q:"Why is cosine similarity popular for comparing text embeddings?",o:["It is the only measure that works in high dimensions","It compares direction and ignores magnitude, which reflects meaning rather than vector size","It is always positive","It does not require any multiplication"],a:1,why:"Embedding direction encodes semantics. Magnitude often reflects incidental factors such as text length."}
]},
{
body:"A matrix is a function that transforms vectors. Learn the row and column views of matrix multiplication, shapes, composition, and how a neural layer is just Wx + b.",
goals:["Compute matrix–vector products with both the row (dot product) and column (combination) views","Predict the shapes of matrix products and explain why AB ≠ BA in general","Interpret determinants as area scaling and count the parameters of a dense layer"],
theory:`
<h3>Two views of A x</h3>
<p>For a matrix <b>A</b> with <i>m</i> rows and <i>n</i> columns, and a vector <b>x</b> ∈ ℝⁿ, the product <b>A x</b> ∈ ℝᵐ can be read two ways:</p>
<ul><li><b>Row view:</b> output entry <i>i</i> is the dot product of row <i>i</i> with <b>x</b>. This is how you compute it.</li>
<li><b>Column view:</b> <b>A x</b> = x₁·(column 1) + x₂·(column 2) + … This is how you understand it: the output is a linear combination of A's columns.</li></ul>
<div class="eq">[[a, b], [c, d]] · [x, y] = [ax + by, cx + dy] = x·[a, c] + y·[b, d]</div>
<p>The column view gives a powerful picture: <b>the columns of A are where the basis vectors land</b>. [1, 0] goes to column 1 and [0, 1] goes to column 2. Everything else follows by linearity.</p>
<h3>Shapes</h3>
<p>An (<i>m</i> × <i>n</i>) matrix times an (<i>n</i> × <i>p</i>) matrix gives (<i>m</i> × <i>p</i>). The inner dimensions must match. Shape-checking by hand is the fastest way to debug model code.</p>
<h3>Composition and order</h3>
<p><b>AB</b> means "apply B first, then A". Rotating then scaling generally differs from scaling then rotating, so in general <b>AB ≠ BA</b>. Matrix multiplication is associative, (AB)C = A(BC), which is what lets deep learning frameworks reorder computations for speed.</p>
<h3>The determinant</h3>
<p>For a 2 × 2 matrix, det(A) = <i>ad − bc</i> is the factor by which A scales <b>areas</b>. A negative sign means orientation is flipped (a reflection). det = 0 means space is squashed onto a line: the transformation loses information and cannot be inverted.</p>
<h3>Every dense layer is a matrix</h3>
<p>A fully connected neural network layer computes <b>y</b> = <b>W x</b> + <b>b</b>. With <i>n</i> inputs and <i>m</i> outputs, <b>W</b> is <i>m</i> × <i>n</i> and <b>b</b> has <i>m</i> entries:</p>
<div class="eq">parameters = m · n + m</div>
<p>A layer mapping 512 features to 128 has 512 × 128 + 128 = 65,664 learnable numbers. Training a network means adjusting these matrices.</p>`,
example:{title:"One product, two views",setup:"A = [[2, 0], [1, 1]] and x = [3, 4].",
steps:["<b>Row view:</b> row 1 · x = 2·3 + 0·4 = 6, and row 2 · x = 1·3 + 1·4 = 7. So A x = <b>[6, 7]</b>.","<b>Column view:</b> 3·[2, 1] + 4·[0, 1] = [6, 3] + [0, 4] = <b>[6, 7]</b> ✓.","Basis vectors: A[1, 0] = [2, 1] and A[0, 1] = [0, 1], the columns of A.","det(A) = 2·1 − 0·1 = <b>2</b>, so every area doubles.","Composition: with B = [[0, −1], [1, 0]] (a 90° rotation), AB = [[0, −2], [1, −1]] but BA = [[−1, −1], [2, 0]], so AB ≠ BA."],
result:"Read the columns of a matrix as \"where the axes go\". Then any matrix becomes a picture of stretching, rotating, shearing or flattening space."},
lab:{title:"Matrix transformer",ask:"Where does a matrix send the unit square?",intro:"Edit the matrix A = [[a, b], [c, d]]. The dashed square is the unit square, and the solid shape is where A sends it. The coloured arrows are A's columns.",
inputs:[{id:"a",label:"a",min:-3,max:3,step:.25,value:2},{id:"b",label:"b",min:-3,max:3,step:.25,value:0},{id:"c",label:"c",min:-3,max:3,step:.25,value:1},{id:"d",label:"d",min:-3,max:3,step:.25,value:1},{id:"t",label:"Morph from I to A (%)",min:0,max:100,step:10,value:100,play:true}],
run:({a,b,c,d,t})=>{
  const T=([x,y])=>[a*x+b*y,c*x+d*y],sq=[[0,0],[1,0],[1,1],[0,1]],det=a*d-b*c,x=T([1,1]),s=t/100;
  const M=[[1-s+s*a,s*b],[s*c,1-s+s*d]],Tm=([x,y])=>[M[0][0]*x+M[0][1]*y,M[1][0]*x+M[1][1]*y],dm=M[0][0]*M[1][1]-M[0][1]*M[1][0];
  const g=[-2,-1,0,1,2],lines=g.flatMap(k=>[{line:[Tm([k,-2]),Tm([k,2])],cls:"faint"},{line:[Tm([-2,k]),Tm([2,k])],cls:"faint"}]);
  return `<p class="viz-read">${t<100?"Halfway there: the matrix is (1 − t)·I + t·A with t = "+f(s,1)+". ":""}The square's area is now <b>${f(Math.abs(dm),2)}</b>${dm<0?", flipped":""}. Column 1 of A is where e₁ lands; column 2 is where e₂ lands.</p>`+
  plane([...lines,{poly:sq,cls:"d"},{poly:sq.map(Tm),cls:dm<0?"b":"a"},{v:Tm([1,0]),cls:"b",label:"A·e₁"},{v:Tm([0,1]),cls:"c",label:"A·e₂"}],{r:5,title:"Unit square and grid under the matrix"})+
  stats([["det(A)",f(det,3),det===0?"singular: area collapses":det<0?"orientation flipped":"area scale factor",det===0?"bad":det<0?"warn":""],["A·[1, 1]",`[${f(x[0],2)}, ${f(x[1],2)}]`],["Invertible?",det===0?"No":"Yes"]])+
  table(["","column 1 = A·e₁","column 2 = A·e₂"],[["values",`[${f(a,2)}, ${f(c,2)}]`,`[${f(b,2)}, ${f(d,2)}]`]]);
},
presets:[["Rotate 90°",{a:0,b:-1,c:1,d:0,t:100}],["Shear",{a:1,b:1,c:0,d:1,t:100}],["Reflect",{a:-1,b:0,c:0,d:1,t:100}],["Singular",{a:1,b:2,c:1,d:2,t:100}]],
try:["Make a 90° rotation: a = 0, b = −1, c = 1, d = 0. What is the determinant?","Make a shear: a = 1, b = 1, c = 0, d = 1. Why does the area stay the same?","Make the columns parallel, for example a = 1, b = 2, c = 1, d = 2. What happens to the square, and why can't it be undone?"]},
code:{title:"Matrices in NumPy and in a layer",src:String.raw`import numpy as np

A = np.array([[2, 0], [1, 1]])
x = np.array([3, 4])
print(A @ x)                       # [6 7]
print(3 * A[:, 0] + 4 * A[:, 1])   # [6 7]  column view
print(np.linalg.det(A))            # 2.0

B = np.array([[0, -1], [1, 0]])    # 90-degree rotation
print(np.array_equal(A @ B, B @ A))  # False

# A dense layer: y = W x + b
n_in, n_out = 512, 128
W = np.random.randn(n_out, n_in) * 0.01
b = np.zeros(n_out)
batch = np.random.randn(32, n_in)   # 32 examples
Y = batch @ W.T + b                 # (32, 512) @ (512, 128) -> (32, 128)
print(Y.shape, W.size + b.size)     # (32, 128) 65664`},
insight:"Large language models spend the vast majority of their computation on matrix multiplications. GPUs and TPUs are, at heart, machines built to multiply matrices quickly, which is why model sizes are quoted in parameters (matrix entries) and hardware in FLOPs. Understanding shapes lets you estimate memory and compute before running anything.",
pitfalls:["Multiplying in the wrong order. AB applies B first.","Confusing element-wise <code>*</code> with matrix multiplication <code>@</code> in NumPy.","Forgetting the bias when counting layer parameters."],
terms:[["Linear transformation","A function that preserves addition and scaling. Every matrix defines one."],["Column view","Ax as a weighted sum of A's columns."],["Determinant","The signed area (volume) scale factor of a square matrix."],["Dense layer","y = Wx + b, with m·n + m parameters."]],
quiz:[
{q:"What is [[1, 2], [3, 4]] · [1, 1]?",o:["[3, 7]","[4, 6]","[1, 1]","[2, 12]"],a:0,why:"Row 1: 1 + 2 = 3. Row 2: 3 + 4 = 7."},
{q:"A (3 × 4) matrix multiplied by a (4 × 2) matrix produces which shape?",o:["(3 × 2)","(4 × 4)","(2 × 3)","Not defined"],a:0,why:"The inner dimensions (4) match and the outer dimensions give 3 × 2."},
{q:"For square matrices A and B, is AB = BA in general?",o:["Yes, always","No, matrix multiplication is generally not commutative","Only for 2 × 2 matrices","Only when both are rotations"],a:1,why:"The order of transformations matters. Rotating then scaling generally differs from scaling then rotating."},
{q:"By what factor does [[2, 0], [0, 3]] scale areas?",n:6,why:"det = 2·3 − 0·0 = 6."},
{q:"How many learnable parameters does a dense layer from 512 inputs to 128 outputs have, including biases?",n:65664,why:"512 × 128 weights + 128 biases = 65,536 + 128 = 65,664."}
]}
]};
})();
