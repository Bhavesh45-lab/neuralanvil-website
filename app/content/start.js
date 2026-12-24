// Module 1 · AI foundations — framing predictions, baselines and honest evaluation.
(()=>{
const {f,pct,stats,plot,note,invNorm,pdf,cdf,mean,table,bars,V}=LabKit;
// Fixed noise so every learner sees the same series.
const noise=[3,-4,2,5,-2,-6,4,1,-3,6,-1,2,-5,3,0,4,-2,5,-3,-1,2,-4,6,1];
const demand=noise.map((e,t)=>Math.round(100+.6*t+30*Math.sin(2*Math.PI*t/12)+e));
const noise2=[2,-3,1,4,-2,0,3,-4,1,2,-1,3,-2,0,4,-3,1,-1,2,-4,3,0,-2,1,4,-3,2,-1,0,3];

(globalThis.COURSE_CONTENT??={}).start={
overview:"Every useful AI system starts as a decision someone has to make under uncertainty. This module teaches you to frame a prediction problem precisely, to beat a simple baseline before reaching for complex models, and to evaluate results the way they will be used in the real world.",
outcomes:["Specify the decision, target, features, horizon and error costs of a prediction problem","Build naive, seasonal and moving-average baselines and score them with MAE, RMSE and bias","Design time-respecting backtests and explain how distribution shift breaks models"],
rubric:[["Problem framing","Names the decision, the target, the prediction time and which inputs are available at that moment."],["Baseline","Reports at least one simple baseline with MAE or RMSE on held-out later periods."],["Error analysis","Separates ordinary and unusual periods and explains the largest miss."],["Decision impact","Translates errors into cost and recommends an action with stated uncertainty."]],
lessons:[
{
body:"A prediction is only valuable if it changes a decision. Learn to define the target, the features available at decision time, the horizon and the asymmetric cost of being wrong.",
goals:["Break any prediction problem into decision, target, features, prediction time and horizon","Spot inputs that would not be available at the moment of prediction","Use the critical ratio to turn asymmetric error costs into an optimal forecast quantile"],
theory:`
<h3>What a model actually learns</h3>
<p>Supervised machine learning learns a function <i>f</i> that maps an input vector <i>x</i> to an estimate <i>ŷ</i> of an unknown quantity <i>y</i>, using historical examples of pairs (<i>x</i>, <i>y</i>):</p>
<div class="eq">ŷ = f(x) &nbsp;&nbsp; learned from &nbsp;&nbsp; {(x₁, y₁), (x₂, y₂), …, (xₙ, yₙ)}</div>
<p>The mathematics is the easy part to describe. The hard part, and the part most projects get wrong, is deciding <b>what</b> <i>y</i> should be, <b>which</b> information may go into <i>x</i>, and <b>how</b> the prediction will be used.</p>
<h3>The anatomy of a prediction problem</h3>
<table><thead><tr><th>Element</th><th>Question to answer</th><th>Bakery example</th></tr></thead><tbody>
<tr><td><b>Decision</b></td><td>What action will change because of the prediction?</td><td>How many loaves to bake tonight</td></tr>
<tr><td><b>Target y</b></td><td>What exactly are we predicting, in which unit?</td><td>Loaves demanded tomorrow</td></tr>
<tr><td><b>Prediction time t</b></td><td>When is the prediction made?</td><td>8 pm the evening before</td></tr>
<tr><td><b>Horizon</b></td><td>How far ahead of t is the target?</td><td>1 day</td></tr>
<tr><td><b>Features x</b></td><td>What is known at time t?</td><td>Past sales, weekday, weather forecast, local events</td></tr>
<tr><td><b>Cost of error</b></td><td>What does a miss cost in each direction?</td><td>Unsold loaf vs. a turned-away customer</td></tr>
</tbody></table>
<h3>The information boundary</h3>
<p>A feature is legitimate only if its value is <b>known at prediction time</b>. Tomorrow's actual weather is a superb predictor of tomorrow's bread sales, but at 8 pm you only have the <i>forecast</i>. Training on the actual weather produces a model that looks excellent offline and fails in production. This error is called <b>leakage</b>, and it is one of the most common reasons models disappoint after launch.</p>
<div class="note"><p><b>Rule of thumb.</b> For every feature, write down the timestamp at which its value becomes known. If that timestamp is later than the prediction time, the feature is out.</p></div>
<h3>Kinds of prediction</h3>
<ul><li><b>Regression</b>: predict a quantity (demand, price, remaining lifetime).</li>
<li><b>Classification</b>: predict a category (fraud or not, defect type).</li>
<li><b>Ranking</b>: order items by relevance (search results, recommendations).</li>
<li><b>Generation</b>: produce structured output such as text or an image, one piece at a time.</li></ul>
<h3>Errors are not symmetric</h3>
<p>If you bake too many loaves, each unsold loaf costs its ingredients, <i>c<sub>o</sub></i> (cost of <b>o</b>ver-forecasting). If you bake too few, each turned-away customer costs the lost margin, <i>c<sub>u</sub></i> (cost of <b>u</b>nder-forecasting). Classical inventory theory, the <b>newsvendor problem</b>, shows that the cost-minimising quantity is the quantile of demand given by the <b>critical ratio</b>:</p>
<div class="eq">q* = F⁻¹( c<sub>u</sub> / (c<sub>u</sub> + c<sub>o</sub>) )<small>F⁻¹ is the inverse cumulative distribution of demand: the quantity below which that fraction of outcomes fall.</small></div>
<p>When missing a sale costs more than wasting a unit, you deliberately predict <b>above</b> the median. The best single-number forecast depends on the costs of the decision, not only on the data. This is why "accuracy" alone is rarely the right objective.</p>`,
example:{title:"Framing the bakery decision",setup:"A bakery sells a loaf for ₹50. Ingredients and energy cost ₹20 per loaf. Unsold bread is discarded. Demand for tomorrow is roughly normal with mean 200 and standard deviation 40.",
steps:["<b>Decision:</b> number of loaves <i>q</i> to bake tonight. <b>Target:</b> tomorrow's demand <i>D</i>. <b>Prediction time:</b> 8 pm. <b>Horizon:</b> one day.",
"<b>Costs.</b> Over-forecast: each unsold loaf wastes <i>c<sub>o</sub></i> = ₹20. Under-forecast: each missed sale loses margin <i>c<sub>u</sub></i> = 50 − 20 = ₹30.",
"<b>Critical ratio</b> = 30 / (30 + 20) = <b>0.60</b>. We should bake enough to meet demand on 60% of days.",
"For a normal distribution the 60th percentile is μ + z·σ with z = Φ⁻¹(0.60) ≈ 0.253, so q* ≈ 200 + 0.253 × 40 ≈ <b>210 loaves</b>.",
"<b>Feature audit.</b> Allowed: sales history, weekday, tomorrow's weather <i>forecast</i>, a festival calendar. Not allowed: tomorrow's actual footfall or actual weather."],
result:"The optimal plan is about 10 loaves above the mean forecast. The extra amount comes from the costs of the decision, not from the data."},
lab:{title:"Newsvendor: from forecast to decision",ask:"How many loaves should the bakery bake for tomorrow?",intro:"Set the costs and the demand forecast. The lab computes the cost-optimal quantity and compares it with simply stocking the mean.",
inputs:[{id:"cu",label:"Lost margin per missed sale (c<sub>u</sub>)",min:1,max:100,value:30},{id:"co",label:"Cost per unsold unit (c<sub>o</sub>)",min:1,max:100,value:20},{id:"mu",label:"Mean forecast demand μ",min:50,max:500,step:10,value:200},{id:"sd",label:"Forecast uncertainty σ",min:5,max:120,step:5,value:40}],
run:({cu,co,mu,sd})=>{
  const ratio=cu/(cu+co),z=invNorm(ratio),q=mu+z*sd;
  const short=x=>{const zz=(x-mu)/sd;return sd*(pdf(zz)-zz*(1-cdf(zz)));};
  const cost=x=>co*((x-mu)+short(x))+cu*short(x);
  const pts=[];for(let x=mu-3*sd;x<=mu+3*sd;x+=sd/10)pts.push([x,cost(x)]);
  const xs=[];for(let x=mu-3.5*sd;x<=mu+3.5*sd+1e-9;x+=sd/14)xs.push(x);
  const dens=xs.map(x=>[x,pdf(x,mu,sd)*10*100]),cover=[...dens.filter(p=>p[0]<=q),[q,pdf(q,mu,sd)*1000]];
  return `<p class="viz-read">Stock <b>${f(q,0)} units</b>: enough to meet demand on ${pct(ratio,0)} of days. ${q>mu+.5?"That is "+f(q-mu,0)+" above the average, because a missed sale costs more than a leftover.":q<mu-.5?"That is "+f(mu-q,0)+" below the average, because a leftover costs more than a missed sale.":"Equal costs put the target at the average."}</p>`+
  plot([{pts:cover,cls:"a",area:true,areaOnly:true,label:"Days the batch covers demand ("+pct(ratio,0)+")"},{pts:dens,cls:"a",label:"Tomorrow's demand"}],{vlines:[{x:q,label:"bake "+f(q,0),cls:"hl"},{x:mu,cls:"b",label:"mean "+f(mu,0)}],xl:"Units · height = % chance per 10 units",label:"Demand distribution with the share of days covered by the batch"})+
  stats([["Critical ratio",f(ratio,3),"c<sub>u</sub> / (c<sub>u</sub> + c<sub>o</sub>)"],["z-score",f(z,3),"Φ⁻¹(ratio)"],["Optimal quantity q*",f(q,0),"μ + zσ units"],["Expected cost at q*",f(cost(q),0),"vs "+f(cost(mu),0)+" at the mean",cost(mu)-cost(q)>1?"good":""]])+
  plot([{pts,cls:"b",label:"Expected cost"}],{vlines:[{x:q,label:"q*",cls:"hl"},{x:mu,cls:"b",label:"mean"}],xl:"Quantity stocked",label:"Expected cost versus quantity"})+
  note(cu>co?"Missing a sale costs more than wasting a unit, so the optimum sits <b>above</b> the mean.":cu<co?"Waste costs more than a missed sale, so the optimum sits <b>below</b> the mean.":"Equal costs: the optimum is the median, which equals the mean for a normal distribution.");
},
presets:[["Worked example",{cu:30,co:20,mu:200,sd:40},"example"],["Equal costs",{cu:20,co:20}],["4× lost margin",{cu:80,co:20}],["Waste costs more",{cu:20,co:80}]],
try:["Make the lost margin 4× the unit cost. How far above the mean does q* move?","Double σ. Why does more uncertainty change the optimal quantity when the costs are unequal?","Set the two costs equal. Where is the optimum?"]},
code:{title:"Critical ratio with the standard library",src:String.raw`from statistics import NormalDist

problem = {
    "decision": "loaves to bake tonight",
    "target": "demand tomorrow (loaves)",
    "prediction_time": "20:00 the day before",
    "allowed_features": ["sales_history", "weekday", "weather_forecast", "events"],
}

price, unit_cost = 50, 20
c_under = price - unit_cost      # lost margin per missed sale
c_over = unit_cost               # waste per unsold loaf
ratio = c_under / (c_under + c_over)

demand = NormalDist(mu=200, sigma=40)
q_star = demand.inv_cdf(ratio)
print(f"critical ratio = {ratio:.2f}, bake {q_star:.0f} loaves")
# critical ratio = 0.60, bake 210 loaves`,note:"<code>statistics.NormalDist</code> ships with Python, so no extra packages are needed."},
insight:"In practice, problem framing decides most of a project's value. Teams that write a one-page prediction specification (decision, target, prediction time, allowed features, error costs) before collecting data avoid the costliest late surprises: leaked features, unusable horizons and models that optimise the wrong error.",
pitfalls:["Using information that only exists after the prediction time, such as actual weather or a repair record created after the failure.","Optimising symmetric accuracy when over- and under-prediction have very different costs.","Predicting something no one will act on. If no decision changes, the model has no value."],
terms:[["Target (y)","The quantity or category being predicted, with an explicit unit and time window."],["Feature (x)","An input known at prediction time."],["Horizon","The gap between the prediction time and the time the target is observed."],["Critical ratio","c<sub>u</sub> / (c<sub>u</sub> + c<sub>o</sub>), the cost-optimal service level."]],
quiz:[
{q:"A hospital predicts <b>at admission</b> whether a patient will be readmitted within 30 days of discharge. Which feature is <b>not</b> allowed?",o:["Number of admissions in the previous year","Patient age","Length of the current hospital stay","Chronic conditions recorded at admission"],a:2,why:"Length of stay is only known at discharge, after the prediction time. Using it would leak future information into the model."},
{q:"Which of these targets defines a <b>classification</b> problem?",o:["Revenue next quarter","Whether a customer cancels within 90 days","Minutes until a delivery arrives","Temperature at noon tomorrow"],a:1,why:"Cancellation within a fixed window is a yes/no category. The others are quantities, so they are regression targets."},
{q:"Each unsold unit costs 10 and each missed sale costs 30. What is the critical ratio? (decimal)",n:.75,tol:.005,why:"c<sub>u</sub>/(c<sub>u</sub>+c<sub>o</sub>) = 30/(30+10) = 0.75, so stock up to the 75th percentile of demand."},
{q:"Which must be specified <b>before</b> choosing a model?",o:["The decision the prediction supports","The prediction time and horizon","The cost of errors in each direction","The number of neural network layers"],a:[0,1,2],why:"Decision, timing and costs define the problem. The architecture is an implementation choice made afterwards."},
{q:"Running out of stock costs far more than holding extra stock. Relative to the median forecast, the best order quantity is:",o:["Below the median","Exactly the median","Above the median","Zero, to avoid all waste"],a:2,why:"A high c<sub>u</sub> pushes the critical ratio above 0.5, so the optimal quantile is above the median."}
]},
{
body:"A model is only impressive relative to something simpler. Build naive, seasonal and moving-average baselines and measure them with MAE, RMSE and bias.",
goals:["Construct naive, seasonal-naive, moving-average and mean baselines","Compute MAE, RMSE, MAPE and bias by hand and in Python","Express a model's improvement as a skill score against a baseline"],
theory:`
<h3>Why baselines come first</h3>
<p>A baseline is the simplest reasonable prediction. It tells you how hard the problem is and protects you from celebrating a complex model that is worse than common sense. In forecasting competitions, sophisticated methods often fail to beat simple statistical baselines. Always measure the gap.</p>
<h3>Four baselines every forecaster should know</h3>
<ul><li><b>Naive</b>: tomorrow equals today. ŷ<sub>t</sub> = y<sub>t−1</sub>. Hard to beat when the series wanders like a random walk.</li>
<li><b>Seasonal naive</b>: equal to the same period last cycle. ŷ<sub>t</sub> = y<sub>t−m</sub>, where <i>m</i> = 12 for monthly data with yearly seasonality.</li>
<li><b>Moving average</b>: the mean of the last <i>k</i> observations. Smooths noise but lags behind trends.</li>
<li><b>Historical mean</b>: the mean of everything seen so far. Excellent for a stable process, poor when there is trend or seasonality.</li></ul>
<h3>Measuring error</h3>
<p>Define the error at time <i>t</i> as <i>e<sub>t</sub></i> = <i>y<sub>t</sub></i> − <i>ŷ<sub>t</sub></i> (actual minus forecast). Over <i>n</i> test periods:</p>
<div class="eq">MAE = (1/n) Σ |eₜ| &nbsp;&nbsp;&nbsp; RMSE = √( (1/n) Σ eₜ² ) &nbsp;&nbsp;&nbsp; Bias = (1/n) Σ eₜ</div>
<ul><li><b>MAE</b> is in the unit of the target and easy to explain: "on average we miss by 9 units".</li>
<li><b>RMSE</b> squares errors before averaging, so large misses dominate. RMSE ≥ MAE always, and a big gap signals occasional large errors.</li>
<li><b>Bias</b> keeps the sign. With <i>e</i> = <i>y</i> − <i>ŷ</i>, positive bias means the forecast is systematically <b>too low</b>.</li>
<li><b>MAPE</b> = (100/n) Σ |eₜ / yₜ| is scale-free but explodes when actual values are near zero.</li></ul>
<h3>Skill score</h3>
<p>To report improvement fairly, compare against the baseline on the same test periods:</p>
<div class="eq">Skill = 1 − MAE<sub>model</sub> / MAE<sub>baseline</sub><small>0 means no better than the baseline, 1 means perfect, and a negative value means worse than the baseline.</small></div>`,
example:{title:"Scoring a naive forecast by hand",setup:"Monthly demand for four months was 100, 110, 105, 120. The naive forecast for each month is the previous month's value.",
steps:["Forecasts for months 2–4: 100, 110, 105. Actuals: 110, 105, 120.","Errors <i>e = y − ŷ</i>: 110−100 = <b>10</b>, 105−110 = <b>−5</b>, 120−105 = <b>15</b>.","MAE = (10 + 5 + 15) / 3 = <b>10</b> units.","RMSE = √((100 + 25 + 225)/3) = √116.7 ≈ <b>10.8</b>. It is slightly above MAE because of the 15-unit miss.","Bias = (10 − 5 + 15)/3 ≈ <b>+6.7</b>, so the naive forecast runs low during this upward trend.","If a new model scores MAE = 8 on the same months, its skill = 1 − 8/10 = <b>0.20</b>, a 20% improvement over naive."],
result:"Report every model as an improvement over a named baseline on identical test periods. A raw MAE has no context."},
lab:{title:"Baseline bake-off",ask:"Can a simple rule beat “same as last month”?",intro:"Two years of monthly demand with trend and yearly seasonality. Each method forecasts the second year one month ahead. Compare errors.",
inputs:[{id:"m",label:"Method",options:[["naive","Naive (last month)"],["ma","Moving average"],["seasonal","Seasonal naive (12 months ago)"],["mean","Historical mean"]],value:"naive"},{id:"k",label:"Moving-average window k",min:2,max:12,value:3,when:{m:"ma"}},{id:"sel",label:"Inspect month",min:13,max:24,value:18,play:true}],
run:({m,k,sel})=>{
  const fc=t=>m==="naive"?demand[t-1]:m==="seasonal"?demand[t-12]:m==="mean"?mean(demand.slice(0,t)):mean(demand.slice(t-k,t));
  const test=[...Array(12)].map((_,i)=>i+12),err=test.map(t=>demand[t]-fc(t));
  const naiveMae=mean(test.map(t=>Math.abs(demand[t]-demand[t-1])));
  const mae=mean(err.map(Math.abs)),rmse=Math.sqrt(mean(err.map(e=>e*e))),bias=mean(err),skill=1-mae/naiveMae;
  const t0=sel-1,e0=demand[t0]-fc(t0);
  return `<p class="viz-read">Month ${sel}: actual ${demand[t0]}, forecast ${f(fc(t0),1)}, so the error is <b>${f(Math.abs(e0),1)}</b>. It adds ${f(Math.abs(e0)/12,2)} to the MAE, which averages the 12 gaps.</p>`+
  plot([{pts:demand.map((y,t)=>[t+1,y]),cls:"a",dots:true,label:"Actual demand"},{pts:test.map(t=>[t+1,fc(t)]),cls:"b",dots:true,label:"Forecast"}],{bands:[{a:12.5,b:24.5,cls:"off",label:"test year"}],segs:test.map(t=>[t+1,demand[t],fc(t),t===t0?"hl":"b"]),vlines:[{x:sel,label:"month "+sel,cls:"hl"}],x:[1,24.5],xl:"Month · dashed lines are errors",label:"Demand and forecast with the error for each test month"})+
  stats([["MAE",f(mae,1)],["RMSE",f(rmse,1)],["Bias (y − ŷ)",f(bias,1),bias>0?"forecast too low":"forecast too high"],["Skill vs naive",f(skill,2),"",skill>0.05?"good":skill<-0.05?"bad":""]])+
  V.columns(test.map(t=>({v:Math.abs(demand[t]-fc(t)),label:t+1,cls:t===t0?"hl":"a"})),{h:110,showAll:true,fmt:v=>f(v,0),ref:[{v:mae,label:"MAE "+f(mae,1),cls:"b"}],alt:"Absolute error for each test month"});
},
presets:[["Naive",{m:"naive"}],["Seasonal naive",{m:"seasonal"}],["Moving average, k = 12",{m:"ma",k:12}],["Historical mean",{m:"mean"}]],
try:["Which method has the lowest MAE? Explain why using the shape of the series.","Seasonal naive wins on MAE but has the largest bias. Relate this to the gentle upward trend: what does last year's value miss?","Increase the moving-average window from 2 to 12. Why does a long window perform so badly on a seasonal series?"]},
code:{title:"Baselines and metrics",src:String.raw`import numpy as np

y = np.array([100, 110, 105, 120, 118, 125])

naive = y[:-1]                 # forecast for t is y[t-1]
actual = y[1:]
err = actual - naive

mae = np.mean(np.abs(err))
rmse = np.sqrt(np.mean(err ** 2))
bias = np.mean(err)
print(f"MAE {mae:.1f}  RMSE {rmse:.1f}  bias {bias:+.1f}")

def skill(mae_model, mae_baseline):
    return 1 - mae_model / mae_baseline

print(skill(6.0, mae))         # > 0 means better than naive`},
insight:"Forecasting teams commonly publish skill relative to a seasonal-naive baseline because it is free, transparent and surprisingly strong. If a vendor cannot tell you how their model compares with seasonal naive on your data, you do not yet know whether it adds value.",
pitfalls:["Comparing a model and a baseline on different test periods.","Reporting MAPE when some actual values are zero or tiny, where it divides by almost nothing.","Ignoring bias. A model with low MAE that is always slightly low can still empty your shelves."],
terms:[["Baseline","A simple, transparent method that any model must beat."],["MAE","Mean absolute error, in the unit of the target."],["RMSE","Root mean squared error, which emphasises large misses."],["Skill score","1 − error of the model ÷ error of the baseline."]],
quiz:[
{q:"Actuals are [50, 60, 55] and forecasts are [52, 57, 60]. What is the MAE?",n:3.333,tol:.01,why:"Absolute errors are 2, 3 and 5. Their mean is 10/3 ≈ 3.33."},
{q:"Why is RMSE always at least as large as MAE?",o:["RMSE uses squared errors, which weight large misses more heavily","RMSE divides by n − 1","RMSE ignores negative errors","RMSE is computed on the training data"],a:0,why:"Squaring before averaging and then taking a square root (a quadratic mean) is always ≥ the arithmetic mean of absolute values. They are equal only when all errors have the same size."},
{q:"A model has MAE 8 and the naive baseline has MAE 10 on the same months. What is the skill score?",n:.2,tol:.005,why:"1 − 8/10 = 0.2, a 20% reduction in average error."},
{q:"Weekly ice-cream sales show a strong yearly pattern. Which baseline is the most sensible?",o:["Naive: last week's sales","Seasonal naive: the same week last year","Historical mean of all weeks","Always predict zero"],a:1,why:"Seasonal naive automatically captures the yearly cycle that the other simple methods miss."},
{q:"With errors defined as e = actual − forecast, the bias over the test set is +12. What does this mean?",o:["Forecasts are too high on average","Forecasts are too low on average","The model is unbiased","RMSE is 12"],a:1,why:"Positive actual − forecast means actuals exceed forecasts, so the forecasts run low."}
]},
{
body:"A good average score can hide a model that fails exactly when it matters. Test on later periods, separate ordinary from unusual months and watch for distribution shift.",
goals:["Design a time-respecting backtest with rolling forecast origins","Decompose an overall error into segment errors to expose hidden failures","Recognise covariate shift, concept drift and structural breaks"],
theory:`
<h3>Generalisation is about the future</h3>
<p>We never care how well a model fits the past. We care how well it will perform on data it has not seen. For time-dependent problems the unseen data lies in the <b>future</b>, so the test set must come <b>after</b> the training set. A random split lets the model peek at neighbouring future values and reports optimistic error.</p>
<h3>Rolling-origin backtesting</h3>
<p>Instead of one split, repeat the evaluation at several forecast origins: train on data up to month <i>T</i>, forecast month <i>T</i>+1, then move <i>T</i> forward and repeat. Averaging across origins gives a more stable estimate and shows whether performance degrades over time.</p>
<div class="eq">MAE<sub>backtest</sub> = (1/K) Σ<sub>k=1..K</sub> | y<sub>T<sub>k</sub>+h</sub> − ŷ<sub>T<sub>k</sub>+h | T<sub>k</sub></sub> |</div>
<h3>Averages hide segments</h3>
<p>Overall MAE is a weighted average of segment MAEs:</p>
<div class="eq">MAE = (n₁·MAE₁ + n₂·MAE₂) / (n₁ + n₂)</div>
<p>Ten ordinary months with MAE 4 and two promotion months with MAE 16 give an overall MAE of 6. That looks acceptable, yet promotions are exactly when stockouts are most expensive. Always slice errors by meaningful segments: promotions, holidays, new products, regions.</p>
<h3>Three ways the world changes under your model</h3>
<ul><li><b>Covariate shift</b>: the inputs change (new customer mix, a new sensor) but the relationship between inputs and outputs is the same.</li>
<li><b>Concept drift</b>: the relationship itself changes. The same price now produces different demand because a competitor launched.</li>
<li><b>Structural break</b>: a sudden, lasting change such as a factory shutdown, a pandemic or a policy change. Models trained only on earlier data cannot know about it.</li></ul>
<h3>Communicating uncertainty</h3>
<p>A point forecast should travel with an interval. A 90% prediction interval should contain the actual value about 90% of the time. If it only does so 70% of the time, your model is <b>overconfident</b>. Checking interval coverage on a backtest is a quick, revealing test.</p>`,
example:{title:"An average that hides a failure",setup:"A demand model is tested on 12 months. Ten are ordinary months and two contain promotions.",
steps:["Ordinary months: MAE₁ = 4 over n₁ = 10 months, a total absolute error of 40.","Promotion months: MAE₂ = 16 over n₂ = 2 months, a total of 32.","Overall MAE = (40 + 32)/12 = <b>6</b>. The headline number looks fine.","Share of error from promotions = 32 / 72 ≈ <b>44%</b>, produced by only 17% of the months.","Action: add promotion features (planned discount, ad spend), or route promotion months to a planner for manual review."],
result:"Segment your errors. The headline metric answers how good the model is on average. Decision-makers need to know when they can trust it."},
lab:{title:"Backtest through a structural break",ask:"Would a single overall score warn you that the world changed?",intro:"A stable series jumps to a new level at the break month. Each method forecasts one step ahead at every origin. Compare errors before and after the break.",
inputs:[{id:"m",label:"Method",options:[["mean","Mean of all history"],["naive","Last value"],["ma3","Mean of last 3"]],value:"mean"},{id:"b",label:"Break month",min:8,max:24,value:15},{id:"shift",label:"Size of level shift",min:-40,max:40,step:5,value:25}],
run:({m,b,shift})=>{
  const y=noise2.map((e,t)=>100+e+(t>=b?shift:0));
  const fc=t=>m==="naive"?y[t-1]:m==="ma3"?mean(y.slice(t-3,t)):mean(y.slice(0,t));
  const ts=[...Array(27)].map((_,i)=>i+3),e=t=>Math.abs(y[t]-fc(t));
  const before=mean(ts.filter(t=>t<b).map(e)),after=mean(ts.filter(t=>t>=b).map(e)),all=mean(ts.map(e));
  const read=`<p class="viz-read">Average error is <b>${f(before,1)}</b> before the break and <b>${f(after,1)}</b> after it${after>before*1.2?` (${f(after/Math.max(before,1e-9),1)}× worse)`:""}. A single overall score of ${f(all,1)} blends the two and hides ${after>before*1.2?"the jump":"nothing here"}.</p>`;
  return read+plot([{pts:y.map((v,t)=>[t,v]),cls:"a",dots:true,label:"Actual"},{pts:ts.map(t=>[t,fc(t)]),cls:"b",label:"One-step forecast"}],{bands:[{a:b-.5,b:29.5,cls:after>2*before?"bad":"off",label:"after the break"}],segs:ts.map(t=>[t,y[t],fc(t),"b"]),vlines:[{x:b-.5,label:"break at month "+b,cls:"hl"}],x:[0,29.5],xl:"Month",label:"Series with a level shift and one-step forecasts"})+
  bars([["Before the break",before],["After the break",after,after>2*before?"b":""],["Overall (what one score shows)",all,"off"]],{digits:1})+
  stats([["MAE before break",f(before,1)],["MAE after break",f(after,1),after>before?f(after/Math.max(before,1e-9),1)+"× the error before":"",after>2*before?"bad":""],["Overall MAE",f(all,1),"blends both periods"]])+
  note(m==="mean"?"The historical mean keeps averaging in the old level, so it adapts very slowly after the break.":m==="naive"?"Last value adapts after one step but passes all the noise straight into the forecast.":"A short window trades the two off: it adapts within a few steps and smooths some noise.");
},
presets:[["No shift",{shift:0}],["Shift +25, mean",{m:"mean",shift:25}],["Shift +25, last value",{m:"naive",shift:25}],["Late break",{b:24,shift:25}]],
try:["With a shift of +25, which method has the lowest MAE after the break? Which is best before it?","Set the shift to 0. Which method wins now, and why?","Imagine you only saw the overall MAE. Which conclusion would it hide?"]},
code:{title:"Rolling-origin evaluation",src:String.raw`import numpy as np

def rolling_backtest(y, forecast, start):
    """One-step-ahead errors with the origin rolling forward."""
    errors = []
    for t in range(start, len(y)):
        history = y[:t]                 # only the past is visible
        errors.append(y[t] - forecast(history))
    return np.array(errors)

last_value = lambda h: h[-1]
hist_mean = lambda h: np.mean(h)

y = np.array([100, 102, 99, 101, 100, 125, 126, 124, 127, 125])
for name, fc in [("naive", last_value), ("mean", hist_mean)]:
    e = rolling_backtest(y, fc, start=3)
    print(name, "MAE before:", np.abs(e[:2]).mean().round(1),
          "after:", np.abs(e[2:]).mean().round(1))`},
insight:"Production forecasting teams keep a <b>backtest dashboard</b> that shows error by segment and over time. Most model degradation in industry is gradual drift, not a dramatic crash, and is invisible in a single aggregate metric. A monthly review of segment errors catches it early.",
pitfalls:["Randomly shuffling time-series data before splitting, which leaks the future into training.","Tuning a model repeatedly on the same test months until it looks good, which turns the test set into training data.","Reporting a point forecast without an interval or any statement of uncertainty."],
terms:[["Backtest","Evaluating a forecasting method at several historical origins using only past data each time."],["Concept drift","A change in the relationship between inputs and the target."],["Structural break","A sudden, persistent change in the level or behaviour of a series."],["Prediction interval","A range expected to contain the future value with a stated probability."]],
quiz:[
{q:"Why should you <b>not</b> use a random train/test split to evaluate a monthly sales forecast?",o:["Random splits are slower to compute","Future months leak into training, giving optimistic errors","It makes the test set too small","Random splits only work for classification"],a:1,why:"With a random split the model trains on months after some test months, which it could never see in deployment."},
{q:"Ten ordinary months have MAE 4 and two promotion months have MAE 16. What is the overall MAE?",n:6,tol:.01,why:"(10×4 + 2×16)/12 = 72/12 = 6."},
{q:"After a competitor launches, the same price now produces lower demand than before. This is best described as:",o:["Covariate shift","Concept drift","Label noise","Overfitting"],a:1,why:"The input (price) is unchanged but its relationship to the target changed. That is concept drift."},
{q:"Which practices make a forecast evaluation more trustworthy?",o:["Backtesting from several forecast origins","Reporting errors separately for important segments","Checking prediction-interval coverage","Re-tuning on the test months until the error is lowest"],a:[0,1,2],why:"The first three expose instability, hidden failures and overconfidence. Tuning on the test months makes the test estimate meaningless."},
{q:"A model's 90% prediction intervals contained the actual value in only 70% of test months. What does this indicate?",o:["The intervals are too wide","The intervals are too narrow, so the model is overconfident","The point forecasts are biased high","Nothing. 70% is close enough"],a:1,why:"Coverage below the nominal level means the intervals understate the real uncertainty."}
]}
]};
})();
