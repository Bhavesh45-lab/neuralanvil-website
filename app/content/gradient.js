// Module 5 · Calculus and optimisation — loss functions, derivatives and gradient descent.
(()=>{
const {f,stats,plot,note,table,mean}=LabKit;
const range=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
const fns={
  sq:{label:"L(w) = w²",L:w=>w*w,d:w=>2*w,x:[-4,4]},
  shift:{label:"L(w) = (w − 3)²",L:w=>(w-3)**2,d:w=>2*(w-3),x:[-2,8]},
  cubic:{label:"L(w) = w³ − 3w",L:w=>w**3-3*w,d:w=>3*w*w-3,x:[-2.5,2.5]},
  sin:{label:"L(w) = sin(w)",L:Math.sin,d:Math.cos,x:[-4,4]}
};

(globalThis.COURSE_CONTENT??={}).gradient={
overview:"Training a model means minimising a loss function, and every modern optimiser follows the gradient downhill. This module connects loss functions, derivatives and the gradient-descent update, so that learning rates, divergence and convergence stop being mysterious.",
outcomes:["Compare squared, absolute and Huber losses, and know which constant each one is minimised by","Compute derivatives with the power and chain rules and verify them numerically","Run gradient descent by hand, diagnose learning-rate problems and explain momentum and mini-batches"],
rubric:[["Trace","Shows four update steps from w = 4 with the gradient and new value at each step."],["Comparison","Compares two learning rates, including the losses after each step."],["Diagnosis","Identifies convergence, oscillation or divergence and explains it with the factor (1 − 2η)."],["Verification","Checks one gradient with a central finite difference."]],
lessons:[
{
body:"A loss function turns \"how wrong is the model?\" into a single number to minimise. Compare squared, absolute and Huber losses, and see why each prefers a different answer.",
goals:["Compute MSE and MAE for a set of predictions","Show that a constant prediction minimising MSE is the mean, and for MAE it is the median","Choose a loss that matches the cost of errors and the presence of outliers"],
theory:`
<h3>From errors to a single objective</h3>
<p>Given predictions <i>ŷᵢ</i> and targets <i>yᵢ</i>, a <b>loss function</b> aggregates the errors into one number that the training algorithm minimises. The choice of loss encodes what "good" means.</p>
<div class="eq">MSE = (1/n) Σ (yᵢ − ŷᵢ)² &nbsp;&nbsp;&nbsp;&nbsp; MAE = (1/n) Σ |yᵢ − ŷᵢ|</div>
<h3>Squared error punishes large misses</h3>
<p>Squaring makes the penalty grow quadratically: a miss of 4 costs 16, four times the cost of a miss of 2. MSE is smooth and differentiable everywhere, which makes optimisation easy, but a few outliers can dominate it.</p>
<h3>Which constant does each loss prefer?</h3>
<p>Suppose the model can only predict one constant <i>c</i>. Setting the derivative of MSE to zero gives:</p>
<div class="eq">d/dc (1/n) Σ (yᵢ − c)² = −(2/n) Σ (yᵢ − c) = 0 &nbsp;⇒&nbsp; c = ȳ (the mean)</div>
<p>For MAE, the derivative of |yᵢ − c| is −sign(yᵢ − c), so the optimum is where as many points lie above <i>c</i> as below it: the <b>median</b>. This is why MAE is <b>robust</b> to outliers. Moving the largest value from 10 to 1,000 changes the mean enormously but leaves the median untouched.</p>
<h3>Huber loss: the best of both</h3>
<p>Huber loss is quadratic for small errors and linear beyond a threshold δ:</p>
<div class="eq">H<sub>δ</sub>(e) = ½e² if |e| ≤ δ, &nbsp;&nbsp; δ(|e| − ½δ) otherwise</div>
<p>It is smooth near zero (good for optimisation) and robust to outliers (each one contributes only linearly). It is widely used in regression and in reinforcement learning.</p>
<h3>Losses for classification</h3>
<p>For probabilities, the standard loss is <b>cross-entropy</b>: −log <i>p</i>(correct class). It is 0 for a confident correct prediction and grows without bound as the probability assigned to the truth falls toward 0. You will meet it again in neural networks and language models.</p>`,
example:{title:"Mean versus median",setup:"Targets y = [1, 2, 3, 10]. One of them, 10, is an outlier.",
steps:["Mean = 16/4 = <b>4</b>. Median = (2 + 3)/2 = <b>2.5</b>.","MSE of predicting 4: (9 + 4 + 1 + 36)/4 = <b>12.5</b>. MSE of predicting 2.5: (2.25 + 0.25 + 0.25 + 56.25)/4 = 14.75. The mean wins on MSE.","MAE of predicting 4: (3 + 2 + 1 + 6)/4 = 3. MAE of predicting 2.5: (1.5 + 0.5 + 0.5 + 7.5)/4 = <b>2.5</b>. The median wins on MAE.","Errors for a model with ŷ = [3, 5, 9] and y = [2, 5, 6]: [1, 0, 3]. MSE = 10/3 ≈ 3.33 and MAE = 4/3 ≈ 1.33.","Doubling a miss from 2 to 4 multiplies its squared error by <b>4</b> but its absolute error only by 2."],
result:"Choosing a loss is choosing a statistic. MSE targets the mean and MAE the median. Pick the one whose behaviour matches the real cost of errors."},
lab:{title:"Loss landscape of a constant prediction",ask:"If you must predict one number for every case, which number is best?",intro:"Data y = [1, 2, 3, 10]. Slide the constant prediction c and watch where each loss reaches its minimum.",
inputs:[{id:"c",label:"Prediction c",min:-2,max:12,step:.1,value:6},{id:"delta",label:"Huber threshold δ",min:.5,max:6,step:.5,value:1.5},{id:"out",label:"Outlier value",min:3,max:30,value:10}],
run:({c,delta,out})=>{
  const y=[1,2,3,out],mse=k=>mean(y.map(v=>(v-k)**2)),mae=k=>mean(y.map(v=>Math.abs(v-k)));
  const hub=k=>mean(y.map(v=>{const e=Math.abs(v-k);return e<=delta?.5*e*e:delta*(e-.5*delta);}));
  const cs=range(-2,12,140),best=g=>cs.reduce((a,b)=>g(b)<g(a)?b:a);
  const m=mean(y),med=2.5;
  const res=y.map((v,i)=>[i+1,v]),top=Math.max(12,out+1);
  return `<p class="viz-read">Predict c = ${f(c,1)} for every case. The dashed lines are the errors: |e| sums to ${f(y.reduce((a,v)=>a+Math.abs(v-c),0),1)} (MAE ${f(mae(c),2)}), e² sums to ${f(y.reduce((a,v)=>a+(v-c)**2,0),1)} (MSE ${f(mse(c),2)}). The outlier's squared error is <b>${f(Math.max(...y.map(v=>(v-c)**2))/Math.max(1e-9,y.reduce((a,v)=>a+(v-c)**2,0))*100,0)}%</b> of the total.</p>`+
  plot([{pts:res,cls:"a",dots:true,line:false,r:6,label:"data y"},{pts:[[.5,c],[4.5,c]],cls:"hl",label:"prediction c"}],{x:[.5,4.5],xticks:[1,2,3,4],xfmt:v=>"y"+"₀₁₂₃₄"[v]+" = "+y[v-1],y:[Math.min(-2,c-1),top],segs:res.map(([x,v])=>[x,v,c,"b"]),tags:res.map(([x,v])=>({x,y:Math.max(v,c),label:"e² = "+f((v-c)**2,1),cls:"b"})),xl:"Case · dashed line = error",label:"Data, constant prediction and residuals"})+
  stats([["MSE(c)",f(mse(c),2),"minimised at the mean "+f(m,2)],["MAE(c)",f(mae(c),2),"minimised at the median "+f(med,2)],["Huber(c)",f(hub(c),2),"minimised near "+f(best(hub),1)]])+
  plot([{pts:cs.map(k=>[k,mse(k)]),cls:"a",label:"MSE"}],{vlines:[{x:c,label:"c",cls:"hl"},{x:m,cls:"b",label:"mean"}],xl:"Prediction c"})+
  plot([{pts:cs.map(k=>[k,mae(k)]),cls:"b",label:"MAE"},{pts:cs.map(k=>[k,hub(k)]),cls:"c",label:"Huber"}],{vlines:[{x:c,label:"c"}],xl:"Prediction c"})+
  note("Raise the outlier. The MSE minimum (the mean) chases it, while the MAE minimum stays between 2 and 3.");
},
presets:[["Predict the mean",{c:4,out:10}],["Predict the median",{c:2.5,out:10}],["Extreme outlier",{c:6,out:30}]],
try:["Raise the outlier from 10 to 30. How far does the mean move? And the median?","Why is the MAE curve flat between 2 and 3?","Increase δ. When does Huber behave like MSE, and when like MAE?"]},
code:{title:"Losses in NumPy",src:String.raw`import numpy as np

def mse(y, yhat): return np.mean((y - yhat) ** 2)
def mae(y, yhat): return np.mean(np.abs(y - yhat))
def huber(y, yhat, delta=1.5):
    e = np.abs(y - yhat)
    return np.mean(np.where(e <= delta, 0.5 * e**2, delta * (e - 0.5 * delta)))

y = np.array([1, 2, 3, 10])
for c in [np.mean(y), np.median(y)]:
    print(f"c={c:4.1f}  MSE={mse(y, c):6.2f}  MAE={mae(y, c):4.2f}")
# c= 4.0  MSE= 12.50  MAE=3.00
# c= 2.5  MSE= 14.75  MAE=2.50

def cross_entropy(p_correct):
    return -np.log(p_correct)
print(cross_entropy(0.9), cross_entropy(0.1))   # 0.105 2.303`},
insight:"Choosing the loss is a business decision disguised as a technical one. Retail demand teams often train on quantile (pinball) loss to forecast a chosen percentile directly, linking the model to the newsvendor critical ratio from Module 1. Fraud teams weight losses by transaction value. The loss should reflect what an error actually costs.",
pitfalls:["Using MSE on data with heavy outliers, so a few points dominate training.","Reporting a model trained on MSE using only MAE, or the reverse, without saying so.","Forgetting that a loss value is unit-dependent: MSE is in squared units."],
terms:[["Loss function","A function that scores how wrong predictions are, which training minimises."],["MSE","Mean squared error, minimised by the mean."],["MAE","Mean absolute error, minimised by the median, and robust."],["Huber loss","Quadratic near zero, linear for large errors."]],
quiz:[
{q:"Errors are [2, −2, 4]. What is the MSE?",n:8,why:"(4 + 4 + 16)/3 = 24/3 = 8."},
{q:"Under squared error, doubling the size of a miss multiplies its loss by what factor?",n:4,why:"(2e)² = 4e²."},
{q:"If a model must predict a single constant, which constant minimises MSE?",o:["The mean","The median","The mode","Zero"],a:0,why:"Setting the derivative −(2/n)Σ(yᵢ − c) to zero gives c = mean."},
{q:"Which constant minimises MAE for y = [1, 2, 3, 10]? (Any value in the minimising range is accepted.)",n:2.5,tol:.5,why:"Any c between the two middle values, 2 and 3, minimises MAE. The median 2.5 is the conventional choice."},
{q:"How does Huber loss behave?",o:["Quadratic for small errors and linear for large errors","Linear for small errors and quadratic for large errors","Always zero within δ","Identical to cross-entropy"],a:0,why:"That combination gives smooth optimisation near the optimum and robustness to outliers."}
]},
{
body:"A derivative is the slope of a function at a point: the local rate of change. Learn the power and chain rules, partial derivatives, gradients and numerical checks.",
goals:["Interpret a derivative as the slope of the tangent line and the sign as uphill or downhill","Apply the power and chain rules, including partial derivatives for several parameters","Verify an analytic gradient with a central finite difference"],
theory:`
<h3>Slope at a point</h3>
<p>The derivative of <i>L</i> at <i>w</i> is the limit of rise over run as the run shrinks to zero:</p>
<div class="eq">L′(w) = lim<sub>h→0</sub> [ L(w + h) − L(w) ] / h</div>
<p>Its <b>sign</b> says which way is uphill. If L′(w) &gt; 0, increasing <i>w</i> increases the loss, so we should decrease <i>w</i>. Its <b>magnitude</b> says how steep the slope is. At a minimum of a smooth function, L′(w) = 0.</p>
<h3>Rules you will use constantly</h3>
<ul><li><b>Power rule:</b> d/dw wⁿ = n·wⁿ⁻¹. So d/dw w² = 2w.</li>
<li><b>Sum and constant rules:</b> d/dw (3w² + 2w) = 6w + 2.</li>
<li><b>Chain rule:</b> if L = g(h(w)), then L′(w) = g′(h(w)) · h′(w). Differentiate the outer function, then multiply by the derivative of the inner one.</li></ul>
<div class="eq">d/dw (2w + 1)² = 2(2w + 1) · 2</div>
<h3>Several parameters: the gradient</h3>
<p>Models have many parameters. A <b>partial derivative</b> ∂L/∂w treats every other parameter as a constant. Collecting all partials gives the <b>gradient</b> vector:</p>
<div class="eq">∇L = [ ∂L/∂w₁, ∂L/∂w₂, …, ∂L/∂wₙ ]</div>
<p>The gradient points in the direction of <b>steepest increase</b>. Its negative points in the direction of steepest decrease, which is the direction gradient descent moves.</p>
<p>For a single linear prediction with squared error, L(w, b) = (wx + b − y)², the chain rule gives, with residual r = wx + b − y:</p>
<div class="eq">∂L/∂w = 2r·x &nbsp;&nbsp;&nbsp;&nbsp; ∂L/∂b = 2r</div>
<h3>Check your maths numerically</h3>
<p>The <b>central difference</b> [L(w + h) − L(w − h)] / 2h approximates L′(w) with error proportional to h², far better than the one-sided version (error ∝ h). Gradient checking with central differences is a standard way to debug hand-written backpropagation.</p>`,
example:{title:"Derivatives by rule and by number",setup:"L(w) = (w − 3)², evaluated at w = 1.",
steps:["Chain rule: L′(w) = 2(w − 3) · 1, so L′(1) = <b>−4</b>. The slope is negative, so the loss decreases as w increases toward 3.","Central difference with h = 0.01: [L(1.01) − L(0.99)] / 0.02 = (3.9601 − 4.0401)/0.02 = <b>−4.000</b> ✓.","Two parameters: L(w, b) = (wx + b − y)² with x = 2, y = 7, w = 1, b = 0.","Residual r = 1·2 + 0 − 7 = −5. So ∂L/∂w = 2(−5)(2) = <b>−20</b> and ∂L/∂b = 2(−5) = <b>−10</b>.","Both partials are negative, so increasing w and b reduces the loss. w gets the larger push because its input x = 2 amplifies it."],
result:"The gradient tells each parameter which way to move and how strongly. A numerical check costs two extra function evaluations and catches most derivative bugs."},
lab:{title:"Tangent lines and finite differences",ask:"What does the slope at a single point really mean?",intro:"Choose a function and a point. The tangent line has the analytic slope. Compare it with numerical approximations at different step sizes h.",
inputs:[{id:"fn",label:"Function",options:Object.entries(fns).map(([k,v])=>[k,v.label]),value:"shift"},{id:"w",label:"Point w",min:-2.5,max:2.5,step:.1,value:1},{id:"h",label:"Step size h",options:[[1,"1"],[.1,"0.1"],[.01,"0.01"],[.001,"0.001"]],value:.1}],
run:({fn,w,h})=>{
  const F=fns[fn],L=F.L,d=F.d(w),fwd=(L(w+h)-L(w))/h,cen=(L(w+h)-L(w-h))/(2*h);
  const xs=range(F.x[0],F.x[1],120),ys=xs.map(L),y0=Math.min(...ys),y1=Math.max(...ys);
  const t=[[w-1,L(w)-d],[w+1,L(w)+d]];
  const sec=fwd,ext=[w-1.6,w+h+1.6];
  const viz=`<p class="viz-read">The secant through w and w + h rises ${f(L(w+h)-L(w),3)} over a run of ${f(h,3)}, a slope of <b>${f(sec,3)}</b>. Shrink h and it turns into the tangent, slope ${f(d,3)}.</p>`+
  plot([{pts:xs.map(x=>[x,L(x)]),cls:"a",label:F.label},{pts:t,cls:"b",label:"tangent (slope "+f(d,2)+")"},{pts:ext.map(x=>[x,L(w)+sec*(x-w)]),cls:"hl",dash:true,label:"secant (slope "+f(sec,2)+")"},{pts:[[w,L(w)],[w+h,L(w+h)]],cls:"hl",dots:true,line:false,r:5}],{x:F.x,y:[y0-(y1-y0)*.05,y1],segs:[[w+h,L(w),L(w+h),"hl"]],xl:"w · orange dots are w and w + h",label:"Curve with tangent and secant"});
  return viz+stats([["L(w)",f(L(w),4)],["Analytic L′(w)",f(d,4),d>0?"uphill to the right":d<0?"downhill to the right":"flat: stationary point"],["Forward diff",f(fwd,4),"error "+f(Math.abs(fwd-d),4)],["Central diff",f(cen,4),"error "+f(Math.abs(cen-d),6),"good"]])+
  note("Shrink h by 10×. The forward-difference error falls about 10× (∝ h), while the central-difference error falls about 100× (∝ h²).");
},
presets:[["Wide secant, h = 1",{h:1}],["h = 0.01",{h:.01}],["Minimum of (w − 3)²",{fn:"shift",w:2.5,h:.1}],["Stationary point of w³ − 3w",{fn:"cubic",w:1,h:.1}]],
try:["For (w − 3)², find the point where the slope is zero. What does that point mean?","For w³ − 3w, find both stationary points. Is each a minimum or a maximum?","Compare forward and central errors at h = 1 and h = 0.1."]},
code:{title:"Analytic and numerical gradients",src:String.raw`def L(w, b, x=2.0, y=7.0):
    return (w * x + b - y) ** 2

def grad(w, b, x=2.0, y=7.0):
    r = w * x + b - y                  # residual
    return 2 * r * x, 2 * r            # dL/dw, dL/db

def numerical_grad(w, b, h=1e-5):
    dw = (L(w + h, b) - L(w - h, b)) / (2 * h)
    db = (L(w, b + h) - L(w, b - h)) / (2 * h)
    return dw, db

print(grad(1.0, 0.0))            # (-20.0, -10.0)
print(numerical_grad(1.0, 0.0))  # (-20.000..., -10.000...)`},
insight:"Deep learning frameworks such as PyTorch and JAX compute gradients automatically (autodiff), so you rarely differentiate by hand in production. Engineers still use these rules to sanity-check gradient magnitudes, design custom losses and debug the \"my loss is NaN\" moments that every practitioner meets.",
pitfalls:["Forgetting the inner derivative in the chain rule, such as the ·2 in d/dw (2w + 1)².","Confusing the gradient direction (uphill) with the update direction (downhill).","Using a tiny h such as 1e-12 in finite differences, where floating-point rounding dominates."],
terms:[["Derivative","The instantaneous rate of change, the slope of the tangent line."],["Chain rule","(g∘h)′ = g′(h(w)) · h′(w)."],["Gradient","The vector of partial derivatives, pointing toward steepest ascent."],["Central difference","[L(w+h) − L(w−h)]/2h, a numerical derivative with O(h²) error."]],
quiz:[
{q:"What is the slope of L(w) = w² at w = −2?",n:-4,why:"L′(w) = 2w = −4."},
{q:"What is the derivative of 3w² + 2w at w = 1?",n:8,why:"6w + 2 = 8."},
{q:"L = (2w + 1)². What is dL/dw at w = 1?",n:12,why:"Chain rule: 2(2w + 1)·2 = 2·3·2 = 12."},
{q:"In which direction does the gradient vector point?",o:["The direction of steepest increase of the loss","The direction of steepest decrease","Toward the origin","Toward the global minimum"],a:0,why:"The gradient points uphill. Gradient descent steps in the opposite direction."},
{q:"L(w, b) = (wx + b − y)² with x = 2, y = 7, w = 1, b = 0. What is ∂L/∂w?",n:-20,why:"r = 2 − 7 = −5, and ∂L/∂w = 2·r·x = 2·(−5)·2 = −20."}
]},
{
body:"Gradient descent repeatedly steps downhill: w ← w − η∇L. See how the learning rate decides between slow convergence, oscillation and divergence, and how momentum and mini-batches help.",
goals:["Apply the gradient-descent update by hand for several steps","Derive the convergence condition for a quadratic and diagnose learning-rate problems","Explain stochastic mini-batch gradients, momentum and adaptive optimisers at a high level"],
theory:`
<h3>The update rule</h3>
<p>Starting from an initial guess, gradient descent repeats one step:</p>
<div class="eq">w<sub>t+1</sub> = w<sub>t</sub> − η · ∇L(w<sub>t</sub>)</div>
<p>The <b>learning rate</b> η controls the step size. Too small and training crawls. Too large and each step overshoots the minimum.</p>
<h3>An exact analysis</h3>
<p>For L(w) = w², the gradient is 2w, so the update becomes:</p>
<div class="eq">w<sub>t+1</sub> = w<sub>t</sub> − η·2w<sub>t</sub> = (1 − 2η) · w<sub>t</sub> &nbsp;⇒&nbsp; w<sub>t</sub> = (1 − 2η)ᵗ · w₀</div>
<table><thead><tr><th>Learning rate</th><th>Factor 1 − 2η</th><th>Behaviour</th></tr></thead><tbody>
<tr><td>0 &lt; η &lt; 0.5</td><td>between 0 and 1</td><td>Smooth convergence from one side</td></tr>
<tr><td>η = 0.5</td><td>0</td><td>Lands on the minimum in one step</td></tr>
<tr><td>0.5 &lt; η &lt; 1</td><td>between −1 and 0</td><td>Oscillates across the minimum but converges</td></tr>
<tr><td>η &gt; 1</td><td>below −1</td><td>Diverges: each step overshoots further</td></tr></tbody></table>
<p>Real loss surfaces are not perfect bowls, but the lesson generalises: the safe learning rate depends on the <b>curvature</b> of the loss. Steeper valleys need smaller steps.</p>
<h3>Stochastic and mini-batch gradients</h3>
<p>The true gradient averages over every training example, which is expensive for millions of examples. <b>Stochastic gradient descent</b> (SGD) estimates it from a random <b>mini-batch</b> of, say, 32–1024 examples. The estimate is noisy but unbiased, and cheap enough to take many more steps. The noise can even help escape poor regions.</p>
<h3>Momentum and adaptive methods</h3>
<p><b>Momentum</b> keeps a running velocity, v ← βv + ∇L and w ← w − ηv. Consistent directions build up speed, and oscillating components cancel. <b>Adam</b>, the default optimiser for many deep-learning tasks, combines momentum with per-parameter step sizes scaled by recent gradient magnitudes. Learning-rate <b>schedules</b> (warm-up, then decay) are standard when training large models.</p>
<h3>Local minima</h3>
<p>Non-convex losses can have several valleys. Where you end up depends on the starting point and the step size. In very high-dimensional neural networks, saddle points and flat regions are usually a bigger practical issue than bad local minima.</p>`,
example:{title:"Four steps on L(w) = w²",setup:"Start at w₀ = 4 with η = 0.1. Each step multiplies w by 1 − 2(0.1) = 0.8.",
steps:["Gradient at w₀: 2·4 = 8. Step: 4 − 0.1·8 = <b>3.2</b>. Loss falls from 16 to 10.24.","Gradient 6.4: 3.2 − 0.64 = <b>2.56</b>. Loss 6.55.","Gradient 5.12: 2.56 − 0.512 = <b>2.048</b>. Loss 4.19.","Gradient 4.096: 2.048 − 0.4096 = <b>1.6384</b>. Loss 2.68. Each loss is 0.8² = 0.64 times the previous one.","Same start with η = 1.1: the factor is −1.2, giving w = −4.8, 5.76, −6.91, … The steps <b>diverge</b>."],
result:"The learning rate does not just set the speed. It decides whether training works at all. When loss explodes or turns NaN, reduce the learning rate first."},
lab:{title:"Gradient descent simulator",ask:"How big a step can you take downhill before you overshoot?",intro:"Choose a loss surface, learning rate, starting point and momentum. The orange dots trace the optimiser's path.",
inputs:[{id:"fn",label:"Loss surface",options:[["bowl","Convex bowl: w²"],["wavy","Non-convex: w⁴ − 3w² + w"]],value:"bowl"},{id:"eta",label:"Learning rate η",min:.01,max:1.2,step:.01,value:.1},{id:"w0",label:"Start w₀",min:-4,max:4,step:.1,value:2},{id:"steps",label:"Steps taken",min:0,max:40,value:10,play:true},{id:"beta",label:"Momentum β",min:0,max:.95,step:.05,value:0}],
run:({fn,eta,w0,steps,beta})=>{
  const L=fn==="bowl"?w=>w*w:w=>w**4-3*w*w+w,dL=fn==="bowl"?w=>2*w:w=>4*w**3-6*w+1;
  if(fn==="wavy"&&eta>.2)eta=Math.min(eta,.2);
  const path=[w0];let w=w0,v=0;
  for(let i=0;i<steps;i++){v=beta*v+dL(w);w=w-eta*v;if(!Number.isFinite(w)||Math.abs(w)>1e6){path.push(NaN);break;}path.push(w);}
  const ok=path.filter(Number.isFinite),last=ok.at(-1),div=path.some(x=>!Number.isFinite(x))||Math.abs(last)>Math.abs(w0)*1.5;
  const xr=fn==="bowl"?[-Math.max(3,Math.abs(w0)),Math.max(3,Math.abs(w0))]:[-2.2,2.2],xs=range(xr[0],xr[1],120),ys=xs.map(L);
  const factor=1-2*eta,regime=fn!=="bowl"||beta>0?"":factor>0?"smooth convergence":factor===0?"one-step convergence":factor>-1?"oscillating convergence":"divergence";
  const k=ok.length-1,prev=ok[k-1];
  const viz=`<p class="viz-read">${k?`Step ${k}: gradient at w = ${f(prev,3)} is ${f(dL(prev),3)}, so w ← ${f(prev,3)} − ${f(eta,2)} × ${f(dL(prev),3)}${beta?" (plus momentum)":""} = <b>${f(last,3)}</b>.`:"Start at w₀ = "+f(w0,2)+". Press ▶ Play to take one step at a time."}${div?" The steps are growing: the run diverges.":""}</p>`+
  plot([{pts:xs.map(x=>[x,L(x)]),cls:"a",label:fn==="bowl"?"L(w) = w²":"L(w) = w⁴ − 3w² + w"},{pts:ok.map(x=>[x,L(x)]),cls:"b",dots:true,label:"optimiser path"},{pts:[[last,L(last)]],cls:"hl",dots:true,line:false,r:7,label:"current w"}],{x:xr,y:[Math.min(...ys)-.5,Math.max(...ys)],xl:"w",label:"Loss curve with the optimiser path"});
  return viz+stats([["Final w",Number.isFinite(path.at(-1))?f(last,4):"overflow",div?"diverged":""],["Final loss",f(L(last),4),"",div?"bad":"good"],fn==="bowl"&&!beta?["Factor 1 − 2η",f(factor,3),regime,factor<=-1?"bad":factor<0?"warn":"good"]:["Gradient at end",f(dL(last),4)]])+
  table(["step","w","L(w)","gradient"],ok.slice(0,6).map((x,i)=>[i,f(x,4),f(L(x),4),f(dL(x),4)]))+
  (fn==="wavy"?note("On this surface the learning rate is capped at 0.2. Start on each side of zero and see which valley you land in.","warn"):"");
},
presets:[["Worked example",{fn:"bowl",eta:.1,w0:4,steps:4,beta:0},"example"],["Smooth (η 0.1)",{fn:"bowl",eta:.1,steps:10,beta:0}],["Oscillate (η 0.75)",{fn:"bowl",eta:.75,steps:10,beta:0}],["Diverge (η 1.05)",{fn:"bowl",eta:1.05,steps:10,beta:0}],["Momentum 0.8",{fn:"bowl",eta:.05,steps:20,beta:.8}]],
try:["On the bowl, try η = 0.1, 0.5, 0.75 and 1.05. Match each to a row of the table in the theory section.","On the non-convex surface, start at w₀ = 2 and then at w₀ = −2. Do you reach the same minimum?","With η = 0.05 on the bowl, add momentum β = 0.8. How many fewer steps does it take to get close to 0? What happens with β = 0.95?"]},
code:{title:"Gradient descent from scratch",src:String.raw`def gradient_descent(grad, w0, lr, steps, beta=0.0):
    w, v, path = w0, 0.0, [w0]
    for _ in range(steps):
        v = beta * v + grad(w)          # momentum (beta=0 is plain GD)
        w = w - lr * v
        path.append(w)
    return path

grad = lambda w: 2 * w                  # L(w) = w**2
print([round(w, 4) for w in gradient_descent(grad, 4, 0.1, 4)])
# [4, 3.2, 2.56, 2.048, 1.6384]
print([round(w, 2) for w in gradient_descent(grad, 4, 1.1, 4)])
# [4, -4.8, 5.76, -6.91, 8.29]  diverges

# In PyTorch the same loop is three lines:
# opt = torch.optim.SGD(model.parameters(), lr=0.1, momentum=0.9)
# loss.backward(); opt.step(); opt.zero_grad()`},
insight:"Learning-rate tuning is consistently one of the highest-impact hyperparameter choices in deep learning. A common professional workflow is a quick learning-rate range test: increase η exponentially over a few hundred steps, plot the loss, and pick a value somewhat below the point where the loss starts to blow up.",
pitfalls:["Treating a NaN or exploding loss as a data bug before checking the learning rate.","Comparing optimisers with different learning rates and blaming the optimiser.","Forgetting to reset gradients between steps in frameworks that accumulate them."],
terms:[["Learning rate η","The step size multiplying the gradient in each update."],["Divergence","Iterates moving away from the minimum, so the loss grows without bound."],["Mini-batch SGD","Gradient estimated from a random subset of examples."],["Momentum","A velocity term that accumulates past gradients to smooth and speed up descent."]],
quiz:[
{q:"L(w) = w², w = 3.2 and η = 0.1. What is w after one step?",n:2.56,tol:.001,why:"The gradient is 6.4, so 3.2 − 0.1·6.4 = 2.56. Equivalently, 3.2 × 0.8."},
{q:"L(w) = w² with η = 1.1, starting from w = 1. What is w after one step?",n:-1.2,tol:.001,why:"1 − 1.1·2·1 = −1.2. The factor −1.2 has magnitude above 1, so the iterates diverge."},
{q:"On L(w) = w² with η = 0.75, how does gradient descent behave?",o:["Converges smoothly from one side","Oscillates across the minimum while converging","Diverges","Does not move"],a:1,why:"The factor 1 − 2(0.75) = −0.5: the sign alternates while the magnitude halves."},
{q:"During training the loss jumps around wildly and then becomes NaN. What is the first thing to try?",o:["Increase the learning rate","Lower the learning rate","Add more layers","Train for more epochs"],a:1,why:"Exploding loss is the classic symptom of steps that overshoot."},
{q:"What does mini-batch stochastic gradient descent use at each step?",o:["The exact gradient over the full dataset","A gradient estimated from a random subset of examples","Only the most recent example ever seen","The second derivative"],a:1,why:"A mini-batch gives a cheap, noisy, unbiased estimate of the full gradient."}
]}
]};
})();
