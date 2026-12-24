// Module 6 · Probability and statistics — robust summaries, conditional probability and Bayes' rule.
(()=>{
const {f,pct,stats,plot,note,table,bars,mean,sum,V,W}=LabKit;
const quantile=(xs,p)=>{const s=[...xs].sort((a,b)=>a-b),pos=(s.length-1)*p,lo=Math.floor(pos);return s[lo]+(s[Math.min(lo+1,s.length-1)]-s[lo])*(pos-lo);};
const median=xs=>quantile(xs,.5);

(globalThis.COURSE_CONTENT??={}).stats={
overview:"Uncertainty is the native language of AI. This module teaches you to summarise data robustly, to reason with conditional probabilities without falling into the base-rate trap, and to use Bayes' rule, the logic behind every alarm, test and classifier threshold.",
outcomes:["Choose robust summaries (median, IQR, MAD) when data are skewed or contain outliers","Build contingency tables and compute joint, marginal and conditional probabilities","Apply Bayes' rule in probability and odds form, and explain the base-rate fallacy"],
rubric:[["Table","Builds a complete 2 × 2 table of flags and defects whose counts add up to the total."],["Conditional probabilities","Computes P(defect | flag) and P(flag | defect) and explains the difference."],["Base rate","Shows how the defect rate changes the reliability of a flag, with numbers."],["Recommendation","Suggests how to improve flag reliability, such as lowering false positives or adding a second test."]],
lessons:[
{
body:"A single number can summarise a dataset, or badly misrepresent it. Compare mean, median and trimmed mean, measure spread, and handle outliers deliberately.",
goals:["Compute mean, median, trimmed mean, variance, standard deviation and IQR","Explain why the median and the IQR are robust to outliers while the mean and SD are not","Use z-scores and percentiles to describe where a value sits in a distribution"],
theory:`
<h3>Centre: mean, median, trimmed mean</h3>
<p>The <b>mean</b> x̄ = (1/n) Σ xᵢ uses every value's magnitude, so one extreme value can drag it far. The <b>median</b> is the middle value of the sorted data (the average of the two middle values when <i>n</i> is even), and only the order matters. A <b>trimmed mean</b> drops a fixed share of the smallest and largest values before averaging, a compromise between the two.</p>
<p>The <b>breakdown point</b> makes robustness precise: it is the fraction of data that can be corrupted arbitrarily before the statistic becomes arbitrary. For the mean it is 0, since a single value can move it anywhere. For the median it is 50%.</p>
<h3>Spread: variance, SD, IQR, MAD</h3>
<div class="eq">s² = Σ (xᵢ − x̄)² / (n − 1) &nbsp;&nbsp;&nbsp; s = √s²<small>Dividing by n − 1 (Bessel's correction) gives an unbiased estimate of the population variance from a sample. Use n when the data are the whole population.</small></div>
<p>Because deviations are squared, the SD is even more sensitive to outliers than the mean. Robust alternatives:</p>
<ul><li><b>IQR</b> = Q3 − Q1, the width of the middle 50% of the data. A common outlier rule flags values beyond Q1 − 1.5·IQR or Q3 + 1.5·IQR (the box-plot whiskers).</li>
<li><b>MAD</b> = median(|xᵢ − median|), the median absolute deviation.</li></ul>
<h3>Skew</h3>
<p>Income, delivery times, house prices and response latencies are <b>right-skewed</b>: most values are moderate, with a long tail of large ones. In skewed data the mean exceeds the median, and the median is usually the better "typical value" to report.</p>
<h3>Standardising: z-scores</h3>
<div class="eq">z = (x − μ) / σ</div>
<p>A z-score counts how many standard deviations a value lies from the mean, making values on different scales comparable. For roughly normal data, about 68% of values lie within ±1σ, 95% within ±2σ and 99.7% within ±3σ.</p>`,
example:{title:"Delivery times with a stuck parcel",setup:"Delivery times in days: [2, 3, 3, 4, 5, 5, 6, 30]. One parcel was stuck in customs.",
steps:["Mean = 58/8 = <b>7.25</b> days. Only one of the eight deliveries took longer than that.","Median = (4 + 5)/2 = <b>4.5</b> days, a far better \"typical\" delivery.","Trimmed mean (drop 1 from each end): (3 + 3 + 4 + 5 + 5 + 6)/6 = <b>4.33</b> days.","Without the outlier, SD ≈ 1.4 days. With it, SD ≈ 9.3. One value inflated the spread more than sixfold.","Q1 = 3 and Q3 = 5.25, so IQR = 2.25. The upper fence is 5.25 + 1.5·2.25 = 8.6, and the value 30 is flagged as an outlier."],
result:"Report the median and IQR for skewed or messy data, investigate flagged outliers, and never delete them silently. The stuck parcel may be the most important data point in the set."},
lab:{title:"Outlier stress test",ask:"One parcel is stuck for days. What is the “typical” delivery time now?",intro:"Seven normal measurements plus one value you control. Watch which statistics move.",
inputs:[{id:"x",label:"Eighth value",min:0,max:200,value:20}],
run:({x})=>{
  const xs=[12,14,15,15,16,18,19,x],s=[...xs].sort((a,b)=>a-b),m=mean(xs),sd=Math.sqrt(sum(xs.map(v=>(v-m)**2))/(xs.length-1));
  const q1=quantile(xs,.25),q3=quantile(xs,.75),iqr=q3-q1,med=median(xs),mad=median(xs.map(v=>Math.abs(v-med)));
  const trim=mean(s.slice(1,-1)),fence=q3+1.5*iqr,low=q1-1.5*iqr,flag=x>fence||x<low;
  const top=Math.max(30,x*1.08);
  const viz=`<p class="viz-read">The median stays at <b>${f(med,1)}</b>, while the mean is pulled to <b>${f(m,1)}</b> by the eighth value. The shaded band is the middle half of the data (IQR).</p>`+
  V.strip([...xs.slice(0,7).map(v=>({x:v,cls:"a"})),{x,cls:flag?"bad":"hl",title:"your value"}],{x:[0,top],n:5,fmt:v=>f(v,0),shade:[{a:q1,b:q3,cls:"a",label:"IQR"}],marks:[{x:med,label:"median "+f(med,1),cls:"c"},{x:m,label:"mean "+f(m,1),cls:"b"},...(fence<top?[{x:fence,label:"fence "+f(fence,1),cls:"bad"}]:[])],alt:"Dot plot with mean, median and IQR"});
  return viz+stats([["Mean",f(m,2),"",Math.abs(m-med)>3?"bad":""],["Median",f(med,2),"","good"],["Trimmed mean",f(trim,2),"drops 1 from each end"],["Std dev",f(sd,2),"",sd>10?"bad":""],["IQR",f(iqr,2),"","good"],["MAD",f(mad,2),"","good"]])+
  note(flag?`Flagged: ${f(x,0)} lies outside the 1.5·IQR fences [${f(low,1)}, ${f(fence,1)}].`:"Not flagged by the 1.5·IQR rule.",flag?"warn":"");
},
presets:[["Ordinary parcel",{x:17}],["Stuck parcel",{x:200}],["Instant delivery",{x:0}]],
try:["Move the value from 20 to 200. How far does the mean move? And the median?","Which spread measure barely changes? Why?","Set the value to 0. Is it flagged as an outlier?"]},
code:{title:"Robust summaries in Python",src:String.raw`import statistics as st
import numpy as np

days = [2, 3, 3, 4, 5, 5, 6, 30]
print(st.mean(days), st.median(days))        # 7.25 4.5
print(round(st.stdev(days), 2))              # sample SD (n - 1)

q1, q3 = np.percentile(days, [25, 75])
iqr = q3 - q1
outliers = [d for d in days if d > q3 + 1.5 * iqr or d < q1 - 1.5 * iqr]
print(iqr, outliers)                         # 2.25 [30]

from scipy import stats                      # optional
print(stats.trim_mean(days, 0.125))          # drops 1 from each end
print(stats.median_abs_deviation(days))

z = (130 - 100) / 15                         # z-score
print(z)                                     # 2.0`},
insight:"Service-level reporting in technology companies is almost always percentile-based (median, p95, p99) rather than mean-based, for exactly the reasons in this lesson. A mean response time can look healthy while a meaningful minority of users suffer long delays. You will apply this in the deployment module.",
pitfalls:["Reporting only the mean for skewed data such as incomes, prices or durations.","Deleting outliers automatically. They may be errors, or they may be the most important events.","Mixing sample (n − 1) and population (n) formulas without saying which you used."],
terms:[["Median","The middle value of sorted data, with a 50% breakdown point."],["IQR","Q3 − Q1, the spread of the middle half of the data."],["Trimmed mean","The mean after removing a fixed share of the extreme values."],["z-score","(x − μ)/σ, the distance from the mean in standard deviations."]],
quiz:[
{q:"What is the median of [7, 1, 9, 4]?",n:5.5,tol:.001,why:"Sorted: [1, 4, 7, 9]. The middle two average to (4 + 7)/2 = 5.5."},
{q:"What is the mean of [2, 3, 100]?",n:35,why:"105/3 = 35, while the median is 3. One extreme value dominates the mean."},
{q:"A city report summarises a typical house price. Prices are strongly right-skewed. What should it report?",o:["The mean, because it uses all the data","The median, because it is robust to the long upper tail","The maximum","The mode of the raw prices"],a:1,why:"In right-skewed data a few very expensive houses inflate the mean. The median reflects a typical house."},
{q:"Test scores have mean 100 and SD 15. What is the z-score of 130?",n:2,why:"(130 − 100)/15 = 2."},
{q:"What is the population standard deviation (divide by n) of [2, 4, 4, 4, 5, 5, 7, 9]?",n:2,tol:.001,why:"The mean is 5. Squared deviations sum to 32, 32/8 = 4, and √4 = 2."}
]},
{
body:"Conditioning means restricting attention to the cases where something is known to be true. Use contingency tables to compute joint, marginal and conditional probabilities without confusion.",
goals:["Build a 2 × 2 contingency table and read joint and marginal probabilities from it","Compute P(A | B) = P(A ∩ B)/P(B) and explain why it differs from P(B | A)","Test for independence and connect conditional probability to precision and recall"],
theory:`
<h3>Joint, marginal, conditional</h3>
<p>For two events, say A = "part is defective" and B = "part is flagged", a <b>contingency table</b> counts every combination:</p>
<table><thead><tr><th></th><th>Defective</th><th>Good</th><th>Total</th></tr></thead><tbody>
<tr><td><b>Flagged</b></td><td>a (true positives)</td><td>b (false positives)</td><td>a + b</td></tr>
<tr><td><b>Not flagged</b></td><td>c (false negatives)</td><td>d (true negatives)</td><td>c + d</td></tr>
<tr><td><b>Total</b></td><td>a + c</td><td>b + d</td><td>N</td></tr></tbody></table>
<ul><li><b>Joint</b>: P(defective and flagged) = a / N.</li>
<li><b>Marginal</b>: P(flagged) = (a + b) / N. It ignores the other variable.</li>
<li><b>Conditional</b>: restrict to one row or column, so the <b>denominator changes</b>.</li></ul>
<div class="eq">P(A | B) = P(A ∩ B) / P(B)</div>
<p>P(defective | flagged) = a / (a + b) restricts to the flagged <b>row</b>. P(flagged | defective) = a / (a + c) restricts to the defective <b>column</b>. Same numerator, different denominators, and often wildly different values.</p>
<h3>These are classifier metrics</h3>
<p>You have already met these quantities under other names: P(defective | flagged) is <b>precision</b>, and P(flagged | defective) is <b>recall</b> (also called sensitivity). The machine-learning module builds on this table.</p>
<h3>Independence</h3>
<p>A and B are <b>independent</b> if knowing B tells you nothing about A: P(A | B) = P(A), or equivalently P(A ∩ B) = P(A)·P(B). If the defect rate among flagged parts equals the overall defect rate, the flag is useless.</p>
<h3>Think in natural frequencies</h3>
<p>Research on statistical reasoning shows that people solve conditional-probability problems far more accurately when the problem is stated as counts ("5 out of 20 flagged parts") than as percentages. When in doubt, imagine 1,000 cases and fill in the table.</p>`,
example:{title:"Inspecting 1,000 parts",setup:"Of 1,000 parts, 50 are defective. The inspection flags 45 of the defective parts and 95 of the 950 good parts.",
steps:["Fill the table: a = 45, c = 5, b = 95, d = 855. Flagged total = 140.","P(flagged | defective) = 45/50 = <b>90%</b>. The inspection catches most defects.","P(defective | flagged) = 45/140 ≈ <b>32%</b>. Most flags are false alarms.","P(defective) = 50/1000 = 5%, so a flag raises the defect probability from 5% to 32%, more than six times higher, and the events are not independent.","P(defective | not flagged) = 5/860 ≈ <b>0.6%</b>. A clear part is very likely good."],
result:"Always ask \"out of what?\" The denominator of a conditional probability is the condition. Confusing P(A | B) with P(B | A) is one of the most consequential errors in data analysis."},
lab:{title:"Contingency-table builder",ask:"Out of the flagged parts, how many are really defective?",intro:"Set the four cell counts. Every probability is recomputed, so you can check which denominator each one uses.",
inputs:[{id:"a",label:"Flagged & defective (TP)",min:0,max:100,value:5},{id:"b",label:"Flagged & good (FP)",min:0,max:100,value:15},{id:"c",label:"Not flagged & defective (FN)",min:0,max:100,value:5},{id:"d",label:"Not flagged & good (TN)",min:0,max:300,value:75},{id:"given",label:"Condition on",options:[["flag","the part is flagged"],["defect","the part is defective"],["none","nothing (whole table)"]],value:"flag",wide:true}],
run:({a,b,c,d,given})=>{
  const N=a+b+c+d;if(!N)return note("Enter at least one part.","warn");
  const w=W(),H=190,fw=Math.max(a+b?46:0,(a+b)/N*w),nw=w-fw-4,col=(x,cw,top,bot,tl,bl,keep)=>{
    const tot=top+bot,ht=tot?top/tot*H:0;let g="";
    const cell=(y,h,cls,lab,n,on)=>h>0?V.rect(x,y,cw,h,"cell "+(on?(lab==="TP"&&given!=="none"?"hl":cls):cls+" dim"),4)+(h>16&&cw>34?V.t(x+cw/2,y+h/2+4,lab+" "+n,on?"ink":"tick"):""):"";
    g+=cell(0,ht,"b",tl,top,keep[0])+cell(ht+2,H-ht-2,"c",bl,bot,keep[1]);return g;};
  const keepF=given==="flag"?[1,1]:given==="defect"?[1,0]:[1,1],keepN=given==="flag"?[0,0]:given==="defect"?[1,0]:[1,1];
  const num=given==="flag"?a:given==="defect"?a:a+c,den=given==="flag"?a+b:given==="defect"?a+c:N;
  const mosaic=V.svg(w,H+40,col(0,fw,a,b,"TP",'FP',keepF)+col(fw+4,nw,c,d,"FN","TN",keepN)+
    V.t(fw/2,H+18,"flagged ("+(a+b)+")","tick")+V.t(fw+4+nw/2,H+18,"not flagged ("+(c+d)+")","tick")+(given==="flag"?V.rect(-1,-1,fw+2,H+2,"stroke-hl",5):""),"Mosaic of flagged versus defective parts");
  const read=given==="none"?`Defects are ${a+c} of ${N} parts: P(defective) = <b>${pct((a+c)/N)}</b>.`:given==="flag"?`Keep only the flagged column (${a+b} parts). ${a} of them are defective, so P(defective | flag) = ${a}/${a+b||"0"} = <b>${a+b?pct(a/(a+b)):"undefined"}</b>.`:`Keep only the defective cells (${a+c} parts). ${a} of them were flagged, so P(flag | defective) = ${a}/${a+c||"0"} = <b>${a+c?pct(a/(a+c)):"undefined"}</b>.`;
  const r=(x,y)=>y?f(x/y*100,1)+"%":"undefined";
  const pD=(a+c)/N,pDF=a+b?a/(a+b):NaN,indep=Number.isFinite(pDF)&&Math.abs(pDF-pD)<.01;
  return `<p class="viz-read">${read}</p>`+mosaic+table(["","Defective","Good","Total"],[["<b>Flagged</b>",a,b,a+b],["<b>Not flagged</b>",c,d,c+d],["<b>Total</b>",a+c,b+d,N]])+
  stats([["P(defective)",r(a+c,N),"base rate"],["P(defective | flag)",r(a,a+b),"precision: the flagged row"],["P(flag | defective)",r(a,a+c),"recall: the defective column"],["P(defective | no flag)",r(c,c+d)]])+
  note(indep?"P(defective | flag) ≈ P(defective): the flag carries <b>no information</b>, since the events are independent.":"Compare the two conditionals. They share the numerator a but use different denominators.",indep?"warn":"");
},
presets:[["Lesson table ÷ 5",{a:9,b:19,c:1,d:171,given:"flag"},"example"],["Recall view",{given:"defect"}],["Independent flag",{a:5,b:45,c:5,d:45,given:"flag"}]],
try:["Recreate the lesson's table (45, 95, 5, 855 scaled down: try 9, 19, 1, 171). Is precision about 32%?","Find cell values that make the flag independent of defects.","Raise FP while keeping TP fixed. Which conditional falls, and which stays the same?"]},
code:{title:"Conditional probabilities with pandas",src:String.raw`import pandas as pd

parts = pd.DataFrame({
    "defective": [1] * 50 + [0] * 950,
    "flagged":   [1] * 45 + [0] * 5 + [1] * 95 + [0] * 855,
})
table = pd.crosstab(parts.flagged, parts.defective, margins=True)
print(table)

p_def_given_flag = parts.loc[parts.flagged == 1, "defective"].mean()
p_flag_given_def = parts.loc[parts.defective == 1, "flagged"].mean()
print(round(p_def_given_flag, 3), p_flag_given_def)   # 0.321 0.9

# Independence check
print(parts.defective.mean(), p_def_given_flag)        # 0.05 vs 0.321`},
insight:"Swapping conditionals is so common in courtrooms that it has a name, the \"prosecutor's fallacy\": confusing P(evidence | innocent) with P(innocent | evidence). In AI products the same confusion appears when a vendor quotes 95% sensitivity and buyers hear \"95% of alerts are real\". Clarifying the denominator is often the most valuable thing an analyst says in a meeting.",
pitfalls:["Using the wrong denominator: dividing by all defects when the question conditions on flags.","Assuming P(A | B) = P(B | A).","Concluding a flag is useful without comparing P(A | B) with the base rate P(A)."],
terms:[["Joint probability","P(A ∩ B), the probability that both events happen."],["Marginal probability","The probability of one event, summed over the other."],["Conditional probability","P(A | B) = P(A ∩ B)/P(B)."],["Independence","P(A | B) = P(A): B carries no information about A."]],
quiz:[
{q:"Of 20 flagged parts, 5 are defective. What is P(defective | flagged)? (decimal)",n:.25,tol:.001,why:"Restrict to the flagged parts: 5/20 = 0.25."},
{q:"P(A ∩ B) = 0.12 and P(B) = 0.4. What is P(A | B)?",n:.3,tol:.001,why:"0.12 / 0.4 = 0.3."},
{q:"A and B are independent. Which statement must hold?",o:["P(A | B) = P(A)","P(A | B) = P(B | A)","P(A ∩ B) = 0","P(A) + P(B) = 1"],a:0,why:"Independence means knowing B does not change the probability of A."},
{q:"Of 200 customers, 30 churned. Of the 50 who complained, 15 churned. What is P(churn | complaint)? (decimal)",n:.3,tol:.001,why:"15/50 = 0.30, double the base rate of 30/200 = 0.15."},
{q:"Which statement about P(rain | clouds) and P(clouds | rain) is correct?",o:["They are always equal","They generally differ, because they condition on different events","P(clouds | rain) is always smaller","Both equal P(rain)"],a:1,why:"Almost all rainy days are cloudy, but many cloudy days are dry, so the two conditionals differ."}
]},
{
body:"Bayes' rule converts P(evidence | cause) into P(cause | evidence) using the base rate. Learn it in probability and odds form, and see why rare events make even accurate tests unreliable.",
goals:["Apply Bayes' rule to compute a posterior from a prior, sensitivity and false-positive rate","Use the odds form with likelihood ratios for fast sequential updating","Explain the base-rate fallacy and how to improve the reliability of alerts"],
theory:`
<h3>Bayes' rule</h3>
<p>Bayes' rule reverses a conditional probability:</p>
<div class="eq">P(D | +) = P(+ | D) · P(D) / P(+)<small>where P(+) = P(+ | D)·P(D) + P(+ | ¬D)·P(¬D) (the law of total probability)</small></div>
<ul><li><b>Prior</b> P(D): the base rate before seeing evidence, such as the defect rate.</li>
<li><b>Likelihood</b> P(+ | D): the sensitivity, or how often the test fires on true cases.</li>
<li><b>False-positive rate</b> P(+ | ¬D): how often it fires on non-cases. Specificity = 1 − FPR.</li>
<li><b>Posterior</b> P(D | +): what we actually want to know after seeing a positive.</li></ul>
<h3>The base-rate fallacy</h3>
<p>When the condition is rare, false positives from the large healthy group can outnumber true positives from the small affected group, even with an accurate test. Ignoring the prior and reading the sensitivity as the posterior is the <b>base-rate fallacy</b>.</p>
<h3>Odds form: the fastest way to update</h3>
<p>Odds are p/(1 − p). Bayes' rule becomes a single multiplication:</p>
<div class="eq">posterior odds = prior odds × LR &nbsp;&nbsp;&nbsp; where LR = sensitivity / FPR</div>
<p>A test with 90% sensitivity and 5% FPR has a positive likelihood ratio of 18: a positive result multiplies the odds by 18. With independent tests you can multiply likelihood ratios one after another. That is why a second, independent confirmation test is so powerful.</p>
<h3>Improving alert reliability</h3>
<p>Since posterior odds = prior odds × sensitivity/FPR, you can raise P(D | +) by (1) <b>lowering the FPR</b>, which is usually the most effective lever when D is rare, (2) <b>raising the prior</b> by testing only a higher-risk subgroup, or (3) <b>adding an independent test</b>. Raising sensitivity alone helps little when false positives dominate.</p>`,
example:{title:"An accurate test for a rare defect",setup:"1% of parts are defective. The test detects 95% of defects and wrongly flags 5% of good parts.",
steps:["Imagine 10,000 parts: <b>100</b> defective and <b>9,900</b> good.","True positives: 95% of 100 = <b>95</b>. False positives: 5% of 9,900 = <b>495</b>.","P(defective | +) = 95 / (95 + 495) = 95/590 ≈ <b>16.1%</b>. Five out of six alarms are false.","Odds form: prior odds = 1/99. LR = 0.95/0.05 = 19. Posterior odds = 19/99 ≈ 0.192, so p = 0.192/1.192 ≈ 16.1% ✓.","Add a second independent positive test: odds = 0.192 × 19 ≈ 3.65, so p ≈ <b>78.5%</b>."],
result:"For rare events, the false-positive rate, not the sensitivity, decides whether alerts can be trusted. Quote P(D | +) at the deployment base rate, never just the sensitivity."},
lab:{title:"Bayes calculator with natural frequencies",ask:"A 95%-accurate test says “defective”. How worried should you be?",intro:"Set the base rate and the test's error rates. Results are shown per 10,000 cases.",
inputs:[{id:"prev",label:"Base rate P(D) %",min:.1,max:50,step:.1,value:1},{id:"sens",label:"Sensitivity P(+ | D) %",min:50,max:100,step:.5,value:95},{id:"fpr",label:"False-positive rate P(+ | ¬D) %",min:.1,max:30,step:.1,value:5}],
run:({prev,sens,fpr})=>{
  const N=10000,D=N*prev/100,H=N-D,tp=D*sens/100,fp=H*fpr/100,post=tp/(tp+fp),lr=sens/fpr;
  const odds2=post/(1-post)*lr,post2=odds2/(1+odds2),npv=(H-fp)/((H-fp)+(D-tp));
  const k=x=>Math.max(.04,Math.sqrt(x/N));
  const tree=V.tree({label:"10,000 parts",sub:"tested",cls:"a",kids:[
    {label:"Defective",sub:f(D,0),cls:"b",w:k(D),edge:f(prev,1)+"%",kids:[{label:"Test +",sub:"TP "+f(tp,0),cls:"hl",w:k(tp),edge:f(sens,1)+"%"},{label:"Test −",sub:"FN "+f(D-tp,0),cls:"off",w:k(D-tp)}]},
    {label:"Good",sub:f(H,0),cls:"c",w:k(H),edge:f(100-prev,1)+"%",kids:[{label:"Test +",sub:"FP "+f(fp,0),cls:"bad",w:k(fp),edge:f(fpr,1)+"%"},{label:"Test −",sub:"TN "+f(H-fp,0),cls:"off",w:k(H-fp)}]}]},{alt:"Probability tree of 10,000 tested parts"});
  return `<p class="viz-read">${f(tp+fp,0)} parts test positive: ${f(tp,0)} truly defective and ${f(fp,0)} good. So P(D | +) = ${f(tp,0)} / ${f(tp+fp,0)} = <b>${pct(post)}</b>.</p>`+tree+stats([["P(D | +)",pct(post),"posterior",post<.5?"bad":"good"],["Likelihood ratio",f(lr,1),"× the odds on a positive"],["After 2nd positive",pct(post2),"independent repeat test"],["P(¬D | −)",pct(npv,2),"negative predictive value"]])+
  bars([["True positives",tp,"c"],["False positives",fp,"b"]],{digits:0})+
  table(["per 10,000","Positive","Negative"],[["Defective ("+f(D,0)+")",f(tp,0),f(D-tp,0)],["Good ("+f(H,0)+")",f(fp,0),f(H-fp,0)]])+
  note(fp>tp?`False positives outnumber true positives ${f(fp/Math.max(tp,1e-9),1)} to 1, which is why the posterior is low despite high sensitivity.`:"True positives dominate, so a positive result is trustworthy.",fp>tp?"warn":"good");
},
presets:[["Rare defect",{prev:1,sens:95,fpr:5}],["Common defect (20%)",{prev:20,sens:95,fpr:5}],["Perfect sensitivity",{prev:1,sens:100,fpr:5}],["FPR 1%",{prev:1,sens:95,fpr:1}]],
try:["Keep the test fixed and raise the base rate from 1% to 20%. How does P(D | +) change?","At a 1% base rate, compare raising sensitivity to 100% with lowering the FPR to 1%. Which helps more?","How high does the base rate need to be before a positive result is more likely true than false?"]},
code:{title:"Bayes' rule in code",src:String.raw`def posterior(prior, sensitivity, fpr):
    tp = sensitivity * prior
    fp = fpr * (1 - prior)
    return tp / (tp + fp)

p = posterior(0.01, 0.95, 0.05)
print(round(p, 3))                         # 0.161

# Odds form and sequential updating
def update_odds(prob, likelihood_ratio):
    odds = prob / (1 - prob) * likelihood_ratio
    return odds / (1 + odds)

lr = 0.95 / 0.05                           # 19
print(round(update_odds(0.01, lr), 3))     # 0.161 first positive
print(round(update_odds(p, lr), 3))        # 0.785 second positive`},
insight:"Fraud detection, predictive maintenance and medical screening all operate at low base rates, so alert precision is a constant battle. Mature teams use two-stage designs: a sensitive, cheap first screen followed by a specific, more expensive confirmation, such as a model followed by a human analyst. That is Bayesian updating built into the workflow.",
pitfalls:["Reporting sensitivity as if it were the probability that an alert is correct.","Evaluating an alerting model on a balanced test set and then deploying it at a 1% base rate.","Multiplying likelihood ratios for tests that are not independent, such as two readings from the same faulty sensor."],
terms:[["Prior","The probability before observing evidence (the base rate)."],["Posterior","The probability after updating on evidence."],["Likelihood ratio","Sensitivity ÷ false-positive rate: the factor applied to the odds."],["Base-rate fallacy","Ignoring the prior when interpreting evidence."]],
quiz:[
{q:"There are 10 defective parts and 5 of them were flagged. What fraction of defects was caught? (decimal)",n:.5,tol:.001,why:"P(flag | defect) = 5/10 = 0.5. This is the recall or sensitivity."},
{q:"Prevalence 1%, sensitivity 90%, false-positive rate 9%. What is P(D | +)? (decimal, ±0.005)",n:.0917,tol:.005,why:"0.009 / (0.009 + 0.0891) = 0.009/0.0981 ≈ 0.092. Fewer than 1 in 10 positives is real."},
{q:"A test is 99% sensitive, yet most positive results are false. What is the most likely reason?",o:["The test is broken","The condition is rare, so false positives from the large negative group dominate","Sensitivity was miscalculated","Positive results are random"],a:1,why:"This is the base-rate effect: even a small FPR applied to a huge negative group produces many false alarms."},
{q:"Prior odds are 1:4 (probability 0.2) and the likelihood ratio is 8. What is the posterior probability? (decimal)",n:.667,tol:.005,why:"Posterior odds = 0.25 × 8 = 2, so p = 2/(1 + 2) ≈ 0.667."},
{q:"Defects are rare (0.5%). Which change most improves the share of flags that are real defects?",o:["Raise sensitivity from 95% to 99%","Halve the false-positive rate","Test more parts","Report results faster"],a:1,why:"Posterior odds scale with sensitivity/FPR. Halving the FPR doubles the likelihood ratio, while the sensitivity change adds about 4%."}
]}
]};
})();
