// Module 8 · Model selection — trees and ensembles, honest validation, and ranking metrics.
(()=>{
const {f,pct,stats,plot,note,table,bars,wilson,V,W}=LabKit;
const gini=(p,n)=>{const t=p+n;return t?1-(p/t)**2-(n/t)**2:0;};
const entropy=(p,n)=>{const t=p+n;return [p,n].reduce((h,c)=>c?h-(c/t)*Math.log2(c/t):h,0);};

(globalThis.COURSE_CONTENT??={}).advanced={
overview:"Choosing a model is an experiment with its own pitfalls. This module covers the workhorses of tabular machine learning (decision trees, random forests and gradient boosting), the validation protocols that keep model selection honest, and the ranking metrics used to evaluate search and recommendation systems.",
outcomes:["Compute Gini impurity and information gain, and explain how depth controls overfitting","Use train/validation/test splits and k-fold cross-validation, and quantify uncertainty in scores","Evaluate rankings with precision@k, MRR and NDCG, and compare against a popularity baseline"],
rubric:[["Baseline","Implements a popular-items baseline and evaluates it on hidden interactions."],["Ranker","Implements a similarity ranker and compares it with the baseline on the same metric at k."],["Protocol","Hides the known answer before ranking and explains the split."],["Failure case","Shows one recommendation list that failed and explains why."]],
lessons:[
{
body:"Decision trees learn a sequence of yes/no questions. Learn how splits are chosen with impurity measures, why deep trees overfit, and how forests and boosting fix it.",
goals:["Compute Gini impurity, entropy and the weighted impurity decrease of a split","Explain overfitting through tree depth and the bias–variance trade-off","Contrast bagging (random forests) with boosting (gradient-boosted trees)"],
theory:`
<h3>Trees as questions</h3>
<p>A decision tree partitions data with axis-aligned tests such as "price ≤ 40?" or "rating ≥ 4.2?". Each leaf predicts the majority class (classification) or the mean target (regression) of the training points that reach it. Trees handle mixed feature types, need no scaling and are easy to explain.</p>
<h3>Choosing the split: impurity</h3>
<p>At each node, the algorithm tries candidate splits and picks the one that makes the children most <b>pure</b>. For class proportions <i>pₖ</i>:</p>
<div class="eq">Gini = 1 − Σ pₖ² &nbsp;&nbsp;&nbsp;&nbsp; Entropy = − Σ pₖ log₂ pₖ</div>
<p>Both are 0 for a pure node and largest for a 50/50 mix (Gini 0.5, entropy 1 bit). The quality of a split is the <b>impurity decrease</b>: parent impurity minus the size-weighted impurity of the children.</p>
<div class="eq">Δ = I(parent) − (n<sub>L</sub>/n)·I(left) − (n<sub>R</sub>/n)·I(right)</div>
<p>With entropy, Δ is called <b>information gain</b>.</p>
<h3>Depth and overfitting</h3>
<p>Left unchecked, a tree keeps splitting until each leaf contains a single training example. It then reaches 100% training accuracy while fitting noise. This is <b>high variance</b>: a small change in the data produces a very different tree. Regularise with <code>max_depth</code>, <code>min_samples_leaf</code> or cost-complexity pruning, and choose those settings on validation data.</p>
<h3>Ensembles</h3>
<ul><li><b>Random forest (bagging):</b> train many deep trees on bootstrap samples, each split considering a random subset of features, and average their predictions. Averaging many decorrelated, high-variance trees reduces variance dramatically.</li>
<li><b>Gradient boosting:</b> build shallow trees <b>sequentially</b>, each one fitting the residual errors (more precisely, the negative gradient of the loss) of the ensemble so far, scaled by a learning rate. Libraries such as XGBoost, LightGBM and CatBoost are very often the strongest choice for tabular data.</li></ul>`,
example:{title:"Scoring one split",setup:"A node has 10 products: 5 were purchased (positive) and 5 were not. We test the split \"rating ≥ 4.5\".",
steps:["Parent Gini = 1 − 0.5² − 0.5² = <b>0.5</b>.","Left child (rating ≥ 4.5): 4 positive, 0 negative. Gini = 1 − 1² − 0² = <b>0</b>, a pure node.","Right child: 1 positive, 5 negative. Gini = 1 − (1/6)² − (5/6)² = 1 − 26/36 ≈ <b>0.278</b>.","Weighted child impurity = (4/10)·0 + (6/10)·0.278 = <b>0.167</b>.","Impurity decrease = 0.5 − 0.167 = <b>0.333</b>. The algorithm compares this with every other candidate split and picks the largest."],
result:"Trees are greedy: they pick the best split now, without lookahead. Ensembles of many such trees remove most of the instability that greediness creates."},
lab:{title:"Split quality calculator",ask:"Which question splits the products into the purest groups?",intro:"Set the class counts that a candidate split sends to each child. Compare Gini and entropy decreases.",
inputs:[{id:"lp",label:"Left child: positives",min:0,max:20,value:4},{id:"ln",label:"Left child: negatives",min:0,max:20,value:0},{id:"rp",label:"Right child: positives",min:0,max:20,value:1},{id:"rn",label:"Right child: negatives",min:0,max:20,value:5}],
run:({lp,ln,rp,rn})=>{
  const P=lp+rp,N=ln+rn,n=P+N;if(!n)return note("Add some examples.","warn");
  const nl=lp+ln,nr=rp+rn,g=gini(P,N),gl=gini(lp,ln),gr=gini(rp,rn),wg=(nl*gl+nr*gr)/n;
  const h=entropy(P,N),hl=entropy(lp,ln),hr=entropy(rp,rn),wh=(nl*hl+nr*hr)/n;
  const w=W(),node=(x,y,bw,p,q,title,gv)=>{const per=Math.max(4,Math.floor((bw-16)/15)),rows=Math.max(1,Math.ceil((p+q)/per)),h=44+rows*15;let s=V.rect(x,y,bw,h,"node",8)+V.t(x+10,y+17,title,"node-label","start")+V.t(x+bw-10,y+17,"Gini "+f(gv,3),"node-sub","end");
    [...Array(p).fill("b"),...Array(q).fill("a")].forEach((c,i)=>{s+=V.dot(x+14+(i%per)*15,y+34+Math.floor(i/per)*15,5.5,"pt "+c);});return [s,h];};
  const pw=Math.min(w,Math.max(200,w*.5)),[ps,ph]=node((w-pw)/2,0,pw,P,N,"Parent · "+n,g),cw2=(w-16)/2,[ls,lh]=node(0,ph+44,cw2,lp,ln,"Left · "+nl,gl),[rs,rh]=node(cw2+16,ph+44,cw2,rp,rn,"Right · "+nr,gr);
  const tree=V.svg(w,ph+44+Math.max(lh,rh)+4,ps+`<path d="M${w/2},${ph} C${w/2},${ph+24} ${cw2/2},${ph+20} ${cw2/2},${ph+44}" class="link a" style="stroke-width:${1.5+10*nl/n}px"/><path d="M${w/2},${ph} C${w/2},${ph+24} ${cw2+16+cw2/2},${ph+20} ${cw2+16+cw2/2},${ph+44}" class="link a" style="stroke-width:${1.5+10*nr/n}px"/>`+ls+rs,"Parent node split into two children");
  const viz=`<p class="viz-read">Weighted child impurity = ${nl}/${n} × ${f(gl,3)} + ${nr}/${n} × ${f(gr,3)} = ${f(wg,3)}, so the split lowers Gini by <b>${f(g-wg,3)}</b>. <span class="b-text">●</span> positive &nbsp;<span class="a-text">●</span> negative</p>`+tree;
  return viz+table(["Node","n","pos.","Gini","Entropy"],[["Parent",n,P,f(g,3),f(h,3)],["Left",nl,lp,f(gl,3),f(hl,3)],["Right",nr,rp,f(gr,3),f(hr,3)]])+
  stats([["Gini decrease",f(g-wg,3),"",g-wg>.15?"good":""],["Information gain",f(h-wh,3)+" bits"],["Weighted child Gini",f(wg,3)]])+
  bars([["Parent impurity",g],["After split",wg,"c"]],{max:.5,digits:3})+
  note(g-wg<1e-9?"No improvement: the children have the same class mix as the parent, so this split is useless.":"Larger decreases mean purer children. Trees choose the candidate split with the largest decrease.",g-wg<1e-9?"warn":"");
},
presets:[["Worked example",{lp:4,ln:0,rp:1,rn:5},"example"],["Useless split",{lp:3,ln:3,rp:2,rn:2}],["Isolate one example",{lp:1,ln:0,rp:4,rn:5}],["Perfect split",{lp:5,ln:0,rp:0,rn:5}]],
try:["Recreate the worked example (4/0 and 1/5) and confirm a Gini decrease of 0.333.","Make both children 50/50. What is the decrease?","Make a split that isolates a single example perfectly. Why can a tree that keeps doing this overfit?"]},
code:{title:"Trees and ensembles with scikit-learn",src:String.raw`from sklearn.tree import DecisionTreeClassifier
from sklearn.ensemble import RandomForestClassifier, HistGradientBoostingClassifier
from sklearn.model_selection import cross_val_score

models = {
    "deep tree": DecisionTreeClassifier(random_state=0),             # no limit
    "tree depth 4": DecisionTreeClassifier(max_depth=4, random_state=0),
    "random forest": RandomForestClassifier(n_estimators=300, random_state=0),
    "gradient boosting": HistGradientBoostingClassifier(learning_rate=0.1),
}
for name, m in models.items():
    train_acc = m.fit(X_train, y_train).score(X_train, y_train)
    cv = cross_val_score(m, X_train, y_train, cv=5).mean()
    print(f"{name:18s} train={train_acc:.2f}  cv={cv:.2f}")
# A deep tree typically shows train=1.00 with a much lower cv score.`},
insight:"For structured business data (transactions, sensors, customer records), gradient-boosted trees remain a strong default and frequently match or beat deep neural networks while training in minutes on a laptop. Many experienced teams start every tabular project with a boosting baseline before considering anything more complex.",
pitfalls:["Reading feature importance from a single deep tree as if it were stable.","Tuning max_depth on the test set.","Assuming more trees in boosting is always better. Without early stopping, boosting can overfit."],
terms:[["Gini impurity","1 − Σpₖ², the chance of mislabelling a random sample by its class mix."],["Information gain","The entropy decrease achieved by a split."],["Bagging","Averaging models trained on bootstrap samples, which reduces variance."],["Boosting","Sequentially adding weak models that correct the current errors."]],
quiz:[
{q:"What is the Gini impurity of a node with 5 positives and 5 negatives?",n:.5,tol:.001,why:"1 − 0.5² − 0.5² = 0.5, the maximum for two classes."},
{q:"What is the Gini impurity of a node with 8 positives and 2 negatives?",n:.32,tol:.001,why:"1 − 0.8² − 0.2² = 1 − 0.64 − 0.04 = 0.32."},
{q:"A tree reaches 100% training accuracy but 70% validation accuracy. What is the best next step?",o:["Remove the depth limit","Limit depth or require a minimum number of samples per leaf","Evaluate on the training set instead","Add the validation set to training and report training accuracy"],a:1,why:"The gap indicates overfitting. Constrain complexity and select the setting on validation data."},
{q:"How does a random forest reduce variance compared with a single deep tree?",o:["By using one very deep tree","By averaging many trees trained on bootstrap samples with random feature subsets","By pruning every tree to depth 1","By training trees sequentially on residuals"],a:1,why:"Bagging plus feature subsampling produces decorrelated trees whose average is much more stable."},
{q:"In gradient boosting, what does each new tree fit?",o:["A fresh random sample of the labels","The residual errors (negative gradient) of the current ensemble","The same target as the first tree","Only the most important feature"],a:1,why:"Boosting is sequential error correction, with each tree nudging predictions toward lower loss."}
]},
{
body:"Model selection is itself a form of fitting. Use separate data for fitting, choosing and final reporting, cross-validate to reduce noise, and quantify how uncertain every score is.",
goals:["Explain the distinct roles of training, validation and test data","Run k-fold and stratified cross-validation, and interpret the mean and spread of fold scores","Compute the standard error of an accuracy and judge whether two models really differ"],
theory:`
<h3>Three roles, three datasets</h3>
<ul><li><b>Training set</b>: fit the parameters (tree splits, network weights).</li>
<li><b>Validation set</b>: choose hyperparameters, features and the model family. Every decision you make based on a score is a kind of fitting.</li>
<li><b>Test set</b>: one final, untouched estimate of future performance, used once.</li></ul>
<p>If you try twenty configurations and report the best <b>test</b> score, that score is optimistically biased. This is the "winner's curse", because the maximum of noisy estimates exceeds the truth. The test set must not influence any choice.</p>
<h3>k-fold cross-validation</h3>
<p>With limited data, a single validation split is noisy. <b>k-fold CV</b> splits the training data into <i>k</i> folds, trains on <i>k</i> − 1 of them and validates on the remaining one, rotating through all <i>k</i>. Each model trains on a fraction (k − 1)/k of the data. Report the mean <b>and</b> the standard deviation of the fold scores.</p>
<p><b>Stratified</b> k-fold keeps the class proportions equal across folds, which matters when positives are rare. For time series, use forward-chaining splits (Module 1). For grouped data, use group k-fold (Module 7).</p>
<h3>How precise is a score?</h3>
<p>An accuracy measured on <i>n</i> test examples is an estimate with sampling error:</p>
<div class="eq">SE(p̂) = √( p̂(1 − p̂) / n ) &nbsp;&nbsp;&nbsp; 95% CI ≈ p̂ ± 1.96 · SE</div>
<p>An accuracy of 80% on 100 examples has SE = 0.04, so the 95% interval is roughly 72%–88%. A 2-point difference between two models on 100 examples is well within the noise. To compare two models on the <b>same</b> test set, use a paired test such as McNemar's, which looks only at the examples where they disagree.</p>
<h3>Nested cross-validation</h3>
<p>When hyperparameter tuning and performance estimation must both use cross-validation, nest them: an inner CV loop chooses settings within each outer training fold, and the outer loop estimates performance. This keeps the estimate unbiased.</p>`,
example:{title:"Reading cross-validation results",setup:"Five-fold CV accuracies for a model: [0.80, 0.78, 0.83, 0.79, 0.80].",
steps:["Mean = 4.00/5 = <b>0.800</b>.","Deviations: 0, −0.02, 0.03, −0.01, 0. Sum of squares = 0.0014.","Sample SD = √(0.0014/4) ≈ <b>0.019</b>, so the score is 0.80 ± 0.02 across folds.","A rival model averages 0.81 with a similar spread. The 0.01 difference is smaller than the fold-to-fold variation, so it is not convincing evidence.","Final test on 400 held-out rows: 0.79. SE = √(0.79·0.21/400) ≈ 0.020, so the 95% CI is ≈ <b>[0.75, 0.83]</b>."],
result:"Every score is a measurement with error bars. Choose models on validation, report the test score once, and always show the uncertainty."},
lab:{title:"How big a test set do you need?",ask:"Model A scores 82% and model B 79%. Is A really better?",intro:"Two models are evaluated on the same number of test examples. Do their 95% confidence intervals overlap?",
inputs:[{id:"pa",label:"Model A accuracy %",min:50,max:99,value:82},{id:"pb",label:"Model B accuracy %",min:50,max:99,value:79},{id:"n",label:"Test examples n",min:20,max:5000,step:20,value:200}],
run:({pa,pb,n})=>{
  const A=pa/100,B=pb/100,se=p=>Math.sqrt(p*(1-p)/n),ia=wilson(Math.round(A*n),n),ib=wilson(Math.round(B*n),n);
  const overlap=ia[0]<=ib[1]&&ib[0]<=ia[1],need=Math.ceil(((1.96*(Math.sqrt(A*(1-A))+Math.sqrt(B*(1-B))))/Math.max(Math.abs(A-B),1e-6))**2);
  const viz=`<p class="viz-read">With ${n.toLocaleString()} test examples each accuracy is uncertain by about ±${f(1.96*se(A)*100,1)} points. ${overlap?"The intervals <b>overlap</b>: the test set cannot tell A and B apart.":"The intervals are <b>separated</b>: the gap is unlikely to be noise."}</p>`+
  plot([{pts:[[ia[0]*100,1],[ia[1]*100,1]],cls:"a",label:"Model A 95% CI"},{pts:[[A*100,1]],cls:"a",dots:true,line:false,r:6},{pts:[[ib[0]*100,0],[ib[1]*100,0]],cls:"b",label:"Model B 95% CI"},{pts:[[B*100,0]],cls:"b",dots:true,line:false,r:6}],{x:[Math.min(ia[0],ib[0])*100-3,Math.max(ia[1],ib[1])*100+3],y:[-.6,1.6],yticks:[0,1],yfmt:v=>v?"A":"B",tags:[{x:A*100,y:1,label:"A "+pa+"%",cls:""},{x:B*100,y:0,label:"B "+pb+"%",cls:"b"}],bands:overlap?[{a:Math.max(ia[0],ib[0])*100,b:Math.min(ia[1],ib[1])*100,cls:"bad",label:"overlap"}]:[],xl:"Accuracy %",label:"Confidence intervals of the two models"});
  const ns=[20,50,100,200,500,1000,2000,5000];
  return viz+stats([["SE of A",f(se(A)*100,2)+" pts"],["95% CI A",`${pct(ia[0])} – ${pct(ia[1])}`],["95% CI B",`${pct(ib[0])} – ${pct(ib[1])}`],["Rough n for separation",A===B?"∞":need.toLocaleString(),"non-overlapping intervals",overlap?"warn":"good"]])+
  plot([{pts:Array.from({length:60},(_,i)=>{const m=Math.round(20*250**(i/59));return [Math.log10(m),1.96*Math.sqrt(A*(1-A)/m)*100];}),cls:"a",label:"± margin of A (points)"},{pts:[[Math.log10(n),1.96*se(A)*100]],cls:"hl",dots:true,line:false,r:6}],{x:[Math.log10(20),Math.log10(5000)],xticks:[20,100,500,1000,5000].map(Math.log10),xfmt:v=>Math.round(10**v).toLocaleString(),hlines:[{y:Math.abs(pa-pb)/2,cls:"b",label:"half the gap"}],xl:"Test examples n (log scale)",label:"Margin of error versus test-set size"})+
  note(overlap?"The intervals overlap, so this test set cannot reliably tell the models apart.":"The intervals are separated, which is good evidence that A and B really differ.",overlap?"warn":"good");
},
presets:[["n = 200",{pa:82,pb:79,n:200}],["n = 2,000",{pa:82,pb:79,n:2000}],["1-point gap",{pa:80,pb:79,n:200}],["Big gap, small n",{pa:90,pb:70,n:60}]],
try:["With a 3-point difference, how many test examples do you need before the intervals separate?","Keep n = 200 and shrink the gap to 1 point. What does the rough n become?","Why is evaluating both models on the same examples (a paired test) more powerful than comparing two independent intervals?"]},
code:{title:"Cross-validation and uncertainty",src:String.raw`import numpy as np
from sklearn.model_selection import StratifiedKFold, cross_val_score
from sklearn.ensemble import RandomForestClassifier

cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=0)
scores = cross_val_score(RandomForestClassifier(random_state=0), X_train, y_train, cv=cv)
print(f"CV accuracy {scores.mean():.3f} ± {scores.std(ddof=1):.3f}")

def accuracy_ci(p, n, z=1.96):
    se = np.sqrt(p * (1 - p) / n)
    return p - z * se, p + z * se

print(accuracy_ci(0.79, 400))      # (0.750..., 0.829...)

# Final step, once: fit on all training data, then score the untouched test set
# final = model.fit(X_train, y_train); final.score(X_test, y_test)`},
insight:"Public leaderboards in ML competitions regularly reshuffle when the private test set is revealed, because teams overfit the public portion by submitting many variants. The same thing happens inside companies when a team reuses one test set for months. Rotating in fresh test data and keeping a decision log of experiments are signs of a mature practice.",
pitfalls:["Reporting the best of many test-set scores as the expected performance.","Ignoring fold-to-fold variance and declaring tiny differences meaningful.","Forgetting to refit the selected model on all training data before the final test."],
terms:[["Validation set","Data used to choose models and hyperparameters."],["k-fold CV","Rotating k validation folds, each model training on (k − 1)/k of the data."],["Standard error","The standard deviation of an estimate's sampling distribution."],["Winner's curse","The upward bias from reporting the best of many noisy scores."]],
quiz:[
{q:"Validation scores of three models are 71%, 82% and 76%. A different model has the highest test score after repeated tuning on test. Which result should guide your choice?",o:["The 82% validation model","The highest training score","The best test score after tuning on test","The average of all three"],a:0,why:"Selection belongs to the validation set. Test results influenced by tuning are biased."},
{q:"What is the standard error of an accuracy p = 0.9 measured on n = 100 examples? (decimal)",n:.03,tol:.001,why:"√(0.9 × 0.1 / 100) = √0.0009 = 0.03."},
{q:"With 5-fold CV on 1,000 rows, how many rows does each fold's model train on?",n:800,why:"(k − 1)/k × 1,000 = 4/5 × 1,000 = 800."},
{q:"What happens if you repeatedly tune hyperparameters against the test set?",o:["The test estimate becomes optimistically biased","The model becomes more general","Nothing, if you use cross-validation as well","The test set becomes larger"],a:0,why:"The test set has effectively become a validation set, so it no longer estimates future performance."},
{q:"What is the purpose of stratified k-fold cross-validation?",o:["It keeps class proportions similar in every fold","It sorts data by time","It ensures each fold has a different class balance","It removes outliers"],a:0,why:"Stratification gives stable folds, especially when the positive class is rare."}
]},
{
body:"Search and recommendation are judged by the order of results, not by individual predictions. Measure rankings with precision@k, MRR and NDCG, and evaluate offline without leaking the answer.",
goals:["Compute precision@k, recall@k, reciprocal rank and NDCG for a ranked list","Build a popularity baseline and an item-similarity ranker","Design a leave-one-out or temporal offline evaluation that hides the target interaction"],
theory:`
<h3>Ranking is a different task</h3>
<p>A recommender returns an ordered list. Users mostly look at the first few results, so the metrics focus on the <b>top k</b> positions and reward putting relevant items early.</p>
<h3>Set-based metrics at k</h3>
<div class="eq">Precision@k = (relevant in top k) / k &nbsp;&nbsp;&nbsp; Recall@k = (relevant in top k) / (all relevant)</div>
<h3>Position-aware metrics</h3>
<ul><li><b>Reciprocal rank</b> = 1 / (rank of the first relevant item). Averaged over queries, this is <b>MRR</b>. It suits tasks with one right answer, such as "find the policy page".</li>
<li><b>DCG@k</b> discounts each relevant result logarithmically by position:</li></ul>
<div class="eq">DCG@k = Σ<sub>i=1..k</sub> relᵢ / log₂(i + 1) &nbsp;&nbsp;&nbsp; NDCG@k = DCG@k / IDCG@k<small>IDCG is the DCG of the ideal ordering, so NDCG lies in [0, 1].</small></div>
<h3>Baselines and similarity</h3>
<p>The <b>popularity baseline</b> recommends the globally most-interacted items to everyone. It is often embarrassingly strong. An <b>item-item similarity</b> ranker represents each item by the users who interacted with it, computes cosine similarity between items (Module 4) and recommends items similar to what the user has already engaged with.</p>
<h3>Honest offline evaluation</h3>
<p>To simulate a new request, <b>hide</b> some of the user's known interactions, typically the most recent one (temporal leave-one-out), rank using only the remaining history, and check where the hidden item lands. Leaving it in history makes evaluation trivial, because the model just returns what it was shown.</p>
<h3>Beyond accuracy</h3>
<p>Diversity, catalogue coverage, novelty and fairness to sellers matter for real products. A list of near-identical items can score well on precision and still frustrate users.</p>`,
example:{title:"Scoring one recommendation list",setup:"The top 5 recommendations for a learner are judged relevant (1) or not (0): [1, 0, 1, 1, 0]. The learner has 4 relevant items in total.",
steps:["Precision@5 = 3/5 = <b>0.6</b>. Precision@3 = 2/3 ≈ 0.667.","Recall@5 = 3/4 = <b>0.75</b>.","Reciprocal rank = 1/1 = <b>1</b>, because the first item is relevant.","DCG@5 = 1/log₂2 + 0 + 1/log₂4 + 1/log₂5 = 1 + 0.5 + 0.431 = <b>1.931</b>.","The ideal order [1, 1, 1, 0, 0] gives IDCG = 1 + 0.631 + 0.5 = 2.131, so NDCG@5 = 1.931/2.131 ≈ <b>0.906</b>."],
result:"Precision@k ignores order within the top k. NDCG rewards putting the best items first. Choose the metric that matches how users consume the list."},
lab:{title:"Ranking metrics workbench",ask:"Does it matter where in the list the good recommendations appear?",intro:"Tick the positions in the top 6 that hold a relevant item, and choose k. Watch the order-sensitive metrics react.",
inputs:[{id:"rel",label:"Relevant at position (1 = top of the list)",toggles:["#1","#2","#3","#4","#5","#6"],value:"101100"},{id:"k",label:"Cut-off k",min:1,max:6,value:5},{id:"total",label:"Total relevant items for this user",min:1,max:10,value:4}],
run:v=>{
  const rel=v.rel.split("").map(Number),k=v.k,top=rel.slice(0,k),hits=top.reduce((a,b)=>a+b,0);
  const dcg=top.reduce((s,r,i)=>s+r/Math.log2(i+2),0),ideal=[...Array(Math.min(k,v.total))].reduce((s,_,i)=>s+1/Math.log2(i+2),0);
  const first=top.indexOf(1);
  let cum=0;const cumul=rel.map((r,i)=>cum+=r/Math.log2(i+2)),idl=[...Array(6)].map((_,i)=>[...Array(Math.min(i+1,v.total))].reduce((s,_,j)=>s+1/Math.log2(j+2),0));
  const w=W(),rh=34;let g="";
  rel.forEach((r,i)=>{const y=i*rh+(i>=k?22:0),on=i<k,gain=r/Math.log2(i+2),bw=(w-230)*gain;
    g+=V.t(18,y+22,"#"+(i+1),on?"ink":"tick")+V.dot(48,y+17,8,"pt "+(r?(on?"c":"off"):"hollow "+(on?"a":"off")))+V.rect(66,y+8,Math.max(2,bw),18,"seg-rect "+(r&&on?"c":"off"),4)+V.t(72+Math.max(2,bw),y+22,r?"gain "+f(gain,2):"0",on?"tick":"tick","start")+V.t(w-4,y+22,"DCG "+f(cumul[i],2),i===k-1?"hl-text":"tick","end");});
  g+=V.line(0,k*rh+6,w,k*rh+6,"mark")+V.t(w/2,k*rh+19,"cut-off k = "+k+" · positions below do not count","mark-label");
  const viz=`<p class="viz-read">Each relevant item earns 1 / log₂(position + 1): <b>1.00</b> at the top, 0.50 at #3, 0.39 at #5. DCG@${k} = ${f(dcg,3)}; the best possible is ${f(ideal,3)}, so NDCG = <b>${f(ideal?Math.min(1,dcg/ideal):0,3)}</b>.</p>`+V.svg(w,6*rh+26,g,"Ranked list with discounted gains");
  return viz+stats([["Precision@"+k,f(hits/k,3)],["Recall@"+k,f(Math.min(1,hits/v.total),3)],["Reciprocal rank",first<0?"0":f(1/(first+1),3)],["DCG@"+k,f(dcg,3)],["NDCG@"+k,f(ideal?Math.min(1,dcg/ideal):0,3),"",dcg/ideal>.85?"good":""]])+
  plot([{pts:cumul.map((c,i)=>[i+1,c]),cls:"c",dots:true,label:"DCG of this list"},{pts:idl.map((c,i)=>[i+1,c]),cls:"a",dash:true,label:"ideal DCG"}],{x:[1,6],xticks:[1,2,3,4,5,6],vlines:[{x:k,label:"k",cls:"hl"}],xl:"Position",label:"Cumulative discounted gain"})+
  note("Bars show each position's discounted gain 1/log₂(i + 1). Swap a relevant item from position 4 to position 2: precision is unchanged but NDCG rises.");
},
presets:[["Worked example",{rel:"101100",k:5,total:4},"example"],["Move #4 up to #2",{rel:"111000",k:5,total:4}],["Only #6 relevant",{rel:"000001",k:5,total:4}],["Perfect top 4",{rel:"111100",k:5,total:4}]],
try:["Move a relevant item from position 4 to position 1. Which metrics change?","Mark only position 6 as relevant. What are MRR and NDCG@5?","Set the total relevant items to 10. Why does recall@5 stay low no matter how good the ranking is?"]},
code:{title:"Ranking metrics from scratch",src:String.raw`import numpy as np

def precision_at_k(rel, k):  return np.mean(rel[:k])
def reciprocal_rank(rel):
    hits = np.flatnonzero(rel)
    return 0.0 if hits.size == 0 else 1.0 / (hits[0] + 1)
def dcg_at_k(rel, k):
    rel = np.asarray(rel[:k], dtype=float)
    return np.sum(rel / np.log2(np.arange(2, rel.size + 2)))
def ndcg_at_k(rel, k, n_relevant):
    ideal = dcg_at_k([1] * min(k, n_relevant), k)
    return dcg_at_k(rel, k) / ideal

rel = [1, 0, 1, 1, 0]
print(precision_at_k(rel, 5), reciprocal_rank(rel))    # 0.6 1.0
print(round(ndcg_at_k(rel, 5, n_relevant=4), 3))       # 0.906

# Temporal leave-one-out: hide each user's latest interaction,
# rank with the rest of their history, record where the hidden item lands.`},
insight:"Offline ranking metrics are a filter, not a verdict. Companies that run recommenders at scale confirm offline wins with online A/B tests, because user behaviour (clicks, purchases, retention) can diverge from offline relevance labels. A popularity baseline remains the mandatory control in both settings.",
pitfalls:["Leaving the target interaction in the user's history during offline evaluation.","Skipping the popularity baseline, which personalised models often fail to beat.","Optimising only for precision and producing repetitive, near-duplicate lists."],
terms:[["Precision@k","The share of the top k results that are relevant."],["MRR","Mean reciprocal rank of the first relevant result."],["NDCG","Discounted cumulative gain normalised by the ideal ordering."],["Leave-one-out","Hiding one known interaction per user to test ranking."]],
quiz:[
{q:"The top 5 recommendations are marked yes, no, yes, yes, no. What is precision@5?",n:.6,tol:.001,why:"3 relevant out of 5 gives 0.6."},
{q:"The first relevant result appears at position 3. What is the reciprocal rank? (decimal, ±0.005)",n:.333,tol:.005,why:"1/3 ≈ 0.333."},
{q:"Relevance [0, 1]. What is DCG@2? (decimal, ±0.005)",n:.631,tol:.005,why:"0/log₂2 + 1/log₂3 = 1/1.585 ≈ 0.631."},
{q:"Why hide the known answer before ranking in offline evaluation?",o:["To simulate a real request where that interaction is not yet known","To make the dataset smaller","Because NDCG requires it mathematically","To increase precision"],a:0,why:"Otherwise the model can simply retrieve what it was shown, and the evaluation leaks the answer."},
{q:"Your personalised model scores lower than the popularity baseline offline. What is the right conclusion?",o:["Impossible, so the evaluation must be broken","Plausible: popularity is a strong baseline and the personalised model has not yet added value","Popularity baselines should never be reported","Switch metrics until the personalised model wins"],a:1,why:"Popularity often wins, especially for users with little history. That is exactly why it is the required control."}
]}
]};
})();
