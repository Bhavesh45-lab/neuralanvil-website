// Module 10 · Computer vision — image tensors, convolution and inspection thresholds.
(()=>{
const {f,pct,stats,plot,note,table,cdf,pdf,V,W,limit}=LabKit;
const noise=[.3,-.4,.2,.5,-.2,-.5,.4,.1,-.3,.5,-.1,.2,-.5,.3,0,.4,-.2,.5,-.3,-.1];
const signals={
  step:{label:"Step edge",s:[...Array(20)].map((_,i)=>i<10?3:8)},
  ramp:{label:"Ramp",s:[...Array(20)].map((_,i)=>i*.5)},
  spike:{label:"Single spike",s:[...Array(20)].map((_,i)=>i===10?5:0)},
  noisy:{label:"Noisy step",s:[...Array(20)].map((_,i)=>(i<10?3:8)+noise[i]*2)}
};
const kernels={edge:{label:"Edge [−1, 1]",k:[-1,1]},smooth:{label:"Blur [⅓, ⅓, ⅓]",k:[1/3,1/3,1/3]},lap:{label:"Second derivative [1, −2, 1]",k:[1,-2,1]},sharp:{label:"Sharpen [−1, 3, −1]",k:[-1,3,-1]}};

(globalThis.COURSE_CONTENT??={}).vision={
overview:"Computer vision turns pixels into decisions such as \"defect\" or \"no defect\". This module explains how images are stored as tensors, how convolution extracts visual features with very few parameters, and how to set and monitor the decision threshold of an inspection system on a real production line.",
outcomes:["Describe images as H × W × C tensors, compute sizes and memory, and normalise pixel values","Compute convolutions by hand, predict output sizes and count convolutional parameters","Choose inspection thresholds from score distributions and costs, and plan for drift"],
rubric:[["Comparison","Compares two thresholds in the vision demo, with counts of false rejects and missed defects."],["Costs","Assigns explicit costs to escapes and false rejects and computes the total for each threshold."],["Recommendation","Recommends a threshold and states the recall it achieves."],["Operations","Proposes a review band or monitoring plan for changes in lighting or product."]],
lessons:[
{
body:"To a computer an image is a grid of numbers: height × width × channels. Learn tensor layouts, value ranges, normalisation and why flattening images into dense layers does not scale.",
goals:["Compute the number of values and the memory of images and batches","Convert between channels-last and channels-first layouts and normalise pixel values","Explain why fully connected layers on raw pixels are inefficient"],
theory:`
<h3>Images as tensors</h3>
<p>A colour image is a 3-D array of shape <b>H × W × C</b>: height, width and channels (3 for RGB). Each entry is an intensity, typically an 8-bit unsigned integer from 0 (dark) to 255 (bright). A grayscale image has one channel. A batch of N images adds a fourth axis.</p>
<div class="eq">values = N × H × W × C &nbsp;&nbsp;&nbsp; bytes = values × bytes per value</div>
<p>Libraries disagree on axis order. NumPy, PIL and TensorFlow default to <b>channels-last</b> (N, H, W, C). PyTorch uses <b>channels-first</b> (N, C, H, W). Mixing the two up is one of the most common vision bugs.</p>
<h3>Colour to grayscale</h3>
<p>Human eyes are most sensitive to green and least to blue, so the standard (ITU-R BT.601) luma weights are:</p>
<div class="eq">Y = 0.299 R + 0.587 G + 0.114 B</div>
<h3>Normalisation</h3>
<p>Networks train better on small, centred inputs. Pixels are usually scaled to [0, 1] by dividing by 255, then standardised per channel, (x − μ<sub>c</sub>)/σ<sub>c</sub>, using means and standard deviations computed on the training set or matching the pretrained model's recipe. Using different normalisation at inference than in training silently ruins accuracy.</p>
<h3>Why not a dense layer?</h3>
<p>Flattening a 224 × 224 × 3 image gives 150,528 inputs. A dense layer to just 1,000 units would need about 150 million weights, and it would have to learn separately that a scratch in the top-left looks like a scratch in the bottom-right. Images have <b>local structure</b> (nearby pixels are related) and <b>translation structure</b> (the same pattern can appear anywhere). Convolution, the next lesson, exploits both.</p>`,
example:{title:"Sizing an inspection batch",setup:"A line camera produces 224 × 224 RGB crops, and the model processes batches of 32.",
steps:["One image: 224 × 224 × 3 = <b>150,528</b> values.","As uint8 (1 byte each): ≈ 150.5 KB per image. As float32 (4 bytes): ≈ 602 KB.","Batch of 32 as float32: 32 × 150,528 × 4 = 19,267,584 bytes ≈ <b>19.3 MB</b>, before counting any activations.","PyTorch layout: (32, 3, 224, 224). NumPy/PIL layout: (32, 224, 224, 3). Convert with <code>x.permute(0, 3, 1, 2)</code>.","A pure red pixel (255, 0, 0) has grayscale 0.299 × 255 ≈ <b>76</b>, quite dark, because red contributes little to perceived brightness."],
result:"Know your shapes, dtypes and layouts before writing any model code. Most vision bugs are data-format bugs."},
lab:{title:"Pixel and tensor calculator",ask:"How does a camera image become numbers a model can read?",intro:"Mix a colour, then size an image batch. See the grayscale value, the normalised values and the memory needed.",
inputs:[{id:"r",label:"Red",min:0,max:255,value:255},{id:"g",label:"Green",min:0,max:255,value:120},{id:"b",label:"Blue",min:0,max:255,value:0},{id:"h",label:"Height H",min:8,max:1024,step:8,value:224},{id:"w",label:"Width W",min:8,max:1024,step:8,value:224},{id:"n",label:"Batch size N",min:1,max:256,value:32}],
run:({r,g,b,h,w:ww,n})=>{
  const y=.299*r+.587*g+.114*b,vals=h*ww*3,mem=n*vals*4;
  const mb=x=>x>=1e9?f(x/1e9,2)+" GB":f(x/1e6,1)+" MB";
  const w=W(),S=Math.min(110,w*.22),off=16,x0=8,y0=8+2*off;let gs="";
  [["B",`rgb(0,0,${b})`,b],["G",`rgb(0,${g},0)`,g],["R",`rgb(${r},0,0)`,r]].forEach(([nm,col,v],i)=>{const k=2-i,x=x0+k*off,yy=y0-k*off;
    gs+=`<rect x="${x}" y="${yy}" width="${S}" height="${S}" rx="6" style="fill:${col};stroke:var(--line)"/>`+V.t(x+S-6,yy+16,nm+" "+v,"ink","end");});
  const px=x0+S+2*off+28,sw=Math.min(90,w*.16);
  gs+=V.arrow(x0+S+2*off+4,y0+S/2-off,px-6,y0+S/2-off,"a")+`<rect x="${px}" y="${y0-off}" width="${sw}" height="${sw}" rx="8" style="fill:rgb(${r},${g},${b});stroke:var(--line)"/>`+V.t(px+sw/2,y0-off+sw+16,"pixel","tick");
  const gx=px+sw+18;if(gx+sw<=w)gs+=`<rect x="${gx}" y="${y0-off}" width="${sw}" height="${sw}" rx="8" style="fill:rgb(${y},${y},${y});stroke:var(--line)"/>`+V.t(gx+sw/2,y0-off+sw+16,"grayscale "+f(y,0),"tick");
  const vecX=Math.min(w-4,Math.max(gx+sw,px+sw)+16);
  const viz=`<p class="viz-read">One pixel is three numbers: (${r}, ${g}, ${b}), or (${f(r/255,2)}, ${f(g/255,2)}, ${f(b/255,2)}) after dividing by 255. A ${h} × ${ww} image stacks ${(h*ww).toLocaleString()} of them in each of 3 channels; a batch of ${n} is a tensor of shape <b>(${n}, 3, ${h}, ${ww})</b>.</p>`+V.svg(w,y0+S+24,gs,"Colour channels stacked into a pixel");
  return viz+stats([["RGB",`(${r}, ${g}, ${b})`],["Grayscale Y",f(y,1)],["Normalised /255",`(${f(r/255,3)}, ${f(g/255,3)}, ${f(b/255,3)})`],["Values per image",vals.toLocaleString()],["Batch, float32",mb(mem),`(${n}, 3, ${h}, ${ww}) in PyTorch`],["Dense layer to 1,000 units",f((vals*1000+1000)/1e6,1)+"M params","",vals>50000?"bad":""]]);
},
presets:[["Pure red",{r:255,g:0,b:0}],["Pure green",{r:0,g:255,b:0}],["Pure blue",{r:0,g:0,b:255}],["Batch of 512²",{h:512,w:512,n:32}]],
try:["Which pure colour (R, G or B at 255) gives the brightest grayscale? Why?","Double H and W. By what factor does the memory grow?","How large a batch of 512 × 512 images fits in 1 GB as float32?"]},
code:{title:"Image arrays in NumPy and PyTorch",src:String.raw`import numpy as np

img = np.random.randint(0, 256, size=(224, 224, 3), dtype=np.uint8)  # H, W, C
print(img.shape, img.dtype, img.nbytes)         # (224, 224, 3) uint8 150528

gray = img @ np.array([0.299, 0.587, 0.114])    # (224, 224)
x = img.astype(np.float32) / 255.0              # scale to [0, 1]
mean = np.array([0.485, 0.456, 0.406])          # ImageNet channel statistics
std = np.array([0.229, 0.224, 0.225])
x = (x - mean) / std                            # per-channel standardisation

import torch
batch = torch.from_numpy(np.stack([x] * 32)).float()   # (32, 224, 224, 3)
batch = batch.permute(0, 3, 1, 2)                      # (32, 3, 224, 224)
print(batch.shape)`},
insight:"In industrial inspection the camera and lighting set-up often matters more than the model. Teams fix exposure, white balance and lens position, and record them as part of the data specification. A cheap lighting change can shift every pixel value and degrade a model that never saw it.",
pitfalls:["Feeding channels-last arrays to a channels-first model, or BGR images (OpenCV) to an RGB model.","Forgetting to apply the same normalisation at inference as during training.","Underestimating memory: activations inside the network are often many times larger than the input batch."],
terms:[["Tensor","A multi-dimensional array, such as N × C × H × W."],["Channel","One colour or feature plane of an image."],["Normalisation","Rescaling pixel values, for example to [0, 1] and then standardising per channel."],["Channels-first / last","Whether the channel axis comes before or after the spatial axes."]],
quiz:[
{q:"How many scalar values are there in an 8 × 8 RGB patch?",n:192,why:"8 × 8 × 3 = 192."},
{q:"What shape does PyTorch expect for a batch of 16 RGB images of size 32 × 32?",o:["(16, 3, 32, 32)","(16, 32, 32, 3)","(3, 16, 32, 32)","(32, 32, 3, 16)"],a:0,why:"PyTorch uses channels-first: (N, C, H, W)."},
{q:"Using Y = 0.299R + 0.587G + 0.114B, what is the grayscale value of pure red (255, 0, 0)? (±0.5)",n:76.2,tol:.5,why:"0.299 × 255 ≈ 76.2."},
{q:"A dense layer maps a flattened 28 × 28 grayscale image to 100 units. How many parameters does it have, including biases?",n:78500,why:"784 × 100 + 100 = 78,500."},
{q:"Why scale pixel values from 0–255 to roughly 0–1 before training?",o:["Small, well-scaled inputs make gradient-based optimisation more stable","It compresses the images","It is required to display them","It removes noise"],a:0,why:"Large raw input values lead to large activations and gradients, which slows or destabilises training."}
]},
{
body:"A convolution slides a small filter across an image, reusing the same weights everywhere. Compute convolutions by hand, predict output sizes and count parameters.",
goals:["Compute 1-D and 2-D convolutions (cross-correlations) by hand","Predict output size from input size, kernel, padding and stride","Count convolutional layer parameters and explain weight sharing and receptive fields"],
theory:`
<h3>Sliding a filter</h3>
<p>A convolutional filter (kernel) is a small grid of weights. At each position, multiply the kernel element-wise with the patch beneath it and sum the products to get one output value. Slide the kernel across the image to produce a <b>feature map</b>.</p>
<div class="eq">out[i, j] = Σ<sub>m</sub> Σ<sub>n</sub> K[m, n] · X[i + m, j + n]<small>Strictly, this is cross-correlation. True convolution flips the kernel. Deep-learning libraries use the unflipped form and still call it convolution.</small></div>
<h3>Classic hand-designed kernels</h3>
<ul><li><b>Edge</b> [−1, 1]: responds to changes in intensity, and is zero on flat regions.</li>
<li><b>Blur</b> [⅓, ⅓, ⅓]: averages neighbours to suppress noise.</li>
<li><b>Sobel</b> [[−1, 0, 1], [−2, 0, 2], [−1, 0, 1]]: a smoothed horizontal gradient that detects vertical edges.</li></ul>
<p>A CNN <b>learns</b> its kernels. Early layers typically discover edge and colour detectors, while deeper layers combine them into textures, parts and objects.</p>
<h3>Output size</h3>
<div class="eq">out = ⌊ (n + 2p − k) / s ⌋ + 1<small>n = input size, k = kernel size, p = padding on each side, s = stride</small></div>
<p>"Same" padding with stride 1 uses p = (k − 1)/2 to preserve size. A stride of 2 roughly halves each spatial dimension.</p>
<h3>Parameters: weight sharing</h3>
<p>A layer with C<sub>in</sub> input channels, C<sub>out</sub> filters and k × k kernels has:</p>
<div class="eq">params = k · k · C<sub>in</sub> · C<sub>out</sub> + C<sub>out</sub></div>
<p>Each filter spans all input channels and is reused at every position. That gives far fewer parameters than a dense layer, and <b>translation equivariance</b>: shift the input and the feature map shifts with it.</p>
<h3>Receptive field and pooling</h3>
<p>Stacking 3 × 3 layers grows the <b>receptive field</b>, the input region that influences one output: two layers see 5 × 5 and three see 7 × 7. Pooling layers (for example 2 × 2 max-pooling) downsample feature maps, adding a small amount of translation invariance and reducing computation.</p>`,
example:{title:"Convolutions by hand",setup:"Apply the edge kernel [−1, 1] to the 1-D signal [3, 3, 3, 8, 8, 8].",
steps:["Positions: (3, 3) → −3 + 3 = 0, (3, 3) → 0, (3, 8) → <b>5</b>, (8, 8) → 0, (8, 8) → 0.","Output [0, 0, 5, 0, 0]: the filter fires only at the edge. Length 6 − 2 + 1 = 5.","[1, −2, 1] on [1, 4, 9] gives 1 − 8 + 9 = <b>2</b>, the constant second difference of a quadratic.","Output size: n = 32, k = 5, p = 0, s = 2 gives ⌊27/2⌋ + 1 = <b>14</b>.","Parameters of Conv2d(3 → 16, 3 × 3): 3·3·3·16 + 16 = <b>448</b>, compared with millions for a dense layer."],
result:"Convolution gives cheap, local, reusable feature detectors. The same handful of weights scans the whole image."},
lab:{title:"1-D convolution lab",ask:"How can a three-number kernel find edges in a signal?",intro:"Choose a signal and a kernel. The output is plotted underneath, aligned with the centre of each window.",
inputs:[{id:"sig",label:"Signal",options:Object.entries(signals).map(([k,v])=>[k,v.label]),value:"step"},{id:"ker",label:"Kernel",options:Object.entries(kernels).map(([k,v])=>[k,v.label]),value:"edge"},{id:"pos",label:"Kernel position",min:0,max:18,value:8,play:true}],
run:({sig,ker,pos})=>{
  const s=signals[sig].s,k=kernels[ker].k,n=s.length-k.length+1,off=(k.length-1)/2;
  const out=[...Array(n)].map((_,i)=>k.reduce((a,w,j)=>a+w*s[i+j],0));
  const peak=out.reduce((b,v,i)=>Math.abs(v)>Math.abs(out[b])?i:b,0);
  limit("pos",n-1);const p=Math.min(pos,n-1);
  const prods=k.map((wt,j)=>wt*s[p+j]),fw=v=>Math.abs(v-Math.round(v))<1e-9?f(v,0):Math.abs(v*3-Math.round(v*3))<1e-9&&Math.abs(v)<1?(v<0?"−":"")+Math.round(Math.abs(v)*3)+"/3":f(v,1);
  const read=`<p class="viz-read">Position ${p}: ${k.map((wt,j)=>fw(wt)+" × "+f(s[p+j],1)).join(" + ")} = <b>${f(out[p],2)}</b>. Slide the kernel (or press ▶) and watch each output appear.</p>`,cellsHtml=
  V.cells(s.map((v,i)=>({label:f(v,1),cls:i>=p&&i<p+k.length?"hl":""})),{title:"input signal",alt:"Input with the kernel window",focus:p+off,brackets:[[p,p+k.length-1,"kernel "+k.map(fw).join(", "),"hl"]]})+
  V.cells(out.map((v,i)=>({label:i<=p?f(v,1):"",cls:i===p?"hl":i<p?"a":"off"})),{title:"feature map (output)",alt:"Output computed so far",focus:p+off});
  return read+`<div class="viz-pair stack">${cellsHtml}</div>`+stats([["Input length",String(s.length)],["Output length",String(n),"n − k + 1 (no padding)"],["Strongest response",f(out[peak],2),"at position "+peak]])+
  plot([{pts:s.map((v,i)=>[i,v]),cls:"a",dots:true,label:"Input signal"},{pts:out.map((v,i)=>[i+off,v]),cls:"b",dots:true,label:"Feature map"}],{x:[0,19],bands:[{a:p-.5,b:p+k.length-.5,cls:"hl"}],xl:"Position",label:"Input and feature map"})+
  note({edge:"Edge kernels respond to change, so flat regions give zero.",smooth:"Blurring trades sharpness for noise reduction.",lap:"The second derivative highlights where the slope changes, such as corners in the signal.",sharp:"Sharpening exaggerates differences from neighbours."}[ker]);
},
presets:[["Worked example: edge on a step",{sig:"step",ker:"edge",pos:9},"example"],["Blur a noisy step",{sig:"noisy",ker:"smooth",pos:8}],["Edge on a ramp",{sig:"ramp",ker:"edge",pos:5}],["Second derivative of a spike",{sig:"spike",ker:"lap",pos:8}]],
try:["Apply the edge kernel to the noisy step. Is the edge still clear? Now try blur, then think about running edge after blur.","Why does the ramp give a constant output under the edge kernel?","What does the second-derivative kernel do to a ramp?"]},
code:{title:"Convolution in NumPy and PyTorch",src:String.raw`import numpy as np

def conv1d(x, k):                       # "valid" cross-correlation
    n = len(x) - len(k) + 1
    return np.array([np.dot(k, x[i:i + len(k)]) for i in range(n)])

print(conv1d(np.array([3, 3, 3, 8, 8, 8]), np.array([-1, 1])))  # [0 0 5 0 0]

sobel_x = np.array([[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]])

def out_size(n, k, p=0, s=1):
    return (n + 2 * p - k) // s + 1
print(out_size(28, 5), out_size(32, 5, s=2), out_size(32, 3, p=1))  # 24 14 32

import torch.nn as nn
conv = nn.Conv2d(in_channels=3, out_channels=16, kernel_size=3, padding=1)
print(sum(p.numel() for p in conv.parameters()))   # 448`},
insight:"For most industrial vision tasks, teams do not train CNNs from scratch. They fine-tune a pretrained backbone such as ResNet, EfficientNet or a vision transformer on a few hundred to a few thousand labelled images. Transfer learning works because early convolutional filters (edges, textures) are generic across very different image domains.",
pitfalls:["Mixing up padding conventions, so output sizes don't match the next layer.","Forgetting that each filter spans all input channels when counting parameters.","Assuming convolution gives full rotation or scale invariance. It gives translation equivariance only."],
terms:[["Kernel / filter","A small weight grid slid across the input."],["Feature map","The output of one filter applied over the whole input."],["Stride / padding","The step between filter positions, and the border added around the input."],["Receptive field","The input region that affects one output value."]],
quiz:[
{q:"Apply the edge kernel [−1, 1] to two patches: [3, 3] and [3, 8]. Which gives the larger response?",o:["[3, 8]","[3, 3]","They tie","Neither responds"],a:0,why:"[3, 8] gives −3 + 8 = 5, while [3, 3] gives 0. Edges produce responses and flat regions do not."},
{q:"Input size 28, kernel 5, no padding, stride 1. What is the output size?",n:24,why:"(28 − 5)/1 + 1 = 24."},
{q:"How many parameters does Conv2d(3 → 16, kernel 3 × 3) have, including biases?",n:448,why:"3·3·3·16 + 16 = 432 + 16 = 448."},
{q:"What is the main benefit of weight sharing in convolutional layers?",o:["Far fewer parameters, and the same pattern is detected anywhere in the image","It makes images smaller","It makes the network rotation invariant","It removes the need for training"],a:0,why:"One small filter is reused at every position, giving efficiency and translation equivariance."},
{q:"What is the result of applying [1, −2, 1] to [1, 4, 9]?",n:2,why:"1·1 − 2·4 + 1·9 = 1 − 8 + 9 = 2."}
]},
{
body:"A defect model outputs a score, and the threshold turns it into a reject decision. Balance false rejects against missed defects using score distributions, costs and a human-review band.",
goals:["Relate score distributions of good and defective parts to false rejects and escapes","Choose a threshold that meets a recall requirement or minimises cost","Design a review band and monitoring for distribution shift on the line"],
theory:`
<h3>Two errors on a production line</h3>
<ul><li><b>False reject</b> (false positive): a good part is scrapped or re-inspected. This costs material and throughput.</li>
<li><b>Escape</b> (false negative): a defective part ships. This costs returns, warranty claims, safety risk and reputation, usually far more.</li></ul>
<h3>Score distributions</h3>
<p>Picture two overlapping histograms of model scores: one for good parts, one for defective parts. A threshold <i>t</i> splits both. If scores are roughly normal, with good ~ N(μ<sub>g</sub>, σ) and defective ~ N(μ<sub>d</sub>, σ):</p>
<div class="eq">Escape rate = Φ((t − μ<sub>d</sub>)/σ) &nbsp;&nbsp;&nbsp; False-reject rate = 1 − Φ((t − μ<sub>g</sub>)/σ)</div>
<p>Moving <i>t</i> trades one error for the other. Only a <b>better model</b>, meaning more separated distributions, reduces both. Separation is often summarised as d′ = (μ<sub>d</sub> − μ<sub>g</sub>)/σ.</p>
<h3>Choosing the threshold</h3>
<ul><li><b>Constraint-based:</b> "catch at least 99% of defects", so choose the highest threshold that achieves 99% recall on validation data.</li>
<li><b>Cost-based:</b> minimise C<sub>escape</sub>·escapes + C<sub>reject</sub>·false rejects (Module 7).</li></ul>
<p>Always estimate these rates at the <b>production defect rate</b>. At 1% defects, 10,000 parts contain 100 defective and 9,900 good, so even a 2% false-reject rate scraps 198 good parts.</p>
<h3>A human-review band</h3>
<p>Use two thresholds: auto-accept below t<sub>low</sub>, auto-reject above t<sub>high</sub>, and send the uncertain middle to a human inspector. This concentrates expensive human attention where the model is least sure.</p>
<h3>Drift</h3>
<p>A new supplier, a dirty lens or a lighting change can shift the score distributions. Monitor the share of parts flagged, the average score, and the results of periodic human audits. A sudden change in flag rate is often the first sign that the camera set-up changed.</p>`,
example:{title:"Costing two thresholds",setup:"10,000 parts per day, 1% defective. Escapes cost ₹5,000 each and false rejects ₹100 each.",
steps:["Simple check: scores 0.2, 0.6 and 0.9 give 2 flags at t = 0.5 and only <b>1</b> at t = 0.8.","Threshold A: recall 95% (5 escapes) and a 2% false-reject rate (198 good parts rejected).","Cost A = 5 × 5,000 + 198 × 100 = ₹25,000 + ₹19,800 = <b>₹44,800</b> per day.","Threshold B (lower): recall 99% (1 escape) and a 6% false-reject rate (594 rejects). Cost B = 5,000 + 59,400 = <b>₹64,400</b>.","Here A is cheaper, but if escapes cost ₹20,000 then A = 119,800 and B = 79,400, and B wins."],
result:"The best threshold depends on the defect rate and the relative costs. Rerun the calculation whenever either changes."},
lab:{title:"Inspection threshold simulator",ask:"Where should the reject line go when a missed defect costs 50× a false reject?",intro:"Scores for good and defective parts follow two normal distributions. Set the threshold and see the expected outcome per 10,000 parts.",
inputs:[{id:"t",label:"Reject if score ≥ t",min:0,max:1,step:.01,value:.5},{id:"mug",label:"Mean score of good parts",min:.1,max:.6,step:.01,value:.3},{id:"mud",label:"Mean score of defects",min:.4,max:.95,step:.01,value:.7},{id:"sd",label:"Score spread σ",min:.03,max:.25,step:.01,value:.12},{id:"rate",label:"Defect rate %",min:.1,max:10,step:.1,value:1}],
run:({t,mug,mud,sd,rate})=>{
  const N=1e4,D=N*rate/100,G=N-D,esc=D*cdf(t,mud,sd),fr=G*(1-cdf(t,mug,sd)),caught=D-esc,prec=caught/(caught+fr);
  const xs=Array.from({length:101},(_,i)=>i/100);
  const viz=`<p class="viz-read">Per 10,000 parts: <b>${f(esc,1)} escapes</b> (red area, defects scored below t) and <b>${f(fr,0)} false rejects</b> (gold area, good parts at or above t).</p>`;
  return viz+stats([["Recall",pct(caught/D),"defects caught",caught/D>=.99?"good":caught/D<.9?"bad":""],["Escapes / 10k",f(esc,1),"",esc>1?"bad":"good"],["False rejects / 10k",f(fr,0),"",fr>200?"warn":""],["Precision of rejects",pct(prec)],["Separation d′",f((mud-mug)/sd,2)]])+
  plot([{pts:xs.filter(x=>x<=t).map(x=>[x,pdf(x,mud,sd)]).concat([[t,pdf(t,mud,sd)]]),cls:"bad",area:true,areaOnly:true,label:"escapes (defects passed)"},{pts:[[t,pdf(t,mug,sd)],...xs.filter(x=>x>=t).map(x=>[x,pdf(x,mug,sd)])],cls:"hl",area:true,areaOnly:true,label:"false rejects"},{pts:xs.map(x=>[x,pdf(x,mug,sd)]),cls:"c",label:"Good parts"},{pts:xs.map(x=>[x,pdf(x,mud,sd)]),cls:"b",label:"Defective parts"}],{x:[0,1],vlines:[{x:t,label:"reject if ≥ "+f(t,2),cls:"hl"}],xl:"Model score (each curve scaled to the same area)",label:"Score distributions with the threshold"})+
  note("Area of the orange curve left of t = escapes. Area of the green curve right of t = false rejects. Increase the separation to reduce both.");
},
presets:[["Lenient (t = 0.7)",{t:.7}],["Strict (t = 0.4)",{t:.4}],["Worse lighting",{sd:.2}],["Defect rate 5%",{rate:5}]],
try:["Find the highest threshold that still achieves 99% recall. How many false rejects does it cost?","Keep t fixed and raise the defect rate from 1% to 5%. Why does precision improve?","Increase σ (for example, worse lighting). What happens to both errors at the same threshold?"]},
code:{title:"Threshold sweep on validation scores",src:String.raw`import numpy as np

rng = np.random.default_rng(0)
good = rng.normal(0.30, 0.12, 9900)      # validation scores (simulated)
bad = rng.normal(0.70, 0.12, 100)

def outcome(t, c_escape=5000, c_reject=100):
    escapes = np.sum(bad < t)
    rejects = np.sum(good >= t)
    return dict(t=t, recall=1 - escapes / bad.size, escapes=int(escapes),
                false_rejects=int(rejects), cost=c_escape * escapes + c_reject * rejects)

grid = [outcome(t) for t in np.arange(0.3, 0.9, 0.02)]
best = min(grid, key=lambda r: r["cost"])
meets = [r for r in grid if r["recall"] >= 0.99]
print("cheapest:", best)
print("highest t with 99% recall:", max(meets, key=lambda r: r["t"]) if meets else None)`},
insight:"Inspection systems in manufacturing are usually commissioned with a sign-off run, in which the model and human inspectors judge the same parts, and they are re-validated after any line change. The model often augments rather than replaces people: it removes the obvious accepts and rejects, so inspectors spend their time on the hard cases.",
pitfalls:["Choosing the threshold on a balanced dataset and deploying it at a 1% defect rate.","Optimising accuracy, which barely moves when escapes, the costly error, are rare.","Not monitoring flag rates after deployment, so lighting or supplier changes go unnoticed."],
terms:[["Escape","A defective item that passes inspection (false negative)."],["False reject","A good item that is rejected (false positive)."],["Review band","A score range routed to human inspection."],["Separation d′","The distance between class score means in units of their spread."]],
quiz:[
{q:"Scores are 0.2, 0.6 and 0.9. How many exceed a threshold of 0.8?",n:1,why:"Only 0.9 exceeds 0.8."},
{q:"What happens when you lower the reject threshold?",o:["More parts flagged, fewer escapes, more false rejects","Fewer parts flagged, more escapes, fewer false rejects","Both error types decrease","Nothing changes"],a:0,why:"A lower bar flags more parts, which catches more defects but also more good parts."},
{q:"10,000 parts, 1% defective, recall 95%. How many defective parts escape?",n:5,why:"100 defective × 5% missed = 5."},
{q:"A customer requires that at least 99% of defects are caught. How do you set the threshold?",o:["The highest threshold that still achieves ≥ 99% recall on validation data","Always 0.5","The threshold with the best accuracy","The lowest possible threshold"],a:0,why:"Meet the recall constraint while keeping false rejects as low as possible."},
{q:"After a camera relocation, the share of flagged parts doubles overnight. What is the most likely issue?",o:["A distribution shift in the images, so check and recalibrate","The model became more accurate","The defect rate doubled for certain","A normal daily fluctuation"],a:0,why:"A sudden change in flag rate after a set-up change points to input drift. Audit samples and recalibrate."}
]}
]};
})();
