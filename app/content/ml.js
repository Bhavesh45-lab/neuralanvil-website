// Module 7 · Machine learning — label design, leakage-proof evaluation and classification metrics.
(()=>{
const {f,pct,stats,plot,note,table,grid,V,W}=LabKit;
const pos=[.95,.9,.85,.8,.7,.6,.45,.3],neg=[.75,.65,.55,.5,.4,.35,.3,.25,.2,.15,.1,.05];
const confusion=t=>{const tp=pos.filter(s=>s>=t).length,fp=neg.filter(s=>s>=t).length;return {tp,fp,fn:pos.length-tp,tn:neg.length-fp};};

(globalThis.COURSE_CONTENT??={}).ml={
overview:"This module covers the core workflow of supervised learning as practitioners actually run it: define a label that matches the decision, build an evaluation that cannot be fooled by leakage, and choose metrics and thresholds according to the cost of each kind of mistake.",
outcomes:["Define regression and classification targets with explicit prediction times and label windows","Detect target, temporal and group leakage, and design time-based and group-based splits","Compute and trade off precision, recall and F1, and choose thresholds that minimise expected cost"],
rubric:[["Label","Defines the failure label, its prediction time and its observation window precisely."],["Split","Uses a time-based split, and a group split where machines repeat, with the reasoning stated."],["Baseline and metrics","Reports a baseline and a confusion matrix with precision and recall on held-out data."],["Costs","Chooses a threshold from the costs of missed failures and false alarms, and shows the calculation."]],
lessons:[
{
body:"The label is the question your model answers. Turn a business need into a precise target: regression or classification, with a prediction time, an observation window and a label window.",
goals:["Choose between regression, classification and time-to-event framings for the same business problem","Construct labels with an explicit prediction time and label window from event logs","Recognise class imbalance and right-censoring and know why they matter"],
theory:`
<h3>Supervised learning in one line</h3>
<p>Given training pairs (<i>xᵢ</i>, <i>yᵢ</i>), we choose a model <i>f</i><sub>θ</sub> from a family and fit its parameters θ to minimise average loss:</p>
<div class="eq">θ* = argmin<sub>θ</sub> (1/n) Σ ℓ( f<sub>θ</sub>(xᵢ), yᵢ )</div>
<p>Everything depends on what <i>y</i> is. A mis-specified label produces a model that is very good at answering the wrong question.</p>
<h3>One problem, three framings</h3>
<table><thead><tr><th>Framing</th><th>Label for a pump on day t</th><th>Supports the decision</th></tr></thead><tbody>
<tr><td><b>Regression</b></td><td>Hours until the next failure</td><td>When to schedule maintenance</td></tr>
<tr><td><b>Classification</b></td><td>1 if it fails within the next 7 days, otherwise 0</td><td>Whether to inspect this week</td></tr>
<tr><td><b>Time-to-event</b> (survival)</td><td>Failure time, possibly censored</td><td>Risk curves over any horizon</td></tr></tbody></table>
<h3>Windows: observation and label</h3>
<p>A well-defined label has three parts: the <b>prediction time</b> t, the <b>observation window</b> (features computed from data before t, such as the last 14 days of vibration), and the <b>label window</b> (the period after t in which the event counts, such as (t, t + 7 days]). Features must never peek into the label window.</p>
<h3>Class imbalance</h3>
<p>Failures are rare. If 2% of pump-days are positive, a model that always predicts "no failure" scores 98% accuracy and is useless. Imbalance is a reason to use precision, recall and cost-based metrics (lesson 3), not a reason to give up. Lengthening the label window raises the positive rate, but makes the prediction less specific about timing.</p>
<h3>Censoring</h3>
<p>If a pump has not failed by the end of your data, you only know that its lifetime is <b>at least</b> the observed time. This is called <b>right-censoring</b>. Dropping such pumps, or treating their observed time as the failure time, biases lifetime estimates downward. Survival models handle censoring properly.</p>`,
example:{title:"Labelling pump-days",setup:"A pump is observed daily and fails on day 20. We want the classification label \"fails within the next 7 days\".",
steps:["For prediction day t, the label is 1 if the failure day lies in (t, t + 7]. That means 20 ∈ (t, t + 7], so t + 7 ≥ 20 and t &lt; 20.","Positive days: t = 13, 14, …, 19, which is <b>7 positive examples</b>.","Days 1–12 are labelled 0. Days from 20 onward are excluded while the pump is down or under repair.","Regression target on day 13: 20 − 13 = <b>7 days</b> to failure. On day 19 it is 1 day.","With a 3-day window, only days 17–19 are positive. The positive rate drops and the alerts become more urgent but harder to predict."],
result:"Write the label as a formula involving t before writing any code. The label window determines the positive rate, the lead time for action and how hard the problem is."},
lab:{title:"Label window builder",ask:"On which days should a pump count as “about to fail”?",intro:"One pump, 30 days, one failure. Choose the failure day and the label window, and see which days become positive examples.",
inputs:[{id:"F",label:"Failure day",min:5,max:30,value:20},{id:"k",label:"Label window k (days)",min:1,max:14,value:7},{id:"t",label:"Prediction day",min:1,max:30,value:15,play:true}],
run:({F,k,t})=>{
  const days=[...Array(30)].map((_,i)=>i+1);
  const lab=days.map(t=>t>=F?null:(F>t&&F<=t+k)?1:0),reg=days.map(t=>t>=F?null:F-t);
  const usable=lab.filter(x=>x!==null),p=usable.filter(x=>x===1).length;
  const w=W(),S=V.scale(.5,30.5,10,w-10),y=52;let g="";
  g+=V.rect(S(Math.max(1,F-k)-.5),y-16,S(F-.5)-S(Math.max(1,F-k)-.5),32,"shade hl",4)+V.t(S(F-.5)-4,y-24,"label = 1 on these days","mark-label","end");
  for(let d=1;d<=30;d++)g+=V.dot(S(d),y,4.5,"pt "+(d>=F?"off":lab[d-1]?"hl":"a"));
  g+=V.line(S(F),y-30,S(F),y+14,"mark bad")+(F>22?V.t(S(F)+4,y-38,"failure, day "+F,"bad-text","end"):V.t(S(F)+4,y-24,"failure, day "+F,"bad-text","start"));
  const tt=Math.min(t,30),hit=tt<F&&F<=tt+k;
  if(tt<F){g+=V.path(`M${S(tt+.5)},${y+52} v6 H${S(Math.min(30.5,tt+k+.5))} v-6`,"bracket "+(hit?"":"a"))+V.t((S(tt+.5)+S(Math.min(30.5,tt+k+.5)))/2,y+74,"looks ahead "+k+" day"+(k>1?"s":""),"tick");}
  g+=V.dot(S(tt),y,8,"pt hollow "+(tt>=F?"off":hit?"hl":"a"))+V.t(S(tt),y+28,"day "+tt,"ink");
  g+=V.axis(S,y+92,1,30,{step:w<480?5:2,fmt:v=>f(v,0)}).replace(/<line[^>]*class="axisline"[^>]*\/>/,"");
  const read=tt>=F?`Day ${tt} is on or after the failure: the pump is broken, so the day is <b>excluded</b>.`:`On day ${tt} the model looks ahead ${k} day${k>1?"s":""} (days ${tt+1}–${tt+k}). ${hit?"The failure on day "+F+" falls inside, so the label is <b>1</b>.":"No failure inside that window, so the label is <b>0</b>."}`;
  const viz=`<p class="viz-read">${read}</p>`+V.svg(w,y+112,g,"Timeline of days with the failure and label window");
  return viz+stats([["Positive days",String(p)],["Negative days",String(usable.length-p)],["Positive rate",pct(p/usable.length)],["Lead time range",p?`1–${Math.min(k,F-1)} days`:"—"]])+
  "<p><b>Classification label</b>: fails within k days</p>"+grid([lab.map(x=>x===null?null:x?1:.08)],{cols:days,text:v=>v===1?"1":"0"})+
  "<p><b>Regression target</b>: days until failure</p>"+grid([reg.map(x=>x===null?null:1-x/F)],{cols:days,text:(v,i,j)=>String(reg[j])})+
  note("Grey dotted cells are excluded: the pump has already failed. A longer window gives more positives and more lead time, but a vaguer alert.");
},
presets:[["k = 1",{k:1}],["k = 14",{k:14}],["Early failure",{F:6,k:7,t:3}]],
try:["Set k = 1. How many positives are there, and what lead time does maintenance get?","Set k = 14. Why might the model now confuse \"will fail soon\" with \"is getting old\"?","Move the failure to day 6 with k = 7. Why are fewer positive days possible?"]},
code:{title:"Creating labels from an event log",src:String.raw`import pandas as pd

days = pd.DataFrame({"pump": "P7", "day": range(1, 31)})
failures = {"P7": 20}
K = 7                                           # label window (days)

f_day = days.pump.map(failures)
days = days[days.day < f_day].copy()            # exclude days after failure
days["fails_within_7d"] = ((f_day - days.day) <= K).astype(int)
days["days_to_failure"] = f_day - days.day      # regression target

print(days.fails_within_7d.sum())               # 7
print(days.fails_within_7d.mean().round(3))     # positive rate 0.368`},
insight:"In predictive maintenance, label design is negotiated with the people who will act on the prediction. A 7-day window only helps if spare parts and technicians can be arranged within 7 days. The best teams validate the label with the maintenance planner before training anything.",
pitfalls:["Defining a label window shorter than the time needed to act on the alert.","Ignoring censored units, which biases lifetimes downward.","Celebrating high accuracy on imbalanced data without checking a trivial \"always negative\" baseline."],
terms:[["Label window","The period after the prediction time in which the event counts as positive."],["Class imbalance","When one class is much rarer than the other."],["Right-censoring","When the event has not yet happened by the end of observation."],["Regression vs classification","Predicting a quantity versus predicting a category."]],
quiz:[
{q:"Which of these is a <b>regression</b> target for pump maintenance?",o:["Remaining operating hours until failure","Fails this week (yes or no)","Pump manufacturer","Failure type: bearing or seal"],a:0,why:"Remaining hours is a continuous quantity. The others are categories."},
{q:"A pump fails on day 20. With the label \"fails within the next 7 days\", how many prediction days are labelled positive?",n:7,why:"Days 13 to 19 satisfy 20 ∈ (t, t + 7]."},
{q:"Only 2% of examples are failures. What accuracy does a model that always predicts \"no failure\" achieve, in percent?",n:98,tol:.01,why:"It is correct on all 98% of negatives, which is why accuracy alone is misleading for imbalanced data."},
{q:"A pump that has not failed by the end of the dataset is an example of:",o:["Label noise","Right-censoring","Data leakage","Class imbalance"],a:1,why:"We only know its lifetime exceeds the observed time."},
{q:"Which elements must a well-defined failure label specify?",o:["The prediction time","The label window (horizon)","What counts as a failure event","The model architecture"],a:[0,1,2],why:"Timing, horizon and event definition specify the question. The architecture is chosen afterwards."}
]},
{
body:"Leakage is information in training that will not exist at prediction time. It produces dazzling validation scores and disappointing production results. Learn to detect it and to split data correctly.",
goals:["Identify target leakage, preprocessing leakage, temporal leakage and group leakage","Design time-based, group-based and combined splits that match deployment","Build preprocessing inside pipelines so it is fitted on training folds only"],
theory:`
<h3>The golden rule</h3>
<p>Evaluation must simulate deployment. Every piece of information the model uses, including features, preprocessing statistics and even the choice of hyperparameters, must be available as of the prediction time and must come only from training data.</p>
<h3>Four kinds of leakage</h3>
<ul><li><b>Target leakage:</b> a feature is caused by the outcome. Examples: "repair ticket opened" for failure prediction, "antibiotics prescribed" for infection diagnosis.</li>
<li><b>Preprocessing leakage:</b> scaling, imputation or feature selection fitted on the full dataset, so test-set statistics flow into training.</li>
<li><b>Temporal leakage:</b> a random split puts future rows in training and past rows in test, so the model learns from the future.</li>
<li><b>Group leakage:</b> the same entity (a machine, patient or customer) appears in both train and test, so the model memorises the entity instead of learning general patterns.</li></ul>
<h3>Choosing the split</h3>
<table><thead><tr><th>Deployment reality</th><th>Split</th></tr></thead><tbody>
<tr><td>Predict the future for the same machines</td><td><b>Time-based</b>: train on months 1–9, test on 10–12</td></tr>
<tr><td>Predict for new, unseen machines</td><td><b>Group-based</b>: hold out entire machines (GroupKFold)</td></tr>
<tr><td>New machines and the future</td><td><b>Both</b>: unseen machines and later months</td></tr></tbody></table>
<h3>Warning signs</h3>
<p>Validation scores that look too good, one feature dominating feature importance, or a sharp drop after deployment should all trigger a leakage audit. For each feature, ask: "At 9 am on the prediction day, would this value exist in our database?"</p>
<h3>Pipelines prevent preprocessing leakage</h3>
<p>Wrapping scaling, imputation and the model in a single pipeline object means cross-validation refits the preprocessing inside each training fold automatically. That makes the correct procedure the default.</p>`,
example:{title:"Auditing a failure model",setup:"A team reports 0.99 AUC for predicting pump failure in the next 7 days. The features are: temperature now, vibration over the last 24 hours, pump age, days since last service, and <i>repair cost</i>.",
steps:["<b>Repair cost</b> is only known after a failure has happened. That is target leakage. Remove it.","<b>Days since last service</b>: check that \"last service\" excludes services scheduled after the prediction time.","The team scaled features on all rows before splitting. Refit the scaler on training rows only, using a pipeline.","They split rows randomly, so the same pump's adjacent days fall in both train and test. Switch to a time split, and also hold out whole pumps if the model must work on new sites.","Re-run: AUC falls from 0.99 to 0.81. That is a lower number, but an honest one, and the only one worth deploying."],
result:"A drop in your validation score after removing leakage is good news. It replaces a fantasy estimate with one that production will actually match."},
lab:{title:"Split leakage visualiser",ask:"Is your test set really the future?",intro:"Six machines observed for twelve months. Bright cells marked T are test rows. Choose a split strategy and see what leaks.",
inputs:[{id:"split",label:"Split strategy",options:[["random","Random 25% of rows"],["time","Time: last 3 months"],["group","Group: machines 5–6"],["both","Time + group"]],value:"random"}],
run:({split})=>{
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const test=[...Array(6)].map((_,m)=>[...Array(12)].map((_,t)=>split==="random"?rnd()<.25:split==="time"?t>=9:split==="group"?m>=4:(m>=4&&t>=9)));
  const train=test.map((r,m)=>r.map((x,t)=>split==="both"?(m<4&&t<9):!x));
  const cells=[];test.forEach((r,m)=>r.forEach((x,t)=>x&&cells.push([m,t])));
  const future=cells.filter(([m,t])=>train[m].some((tr,u)=>tr&&u>t)).length;
  const seen=cells.filter(([m])=>train[m].some(Boolean)).length;
  const maxTrain=Math.max(...train.flatMap((r)=>r.map((x,t)=>x?t:-1)));
  const global=cells.filter(([,t])=>t<maxTrain).length;
  const w=W(),L=34,cs=Math.min(40,(w-L)/12-3),gx=cs+3;let g="";
  for(let t=0;t<12;t++)g+=V.t(L+t*gx+cs/2,12,String(t+1),"tick");
  test.forEach((r,m)=>{g+=V.t(L-8,22+m*gx+cs/2+4,"M"+(m+1),"tick","end");r.forEach((x,t)=>{const leak=x&&train[m].some((tr,u)=>tr&&u>t);
    g+=V.rect(L+t*gx,20+m*gx,cs,cs,"cell "+(x?(leak?"bad":"hl"):train[m][t]?"a":"off"),5)+(x?V.t(L+t*gx+cs/2,20+m*gx+cs/2+4.5,leak?"!":"T","cell-label"):"");});});
  const viz=`<p class="viz-read">${future?`<b>${future} of ${cells.length}</b> test cells (red !) have later months from the same machine in training: the model has seen the future.`:"No test cell has later data from the same machine in training."} Blue = train, gold/red = test, dotted = unused.</p>`+V.svg(w,24+6*gx,g,"Machines by month, coloured by train and test membership");
  return viz+
  stats([["Test rows",String(cells.length)],["Same machine, later data in train",pct(future/cells.length,0),"temporal leak",future?"bad":"good"],["Test machine seen in training",pct(seen/cells.length,0),"group overlap",seen?"warn":"good"],["Any later month in train",pct(global/cells.length,0),"cross-machine time leak",global?"warn":"good"]])+
  note({random:"The random split leaks the future and memorises machines, so its scores are optimistic on both counts.",time:"No future leakage. Every test machine was seen in training, which is fine if you deploy only to these machines.",group:"Unseen machines, but training includes later months from other machines, so shared seasonal or market effects can still leak.",both:"The strictest split: unseen machines and the future. Rows that are neither are left unused (dotted)."}[split],split==="random"?"bad":split==="both"?"good":"");
},
presets:[["Random",{split:"random"}],["Time",{split:"time"}],["Group",{split:"group"}],["Time + group",{split:"both"}]],
try:["Which split best simulates deploying to the same fleet next quarter?","Which split simulates selling the model to a new factory?","Why does the strictest split leave some rows unused, and when is that worth it?"]},
code:{title:"Leakage-safe evaluation with scikit-learn",src:String.raw`from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import TimeSeriesSplit, GroupKFold, cross_val_score

model = make_pipeline(               # preprocessing is refit inside each fold
    SimpleImputer(strategy="median"),
    StandardScaler(),
    LogisticRegression(max_iter=1000),
)

# X, y sorted by time; groups = machine id for each row
time_cv = TimeSeriesSplit(n_splits=5)
print(cross_val_score(model, X, y, cv=time_cv, scoring="average_precision"))

group_cv = GroupKFold(n_splits=5)
print(cross_val_score(model, X, y, cv=group_cv, groups=machine_ids,
                      scoring="average_precision"))`},
insight:"Leakage is one of the most frequently cited causes of failed ML deployments and irreproducible published results. Several well-known medical-imaging studies, for example, were later found to have the same patients' scans in both training and test sets. A written leakage checklist in code review is cheap and catches most of these issues.",
pitfalls:["Including a feature that is recorded after, or because of, the outcome.","Fitting scalers, imputers or feature selectors before splitting the data.","Splitting rows randomly when the same entity or time period appears many times."],
terms:[["Target leakage","A feature that encodes or follows from the label."],["Group leakage","The same entity appears in both training and test data."],["Time-based split","Training on earlier periods and testing on later ones."],["Pipeline","Chained preprocessing and model steps, refit together within each fold."]],
quiz:[
{q:"Predicting pump failure: which feature leaks future information?",o:["Date of the subsequent repair","Yesterday's vibration level","Current temperature","Pump age"],a:0,why:"The repair date exists only after the failure has happened."},
{q:"You standardise all features using the full dataset's mean and SD, then split into train and test. What is wrong?",o:["Nothing, standardisation is harmless","Test-set statistics leak into training. Fit the scaler on the training data only","You should use min–max scaling","Standardisation must be done after training"],a:1,why:"Preprocessing must be fitted on training data and then applied unchanged to test data."},
{q:"A dataset has many scans per patient. The model must work on new patients. Which split is correct?",o:["Random split of scans","Group split by patient","Split by scan date only","Use all data for training"],a:1,why:"All of a patient's scans must sit on one side of the split, or the model can memorise individual patients."},
{q:"Which are warning signs of possible leakage?",o:["Near-perfect validation performance","A single feature dominating importance","A large drop in performance after deployment","Training loss decreasing steadily"],a:[0,1,2],why:"These are classic leakage symptoms. Steadily decreasing training loss is normal."},
{q:"For next quarter's demand forecast you train on January–September and validate on October–December. This is a:",o:["Time-based holdout that matches deployment","Random split","Leaky split","Group split"],a:0,why:"Training on the past and validating on the later period simulates real forecasting."}
]},
{
body:"Accuracy hides the mistakes that matter. Build the confusion matrix, compute precision, recall and F1, and choose a decision threshold from the real costs of misses and false alarms.",
goals:["Compute accuracy, precision, recall, specificity and F1 from a confusion matrix","Explain how moving the decision threshold trades precision against recall","Select the threshold that minimises expected cost given the costs of each error type"],
theory:`
<h3>The confusion matrix</h3>
<p>A classifier outputs a score. A <b>threshold</b> turns the score into a decision. Comparing decisions with reality gives four counts: true positives (TP), false positives (FP), false negatives (FN) and true negatives (TN).</p>
<div class="eq">Precision = TP / (TP + FP) &nbsp;&nbsp;&nbsp; Recall = TP / (TP + FN)</div>
<ul><li><b>Precision</b>: of the alarms raised, how many were real? (The flagged-row conditional from Module 6.)</li>
<li><b>Recall</b> (sensitivity): of the real failures, how many did we catch?</li>
<li><b>Specificity</b> = TN / (TN + FP): of the healthy cases, how many did we leave alone?</li>
<li><b>Accuracy</b> = (TP + TN)/N. It is dominated by the majority class when classes are imbalanced.</li></ul>
<h3>F1: one number, with caveats</h3>
<div class="eq">F1 = 2 · Precision · Recall / (Precision + Recall)</div>
<p>F1 is the harmonic mean, which punishes imbalance between the two: precision 1.0 with recall 0.1 gives F1 ≈ 0.18, not 0.55. F1 weights both kinds of error equally, which real costs rarely do.</p>
<h3>Thresholds trade one error for another</h3>
<p>Raising the threshold flags fewer cases: precision usually rises and recall falls. Lowering it does the opposite. The <b>precision–recall curve</b> traces this trade-off across all thresholds. Its area (average precision) summarises ranking quality and is more informative than ROC-AUC for rare positives.</p>
<h3>Choosing the threshold from costs</h3>
<p>If a missed failure costs <i>C</i><sub>FN</sub> and a false alarm costs <i>C</i><sub>FP</sub>, pick the threshold that minimises:</p>
<div class="eq">Expected cost = C<sub>FN</sub> · FN + C<sub>FP</sub> · FP</div>
<p>For a well-calibrated probability <i>p</i>, alerting is worthwhile when p · C<sub>FN</sub> &gt; (1 − p) · C<sub>FP</sub>, which gives a threshold of p* = C<sub>FP</sub> / (C<sub>FP</sub> + C<sub>FN</sub>). When misses are 20× costlier than false alarms, p* ≈ 0.048: alert even at a 5% probability.</p>`,
example:{title:"Scoring a maintenance classifier",setup:"On 100 test pump-weeks: TP = 8, FN = 2, FP = 6, TN = 84.",
steps:["Recall = 8/(8 + 2) = <b>80%</b>. We catch 4 of every 5 failures.","Precision = 8/(8 + 6) ≈ <b>57.1%</b>. Just over half of our alarms are real.","F1 = 2·0.571·0.8/(0.571 + 0.8) ≈ <b>0.667</b>.","Accuracy = (8 + 84)/100 = 92%. But \"never alarm\" scores 90%, so accuracy barely separates them.","Costs: a missed failure costs ₹1,000 and an inspection ₹50. Expected cost = 1000·2 + 50·6 = <b>₹2,300</b>. A lower threshold giving FN = 1 and FP = 20 costs 1000 + 1000 = <b>₹2,000</b>, which is cheaper despite three times as many false alarms."],
result:"There is no universally correct threshold. Choose it from the costs of the decision, and report precision and recall at that operating point."},
lab:{title:"Threshold and cost explorer",ask:"Where should the alarm threshold sit when a missed failure costs 20× a false alarm?",intro:"Twenty scored pump-weeks: 8 real failures and 12 healthy. Move the threshold and set the cost of each error type.",
inputs:[{id:"t",label:"Threshold (flag if score ≥ t)",min:0,max:1,step:.05,value:.5},{id:"cfn",label:"Cost of a missed failure",min:0,max:2000,step:50,value:1000},{id:"cfp",label:"Cost of a false alarm",min:0,max:500,step:10,value:50}],
run:({t,cfn,cfp})=>{
  const {tp,fp,fn,tn}=confusion(t),P=tp+fp?tp/(tp+fp):NaN,R=tp/(tp+fn),F1=P+R?2*P*R/(P+R):0,cost=cfn*fn+cfp*fp;
  const ts=[...Array(21)].map((_,i)=>i/20),costs=ts.map(x=>{const c=confusion(x);return cfn*c.fn+cfp*c.fp;});
  const best=ts[costs.indexOf(Math.min(...costs))];
  const viz=`<p class="viz-read">Every pump-week at or right of t = ${f(t,2)} is flagged: <b>${tp} of 8</b> failures caught and ${fp} false alarm${fp===1?"":"s"}. Cost = ${fn} × ${cfn} + ${fp} × ${cfp} = <b>${f(cost,0)}</b>.</p>`+
  V.strip([...pos.map(x=>({x,cls:x>=t?"b":"b",hollow:x<t,title:"failure, score "+x})),...neg.map(x=>({x,cls:"c",hollow:x<t,title:"healthy, score "+x}))],{x:[0,1],n:5,fmt:v=>f(v,1),r:7,shade:[{a:t,b:1,cls:"hl",label:"flagged"}],marks:[{x:t,label:"t = "+f(t,2),cls:"hl"}],alt:"Scores of 20 pump-weeks with the threshold",cap:'<span class="b-text">●</span> real failure &nbsp; <span class="c-text">●</span> healthy &nbsp; filled = flagged, hollow = not flagged'});
  return viz+table(["","Actual failure","Actual healthy"],[["<b>Flagged</b>",`<span class="good">TP ${tp}</span>`,`<span class="bad">FP ${fp}</span>`],["<b>Not flagged</b>",`<span class="bad">FN ${fn}</span>`,`<span class="good">TN ${tn}</span>`]])+
  stats([["Precision",Number.isFinite(P)?pct(P):"undefined"],["Recall",pct(R)],["F1",f(F1,3)],["Accuracy",pct((tp+tn)/20)],["Expected cost",f(cost,0),"cheapest at t = "+f(best,2),Math.abs(t-best)<1e-9?"good":""]])+
  plot([{pts:ts.map((x,i)=>[x,costs[i]]),cls:"b",label:"Expected cost"}],{vlines:[{x:t,label:"t"}],xl:"Threshold"})+
  plot([{pts:ts.map(x=>{const c=confusion(x);return [x,c.tp+c.fp?c.tp/(c.tp+c.fp):NaN];}),cls:"a",label:"Precision (undefined when nothing is flagged)"},{pts:ts.map(x=>[x,confusion(x).tp/8]),cls:"c",label:"Recall"}],{y:[0,1],vlines:[{x:t,cls:"hl"}],xl:"Threshold"});
},
presets:[["Default costs",{t:.5,cfn:1000,cfp:50}],["Equal costs",{cfn:500,cfp:500}],["Flag almost everything",{t:.1}],["Flag almost nothing",{t:.9}]],
try:["Find the threshold with the highest F1. Is it also the cheapest?","Make a false alarm as expensive as a missed failure. How does the cheapest threshold move?","Why does precision jump around at high thresholds, when only a few items are flagged?"]},
code:{title:"Metrics and cost-based thresholds",src:String.raw`import numpy as np
from sklearn.metrics import confusion_matrix, precision_score, recall_score, f1_score

y_true = np.array([1]*8 + [0]*12)
scores = np.array([.95,.9,.85,.8,.7,.6,.45,.3,
                   .75,.65,.55,.5,.4,.35,.3,.25,.2,.15,.1,.05])

def evaluate(threshold, c_fn=1000, c_fp=50):
    y_pred = (scores >= threshold).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_true, y_pred).ravel()
    return dict(t=threshold, precision=precision_score(y_true, y_pred),
                recall=recall_score(y_true, y_pred), f1=f1_score(y_true, y_pred),
                cost=c_fn * fn + c_fp * fp)

for t in [0.3, 0.5, 0.7]:
    print(evaluate(t))
best = min((evaluate(t) for t in np.linspace(0, 1, 21)), key=lambda r: r["cost"])
print("cheapest threshold:", best["t"])`},
insight:"In production, the threshold is often owned by the business rather than the data-science team, and it is revisited as costs change: spare-part prices, staffing levels, regulatory penalties. Keeping the model's scores calibrated and the threshold configurable lets operations adjust the trade-off without retraining.",
pitfalls:["Reporting accuracy on imbalanced data.","Using the default 0.5 threshold without considering costs.","Choosing the threshold on the test set, so the reported performance becomes optimistic. Tune it on validation data."],
terms:[["Precision","TP / (TP + FP): the share of alarms that are real."],["Recall","TP / (TP + FN): the share of real cases caught."],["F1","The harmonic mean of precision and recall."],["Operating point","The chosen threshold and the precision/recall it yields."]],
quiz:[
{q:"TP = 8 and FN = 2. What is the recall? (decimal)",n:.8,tol:.001,why:"8 / (8 + 2) = 0.8."},
{q:"TP = 8 and FP = 6. What is the precision? (decimal, ±0.005)",n:.571,tol:.005,why:"8 / 14 ≈ 0.571."},
{q:"Precision is 0.5 and recall is 1.0. What is F1? (decimal, ±0.005)",n:.667,tol:.005,why:"2·0.5·1/(0.5 + 1) = 1/1.5 ≈ 0.667."},
{q:"Raising the decision threshold usually causes:",o:["Higher precision and lower recall","Higher recall and lower precision","Both to rise","Both to fall"],a:0,why:"Fewer, more confident alerts: fewer false alarms but more misses."},
{q:"A missed failure costs 1,000 and a false alarm costs 50. Threshold A gives FN = 2, FP = 6. Threshold B gives FN = 1, FP = 20. Which is cheaper?",o:["A: cost 2,300","B: cost 2,000","They are equal","It cannot be determined"],a:1,why:"A: 2,000 + 300 = 2,300. B: 1,000 + 1,000 = 2,000."}
]}
]};
})();
