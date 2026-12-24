// Module 9 · Neural networks — neurons, nonlinearity and backpropagation.
(()=>{
const {f,stats,plot,plane,note,table,V,W,pair}=LabKit;
// Clip a polygon to the half-plane fn(p) >= 0 (one Sutherland–Hodgman pass).
const clip=(poly,fn)=>{const out=[];for(let i=0;i<poly.length;i++){const P=poly[i],Q=poly[(i+1)%poly.length],a=fn(P),b=fn(Q);if(a>=0)out.push(P);if((a>=0)!==(b>=0)){const t=a/(a-b);out.push([P[0]+t*(Q[0]-P[0]),P[1]+t*(Q[1]-P[1])]);}}return out;};
const sig=z=>1/(1+Math.exp(-z));
const acts={
  relu:{label:"ReLU",g:z=>Math.max(0,z),d:z=>z>0?1:0},
  leaky:{label:"Leaky ReLU (0.1)",g:z=>z>0?z:.1*z,d:z=>z>0?1:.1},
  sigmoid:{label:"Sigmoid",g:sig,d:z=>sig(z)*(1-sig(z))},
  tanh:{label:"tanh",g:Math.tanh,d:z=>1-Math.tanh(z)**2},
  gelu:{label:"GELU",g:z=>.5*z*(1+Math.tanh(Math.sqrt(2/Math.PI)*(z+.044715*z**3))),d:null}
};
acts.gelu.d=z=>(acts.gelu.g(z+1e-4)-acts.gelu.g(z-1e-4))/2e-4;
const zs=Array.from({length:101},(_,i)=>-5+i/10);

(globalThis.COURSE_CONTENT??={}).neural={
overview:"Neural networks are stacks of simple units: weighted sums followed by nonlinear functions, trained by gradient descent with backpropagation. This module builds a network from a single neuron upward, so you can compute a forward pass and its gradients by hand and know exactly what a deep-learning framework does for you.",
outcomes:["Compute a neuron's output, interpret its decision boundary and count parameters","Explain why nonlinear activations are essential and compare ReLU, sigmoid, tanh and GELU","Run backpropagation through a small computational graph and verify the gradients"],
rubric:[["Forward pass","Computes the weighted sum, activation and loss for a two-input neuron, showing every step."],["Gradient","Derives dL/dw for one weight with the chain rule and checks it numerically."],["Update","Shows the effect of one gradient step on the loss."],["Explanation","Explains in plain language what the weight change did and why."]],
lessons:[
{
body:"An artificial neuron computes a weighted sum of its inputs plus a bias, then applies an activation. Geometrically, it draws a line (a hyperplane) through the input space.",
goals:["Compute a neuron's pre-activation z = w·x + b and its sigmoid output","Interpret the weights and bias as the orientation and offset of a decision boundary","Vectorise a neuron over a batch of inputs and count its parameters"],
theory:`
<h3>The neuron</h3>
<p>A neuron takes an input vector <b>x</b>, multiplies each input by a <b>weight</b>, adds a <b>bias</b>, and passes the result through an <b>activation function</b> φ:</p>
<div class="eq">z = w₁x₁ + w₂x₂ + … + wₙxₙ + b = w · x + b &nbsp;&nbsp;&nbsp; a = φ(z)</div>
<p>The weights say how much each input matters, and in which direction. The bias shifts the threshold at which the neuron becomes active. A neuron with <i>n</i> inputs has <b>n + 1</b> parameters.</p>
<h3>Logistic neuron = logistic regression</h3>
<p>With the sigmoid activation σ(z) = 1/(1 + e⁻ᶻ), the output lies between 0 and 1 and can be read as a probability. σ(0) = 0.5, large positive z approaches 1 and large negative z approaches 0. A single sigmoid neuron trained with cross-entropy loss is exactly <b>logistic regression</b>, the classic statistical classifier.</p>
<h3>The geometry: a decision boundary</h3>
<p>Predicting class 1 when σ(z) ≥ 0.5 is the same as predicting it when z ≥ 0. The boundary is the set of points where w·x + b = 0, a straight line in 2D and a <b>hyperplane</b> in higher dimensions.</p>
<ul><li>The weight vector <b>w</b> is <b>perpendicular</b> to the boundary and points toward the positive side.</li>
<li>Scaling <b>w</b> and <i>b</i> together does not move the line, but makes the sigmoid steeper (more confident).</li>
<li>Changing <i>b</i> slides the line parallel to itself. The distance from the origin to the line is |b|/‖w‖.</li></ul>
<h3>Batches: matrices again</h3>
<p>For a batch of <i>m</i> inputs stacked as rows of <b>X</b> (shape m × n), all pre-activations are computed in one matrix product: <b>z</b> = <b>X w</b> + b. A layer of <i>k</i> neurons uses a weight matrix <b>W</b> (k × n) and computes <b>Z</b> = <b>X Wᵀ</b> + <b>b</b>, exactly the dense layer from Module 4.</p>`,
example:{title:"One forward pass",setup:"Inputs x = [2, 3], weights w = [1, 2], bias b = −1.",
steps:["Weighted sum: 1·2 + 2·3 = 8. Add the bias: z = 8 − 1 = <b>7</b>.","Sigmoid: σ(7) = 1/(1 + e⁻⁷) ≈ <b>0.9991</b>, a very confident class 1.","With bias 0: z = 8 and σ(8) ≈ 0.9997. The bias shifted the threshold.","Decision boundary: x₁ + 2x₂ − 1 = 0, so x₂ = (1 − x₁)/2. The point (2, 3) lies far on the positive side.","Parameters: 2 weights + 1 bias = <b>3</b>."],
result:"A single neuron is a linear classifier: it can separate classes only with a straight line. Everything more powerful comes from combining many of them with nonlinearities."},
lab:{title:"Neuron and decision boundary",ask:"How does one neuron turn two numbers into a yes-or-no decision?",intro:"Adjust the weights and bias. The line is where z = 0, and the arrow is the weight vector. Move the test point and read its output.",
inputs:[{id:"w1",label:"w₁",min:-3,max:3,step:.25,value:1},{id:"w2",label:"w₂",min:-3,max:3,step:.25,value:2},{id:"b",label:"bias b",min:-4,max:4,step:.25,value:-1},{id:"x1",label:"Point x₁",min:-4,max:4,step:.25,value:2},{id:"x2",label:"Point x₂",min:-4,max:4,step:.25,value:1}],
run:({w1,w2,b,x1,x2})=>{
  const z=w1*x1+w2*x2+b,p=sig(z),items=[];
  if(Math.abs(w2)>1e-9)items.push({line:[[-6,(-b+6*w1)/w2],[6,(-b-6*w1)/w2]],cls:"d"});
  else if(Math.abs(w1)>1e-9)items.push({line:[[-b/w1,-6],[-b/w1,6]],cls:"d"});
  items.push({v:[w1,w2],cls:"a",label:"w"},{pt:[x1,x2],cls:z>=0?"c":"b",label:"x"});
  const half=clip([[-5,-5],[5,-5],[5,5],[-5,5]],([a,c])=>w1*a+w2*c+b);
  const net=()=>V.links([{label:"x₁ = "+f(x1,2),cls:"a"},{label:"x₂ = "+f(x2,2),cls:"a"},{label:"bias 1",cls:""}],[{label:"z = "+f(z,2),sub:"σ(z) = "+f(p,3)+" → class "+(p>=.5?1:0),cls:p>=.5?"c":"b"}],
    [{i:0,j:0,w:Math.abs(w1)/3,cls:w1>=0?"a":"b",label:"× "+f(w1,2)},{i:1,j:0,w:Math.abs(w2)/3,cls:w2>=0?"a":"b",label:"× "+f(w2,2)},{i:2,j:0,w:Math.abs(b)/4,cls:b>=0?"a":"b",label:"+ "+f(b,2)}],{alt:"Neuron: weighted inputs summed into z",rw:Math.max(130,W()*.42),lw:Math.max(84,W()*.3),rowH:40});
  const viz=`<p class="viz-read">z = ${f(w1,2)} × ${f(x1,2)} + ${f(w2,2)} × ${f(x2,2)} + (${f(b,2)}) = <b>${f(z,3)}</b>, so σ(z) = ${f(p,3)}. Line thickness shows |weight|; blue adds, orange subtracts.</p>`;
  return viz+pair(net,()=>plane([...(half.length>2?[{poly:half,cls:"region"}]:[]),...items],{r:5,title:"Decision boundary with the positive side shaded"}))+stats([["z = w·x + b",f(z,3)],["σ(z)",f(p,4),"",p>=.5?"good":"bad"],["Predicted class",p>=.5?"1 (positive side)":"0 (negative side)"],["Distance of line from origin",Math.hypot(w1,w2)?f(Math.abs(b)/Math.hypot(w1,w2),3):"—"]])+
  note(!w1&&!w2?"With zero weights the neuron ignores its inputs: z = b everywhere.":"The arrow w is perpendicular to the boundary and points toward the side where z > 0.");
},
presets:[["Worked example",{w1:1,w2:2,b:-1,x1:2,x2:3},"example"],["Shift the bias",{b:3}],["Double everything",{w1:2,w2:4,b:-2}],["Zero weights",{w1:0,w2:0}]],
try:["Change only the bias. How does the line move?","Double both weights and the bias. Does the line move? What happens to σ(z) at the test point?","Find weights that put (2, 1) and (−2, −1) on opposite sides."]},
code:{title:"A neuron in NumPy",src:String.raw`import numpy as np

def sigmoid(z):
    return 1 / (1 + np.exp(-z))

w = np.array([1.0, 2.0])
b = -1.0
x = np.array([2.0, 3.0])

z = w @ x + b
print(z, round(sigmoid(z), 4))      # 7.0 0.9991

# A batch of four inputs at once
X = np.array([[2, 3], [0, 0], [-1, 0.5], [1, 0]])
print(sigmoid(X @ w + b).round(3))   # one probability per row

# A layer of 16 neurons on 2 inputs: W has shape (16, 2)
W = np.random.randn(16, 2); bvec = np.zeros(16)
print((X @ W.T + bvec).shape)        # (4, 16), with 16*2 + 16 = 48 parameters`},
insight:"Logistic regression, a single sigmoid neuron, is still widely deployed in credit scoring, medical risk scores and click-through prediction, because it is fast, stable, calibrated and explainable. Practitioners often use it as the first baseline before training any deep network.",
pitfalls:["Forgetting the bias, which forces every boundary through the origin.","Reading σ(z) as a calibrated probability without checking calibration on held-out data.","Computing σ(z) as 1/(1 + exp(−z)) for very negative z without a numerically stable implementation."],
terms:[["Weight","A multiplier that sets an input's influence on the neuron."],["Bias","A constant offset that shifts the decision threshold."],["Sigmoid","σ(z) = 1/(1 + e⁻ᶻ), which squashes z into (0, 1)."],["Decision boundary","The set of inputs where w·x + b = 0."]],
quiz:[
{q:"x = [1, −2], w = [3, 1] and b = 0.5. What is z?",n:1.5,tol:.001,why:"3·1 + 1·(−2) + 0.5 = 1.5."},
{q:"What is σ(0)?",n:.5,tol:.001,why:"1/(1 + e⁰) = 1/2."},
{q:"How many parameters does a single neuron with 10 inputs have?",n:11,why:"10 weights + 1 bias."},
{q:"What shape is a single neuron's decision boundary σ(z) = 0.5 in 2D input space?",o:["A straight line","A circle","Any curve, depending on the data","A single point"],a:0,why:"σ(z) = 0.5 exactly when w·x + b = 0, which is a linear equation."},
{q:"What does increasing the bias b do to the boundary, with the weights held fixed?",o:["Rotates it","Shifts it parallel to itself","Makes it curved","Has no effect"],a:1,why:"The bias changes the offset, not the orientation, which is set by w."}
]},
{
body:"Without nonlinearity, any stack of layers collapses into a single linear map. Activation functions such as ReLU let networks bend decision boundaries, as the XOR problem shows.",
goals:["Prove that composing linear layers produces a single linear layer","Solve XOR with a two-unit ReLU hidden layer","Compare ReLU, sigmoid, tanh and GELU, including vanishing gradients and dead units"],
theory:`
<h3>Linear layers collapse</h3>
<p>Two linear layers without an activation compose into one:</p>
<div class="eq">W₂(W₁x + b₁) + b₂ = (W₂W₁)x + (W₂b₁ + b₂) = W′x + b′</div>
<p>However many layers you stack, the result can only represent linear functions and draw straight-line boundaries. <b>Nonlinear activations between layers are what make depth useful.</b></p>
<h3>XOR: the classic counterexample</h3>
<p>XOR outputs 1 when exactly one input is 1. The points (0, 1) and (1, 0) must be separated from (0, 0) and (1, 1). No single straight line can do it, a limitation famously highlighted by Minsky and Papert in 1969. One hidden layer of two ReLU units solves it:</p>
<div class="eq">h₁ = ReLU(x₁ + x₂), &nbsp; h₂ = ReLU(x₁ + x₂ − 1), &nbsp; y = h₁ − 2h₂</div>
<h3>The activation zoo</h3>
<table><thead><tr><th>Activation</th><th>Formula</th><th>Notes</th></tr></thead><tbody>
<tr><td><b>ReLU</b></td><td>max(0, z)</td><td>Cheap, with no saturation for z &gt; 0. The default in many networks. Units can "die" if z stays negative.</td></tr>
<tr><td><b>Leaky ReLU</b></td><td>z if z &gt; 0, else 0.1z</td><td>A small negative slope keeps gradients alive.</td></tr>
<tr><td><b>Sigmoid</b></td><td>1/(1 + e⁻ᶻ)</td><td>Outputs (0, 1). Derivative at most 0.25. Used for output probabilities and gates.</td></tr>
<tr><td><b>tanh</b></td><td>(eᶻ − e⁻ᶻ)/(eᶻ + e⁻ᶻ)</td><td>Zero-centred, outputs (−1, 1). Still saturates.</td></tr>
<tr><td><b>GELU</b></td><td>z · Φ(z)</td><td>A smooth ReLU-like function, standard in transformers such as BERT and GPT.</td></tr></tbody></table>
<h3>Vanishing gradients</h3>
<p>Backpropagation multiplies one activation derivative per layer. Since σ′(z) ≤ 0.25, ten sigmoid layers can shrink a gradient by a factor of up to 0.25¹⁰ ≈ 10⁻⁶, so early layers barely learn. ReLU's derivative is exactly 1 for positive inputs, which is one reason it made training deep networks practical, along with careful initialisation, normalisation layers and residual connections.</p>
<h3>Universal approximation</h3>
<p>With enough hidden units, a network with a single nonlinear hidden layer can approximate any continuous function on a bounded region to any accuracy. In practice, depth makes such approximations far more efficient in parameters.</p>`,
example:{title:"Solving XOR by hand",setup:"Use h₁ = ReLU(x₁ + x₂), h₂ = ReLU(x₁ + x₂ − 1) and y = h₁ − 2h₂.",
steps:["(0, 0): h₁ = 0, h₂ = ReLU(−1) = 0, so y = <b>0</b> ✓.","(1, 0): h₁ = 1, h₂ = ReLU(0) = 0, so y = <b>1</b> ✓.","(0, 1): by symmetry y = <b>1</b> ✓.","(1, 1): h₁ = 2, h₂ = ReLU(1) = 1, so y = 2 − 2 = <b>0</b> ✓.","Without ReLU, y = (x₁ + x₂) − 2(x₁ + x₂ − 1) = −(x₁ + x₂) + 2 is linear and gives 2, 1, 1, 0. That fails at (0, 0)."],
result:"The hidden layer re-represents the inputs so that a linear output can separate them. That is the essence of what neural networks learn: useful representations."},
lab:{title:"Activation functions and the XOR network",ask:"Why can no single straight line solve XOR, and how does a hidden layer fix it?",intro:"Explore an activation and its derivative, then break and repair the XOR network by changing the second hidden unit's bias.",
inputs:[{id:"act",label:"Activation",options:Object.entries(acts).map(([k,v])=>[k,v.label]),value:"relu"},{id:"z",label:"Input z",min:-5,max:5,step:.1,value:1},{id:"b2",label:"XOR: bias of h₂",min:-2,max:1,step:.25,value:-1}],
run:({act,z,b2})=>{
  const A=acts[act],relu=x=>Math.max(0,x);
  const rows=[[0,0,0],[0,1,1],[1,0,1],[1,1,0]].map(([a,b,t])=>{const h1=relu(a+b),h2=relu(a+b+b2),y=h1-2*h2;return [`(${a}, ${b})`,f(h1,2),f(h2,2),f(y,2),t,`<span class="${Math.abs(y-t)<1e-9?"good":"bad"}">${Math.abs(y-t)<1e-9?"✓":"✗"}</span>`];});
  const solved=rows.every(r=>r[5].includes("✓"));
  const corners=[[0,0,0],[0,1,1],[1,0,1],[1,1,0]],hid=corners.map(([a,c,t])=>[relu(a+c),relu(a+c+b2),t]);
  const pIn=()=>plane([...corners.map(([a,c,t])=>({pt:[a,c],cls:t?"hl":"a",label:"("+a+","+c+")",r:7}))],{r:1.1,center:[.5,.5],title:"Inputs: XOR targets in gold are not separable by one line",cap:"<b>Input space</b> (x₁, x₂)"});
  const pHid=()=>plane([{line:[[-1,(-1-.5)/2],[3,(3-.5)/2]],cls:"c",dash:true},...hid.map(([h1,h2,t],i)=>({pt:[h1,h2],cls:t?"hl":"a",label:i===1||i===2?(i===1?"(0,1),(1,0)":""):"("+corners[i][0]+","+corners[i][1]+")",r:7}))],{r:1.6,center:[1,.5],title:"Hidden layer: h₁ − 2h₂ = 0.5 separates them",cap:"<b>Hidden space</b> (h₁, h₂)"});
  const viz=`<p class="viz-read">Left: the gold corners (output 1) sit diagonally, so no straight line splits them from the blue ones. Right: after the hidden layer (h₁, h₂) ${solved?"the two gold points land together and the dashed line y = h₁ − 2h₂ = 0.5 <b>separates</b> the classes.":"the points no longer line up, and the network <b>fails</b> on at least one case."}</p>`+
  pair(pIn,pHid);
  return viz+stats([[A.label+"(z)",f(A.g(z),4)],["Derivative at z",f(A.d(z),4),A.d(z)<.05?"almost no gradient":"",A.d(z)<.05?"warn":""],["Max derivative",act==="sigmoid"?"0.25":act==="tanh"?"1 (at 0)":"1"]])+
  plot([{pts:zs.map(x=>[x,A.g(x)]),cls:"a",label:A.label},{pts:zs.map(x=>[x,A.d(x)]),cls:"b",dash:true,label:"derivative"},{pts:[[z,A.g(z)]],cls:"a",dots:true,line:false,r:5}],{x:[-5,5],xl:"z"})+
  "<p><b>XOR network</b>: y = ReLU(x₁+x₂) − 2·ReLU(x₁+x₂+b₂)</p>"+table(["input","h₁","h₂","y","target",""],rows)+
  note(solved?"All four XOR cases are correct.":"The network no longer solves XOR. Try returning b₂ to −1.",solved?"good":"warn");
},
presets:[["XOR solved (b₂ = −1)",{b2:-1}],["Break it (b₂ = 0)",{b2:0}],["Dead ReLU (z = −2)",{act:"relu",z:-2}],["Saturated sigmoid",{act:"sigmoid",z:5}]],
try:["For sigmoid, find where the derivative is largest. What happens to it at z = ±5?","Set ReLU with z = −2. What gradient flows back? What could cause a \"dead\" unit?","Change b₂ to −0.5 or 0. Which XOR case breaks, and why?"]},
code:{title:"XOR with and without nonlinearity",src:String.raw`import numpy as np

X = np.array([[0, 0], [0, 1], [1, 0], [1, 1]])
relu = lambda z: np.maximum(0, z)

W1 = np.array([[1, 1], [1, 1]]); b1 = np.array([0, -1])
w2 = np.array([1, -2])

H = relu(X @ W1.T + b1)
print(H @ w2)                      # [0 1 1 0]  XOR

H_linear = X @ W1.T + b1           # remove the ReLU
print(H_linear @ w2)               # [2 1 1 0]  fails: linear

# Vanishing gradient: product of 10 sigmoid derivatives at best
print(0.25 ** 10)                  # ~9.5e-07`},
insight:"Modern large language models mostly use smooth ReLU variants such as GELU or SwiGLU in their feed-forward blocks. These are a large share of a transformer's parameters. Activation choice looks like a small detail but has measurable effects on training stability and final quality at scale.",
pitfalls:["Stacking linear layers without activations and expecting extra expressiveness.","Using sigmoid in deep hidden layers, which causes vanishing gradients.","Large learning rates that push ReLU units into permanently negative inputs, creating dead neurons."],
terms:[["Activation function","The nonlinear function applied to a neuron's pre-activation."],["ReLU","max(0, z), the rectified linear unit."],["Vanishing gradient","Gradients shrinking toward zero through many layers."],["XOR","The exclusive-or problem, which is not linearly separable."]],
quiz:[
{q:"What does ReLU applied element-wise to [−3, 0, 4] give?",o:["[0, 0, 4]","[3, 0, 4]","[−3, 0, 4]","[0, 1, 1]"],a:0,why:"max(0, z) zeros the negative entries."},
{q:"What is the maximum value of the sigmoid's derivative σ′(z)?",n:.25,tol:.001,why:"σ′(z) = σ(z)(1 − σ(z)) peaks at z = 0, where it equals 0.5·0.5 = 0.25."},
{q:"Five linear layers are stacked with no activation functions. What can the network represent?",o:["Any continuous function","Only linear functions, the same as a single linear layer","Only XOR","Five times more functions than one layer"],a:1,why:"Composing linear maps gives a linear map: W₅…W₁x + b′."},
{q:"In the lesson's XOR network, what is the output for input (1, 1)?",n:0,why:"h₁ = 2, h₂ = 1, so y = 2 − 2·1 = 0."},
{q:"What is a \"dead\" ReLU unit?",o:["A unit whose input is negative for all examples, so it outputs zero and receives zero gradient","A unit with weight exactly 1","A unit that outputs only positive values","A unit that has been pruned"],a:0,why:"With z ≤ 0 everywhere, both the output and the gradient are zero, so the unit stops learning."}
]},
{
body:"Backpropagation is the chain rule applied systematically to a computational graph. Compute every gradient of a small network by hand and see why it costs about the same as one forward pass.",
goals:["Represent a network as a computational graph of simple operations","Propagate gradients backward with local derivatives, including through ReLU","Explain why forward activations are cached and why gradients add at branches"],
theory:`
<h3>Computational graphs</h3>
<p>Any network can be broken into elementary operations (multiply, add, ReLU, square), each a node in a graph. The <b>forward pass</b> computes the values node by node and <b>stores</b> them. The <b>backward pass</b> walks the graph in reverse, computing the gradient of the loss with respect to every intermediate value.</p>
<h3>Local derivatives and the chain rule</h3>
<p>Each node only needs its own local derivative. Upstream gradient times local derivative gives the downstream gradient:</p>
<div class="eq">∂L/∂input = ∂L/∂output × ∂output/∂input</div>
<ul><li><b>Multiply</b> y = w·h: ∂y/∂w = h and ∂y/∂h = w. Each input's gradient is scaled by the <i>other</i> input's value, which is why forward values must be cached.</li>
<li><b>Add</b>: passes the gradient through unchanged to both inputs.</li>
<li><b>ReLU</b>: passes the gradient if its input was positive and blocks it (×0) otherwise.</li>
<li><b>Square</b> L = (y − t)²: ∂L/∂y = 2(y − t).</li></ul>
<h3>A two-layer example</h3>
<div class="eq">z = w₁x → h = ReLU(z) → y = w₂h → L = (y − t)²</div>
<div class="eq">∂L/∂w₂ = 2(y − t)·h &nbsp;&nbsp;&nbsp; ∂L/∂w₁ = 2(y − t)·w₂·𝟙[z &gt; 0]·x</div>
<h3>Branches add</h3>
<p>If a value feeds several downstream nodes, its gradient is the <b>sum</b> of the gradients arriving from each path (the multivariable chain rule). Residual connections exploit this: the skip path adds a gradient of 1, giving deep networks a gradient highway.</p>
<h3>Why it is efficient</h3>
<p>Reverse-mode differentiation computes the gradient of one scalar loss with respect to <b>all</b> parameters in roughly two to three times the cost of the forward pass, whether there are ten parameters or ten billion. This efficiency is what makes training large networks feasible. Frameworks (PyTorch autograd, JAX) build the graph as you compute and run this backward pass automatically when you call <code>loss.backward()</code>.</p>`,
example:{title:"Backpropagation by hand",setup:"x = 2, w₁ = 0.5, w₂ = 3, target t = 1.",
steps:["<b>Forward:</b> z = 0.5·2 = 1, h = ReLU(1) = 1, y = 3·1 = 3, L = (3 − 1)² = <b>4</b>.","∂L/∂y = 2(y − t) = <b>4</b>.","∂L/∂w₂ = ∂L/∂y · h = 4·1 = <b>4</b>, and ∂L/∂h = ∂L/∂y · w₂ = 4·3 = 12.","Through ReLU (z = 1 > 0, so it passes): ∂L/∂z = 12. Then ∂L/∂w₁ = ∂L/∂z · x = 12·2 = <b>24</b>.","Update with η = 0.01: w₁ → 0.26 and w₂ → 2.96. Recompute: y = 2.96·ReLU(0.52) ≈ 1.539, so L ≈ <b>0.29</b>, down from 4."],
result:"Backpropagation needs only the cached forward values and one local derivative per node. Each parameter's gradient is the product of local derivatives along its path to the loss."},
lab:{title:"Computational graph explorer",ask:"How does the error at the output reach a weight two layers back?",intro:"A two-weight network z = w₁x, h = ReLU(z), y = w₂h, L = (y − t)². Adjust the values and watch every forward value and gradient update.",
inputs:[{id:"x",label:"Input x",min:-3,max:3,step:.25,value:2},{id:"w1",label:"w₁",min:-2,max:2,step:.05,value:.5},{id:"w2",label:"w₂",min:-4,max:4,step:.25,value:3},{id:"t",label:"Target t",min:-3,max:5,step:.25,value:1},{id:"eta",label:"Learning rate η",min:0,max:.1,step:.005,value:.01},{id:"ph",label:"Pass step (forward 1–4, backward 5–8)",min:0,max:8,value:8,play:true}],
run:({x,w1,w2,t,eta,ph})=>{
  const z=w1*x,h=Math.max(0,z),y=w2*h,L=(y-t)**2,dy=2*(y-t),dw2=dy*h,dh=dy*w2,dz=z>0?dh:0,dw1=dz*x;
  const n1=w1-eta*dw1,n2=w2-eta*dw2,nL=(n2*Math.max(0,n1*x)-t)**2;
  const w=W(),gap=w<480?6:14,bw=(w-4*gap)/5,bh=58,top=8,mid=top+bh+30,cx=i=>i*(bw+gap);
  const fw={z:1,h:2,y:3,L:4},bk={L:5,y:5,w2:6,h:6,z:7,w1:8};
  const nodes=[["x",0,mid,"input",x,null],["w₁",0,top,"weight",w1,["w1",dw1]],["z = w₁x",1,mid,"z",z,["z",dz]],["h = ReLU",2,mid,"h",h,["h",dh]],["w₂",3,top,"weight",w2,["w2",dw2]],["y = w₂h",3,mid,"y",y,["y",dy]],["t",4,top,"target",t,null],["L = (y−t)²",4,mid,"L",L,["L",1]]];
  let g="";
  const edge=(a,b,cls)=>{const [ax,ay,bx,by]=a;g+=V.arrow(ax,ay,bx,by,cls);};
  const R=(i,y)=>[cx(i)+bw,y+bh/2],Lf=(i,y)=>[cx(i),y+bh/2],B=(i,y)=>[cx(i)+bw/2,y+bh],T=(i,y)=>[cx(i)+bw/2,y];
  const fwd=k=>ph>=k,bwd=k=>ph>=k;
  edge([...R(0,mid),...Lf(1,mid)],fwd(1)?"a":"off");edge([...B(0,top),...T(1,mid)].map((v,i)=>i===2?cx(1)+bw*.25:v),fwd(1)?"a":"off");
  edge([...R(1,mid),...Lf(2,mid)],fwd(2)?"a":"off");edge([...R(2,mid),...Lf(3,mid)],fwd(3)?"a":"off");edge([...B(3,top),...T(3,mid)],fwd(3)?"a":"off");
  edge([...R(3,mid),...Lf(4,mid)],fwd(4)?"a":"off");edge([...B(4,top),...T(4,mid)],fwd(4)?"a":"off");
  // backward arrows drawn under the main row
  const back=(i,j,k)=>{if(!bwd(k))return;const y0=mid+bh+12;g+=V.arrow(cx(i)+bw*.5,y0,cx(j)+bw*.5,y0,"b");};
  back(4,3,5);back(3,2,6);back(2,1,7);
  for(const [lab,i,y,key,val,grad] of nodes){
    const known=key==="input"||key==="weight"||key==="target"||fwd(fw[key]),gk=grad&&bwd(bk[grad[0]]);
    const hot=(fw[key]===ph)||(grad&&bk[grad[0]]===ph);
    g+=V.rect(cx(i),y,bw,bh,"node "+(hot?"hl":gk?"b":known?"a":"off"),8)+V.t(cx(i)+bw/2,y+16,lab,"node-label")+
      V.t(cx(i)+bw/2,y+33,known?f(val,2):"?","a-text")+(grad?V.t(cx(i)+bw/2,y+49,gk?"∂ "+f(grad[1],2):"","b-text"):"");
  }
  const steps=["Inputs and weights are set. Press ▶ Play to run the forward pass.",`Forward: z = w₁ · x = ${f(w1,2)} × ${f(x,2)} = <b>${f(z,3)}</b>.`,`Forward: h = ReLU(z) = <b>${f(h,3)}</b>${z<=0?" (blocked: z ≤ 0)":""}.`,`Forward: y = w₂ · h = ${f(w2,2)} × ${f(h,2)} = <b>${f(y,3)}</b>.`,`Forward: L = (y − t)² = (${f(y,2)} − ${f(t,2)})² = <b>${f(L,3)}</b>.`,
    `Backward: ∂L/∂y = 2(y − t) = <b>${f(dy,3)}</b>.`,`Backward: ∂L/∂w₂ = ∂L/∂y · h = <b>${f(dw2,3)}</b>, and ∂L/∂h = ∂L/∂y · w₂ = ${f(dh,3)}.`,`Backward: ∂L/∂z = ∂L/∂h · ReLU′(z) = ${f(dh,2)} × ${z>0?1:0} = <b>${f(dz,3)}</b>.`,`Backward: ∂L/∂w₁ = ∂L/∂z · x = ${f(dz,2)} × ${f(x,2)} = <b>${f(dw1,3)}</b>. Both weights now step against their gradients.`];
  const viz=`<p class="viz-read">${steps[ph]}</p>`+V.svg(w,mid+bh+26,g,"Computational graph with forward values and gradients",'<span class="a-text">blue</span> = forward value · <span class="b-text">orange ∂</span> = gradient of L');
  return viz+table(["Node","Forward value","Gradient ∂L/∂node","Local rule"],[["z = w₁·x",f(z,4),f(dz,4),"× x for w₁"],["h = ReLU(z)",f(h,4),f(dh,4),z>0?"passes (z > 0)":"blocked (z ≤ 0)"],["y = w₂·h",f(y,4),f(dy,4),"2(y − t)"],["L = (y − t)²",f(L,4),"1","start of backward pass"]])+
  stats([["∂L/∂w₁",f(dw1,4)],["∂L/∂w₂",f(dw2,4)],["Loss before",f(L,4)],["Loss after one step",f(nL,4),"",nL<L?"good":nL>L?"bad":""]])+
  note(z<=0?"ReLU is inactive, so no gradient reaches w₁. The first weight cannot learn from this example.":nL>L?"The step increased the loss. The learning rate is too large for this curvature.":"Both weights move against their gradients and the loss falls.",z<=0||nL>L?"warn":"good");
},
presets:[["Worked example",{x:2,w1:.5,w2:3,t:1,eta:.01,ph:8},"example"],["Dead ReLU",{w1:-.5,ph:8}],["Too-large step",{eta:.1,ph:8}]],
try:["Recreate the worked example (x = 2, w₁ = 0.5, w₂ = 3, t = 1). Do you get gradients 24 and 4?","Make w₁ negative. What happens to ∂L/∂w₁, and why?","Increase η until the loss goes up after one step."]},
code:{title:"Manual gradients checked against PyTorch autograd",src:String.raw`# Manual backpropagation
x, w1, w2, t = 2.0, 0.5, 3.0, 1.0
z = w1 * x; h = max(0.0, z); y = w2 * h; L = (y - t) ** 2
dy = 2 * (y - t)
dw2 = dy * h
dh = dy * w2
dz = dh * (1.0 if z > 0 else 0.0)
dw1 = dz * x
print(L, dw1, dw2)                      # 4.0 24.0 4.0

# The same with autograd
import torch
w1_t = torch.tensor(0.5, requires_grad=True)
w2_t = torch.tensor(3.0, requires_grad=True)
loss = (w2_t * torch.relu(w1_t * 2.0) - 1.0) ** 2
loss.backward()
print(w1_t.grad.item(), w2_t.grad.item())  # 24.0 4.0`},
insight:"Most real-world training bugs show up in the gradients: exploding norms, NaNs, or layers whose gradients are always zero. Practitioners routinely log gradient norms per layer and use gradient clipping (capping the global norm) to keep training stable. That is especially standard when training transformers.",
pitfalls:["Forgetting that ReLU blocks gradients for non-positive inputs.","Overwriting forward activations that the backward pass needs, for example with in-place operations.","Forgetting to zero gradients between steps in frameworks that accumulate them."],
terms:[["Computational graph","A network expressed as elementary operations with data dependencies."],["Backpropagation","Reverse-mode application of the chain rule to compute all gradients."],["Local derivative","A node's derivative of its output with respect to its input."],["Autograd","Automatic differentiation built into deep-learning frameworks."]],
quiz:[
{q:"y = 3x and loss = y². What is the derivative of the loss with respect to x at x = 1?",n:18,why:"dL/dy = 2y = 6 and dy/dx = 3, so 6·3 = 18."},
{q:"L = (wx − t)² with w = 2, x = 3, t = 4. What is ∂L/∂w?",n:12,why:"The residual is 6 − 4 = 2. ∂L/∂w = 2·2·x = 2·2·3 = 12."},
{q:"Why does backpropagation need the activations stored during the forward pass?",o:["Local derivatives such as ∂(w·h)/∂w = h depend on forward values","To print them for debugging","They are needed to compute the loss again","They are not needed"],a:0,why:"The gradient for a multiplication is the other operand's value from the forward pass."},
{q:"In the lesson's example, ∂L/∂y = 4, w₂ = 3, the ReLU is active and x = 2. What is ∂L/∂w₁?",n:24,why:"4 × 3 × 1 × 2 = 24."},
{q:"A variable feeds two branches of the graph. How do you combine the gradients that arrive from them?",o:["Add them","Multiply them","Keep only the larger","Average them"],a:0,why:"By the multivariable chain rule, contributions from every path are summed."}
]}
]};
})();
