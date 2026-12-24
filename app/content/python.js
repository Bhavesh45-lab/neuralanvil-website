// Module 2 · Python essentials — values, collections and functions with explicit contracts.
(()=>{
const {f,stats,table,note,esc,mean,V,limit}=LabKit;
const parseList=txt=>txt.split(",").map(t=>t.trim()).filter(Boolean).map(t=>t==="None"?null:Number(t));
const repr=xs=>"["+xs.map(x=>x===null?"None":Number.isNaN(x)?"nan":String(x)).join(", ")+"]";

(globalThis.COURSE_CONTENT??={}).python={
overview:"Python is the working language of data science and AI engineering. This module goes beyond syntax: you will learn how Python evaluates expressions, why missing values and zeros must be handled differently, and how to write functions with explicit contracts that other people, and your future self, can trust.",
outcomes:["Predict the result and type of arithmetic, comparison and string expressions, including floor division and floating-point behaviour","Filter and transform lists with comprehensions while preserving the meaning of missing data","Write documented, tested functions with guard clauses and clear error behaviour"],
rubric:[["Correctness","Function returns the right mean for ordinary inputs, zeros and lists that contain None."],["Contract","Docstring states inputs, output and the behaviour for empty or all-missing input."],["Tests","Includes asserts for ordinary, edge and error cases, and all of them pass."],["Readability","Clear names, no duplicated logic, and a guard clause before the division."]],
lessons:[
{
body:"Variables are names bound to values, and every expression is evaluated to produce a new value with a type. Master arithmetic, types and the floating-point surprises that trip up beginners.",
goals:["Explain what assignment does: bind a name to an object","Predict results of /, //, %, ** and string operators, including negative numbers","Handle floating-point comparison and money calculations correctly"],
theory:`
<h3>Names, values and types</h3>
<p>In Python, <code>price = 8</code> does not put 8 "into a box". It binds the <b>name</b> <code>price</code> to an integer object whose value is 8. Every value has a <b>type</b> that decides which operations are allowed:</p>
<table><thead><tr><th>Type</th><th>Examples</th><th>Typical use</th></tr></thead><tbody>
<tr><td><code>int</code></td><td><code>3</code>, <code>-12</code>, <code>10**20</code></td><td>Counts and identifiers. Integers have arbitrary precision.</td></tr>
<tr><td><code>float</code></td><td><code>3.5</code>, <code>1e-3</code></td><td>Measurements. These are 64-bit binary approximations.</td></tr>
<tr><td><code>str</code></td><td><code>"pump-7"</code></td><td>Text and labels</td></tr>
<tr><td><code>bool</code></td><td><code>True</code>, <code>False</code></td><td>Conditions. They behave as 1 and 0 in arithmetic.</td></tr>
<tr><td><code>NoneType</code></td><td><code>None</code></td><td>Missing or absent value</td></tr></tbody></table>
<h3>Expressions and operators</h3>
<p>An expression combines values with operators and evaluates to a new value. Precedence follows mathematics: <code>**</code> binds tightest, then <code>* / // %</code>, then <code>+ -</code>. Use parentheses whenever it improves clarity.</p>
<ul><li><code>/</code> is <b>true division</b> and always returns a float: <code>6 / 3</code> → <code>2.0</code>.</li>
<li><code>//</code> is <b>floor division</b>: it rounds toward −∞, so <code>-7 // 2</code> → <code>-4</code>, not −3.</li>
<li><code>%</code> is the remainder that matches floor division. It always satisfies:</li></ul>
<div class="eq">a = b · (a // b) + (a % b)<small>In Python the remainder takes the sign of the divisor b, so -7 % 2 == 1.</small></div>
<p>Operators are defined per type. <code>12 * 5</code> multiplies numbers, but <code>"ab" * 3</code> repeats a string to give <code>"ababab"</code>, and <code>"5" + 3</code> raises a <code>TypeError</code>. Python does not convert types for you silently. That strictness is a feature, because it surfaces bugs early.</p>
<h3>Floating point is an approximation</h3>
<p>Floats are stored in binary. Decimal fractions such as 0.1 have no exact binary representation, so <code>0.1 + 0.2 == 0.3</code> is <code>False</code> (the left side is 0.30000000000000004). Compare floats with a tolerance using <code>math.isclose</code>. For money, use integers in the smallest unit (paise, cents) or <code>decimal.Decimal</code>.</p>
<h3>Rebinding, not mutation</h3>
<p><code>y = x</code> binds <code>y</code> to the same object. <code>x = x + 1</code> then creates a <b>new</b> integer and rebinds <code>x</code>, so <code>y</code> keeps the old value. This distinction matters a great deal once you meet mutable objects such as lists.</p>`,
example:{title:"An invoice, step by step",setup:"Five items cost 12 each. A 10% discount applies, then 18% tax. We want the total rounded to 2 decimals.",
steps:["<code>subtotal = 12 * 5</code> → <b>60</b> (an <code>int</code>).","<code>discount = subtotal * 0.10</code> → <b>6.0</b>. Multiplying by a float produces a float.","<code>total = subtotal - discount</code> → <b>54.0</b>.","<code>with_tax = round(total * 1.18, 2)</code> → <b>63.72</b>.","Edge case: with <code>units = 0</code> every line still works and the total is <b>0.0</b>. Good code behaves sensibly at the boundaries."],
result:"Track the type at every step. Mixing int and float yields float, and rounding belongs at the end, never in the middle of a calculation."},
lab:{title:"Floor division and remainder explorer",ask:"Why does Python say −7 // 2 is −4, not −3?",intro:"Python's <code>//</code> and <code>%</code> follow floor semantics. Many other languages truncate toward zero instead. Move the sliders and compare.",
inputs:[{id:"a",label:"Dividend a",min:-20,max:20,value:-7},{id:"b",label:"Divisor b",min:-9,max:9,value:2}],
run:({a,b})=>{
  if(b===0)return note("<b>ZeroDivisionError:</b> integer division or modulo by zero. Python refuses to guess, so guard against it.","bad");
  const q=Math.floor(a/b),r=a-b*q,tq=Math.trunc(a/b),tr=a-b*tq;
  const lo=Math.min(q,tq,Math.floor(a/b))-2,hi=Math.max(q,tq,Math.ceil(a/b))+2;
  const ks=[];for(let k=Math.min(q,tq)-2;k<=Math.max(q,tq)+2;k++)ks.push(k*b);
  const m0=Math.min(...ks,a),m1=Math.max(...ks,a);
  return `<p class="viz-read">${f(a,0)} / ${f(b,0)} = ${f(a/b,3)}. Python rounds <b>down</b> to ${f(q,0)} (toward −∞); C and JavaScript round toward zero to ${f(tq,0)}.</p>`+
  V.strip([{x:a/b,cls:"a",title:"a / b"}],{x:[lo,hi],step:1,fmt:v=>f(v,0),marks:[{x:q,label:"a // b = "+q,cls:"hl"},...(q!==tq?[{x:tq,label:"truncate → "+tq,cls:"b"}]:[]),{x:a/b,label:"a / b = "+f(a/b,2),cls:"a"}],alt:"Quotient on a number line"})+
  V.strip([...ks.map(x=>({x,cls:x===b*q?"hl":"off",title:"multiple of b"})),{x:a,cls:"a",title:"a"}],{x:[m0-1,m1+1],step:Math.abs(b)>=1?Math.max(1,Math.ceil((m1-m0+2)/10)):1,fmt:v=>f(v,0),shade:r?[{a:Math.min(b*q,a),b:Math.max(b*q,a),cls:"hl",label:"r = "+r}]:[],marks:[{x:b*q,label:"b·(a//b) = "+b*q,cls:"hl"},{x:a,label:"a = "+a,cls:"a"}],alt:"Multiples of b with the remainder"})+
  stats([["a / b",f(a/b,4),"true division, float"],["a // b",String(q),"floor toward −∞"],["a % b",String(r),"sign of the divisor"],["Check b·(a//b) + a%b",String(b*q+r),b*q+r===a?"equals a ✓":"",b*q+r===a?"good":"bad"]])+
  table(["Semantics","quotient","remainder"],[["Python (floor)",q,r],["C / Java / JavaScript (truncate)",tq,tr]])+
  note(q!==tq?"The two conventions <b>disagree</b> here because the signs differ. Porting arithmetic between languages is a classic source of bugs.":"With these signs both conventions agree. Try a negative dividend.");
},
presets:[["−7 // 2",{a:-7,b:2}],["7 // −2",{a:7,b:-2}],["7 // 2",{a:7,b:2}],["Divide by 0",{a:5,b:0}]],
try:["Find a pair where Python and C give different quotients. What do they have in common?","Set b = 7 and step a from 0 to 14. What pattern does a % 7 make? Where would this be useful, for example with weekdays?","Set b = 0. Why is raising an error better than returning 0?"]},
code:{title:"Expressions in practice",src:String.raw`import math

price, units = 12, 5
subtotal = price * units            # 60      (int)
discount = subtotal * 0.10          # 6.0     (float)
total = subtotal - discount         # 54.0
with_tax = round(total * 1.18, 2)   # 63.72
print(f"Total: {with_tax:.2f}")

print(7 / 2, 7 // 2, 7 % 2)         # 3.5 3 1
print(-7 // 2, -7 % 2)              # -4 1
print("ab" * 3)                     # ababab
print(type(6 / 3), type(6 // 3))    # <class 'float'> <class 'int'>

print(0.1 + 0.2 == 0.3)             # False
print(math.isclose(0.1 + 0.2, 0.3)) # True`},
insight:"Production data pipelines fail more often on types than on algorithms: a numeric column read as strings, an integer ID that overflows a spreadsheet, a currency amount stored as a float. Experienced engineers state types explicitly at system boundaries, for example by parsing CSV columns with declared dtypes, and keep money in integer minor units.",
pitfalls:["Comparing floats with <code>==</code>. Use <code>math.isclose</code> or compare against a tolerance.","Assuming <code>-7 // 2</code> is −3. Python floors toward negative infinity.","Concatenating a string and a number with <code>+</code>. Convert explicitly or use an f-string."],
terms:[["Binding","Associating a name with an object. Assignment creates or updates bindings."],["Floor division","<code>//</code>: division rounded toward negative infinity."],["Floating point","Binary approximation of real numbers, accurate to about 15–17 significant digits."],["TypeError","Raised when an operation is applied to an incompatible type."]],
quiz:[
{q:"What does this print?",code:"print(7 / 2, 7 // 2, 7 % 2)",o:["3.5 3 1","3 3 1","3.5 3.5 1","3.5 4 1"],a:0,why:"<code>/</code> gives the float 3.5. <code>//</code> floors to 3. The remainder is 1."},
{q:"What is the value of <code>-7 // 2</code>?",n:-4,why:"Floor division rounds toward −∞: −3.5 floors to −4."},
{q:"What is the result of <code>\"ab\" * 3</code>?",o:["<code>\"ababab\"</code>","<code>\"ab3\"</code>","<code>TypeError</code>","<code>6</code>"],a:0,why:"Multiplying a string by an int repeats it."},
{q:"What does <code>0.1 + 0.2 == 0.3</code> evaluate to, and why?",o:["True, because the numbers are equal","False, because binary floats cannot represent these decimals exactly","True, because Python rounds to 15 digits before comparing","A SyntaxError"],a:1,why:"The sum is 0.30000000000000004. Use <code>math.isclose</code> for float comparisons."},
{q:"What does this print?",code:"x = 5\ny = x\nx = x + 1\nprint(y)",o:["5","6","None","An error"],a:0,why:"<code>x + 1</code> creates a new integer and rebinds <code>x</code>. <code>y</code> still refers to 5."}
]},
{
body:"Lists hold observations in order, and comprehensions transform and filter them in one readable line. Learn truthiness and why <code>if x</code> silently deletes real zeros.",
goals:["Index, slice and count list elements, including negative indices","Write list comprehensions and translate them to and from loops","Choose between <code>is not None</code> and truthiness filters based on the meaning of the data"],
theory:`
<h3>Lists: ordered, indexable, mutable</h3>
<p>A list stores a sequence of values: <code>orders = [0, None, 8, None, 4]</code>. Indices start at 0, and negative indices count from the end (<code>orders[-1]</code> → 4). A <b>slice</b> <code>xs[start:stop]</code> includes <code>start</code> and excludes <code>stop</code>, so <code>xs[1:3]</code> has exactly 3 − 1 = 2 elements. Lists are <b>mutable</b>: <code>append</code>, <code>sort</code> and item assignment change the list in place.</p>
<h3>Truthiness</h3>
<p>In a condition, every Python value is either "truthy" or "falsy". The falsy values are <code>False</code>, <code>None</code>, <code>0</code>, <code>0.0</code>, empty strings <code>""</code> and empty containers <code>[]</code>, <code>{}</code>. Everything else is truthy, including the string <code>"0"</code> and the list <code>[0]</code>.</p>
<div class="note"><p><b>The zero trap.</b> <code>if x</code> treats a genuine measurement of 0 the same as a missing value. When 0 is meaningful (no orders today, a sensor reading of 0 °C), test for missingness explicitly with <code>x is not None</code>.</p></div>
<h3>Comprehensions</h3>
<p>A list comprehension builds a new list by transforming and optionally filtering another iterable:</p>
<div class="eq">[ expression &nbsp;for item in iterable&nbsp; if condition ]</div>
<p>It is equivalent to a loop that appends, but shorter and usually faster. Read it left to right as "the <i>expression</i> for each <i>item</i> where <i>condition</i> holds". Comprehensions work for dicts too: <code>{k: v for k, v in pairs}</code>.</p>
<h3>Identity versus equality</h3>
<p><code>is</code> tests whether two names refer to the <b>same object</b>. <code>==</code> tests whether values are equal. Because <code>None</code> is a singleton, the idiomatic missing-value test is <code>x is None</code> or <code>x is not None</code>. It is explicit, fast and immune to classes that override <code>==</code>, such as NumPy arrays.</p>
<h3>Missingness is information</h3>
<p>Before dropping missing values, measure them: <code>readings.count(None) / len(readings)</code>. A sensor that is missing 40% of the time is a data-quality finding in its own right, and the pattern of missingness often predicts the outcome you care about.</p>`,
example:{title:"Two filters, two different answers",setup:"A machine logs hourly output: <code>readings = [0, None, 8, None, 4]</code>. The 0 means a genuine idle hour. None means the logger was offline.",
steps:["<code>[x for x in readings if x is not None]</code> → <b>[0, 8, 4]</b>. Missing values dropped, real zero kept.","Mean = (0 + 8 + 4)/3 = <b>4.0</b> units per hour.","<code>[x for x in readings if x]</code> → <b>[8, 4]</b>. The idle hour is silently deleted.","Mean = 12/2 = <b>6.0</b>. That overstates throughput by 50%.","Missing share = 2/5 = <b>40%</b>, which is worth reporting alongside the mean."],
result:"The two filters differ only in how they treat 0, yet the means differ by 50%. Decide what 0 and None mean in your data before writing the filter."},
lab:{title:"Filter tracer",ask:"Is a reading of 0 the same as a missing reading?",intro:"Type a list of readings. Use <code>None</code> for missing values. Choose a filter and watch which elements survive.",
inputs:[{id:"xs",label:"readings =",text:"0, None, 8, None, 4"},{id:"rule",label:"Filter",options:[["notnone","if x is not None"],["truthy","if x"],["zero","replace None with 0"],["pos","if x is not None and x > 0"]],value:"notnone"},{id:"i",label:"Loop step (elements processed)",min:0,max:5,value:5,play:true}],
run:({xs,rule,i})=>{
  const list=parseList(xs);
  if(list.some(x=>x!==null&&Number.isNaN(x)))return note("Use numbers or <code>None</code>, separated by commas.","warn");
  limit("i",list.length);const k=Math.min(i,list.length),show=x=>x===null?"None":String(x);
  const pass=x=>rule==="truthy"?!!x:rule==="pos"?x!==null&&x>0:rule==="zero"?true:x!==null,val=x=>rule==="zero"?(x??0):x;
  const sofar=list.slice(0,k).filter(pass).map(val),cur=list[k-1];
  const cond={notnone:x=>`${show(x)} is not None → ${x!==null?"True":"False"}`,truthy:x=>`bool(${show(x)}) → ${x?"True":"False"}`,pos:x=>`${show(x)} is not None and ${show(x)} > 0 → ${x!==null&&x>0?"True":"False"}`,zero:x=>`0 if ${show(x)} is None else ${show(x)} → ${show(x??0)}`}[rule];
  const trace=k?`Step ${k}: x = ${show(cur)} · ${cond(cur)} · ${rule==="zero"?"append "+show(cur??0):pass(cur)?"append "+show(cur):"skip"}`:"Before the loop: result = []. Press ▶ Play to process one element at a time.";
  const viz=V.cells(list.map((x,j)=>({label:show(x),sub:"["+j+"]",cls:j===k-1?"hl":j<k?(pass(x)?"ok":"off"):x===null?"none":""})),{title:"readings",alt:"Input list with processed elements"})+
    V.cells(sofar.length?sofar.map(v=>({label:show(v),cls:"ok"})):[{label:"[ ]",cls:"off"}],{title:"result so far",alt:"Result list"});
  const keep=rule==="truthy"?list.filter(x=>x):rule==="zero"?list.map(x=>x??0):rule==="pos"?list.filter(x=>x!==null&&x>0):list.filter(x=>x!==null);
  const code={notnone:"[x for x in readings if x is not None]",truthy:"[x for x in readings if x]",zero:"[0 if x is None else x for x in readings]",pos:"[x for x in readings if x is not None and x > 0]"}[rule];
  const rows=list.map((x,i)=>{const r=x===null?"None":x,kept=rule==="zero"?(x??0):(rule==="truthy"?!!x:rule==="pos"?x!==null&&x>0:x!==null);
    return [i,r,rule==="zero"?`<span class="${x===null?"bad":"good"}">${x===null?"→ 0":"kept"}</span>`:`<span class="${kept?"good":"bad"}">${kept?"kept":"dropped"}</span>`];});
  return `<p class="viz-read">${esc(trace)}</p><div class="viz-pair stack">${viz}</div>`+`<pre class="code small"><code>${esc(code)}\n# → ${esc(repr(keep))}</code></pre>`+
  stats([["len(result)",String(keep.length)],["mean",keep.length?f(mean(keep),3):"ZeroDivisionError",keep.length?"":"empty list",keep.length?"":"bad"],["missing share",f(list.filter(x=>x===null).length/Math.max(1,list.length)*100,0)+"%"]])+
  table(["index","value","outcome"],rows)+
  (rule==="truthy"&&list.includes(0)?note("<b>Zero trap:</b> real zeros were treated as missing.","bad"):"")+
  (rule==="zero"&&list.includes(null)?note("Filling with 0 invents observations and pulls the mean down. Only do this when missing truly means zero.","warn"):"");
},
presets:[["Skip None",{rule:"notnone",i:5}],["Truthiness trap",{rule:"truthy",i:5}],["Fill with 0",{rule:"zero",i:5}],["All missing",{xs:"None, None, None",rule:"notnone",i:3}]],
try:["Compare the mean under <code>if x is not None</code> and under <code>if x</code>. Explain the difference.","Make every value None. What happens to the mean, and how should a function handle this?","Add a negative reading such as −3. Which filters keep it?"]},
code:{title:"Lists and comprehensions",src:String.raw`readings = [0, None, 8, None, 4]

present = [x for x in readings if x is not None]   # [0, 8, 4]
truthy  = [x for x in readings if x]               # [8, 4] (lost the real zero!)

# The same comprehension as an explicit loop
present_loop = []
for x in readings:
    if x is not None:
        present_loop.append(x)
assert present == present_loop

print(sum(present) / len(present))        # 4.0
print(readings[1:3], readings[-1])        # [None, 8] 4
print(readings.count(None) / len(readings))  # 0.4 missing share

doubled = [2 * x for x in present]        # transform: [0, 16, 8]
by_hour = {h: x for h, x in enumerate(readings) if x is not None}
print(by_hour)                            # {0: 0, 2: 8, 4: 4}`},
insight:"Missing-versus-zero confusion is one of the most common silent data bugs in analytics. It inflates averages, hides outages and corrupts features. Mature teams document the meaning of every null in a data dictionary and write explicit tests such as \"a genuine zero survives cleaning\".",
pitfalls:["Using <code>if x</code> to drop missing values when 0 is a valid observation.","Off-by-one slicing: <code>xs[1:3]</code> excludes index 3.","Modifying a list while iterating over it. Build a new list with a comprehension instead."],
terms:[["Truthiness","How a value behaves in a condition. 0, None and empty containers are falsy."],["List comprehension","<code>[expr for x in xs if cond]</code>: builds a new list."],["Slice","<code>xs[a:b]</code>: elements from index a up to, but excluding, b."],["Identity test","<code>is</code>: same object, the idiomatic test for <code>None</code>."]],
quiz:[
{q:"What does this print?",code:"xs = [0, None, 8]\nprint(len([x for x in xs if x]))",n:1,why:"Only 8 is truthy. Both 0 and None are falsy."},
{q:"What does this print?",code:"xs = [3, 1, 4, 1, 5]\nprint(xs[1:3])",o:["[1, 4]","[3, 1, 4]","[1, 4, 1]","[4, 1]"],a:0,why:"The slice starts at index 1 and stops before index 3: elements 1 and 4."},
{q:"Which of these values are <b>falsy</b> in Python?",o:["<code>0</code>","<code>\"0\"</code>","<code>[]</code>","<code>None</code>"],a:[0,2,3],why:"A non-empty string, even \"0\", is truthy. Zero, empty lists and None are falsy."},
{q:"Why is <code>x is not None</code> preferred over <code>x != None</code>?",o:["It is the only syntax Python accepts","None is a singleton, and an identity test is explicit and unaffected by custom == behaviour","It also removes zeros","It converts x to a boolean first"],a:1,why:"Objects such as NumPy arrays override ==. The identity check is always well-defined for None."},
{q:"What does this produce?",code:"[x * 2 for x in range(4) if x % 2 == 0]",o:["[0, 4]","[0, 2, 4, 6]","[2, 6]","[0, 4, 8]"],a:0,why:"range(4) gives 0–3. The even values 0 and 2 double to 0 and 4."}
]},
{
body:"Functions package logic behind a contract: what goes in, what comes out and what happens at the edges. Write guarded, documented and tested functions.",
goals:["Define functions with parameters, return values, defaults and docstrings","Design behaviour for edge cases and choose between raising and returning a sentinel","Verify a contract with assert-based tests, and avoid the mutable-default trap"],
theory:`
<h3>Anatomy of a function</h3>
<p><code>def mean(xs):</code> declares a function named <code>mean</code> with one <b>parameter</b>. When called as <code>mean([0, 8])</code>, the argument is bound to <code>xs</code>, the body runs, and <code>return</code> sends a value back to the caller. A function without a <code>return</code> statement returns <code>None</code>. This is a common source of "why is my result None?" bugs.</p>
<h3>Contracts: preconditions, postconditions, errors</h3>
<p>A contract answers three questions that a docstring should state:</p>
<ul><li><b>Preconditions</b>: what the caller must provide (a sequence of numbers, possibly containing None).</li>
<li><b>Postconditions</b>: what the function guarantees (the arithmetic mean of the non-missing values).</li>
<li><b>Failure behaviour</b>: what happens otherwise (raise <code>ValueError</code> if no values remain).</li></ul>
<div class="eq">mean(x₁, …, xₙ) = (1/n) Σ xᵢ &nbsp;&nbsp; defined only for n ≥ 1</div>
<p>The mathematical definition already tells you the edge case: with <i>n</i> = 0 you would divide by zero. A <b>guard clause</b> checks this first and exits early with a clear message.</p>
<h3>Raise, or return a sentinel?</h3>
<p>Returning 0 for an empty list looks friendly but is dangerous: a downstream report would show "average order value: 0" when there were simply no orders. Returning <code>None</code> forces callers to check. Raising <code>ValueError</code> fails loudly at the point of the problem. In data pipelines, <b>fail loudly</b> is usually right. Silent defaults turn bugs into wrong numbers that nobody notices.</p>
<h3>Default arguments are evaluated once</h3>
<p>Defaults are created when the function is <b>defined</b>, not on each call. A mutable default such as <code>def add(item, bag=[])</code> is shared across calls, so every call appends to the same list. Use <code>bag=None</code> and create the list inside the function.</p>
<h3>Tests are executable contracts</h3>
<p>A few <code>assert</code> statements covering ordinary, edge and error cases turn your docstring into something the computer checks. Good edge cases come from the boundaries: an empty input, a single element, zeros, missing values, very large values and wrong types. Frameworks such as <code>pytest</code> collect these into a suite.</p>`,
example:{title:"Designing mean() for messy data",setup:"Operations wants the average order size from a list that can contain None (missing) and 0 (no orders).",
steps:["<b>Decide semantics.</b> None means missing and is ignored. 0 is real and kept.","<b>Filter:</b> <code>present = [x for x in xs if x is not None]</code>.","<b>Guard:</b> <code>if not present: raise ValueError(...)</code>. The division is undefined otherwise.","<b>Compute:</b> <code>return sum(present) / len(present)</code>.","<b>Test the contract:</b> mean([2, 4]) = 3, mean([0, 8]) = 4, mean([None, 4]) = 4, mean([5]) = 5, and mean([]) raises ValueError."],
result:"A good function is defined as much by its edge cases as by its main formula. Write the docstring and the tests first, then the body."},
lab:{title:"Contract tester",ask:"What should mean() do when there is nothing to average?",intro:"Choose how <code>mean()</code> treats missing values and empty input, then run it against the specification's test suite. The specification says: ignore None, keep zeros, raise on empty.",
inputs:[{id:"xs",label:"Call mean(…) on",text:"0, None, 8"},{id:"miss",label:"Missing values",options:[["drop","Ignore None"],["zero","Treat None as 0"]],value:"drop"},{id:"empty",label:"No values left",options:[["raise","raise ValueError"],["none","return None"],["zero","return 0"]],value:"raise"}],
run:({xs,miss,empty})=>{
  const impl=list=>{const p=miss==="drop"?list.filter(x=>x!==null):list.map(x=>x??0);
    if(!p.length){if(empty==="raise")throw {py:"ValueError: mean() needs at least one value"};return empty==="none"?null:0;}
    return mean(p);};
  const call=list=>{try{const r=impl(list);return {r};}catch(e){if(e.py)return {err:e.py};throw e;}};
  const show=o=>o.err?o.err:o.r===null?"None":String(Number(o.r.toFixed(4)));
  const list=parseList(xs);
  if(list.some(x=>x!==null&&Number.isNaN(x)))return note("Use numbers or None, separated by commas.","warn");
  const suite=[["mean([2, 4]) == 3",[2,4],o=>o.r===3],["mean([0, 8]) == 4",[0,8],o=>o.r===4],["mean([5]) == 5",[5],o=>o.r===5],["mean([None, 4]) == 4",[null,4],o=>o.r===4],["mean([]) raises ValueError",[],o=>!!o.err],["mean([None]) raises ValueError",[null],o=>!!o.err]];
  const res=suite.map(([n,l,ok])=>{const o=call(l);const pass=ok(o);return [n,show(o),`<span class="${pass?"good":"bad"}">${pass?"pass":"FAIL"}</span>`,pass];});
  const passed=res.filter(r=>r[3]).length;
  const cleaned=miss==="drop"?list.filter(x=>x!==null):list.map(x=>x??0),now=call(list),empty_=!cleaned.length;
  const stages=[{label:"mean("+repr(list)+")",sub:list.length+" value"+(list.length===1?"":"s"),cls:"a"},
    {label:miss==="drop"?"drop None":"None → 0",sub:repr(cleaned),cls:miss==="zero"&&list.includes(null)?"warn":"ok"},
    {label:"anything left?",sub:empty_?"no":"yes, n = "+cleaned.length,cls:empty_?(empty==="raise"?"bad":"warn"):"ok"},
    {label:empty_?(empty==="raise"?"raise ValueError":"return "+(empty==="none"?"None":"0")):"sum / n",sub:empty_?(empty==="raise"?"caller must decide":"silent result"):show(now),cls:empty_?(empty==="raise"?"bad":"warn"):"hl"}];
  return `<p class="viz-read">${empty_?(empty==="raise"?"Nothing is left to average, so the function <b>stops with an error</b> instead of inventing a number.":"Nothing is left to average, but the function quietly returns <b>"+(empty==="none"?"None":"0")+"</b>. A report would show it as a real value."):"The call returns <b>"+esc(show(now))+"</b>: the sum of "+cleaned.length+" value"+(cleaned.length===1?"":"s")+" divided by "+cleaned.length+"."}</p>`+
  V.flow(stages,{alt:"How the call flows through mean()"})+`<pre class="code small"><code>&gt;&gt;&gt; mean(${esc(repr(list))})\n${esc(show(call(list)))}</code></pre>`+
  stats([["Tests passed",passed+" / "+suite.length,"",passed===suite.length?"good":"bad"]])+table(["test","result","status"],res.map(r=>r.slice(0,3)))+
  (passed===suite.length?note("This implementation satisfies the contract.","good"):note("Some tests fail. Which design choice breaks them, and what would a downstream report show?","warn"));
},
presets:[["Specification",{miss:"drop",empty:"raise"}],["Empty list",{xs:"",miss:"drop",empty:"raise"}],["Silent zero",{xs:"None, None",empty:"zero"}],["None as 0",{xs:"None, 4",miss:"zero"}]],
try:["Switch to \"return 0\". Which tests fail, and why is a silent 0 dangerous in a sales report?","Switch to \"Treat None as 0\". What does <code>mean([None, 4])</code> return now?","Call mean on <code>None, None</code> with each empty policy."]},
code:{title:"A function with a contract",src:String.raw`from typing import Optional, Sequence

def mean(xs: Sequence[Optional[float]]) -> float:
    """Return the mean of the non-missing values in xs.

    None is treated as missing and ignored; real zeros are kept.
    Raises ValueError if no non-missing values remain.
    """
    present = [x for x in xs if x is not None]
    if not present:                                   # guard clause
        raise ValueError("mean() needs at least one non-missing value")
    return sum(present) / len(present)

# Executable contract
assert mean([2, 4]) == 3
assert mean([0, 8]) == 4
assert mean([None, 4]) == 4
try:
    mean([])
except ValueError as err:
    print("as expected:", err)

def add(item, bag=None):          # never use a mutable default like bag=[]
    bag = [] if bag is None else bag
    bag.append(item)
    return bag`},
insight:"In professional codebases, functions at the edges of a system (parsing files, calling APIs, reading user input) carry the strictest contracts and the most tests. Internal helpers can trust their inputs because the boundaries already validated them. This keeps checks in one place instead of scattering defensive code everywhere.",
pitfalls:["Forgetting <code>return</code>, so the function returns None.","Returning 0 or an empty string on error, which hides the failure from callers.","Using a mutable default argument such as <code>bag=[]</code>, which is shared between calls."],
terms:[["Parameter / argument","A parameter is the name in the definition. An argument is the value passed in the call."],["Guard clause","An early check that exits or raises before invalid work happens."],["Docstring","The string literal documenting a function's contract, shown by <code>help()</code>."],["Edge case","An input at the boundary of the valid range, such as an empty, single or extreme value."]],
quiz:[
{q:"What does this print?",code:"def double(x):\n    x * 2\n\nprint(double(3))",o:["6","None","3","An error"],a:1,why:"The body computes x * 2 but never returns it. A function without return yields None."},
{q:"In a nightly sales pipeline, what is the best behaviour for <code>mean([])</code>?",o:["Return 0 so the report always has a number","Raise a clear ValueError so the problem surfaces immediately","Return a random recent value","Print a warning and continue with 0"],a:1,why:"A silent 0 becomes a believable but false number in reports. Failing loudly surfaces the issue at its source."},
{q:"What does the final line print?",code:"def add(item, bag=[]):\n    bag.append(item)\n    return bag\n\nadd(1)\nprint(add(2))",o:["[2]","[1, 2]","[1]","None"],a:1,why:"The default list is created once, at definition time, and shared between calls."},
{q:"Which inputs are <b>edge cases</b> worth a dedicated test for mean()?",o:["An empty list","A single element","A list containing None","[2, 4]"],a:[0,1,2],why:"Empty, singleton and missing-value inputs probe the boundaries. [2, 4] is an ordinary case."},
{q:"Given <code>def g(a, b=10): return a + b</code>, what is <code>g(5)</code>?",n:15,why:"b takes its default of 10, so 5 + 10 = 15."}
]}
]};
})();
