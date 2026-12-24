// Module 3 · Data analysis — tables and arrays, missing data, and choosing honest visuals.
(()=>{
const {f,stats,table,note,plot,mean,sum,V,W,limit,esc}=LabKit;
// Draw a matrix of numbers as SVG cells. cls(i,j) picks a highlight class for each cell.
const mat=(a,x0,y0,cs,cls,lab)=>a.map((row,i)=>row.map((v,j)=>V.rect(x0+j*(cs+3),y0+i*(cs+3),cs,cs,"cell "+(cls(i,j)||""),5)+V.t(x0+j*(cs+3)+cs/2,y0+i*(cs+3)+cs/2+4.5,lab?lab(v):f(v,1),"cell-label "+(cls(i,j)||""))).join("")).join("");
const fitLine=pts=>{const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),mx=mean(xs),my=mean(ys);let a=0,b=0;pts.forEach(([x,y])=>{a+=(x-mx)*(y-my);b+=(x-mx)**2;});const m=a/b;return x=>my+m*(x-mx);};
// Deterministic standard normals (seeded LCG + Box–Muller) for the scatter lab.
const normals=(()=>{let s=12345;const u=()=>((s=(s*1103515245+12345)%2147483648)+.5)/2147483648;const out=[];
  for(let i=0;i<40;i++){const a=u(),b=u();out.push([Math.sqrt(-2*Math.log(a))*Math.cos(2*Math.PI*b),Math.sqrt(-2*Math.log(a))*Math.sin(2*Math.PI*b)]);}return out;})();
const pearson=(xs,ys)=>{const mx=mean(xs),my=mean(ys);let sxy=0,sxx=0,syy=0;xs.forEach((x,i)=>{sxy+=(x-mx)*(ys[i]-my);sxx+=(x-mx)**2;syy+=(ys[i]-my)**2;});return sxy/Math.sqrt(sxx*syy);};
const sd=xs=>{const m=mean(xs);return Math.sqrt(sum(xs.map(x=>(x-m)**2))/(xs.length-1));};

(globalThis.COURSE_CONTENT??={}).data={
overview:"Real data is messy, incomplete and easy to misread. This module builds the habits of a careful analyst: represent data in tidy tables and arrays, reason about why values are missing before you fill them, and choose charts that answer the question honestly.",
outcomes:["Describe data with shapes, axes and tidy-table principles in pandas and NumPy","Classify missing data as MCAR, MAR or MNAR and pick an appropriate treatment","Match chart types to analytical questions and quantify relationships with correlation"],
rubric:[["Data description","States the shape, units and meaning of each column, including what a missing value represents."],["Cleaning decisions","Measures missingness and justifies each treatment, with its effect on the mean and spread."],["Visual choice","Uses a chart type that matches the question, with labelled axes and honest scales."],["Interpretation","Quantifies the relationship (for example r) and avoids claiming causation."]],
lessons:[
{
body:"Analysis starts with structure. Learn tidy tables in pandas, n-dimensional arrays in NumPy, and how shapes and axes determine every aggregation.",
goals:["Apply tidy-data principles: one row per observation, one column per variable","Read and predict array shapes, and the result shape of aggregations along an axis","Use broadcasting to combine arrays of compatible shapes"],
theory:`
<h3>Tidy data</h3>
<p>A table is <b>tidy</b> when (1) each row is one observation, (2) each column is one variable and (3) each cell holds one value. A sheet with columns <code>jan_sales, feb_sales, mar_sales</code> is <b>not</b> tidy, because "month" is a variable hidden in the column names. Reshaping it to columns <code>month, sales</code> (with <code>pandas.melt</code>) makes grouping, plotting and modelling straightforward.</p>
<h3>pandas DataFrames</h3>
<p>A <code>DataFrame</code> is a table with labelled columns, each having a <b>dtype</b> (int64, float64, object/string, datetime64, category). Checking dtypes is your first sanity test: a numeric column that loads as <code>object</code> usually contains stray text such as "n/a" or "1,200".</p>
<h3>NumPy arrays: shape and axes</h3>
<p>A NumPy array is a block of numbers of one type with a <b>shape</b>, a tuple giving the size along each axis. A table of 3 orders × 2 measurements has shape (3, 2). A batch of 100 grayscale 28×28 images has shape (100, 28, 28). The total number of elements is the product of the shape entries.</p>
<div class="eq">size = d₀ × d₁ × … × d<sub>k−1</sub></div>
<p>Aggregations take an <code>axis</code> argument, the axis that gets <b>collapsed</b>:</p>
<ul><li><code>a.sum(axis=0)</code> sums down the rows, giving one value per column. Shape (3, 2) → (2,).</li>
<li><code>a.sum(axis=1)</code> sums across columns, giving one value per row. Shape (3, 2) → (3,).</li>
<li><code>a.sum()</code> collapses everything to a scalar.</li></ul>
<h3>Vectorisation and broadcasting</h3>
<p>NumPy operations apply element-wise without Python loops. This is typically 10–100× faster. <b>Broadcasting</b> combines arrays of different shapes by aligning trailing dimensions: two dimensions are compatible if they are equal or one of them is 1. Subtracting column means from a (100, 3) table, <code>X - X.mean(axis=0)</code>, broadcasts a (3,) vector across all 100 rows.</p>
<div class="note"><p><b>Units are part of the data.</b> A column called <code>temp</code> holding a mix of °C and °F values will pass every shape check and still ruin your analysis. Record units in column names (<code>temp_c</code>) or metadata.</p></div>`,
example:{title:"Shapes of an order table",setup:"Three orders, each with quantity and unit price: <code>[[2, 10.0], [1, 25.0], [4, 7.5]]</code>.",
steps:["Shape = <b>(3, 2)</b>: 3 rows (orders) × 2 columns (quantity, price). Size = 6.","<code>a.sum(axis=0)</code> → [7, 42.5]: total quantity and sum of prices. Shape <b>(2,)</b>.","<code>a[:, 0] * a[:, 1]</code> → [20, 25, 30]: revenue per order, computed without a loop.","<code>a - a.mean(axis=0)</code>: (3, 2) minus (2,) broadcasts to (3, 2), centring each column.","Note the units: summing prices across orders (42.5) is rarely meaningful. Shape rules don't check semantics."],
result:"Say the axis out loud: \"collapse the rows\" or \"collapse the columns\". Most aggregation bugs are axis bugs."},
lab:{title:"Axis explorer",ask:"Which numbers does a.sum(axis=0) actually add together?",intro:"Choose a shape and an operation. Each cell holds its position number so you can trace exactly what is added together.",
inputs:[{id:"r",label:"Rows (axis 0)",min:1,max:6,value:3},{id:"c",label:"Columns (axis 1)",min:1,max:6,value:4},{id:"op",label:"Operation",options:[["s0","a.sum(axis=0)"],["s1","a.sum(axis=1)"],["all","a.sum()"],["T","a.T  (transpose)"],["bc","a - a.mean(axis=0)"]],value:"s0"},{id:"pick",label:"Follow one output",min:0,max:3,value:0,play:true,when:{op:["s0","s1","T","bc"]}}],
run:({r,c,op,pick})=>{
  const a=[...Array(r)].map((_,i)=>[...Array(c)].map((_,j)=>i*c+j+1));
  const head=["",...[...Array(c)].map((_,j)=>"col "+j)],rows=a.map((row,i)=>["row "+i,...row]);
  let res,shape;
  if(op==="s0"){res=[...Array(c)].map((_,j)=>sum(a.map(row=>row[j])));shape=`(${c},)`;}
  else if(op==="s1"){res=a.map(row=>sum(row));shape=`(${r},)`;}
  else if(op==="all"){res=[sum(a.flat())];shape="() scalar";}
  const out=op==="T"?table(["",...[...Array(r)].map((_,i)=>"col "+i)],[...Array(c)].map((_,j)=>["row "+j,...a.map(row=>row[j])])):
    op==="bc"?table(head,a.map((row,i)=>["row "+i,...row.map((v,j)=>f(v-mean(a.map(x=>x[j])),2))])):
    table(["result"],[[res.map(v=>f(v,0)).join(", ")]]);
  const outShape=op==="T"?`(${c}, ${r})`:op==="bc"?`(${r}, ${c})`:shape;
  limit("pick",op==="s1"?r-1:c-1);const p=Math.min(pick,op==="s1"?r-1:c-1);
  const w=W(),cs=Math.max(24,Math.min(44,(w-40)/((op==="T"?r+c:c+1)+1)-3)),gx=cs+3;let g="",read;
  if(op==="T"){const x2=c*gx+36;g=V.t(0,12,"a "+`(${r}, ${c})`,"head","start")+mat(a,0,20,cs,(i,j)=>j===p?"hl":"")+V.arrow(c*gx+6,20+r*gx/2,x2-8,20+r*gx/2,"hl")+
    V.t(x2,12,"a.T "+`(${c}, ${r})`,"head","start")+mat(a[0].map((_,j)=>a.map(row=>row[j])),x2,20,cs,(i)=>i===p?"hl":"",v=>f(v,0));
    read=`Column ${p} of a becomes <b>row ${p}</b> of a.T. Shape (${r}, ${c}) becomes (${c}, ${r}).`;}
  else if(op==="s1"){g=mat(a,0,6,cs,i=>i===p?"hl":"a",v=>f(v,0))+a.map((row,i)=>V.arrow(c*gx+2,6+i*gx+cs/2,c*gx+20,6+i*gx+cs/2,i===p?"hl":"")+V.rect(c*gx+24,6+i*gx,cs*1.4,cs,"cell "+(i===p?"hl":"ok"),5)+V.t(c*gx+24+cs*.7,6+i*gx+cs/2+4.5,f(sum(row),0),"cell-label")).join("");
    read=`Row ${p}: ${a[p].join(" + ")} = <b>${sum(a[p])}</b>. axis=1 runs across the columns, leaving one total per row.`;}
  else if(op==="all"){g=mat(a,0,6,cs,()=>"a",v=>f(v,0))+V.arrow(c*gx+2,6+r*gx/2,c*gx+22,6+r*gx/2,"hl")+V.rect(c*gx+26,6+r*gx/2-cs/2,cs*1.6,cs,"cell hl",5)+V.t(c*gx+26+cs*.8,6+r*gx/2+4.5,f(sum(a.flat()),0),"cell-label");
    read=`Every element is added: <b>${sum(a.flat())}</b>, a scalar with shape ().`;}
  else if(op==="bc"){const mu=a[0].map((_,j)=>mean(a.map(row=>row[j])));
    g=V.t(0,12,"column means (broadcast down every row)","head","start")+mat([mu],0,20,cs,j=>"",v=>f(v,1)).replace(/class="cell "/g,'class="cell b"')+mat(a.map(row=>row.map((v,j)=>v-mu[j])),0,28+gx,cs,(i,j)=>j===p?"hl":"",v=>f(v,1));
    read=`Column ${p} has mean ${f(mu[p],1)}. Subtracting it from every row centres the column on <b>0</b>.`;}
  else{g=mat(a,0,6,cs,(i,j)=>j===p?"hl":"a",v=>f(v,0))+a[0].map((_,j)=>V.arrow(j*gx+cs/2,6+r*gx-1,j*gx+cs/2,6+r*gx+14,j===p?"hl":"")+V.rect(j*gx,6+r*gx+18,cs,cs,"cell "+(j===p?"hl":"ok"),5)+V.t(j*gx+cs/2,6+r*gx+18+cs/2+4.5,f(sum(a.map(row=>row[j])),0),"cell-label")).join("");
    read=`Column ${p}: ${a.map(row=>row[p]).join(" + ")} = <b>${sum(a.map(row=>row[p]))}</b>. axis=0 runs down the rows, leaving one total per column.`;}
  const hgt=op==="T"?24+Math.max(r,c)*gx:op==="bc"?32+(r+1)*gx:op==="s0"?6+(r+1)*gx+26:8+r*gx;
  const viz=V.svg(w,hgt,g,"Array and result of the operation");
  return `<p class="viz-read">${read}</p>`+viz+stats([["Input shape",`(${r}, ${c})`,r*c+" elements"],["Output shape",outShape]])+
  note(op==="s0"?"axis=0 collapses the rows, leaving one total per column.":op==="s1"?"axis=1 collapses the columns, leaving one total per row.":op==="bc"?"The (c,) vector of column means is broadcast across every row. Each column now averages zero.":op==="T"?"Transposing swaps the axes: rows become columns.":"With no axis, every element is summed.");
},
presets:[["Column totals",{op:"s0",pick:0}],["Row totals",{op:"s1",pick:0}],["Transpose",{op:"T",pick:0}],["Centre the columns",{op:"bc",pick:0}]],
try:["Predict the output shape before you switch operation, then check.","With 3 rows and 4 columns, which operation gives one number per row?","After centring with broadcasting, what is each column's new mean?"]},
code:{title:"pandas and NumPy shapes",src:String.raw`import numpy as np
import pandas as pd

orders = pd.DataFrame({
    "order_id": [101, 102, 103],
    "quantity": [2, 1, 4],
    "unit_price_inr": [10.0, 25.0, 7.5],
})
print(orders.shape, orders.dtypes.to_dict())   # (3, 3) {...}
orders["revenue_inr"] = orders.quantity * orders.unit_price_inr

a = orders[["quantity", "unit_price_inr"]].to_numpy()
print(a.shape)               # (3, 2)
print(a.sum(axis=0))         # [ 7.  42.5]  one value per column
print(a.sum(axis=1).shape)   # (3,)         one value per row
centred = a - a.mean(axis=0) # (3, 2) - (2,) broadcasts

# Wide to tidy
wide = pd.DataFrame({"store": ["A", "B"], "jan": [5, 7], "feb": [6, 9]})
tidy = wide.melt(id_vars="store", var_name="month", value_name="sales")`},
insight:"In machine learning code, most runtime errors are shape mismatches, and the worst bugs are shape-compatible mistakes that broadcast silently into nonsense. Engineers add shape assertions such as <code>assert X.shape == (n, d)</code> at function boundaries and name tensor axes in comments. It is cheap insurance.",
pitfalls:["Using axis=0 when you meant per-row totals. Remember the axis is the one that disappears.","Accidental broadcasting: (n,) minus (n, 1) becomes an (n, n) matrix without any error.","Numeric columns loaded as text because of thousands separators or \"n/a\" strings."],
terms:[["Tidy data","One observation per row, one variable per column, one value per cell."],["Shape","Tuple of sizes along each axis of an array."],["Axis","A dimension of an array. Aggregating along an axis removes it."],["Broadcasting","NumPy's rule for combining arrays whose trailing dimensions are equal or 1."]],
quiz:[
{q:"How many elements does an array of shape (4, 3) contain?",n:12,why:"4 × 3 = 12."},
{q:"<code>a</code> has shape (4, 3). What is the shape of <code>a.sum(axis=0)</code>?",o:["(3,)","(4,)","(4, 3)","() scalar"],a:0,why:"axis 0 (length 4) is collapsed, leaving one value for each of the 3 columns."},
{q:"A spreadsheet has columns <code>store, jan_sales, feb_sales, mar_sales</code>. Why is it not tidy?",o:["It has too few rows","The variable 'month' is stored in column names instead of a column","Sales should be integers","Stores should be columns"],a:1,why:"Tidy form has columns store, month and sales, with one row per store-month."},
{q:"What is the shape of <code>X - m</code> when X has shape (100, 3) and m has shape (3,)?",o:["(100, 3)","(3,)","(100,)","Error: shapes do not match"],a:0,why:"The trailing dimensions match (3 and 3), so m is broadcast across all 100 rows."},
{q:"Which checks belong in a first look at a newly loaded table?",o:["Column data types","Units of measurement","Duplicate identifiers","The font used in the CSV file"],a:[0,1,2],why:"Types, units and duplicates catch the most common loading errors. CSV files have no font."}
]},
{
body:"Missing data has a cause, and the cause decides the treatment. Measure missingness, classify it, and see how dropping, zero-filling, mean imputation and interpolation change your results.",
goals:["Classify missingness as MCAR, MAR or MNAR from the data-generating story","Compare deletion, constant fill, mean imputation, forward-fill and interpolation","Explain why imputation statistics must come from training data only"],
theory:`
<h3>Why is it missing?</h3>
<p>Statisticians distinguish three mechanisms, and each one calls for different handling:</p>
<table><thead><tr><th>Mechanism</th><th>Meaning</th><th>Example</th></tr></thead><tbody>
<tr><td><b>MCAR</b>: missing completely at random</td><td>Missingness is unrelated to anything</td><td>A logger drops packets randomly</td></tr>
<tr><td><b>MAR</b>: missing at random</td><td>Missingness depends on <i>observed</i> variables</td><td>Older machines lack a vibration sensor, and machine age is recorded</td></tr>
<tr><td><b>MNAR</b>: missing not at random</td><td>Missingness depends on the <i>missing value itself</i></td><td>A sensor fails exactly when temperature exceeds its range</td></tr></tbody></table>
<p>Under MCAR, dropping rows loses data but does not bias estimates. Under MNAR, every simple treatment is biased, because the missing values are systematically different. With the overheating sensor, the recorded mean temperature understates the truth.</p>
<h3>Common treatments and their side effects</h3>
<ul><li><b>Deletion</b> (drop rows): unbiased under MCAR, but wastes data and can bias results otherwise.</li>
<li><b>Constant fill</b> (often 0): correct only when missing truly means zero. Otherwise it drags the mean down.</li>
<li><b>Mean or median imputation</b>: keeps the mean but <b>shrinks the variance</b> and weakens correlations, because every filled value sits at the centre.</li>
<li><b>Forward fill</b>: carries the last value forward. Sensible for slowly changing states (machine mode), poor for volatile readings.</li>
<li><b>Interpolation</b>: draws a line between neighbours. Good for smooth time series with short gaps.</li>
<li><b>Missing indicator</b>: add a column <code>sensor_missing = 1</code> so a model can learn from the pattern of missingness itself.</li></ul>
<h3>Variance shrinkage, quantified</h3>
<p>If <i>m</i> of <i>n</i> values are replaced by the observed mean, the sum of squared deviations is unchanged, but it is now divided by a larger count:</p>
<div class="eq">s²<sub>imputed</sub> = s²<sub>observed</sub> × (n<sub>obs</sub> − 1) / (n − 1)</div>
<h3>No peeking</h3>
<p>Imputation values (means, medians, fitted models) must be computed on the <b>training</b> data and then applied unchanged to validation and test data. Computing them on the full dataset leaks information from the test set into training.</p>`,
example:{title:"Four treatments, four answers",setup:"Five readings, two missing: [2, ?, 6, ?, 10].",
steps:["<b>Drop:</b> [2, 6, 10]. Mean = <b>6</b>, sample variance = ((−4)² + 0² + 4²)/2 = <b>16</b>.","<b>Fill with 0:</b> [2, 0, 6, 0, 10]. Mean = 18/5 = <b>3.6</b>, a 40% understatement if the values were simply unrecorded.","<b>Mean imputation:</b> [2, 6, 6, 6, 10]. Mean = <b>6</b>, but variance = 32/4 = <b>8</b>, half the observed spread.","Check with the formula: 16 × (3 − 1)/(5 − 1) = <b>8</b> ✓.","<b>Interpolation:</b> [2, 4, 6, 8, 10]. Mean = 6, variance = 10. Plausible if the process changes smoothly over time."],
result:"Every treatment encodes an assumption about why values are missing. Pick the treatment by reasoning about the cause, and report the missing share."},
lab:{title:"Imputation workbench",ask:"When four sensor readings are missing, what should go in the gaps?",intro:"A daily sensor series with 40% missing values. Apply a treatment and compare the resulting mean and spread with what was actually observed.",
inputs:[{id:"m",label:"Treatment",options:[["drop","Drop missing"],["zero","Fill with 0"],["mean","Mean imputation"],["ffill","Forward fill"],["interp","Linear interpolation"]],value:"drop"}],
run:({m})=>{
  const raw=[12,null,15,16,null,null,21,22,null,25],obs=raw.filter(x=>x!==null),mu=mean(obs);
  let filled=raw.slice();
  if(m==="zero")filled=raw.map(x=>x??0);
  if(m==="mean")filled=raw.map(x=>x??mu);
  if(m==="ffill"){let last=null;filled=raw.map(x=>x===null?last:(last=x));}
  if(m==="interp")filled=raw.map((x,i)=>{if(x!==null)return x;let a=i-1,b=i+1;while(raw[a]===null)a--;while(raw[b]===null)b++;return raw[a]+(raw[b]-raw[a])*(i-a)/(b-a);});
  const vals=m==="drop"?obs:filled;
  return `<p class="viz-read">${m==="drop"?"Dropping the gaps keeps only the 6 real readings.":"Hollow circles mark the 4 missing days; diamonds show what "+({zero:"filling with 0",mean:"mean imputation",ffill:"forward fill",interp:"interpolation"}[m])+" puts there."} The mean moves from ${f(mu,2)} to <b>${f(mean(vals),2)}</b>.</p>`+
  plot([{pts:raw.map((x,i)=>[i+1,x??NaN]),cls:"a",dots:true,line:false,label:"Observed",r:5},{pts:raw.map((x,i)=>[i+1,x===null?1:NaN]),cls:"a",dots:true,line:false,hollow:true,r:5,label:"Missing day"},...(m==="drop"?[]:[{pts:filled.map((x,i)=>[i+1,x]),cls:"b",dash:true,thin:true},{pts:raw.map((x,i)=>[i+1,x===null?filled[i]:NaN]),cls:"b",dots:true,line:false,shape:"diamond",r:5,label:"Filled value"}])],{y:[0,28],x:[.5,10.5],hlines:[{y:mu,cls:"a",label:"observed mean "+f(mu,1)},...(m==="drop"?[]:[{y:mean(vals),cls:"b",label:"after "+f(mean(vals),1)}])],xl:"Day",label:"Sensor series with missing and filled values"})+
  stats([["Missing share","40%","4 of 10 days"],["Mean",f(mean(vals),2),"observed: "+f(mu,2),Math.abs(mean(vals)-mu)>1?"bad":""],["Std deviation",f(sd(vals),2),"observed: "+f(sd(obs),2),sd(vals)<sd(obs)*.85?"warn":""],["n used",String(vals.length)]])+
  note({drop:"Unbiased only if the values are missing completely at random, and you lose 40% of the rows.",zero:"Zero is not a plausible temperature here. The mean collapses and the spread inflates.",mean:"The mean is preserved but the spread shrinks, and the rising trend is flattened in the gaps.",ffill:"Each gap is filled with yesterday's value. Plateaus appear and the mean lags the trend.",interp:"Fills follow the trend between neighbours, the most plausible choice for a smooth physical signal."}[m],m==="zero"?"bad":m==="interp"?"good":"");
},
presets:[["Drop",{m:"drop"}],["Fill with 0",{m:"zero"}],["Mean",{m:"mean"}],["Interpolate",{m:"interp"}]],
try:["Which treatment changes the mean the most? Which changes the standard deviation the most?","Mean imputation keeps the mean. Why is it still a poor choice for this trending series?","Describe a situation where filling with 0 would be correct."]},
code:{title:"Missing values in pandas",src:String.raw`import numpy as np
import pandas as pd

s = pd.Series([12, np.nan, 15, 16, np.nan, np.nan, 21, 22, np.nan, 25])

print(s.isna().mean())          # 0.4 missing share: always report it
print(s.dropna().mean())        # 18.5
print(s.fillna(0).mean())       # 11.1  (only if missing means zero)
print(s.ffill().tolist())       # carry last value forward
print(s.interpolate().round(2).tolist())

# Leakage-safe imputation: learn the statistic on train, apply to test
train, test = s[:6], s[6:]
fill_value = train.median()
test_filled = test.fillna(fill_value)

# Let a model learn from the missingness pattern itself
df = pd.DataFrame({"temp": s})
df["temp_missing"] = df.temp.isna().astype(int)`},
insight:"In industrial and healthcare data, the fact that a value is missing is often highly predictive. A lab test that was never ordered, or a sensor that dropped out before a breakdown, carries information. Adding missing-indicator features frequently helps a model more than clever imputation does.",
pitfalls:["Filling with 0 by default. Zero is a value, not an absence.","Computing imputation statistics on the full dataset, including test rows.","Silently dropping rows without reporting how many were removed or why."],
terms:[["MCAR / MAR / MNAR","Missing completely at random, at random given observed data, or not at random."],["Imputation","Replacing missing values with estimates."],["Forward fill","Carrying the last observed value forward in time."],["Missing indicator","A binary feature marking where a value was missing."]],
quiz:[
{q:"Readings are [4, missing, 8, missing]. What is the mean after dropping the missing entries?",n:6,why:"(4 + 8)/2 = 6."},
{q:"Same readings [4, missing, 8, missing]. What is the mean after filling missing values with 0?",n:3,why:"(4 + 0 + 8 + 0)/4 = 3. Zero-filling understates the mean when values were merely unrecorded."},
{q:"A temperature sensor stops reporting whenever the temperature exceeds its maximum range. This missingness is:",o:["MCAR","MAR","MNAR","Not missing data"],a:2,why:"Missingness depends on the unobserved value itself (high temperature), which is the definition of MNAR."},
{q:"What does mean imputation do to a variable's variance?",o:["Increases it","Leaves it unchanged","Decreases it","Makes it exactly zero"],a:2,why:"Filled values sit at the mean and add no squared deviation while increasing the count, so the variance shrinks."},
{q:"You will impute missing values with the median. Where should the median come from?",o:["The full dataset including test rows","The training data only, then applied to validation and test","The test set only","A fresh median for each prediction"],a:1,why:"Using test-set statistics leaks information into training and inflates your evaluation."}
]},
{
body:"A chart is an argument. Match the visual to the question, respect perception, and quantify relationships with correlation without mistaking it for causation.",
goals:["Choose line, bar, histogram, box or scatter charts based on the analytical question","Apply perceptual principles: position beats length beats angle beats area","Compute and interpret Pearson correlation, including its blind spots"],
theory:`
<h3>Start from the question</h3>
<table><thead><tr><th>Question</th><th>Chart</th><th>Why</th></tr></thead><tbody>
<tr><td>How does it change over time?</td><td>Line</td><td>Preserves order and shows trend and seasonality</td></tr>
<tr><td>How do categories compare?</td><td>Bar (sorted)</td><td>Length from a common zero baseline is easy to compare</td></tr>
<tr><td>How are values distributed?</td><td>Histogram or box plot</td><td>Shows spread, skew and outliers</td></tr>
<tr><td>Are two measures related?</td><td>Scatter</td><td>Shows each pair, including clusters and outliers</td></tr>
<tr><td>What are the parts of a whole?</td><td>Stacked bar (pie for 2–3 parts)</td><td>Angles and areas are hard to compare</td></tr></tbody></table>
<h3>Perception matters</h3>
<p>Cleveland and McGill's classic experiments ranked how accurately people decode visual encodings: <b>position along a common scale</b> is best, followed by length, angle, area, and colour intensity. That is why a dot or bar chart usually beats a pie or bubble chart for precise comparison.</p>
<p>Bars encode value as length, so <b>bar axes must start at zero</b>. A bar chart starting at 95 makes a 2% difference look like a tenfold difference. Line charts encode value as position, so a non-zero baseline is acceptable and often clearer.</p>
<h3>Correlation</h3>
<p>Pearson's correlation coefficient measures the strength of a <b>linear</b> relationship between paired measurements:</p>
<div class="eq">r = Σ (xᵢ − x̄)(yᵢ − ȳ) / √( Σ (xᵢ − x̄)² · Σ (yᵢ − ȳ)² )<small>r ranges from −1 (perfect decreasing line) through 0 (no linear relation) to +1 (perfect increasing line).</small></div>
<p>Correlation has two famous blind spots. <b>Anscombe's quartet</b> is four datasets with nearly identical means, variances and r ≈ 0.816 that look completely different when plotted: one linear, one curved, one with an outlier, one with a single leverage point. And r measures association, not cause: ice-cream sales and drowning incidents correlate because both rise with hot weather, a <b>confounder</b>.</p>
<div class="note"><p><b>Always plot before you summarise.</b> Summary statistics compress the data, and the compression can hide exactly the pattern that matters.</p></div>`,
example:{title:"Computing r by hand",setup:"Hours of machine use x = [1, 2, 3, 4, 5] and maintenance alerts y = [2, 4, 5, 4, 5].",
steps:["Means: x̄ = 3, ȳ = 4.","Deviations: x − x̄ = [−2, −1, 0, 1, 2] and y − ȳ = [−2, 0, 1, 0, 1].","Σ(x−x̄)(y−ȳ) = 4 + 0 + 0 + 0 + 2 = <b>6</b>.","Σ(x−x̄)² = 10 and Σ(y−ȳ)² = 4 + 0 + 1 + 0 + 1 = 6.","r = 6 / √(10 × 6) = 6 / 7.746 ≈ <b>0.775</b>: a fairly strong positive linear association."],
result:"r ≈ 0.78 summarises the direction and strength of a linear trend. It says nothing about curvature, outliers or causation. That is what the scatter plot is for."},
lab:{title:"Correlation and outliers",ask:"Can a single data point fake a relationship?",intro:"Forty points are generated with a target correlation ρ. Add a single outlier and watch how much one point can move r.",
inputs:[{id:"rho",label:"Target correlation ρ",min:-1,max:1,step:.05,value:.6},{id:"out",label:"Outlier",options:[["none","None"],["move","Add one point you can move"]],value:"none"},{id:"ox",label:"Outlier x",min:-4,max:6,step:.5,value:6,when:{out:"move"}},{id:"oy",label:"Outlier y",min:-4,max:6,step:.5,value:6,when:{out:"move"}}],
run:({rho,out,ox,oy})=>{
  const pts=normals.map(([a,b])=>[a,rho*a+Math.sqrt(Math.max(0,1-rho*rho))*b]);
  if(out==="move")pts.push([ox,oy]);
  const r=pearson(pts.map(p=>p[0]),pts.map(p=>p[1])),base=pearson(normals.map(p=>p[0]),normals.map(([a,b])=>rho*a+Math.sqrt(Math.max(0,1-rho*rho))*b));
  const base40=pts.slice(0,40),fa=fitLine(base40),fb=fitLine(pts);
  const viz=`<p class="viz-read">${out==="none"?"Forty points with sample r = <b>"+f(r,2)+"</b>.":"One point out of 41 moves r from "+f(base,2)+" to <b>"+f(r,2)+"</b>, and tilts the fitted line."}</p>`+
  plot([{pts:base40,cls:"a",dots:true,line:false,r:3.6},{pts:[[-4,fa(-4)],[6.5,fa(6.5)]],cls:"a",thin:true,label:"fit without the point"},...(out!=="none"?[{pts:[[-4,fb(-4)],[6.5,fb(6.5)]],cls:"b",dash:true,label:"fit with the point"},{pts:[pts.at(-1)],cls:"hl",dots:true,line:false,r:7,label:"Outlier"}]:[])],{x:[-4,6.5],y:[-4.5,6.5],xl:"x",label:"Scatter plot with fitted lines"});
  return viz+stats([["Sample r",f(r,3)],["r without outlier",f(base,3)],["r²",f(r*r,3),"share of variance explained by a line"]])+
  note(out==="none"?"Sample r fluctuates around ρ because the sample is finite.":"A single point out of 41 changed r by "+f(Math.abs(r-base),2)+". Always inspect the scatter plot.",out==="none"?"":"warn");
},
presets:[["No relationship + leverage",{rho:0,out:"move",ox:6,oy:6}],["Strong + extreme point",{rho:.9,out:"move",ox:4,oy:-4}],["Perfect negative",{rho:-1,out:"none"}]],
try:["Set ρ = 0 and add the leverage point. How strong does the \"relationship\" become?","With ρ = 0.9, add the extreme point. How much does r drop?","Set ρ = −1. What does the plot look like, and why is r exactly −1?"]},
code:{title:"Charts and correlation",src:String.raw`import numpy as np
import matplotlib.pyplot as plt

x = np.array([1, 2, 3, 4, 5])
y = np.array([2, 4, 5, 4, 5])
r = np.corrcoef(x, y)[0, 1]
print(round(r, 3))                         # 0.775

fig, axes = plt.subplots(1, 2, figsize=(9, 3.5))
axes[0].scatter(x, y)
axes[0].set(xlabel="Hours of use", ylabel="Alerts", title=f"r = {r:.2f}")

sales = {"North": 98, "South": 96, "East": 101}
axes[1].bar(sales.keys(), sales.values())
axes[1].set_ylim(0, None)                   # bars start at zero
axes[1].set(ylabel="Units", title="Sales by region")
plt.tight_layout()
plt.show()`},
insight:"Dashboards in industry are often read in seconds by busy people, so a misleading axis or the wrong chart type can drive a bad decision. Analysts at strong data teams review charts like code: Is the baseline honest? Are units labelled? Is there a sample size? Would a simpler chart answer the question better?",
pitfalls:["Starting a bar chart's axis above zero, which exaggerates differences.","Reporting correlation without looking at the scatter plot.","Interpreting a correlation as a causal effect without considering confounders."],
terms:[["Pearson r","Covariance divided by the product of standard deviations. It measures linear association."],["Confounder","A third variable that drives both measured variables."],["Anscombe's quartet","Four datasets with equal summary statistics but very different shapes."],["Leverage point","An extreme x-value that can dominate a fitted line or correlation."]],
quiz:[
{q:"You need to show how monthly revenue changed over three years. Which chart fits best?",o:["Pie chart","Line chart","Histogram","Unsorted bar chart of months"],a:1,why:"A line chart preserves time order and makes trend and seasonality visible."},
{q:"A bar chart of three regions' sales uses a y-axis starting at 95. What is the problem?",o:["Nothing. It zooms in on the detail","It exaggerates differences, because bar length no longer represents value","Bars should be horizontal","It hides the units"],a:1,why:"Bars encode value as length from zero. A truncated baseline distorts the ratios."},
{q:"What is Pearson's r for data lying exactly on a decreasing straight line?",n:-1,why:"A perfect negative linear relationship gives r = −1."},
{q:"What is the main lesson of Anscombe's quartet?",o:["Means are more reliable than medians","Identical summary statistics can hide very different data, so always plot","Correlation implies causation for large samples","Scatter plots are misleading"],a:1,why:"The four datasets share statistics but look completely different when plotted."},
{q:"Ice-cream sales and drowning incidents are positively correlated. The most likely explanation is:",o:["Ice cream causes drowning","Drowning causes ice-cream sales","A confounder, hot weather, drives both","The correlation must be a calculation error"],a:2,why:"Warm weather increases both swimming and ice-cream consumption. Correlation alone does not establish cause."}
]}
]};
})();
