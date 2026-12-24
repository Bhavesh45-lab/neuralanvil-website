// Stable IDs are also used in saved progress and the instructor queue.
// Each lesson row is [name, summary, practice task]. Full teaching content, experiments and
// quizzes live in app/content/<module>.js and are merged here when the Academy app loads them.
const catalog = [
["start","AI foundations","Prediction journal","Describe a decision, the input available at decision time, the prediction and the cost of one wrong answer.","lab/#forecast",[
["Find a prediction", "A forecast estimates an unknown quantity from information available now. In a factory, last month's orders are inputs and next month's demand is the target.", "A second scenario: open the monthly demand demo in the Lab (link below). Record the last observed month and the first predicted value, then name the decision that forecast would change."],
["Build a baseline", "A baseline is a simple comparison. Predicting that next month repeats the last month makes a useful starting point. Absolute error ignores the sign of the difference.", "Forecast 120 units using the last observed month. Compare against 105 actual units."],
["Question the result", "A model can miss a new factory shutdown because its training examples contain no such event. Compare error on ordinary and unusual months separately.", "List one change that could invalidate a forecast and one action a planner could take."]]],
["python","Python essentials","Order calculator","Write a function that accepts orders, ignores missing entries and reports the mean. Test zeros and an empty list.","",[
["Names and expressions", "A variable gives a value a name. In Python, price = 8 and units = 3 let you calculate cost = price * units. Arithmetic with numbers differs from repeating a string.", "Write a calculation for five items at 12 each. Change the quantity to zero."],
["Filter observations", "A list keeps observations in order. A comprehension such as [x for x in orders if x is not None] drops missing observations and keeps genuine zeros.", "Trace that expression on [0, None, 8]. Explain why filtering with if x would lose information."],
["Write a function", "A function returns a result to its caller. For a nonempty list, sum(xs) / len(xs) gives the mean. Handle an empty list before dividing.", "Define mean(xs) using def and return. Try [0, 8] and []."]]],
["data","Data analysis","Data quality report","Submit a cleaned table with units, a chart description and the impact of one cleaning decision.","education/videos/?v=bFNxpTs24zI",[
["Represent a table", "In pandas, each row can represent an order and each column one property. In a NumPy array the shape lists sizes along each axis.", "Sketch a table with three orders and two numeric columns. Write its shape."],
["Handle missing values", "Missing data can have a cause. A disconnected sensor produces no reading, which has a different meaning from zero. Measure missingness before filling values.", "Compare the mean of [2, missing, 6] after dropping the missing entry and after replacing it with zero."],
["Choose a visual", "A line chart preserves time order. A histogram counts observations inside ranges. A scatter plot shows pairs of measurements.", "Sketch a chart to test the association between temperature and pressure. Label both axes."]]],
["vectors","Linear algebra","Semantic search experiment","Compare two phrasings of a handbook question. Report the top passages, retrieval mode and evidence for the eight-day carryover limit.","lab/#rag",[
["Vectors and length", "A vector is an ordered list of numbers. Its Euclidean length is the square root of the sum of squared coordinates. For [3,4] the sum is 25.", "Calculate the length of [6,8]. Compare it with [3,4]."],
["Compare directions", "Divide a dot product by both nonzero lengths to get cosine similarity. Doubling a vector doubles both numerator and denominator, preserving direction.", "In the experiment above, set the two arrows parallel, then perpendicular, then opposite. Record the cosine similarity each time and explain the sign."],
["Multiply a matrix", "Each output of a matrix product is one row dotted with the input. A diagonal matrix with entries 2 and 1 doubles the horizontal coordinate and preserves the vertical one.", "Apply [[2,0],[0,1]] to [3,4]. Sketch the result."]]],
["gradient","Calculus and optimization","Loss curve","Trace four updates for loss w² from w = 4. Compare two learning rates and record the losses.","education/videos/?v=4cRQ1NjKPDs",[
["Measure loss", "Squared error penalizes large misses heavily. A prediction of 9 against 6 has error 3 and squared error 9.", "Compute squared errors for misses of 2 and 4."],
["Read a derivative", "The slope of w² is 2w. A positive slope means increasing w slightly raises the loss. A negative slope indicates the opposite.", "Evaluate the derivative at −2, 0 and 2."],
["Take a descent step", "Subtract the learning rate times the gradient. With w = 4 and rate 0.1, subtract 0.8. Oversized steps can jump across the minimum.", "Repeat the update starting at 3.2."]]],
["stats","Probability and statistics","Defect investigation","Build a two-by-two table for flagged parts. Estimate the probability of a defect given a flag.","education/videos/?v=nJ_qi_rsEDk",[
["Typical values", "The median is the middle sorted value. One extreme observation can move the mean much more than the median.", "Compare mean and median on [2,3,100]."],
["Conditional probability", "Restrict the denominator to the condition. Of 20 flagged parts, 5 defective parts give a defect probability of 5/20 among flags.", "Draw a table for 100 parts with 20 flags and 5 true positives."],
["Reverse a condition", "P(flag given defect) has all defective parts as its denominator. P(defect given flag) uses all flags. Bayes' rule connects the two via their base rates.", "Suppose 10 parts were defective and 5 of them were flagged. Compare against the previous result."]]],
["ml","Machine learning","Maintenance classifier","Define a failure label, a time split, a baseline and a confusion matrix. Explain the cost of missing failures.","education/videos/?v=vSnKPDCI9k4",[
["Choose the target", "Regression predicts a quantity. Classification predicts a category. Time until failure and failure within seven days require different labels.", "Write both labels for a pump that fails tomorrow."],
["Prevent leakage", "A feature computed after failure can reveal the outcome during training. At prediction time only earlier observations are available.", "List temperature, vibration and repair date. Remove any feature that would be unknown at prediction time."],
["Measure recall", "Recall divides detected failures by all actual failures. Precision divides detected failures by all alarms. Choose according to which mistakes matter.", "For 8 detections, 2 misses and 6 false alarms, compute both metrics."]]],
["advanced","Model selection","Recommendation benchmark","Compare a popular-item baseline with a similarity ranker using unseen interactions. Report one failure case.","education/videos/?v=mipKVGnq7BI",[
["Decision trees", "Trees split observations using tests. A deep tree can isolate individual training examples and fit noise. A depth limit restricts that complexity.", "Draw a two-level tree using price and rating."],
["Validation", "Use training data to fit, validation data to choose settings and a held-out test set to estimate final performance. Repeated tuning on test data weakens that estimate.", "Compare validation scores of 71%, 82% and 76% for three models."],
["Rank useful items", "Precision at k counts relevant items among the first k results and divides by k. Hide the known answer before ranking to simulate a new request.", "Mark the top five recommendations yes, no, yes, yes, no."]]],
["neural","Neural networks","Tiny neural network","Calculate the forward pass of a two-input neuron. Show how changing a weight affects loss.","education/videos/?v=4cRQ1NjKPDs",[
["A single neuron", "A neuron sums weighted inputs and adds a bias. For inputs [2,3], weights [1,2] and bias −1 the result is 2 + 6 − 1.", "Change the bias to zero and recompute."],
["Add nonlinearity", "ReLU returns the larger of zero and its input. Stacking linear maps alone still gives a linear map. Nonlinearity makes more complex boundaries possible.", "Apply ReLU to [−3,0,4]."],
["Backpropagation", "The chain rule multiplies local derivatives along a path. Backpropagation accumulates these contributions from the loss back toward earlier parameters.", "For y = 3x and loss = y², evaluate the derivative with respect to x at x = 1."]]],
["vision","Computer vision","Production line inspection","Use the vision demo to compare two thresholds. Count false rejects and missed defects. Recommend a setting.","lab/#vision",[
["Pixels as tensors", "An RGB image stores three channel values per position. A 10 by 10 image has 100 positions.", "Count values in an 8 by 8 RGB patch."],
["Convolution", "A small filter slides over an image and reuses the same weights at each position. Subtracting neighbouring pixels responds to intensity changes.", "Apply [−1,1] to [3,3] and [3,8]."],
["Set an inspection threshold", "Raise the minimum defect score to flag fewer items. This can reduce false alarms while missing borderline faults.", "Try scores .2, .6 and .9. Count flags at .5 and .8."]]],
["language","NLP and transformers","Attention walkthrough","Annotate a sentence, compare attention weights and explain which future positions a causal mask hides.","learn/attention-from-scratch/",[
["Tokens and embeddings", "A tokenizer maps text to token IDs. An embedding lookup turns each ID into a learned vector. A single word can use multiple tokens.", "Sketch three tokens represented by vectors of length four."],
["Self-attention", "Each query compares with keys. Softmax normalizes the scaled scores into weights that mix the value vectors. Larger scores receive greater weight.", "For weights .75 and .25 and scalar values 4 and 8, compute the weighted sum."],
["Causal masking", "When predicting left to right, the present token can attend to itself and previous positions. Future scores are excluded before normalization.", "Draw a four-by-four grid of permitted positions."]]],
["generation","Generative AI","Prompt evaluation","Compare two prompts over three examples. Record temperature, formatting failures and factual errors.","lab/#sampling",[
["Next-token prediction", "A language model produces scores for possible next tokens. Softmax converts scores to a probability distribution. A sample becomes part of the next input.", "Use the sampling Lab to find the top two candidates."],
["Control sampling", "Dividing logits by a smaller positive temperature typically concentrates probability on high-scoring tokens. Top-k excludes all but k candidates.", "Compare temperature .3 and 1.5 while holding the other controls fixed."],
["Evaluate prompts", "An instruction can specify input, task and output structure. Check the same examples across versions and separate format compliance from factual correctness.", "Write a prompt that extracts two invoice fields, returning null for missing fields."]]],
["rag","Retrieval and RAG","Handbook assistant","Test three answerable and two unsupported questions. Submit expected sources, actual passages, errors and one revised query.","lab/#rag",[
["Chunk documents", "Split long texts into retrievable passages. Keep a heading and stable source ID with each passage so readers can verify the result.", "Find the passage about annual leave. Write down the exact limit for carrying days forward."],
["Retrieve evidence", "Keyword ranking rewards matching terms. Embeddings can connect paraphrases through vector similarity. A high score alone cannot establish the answer.", "Compare vacation rollover and annual leave carryover. Record the retrieval mode and first hit."],
["Handle missing answers", "A grounded system separates retrieving a related passage from finding a supported claim. Missing evidence should trigger an explicit uncertainty response.", "Ask about a policy absent from the sample handbook. Write a safe answer."]]],
["agents","Agents and automation","Tool-using assistant","Trace a tool call, identify the evidence used and specify a human approval gate for a consequential action.","lab/playground/",[
["Select a tool", "A routing step selects an operation based on the request. A calculator can evaluate arithmetic exactly. Retrieval is useful for looking up a policy.", "Compare an arithmetic request and a handbook question in the Playground."],
["Validate inputs", "Tools require structured arguments. Validate required fields, ranges and permissions before executing an action. A model suggestion alone grants no authority.", "Draft the arguments for booking a workshop. Identify a missing date."],
["Recover from failures", "A timeout leaves the result uncertain. Check the existing operation before retrying to avoid duplicates. Bound retries and show a useful failure message.", "Draw a flow with success, timeout and manual review."]]],
["deploy","Deployment and MLOps","Release report","Define input validation, a latency target, a regression set and a rollback plan for your assistant.","lab/#docai",[
["Define a contract", "An interface describes required inputs and output fields. Validate incoming data before processing it and return actionable errors.", "Write an invoice schema with currency, amount and source reference."],
["Measure latency", "Median response time can hide slow requests. A 95th percentile of two seconds means about 95% of requests finish within two seconds.", "Sort twenty response times. Identify the nineteenth using nearest rank."],
["Monitor after launch", "Keep a fixed set of examples for regression checks and sample new failures. A distribution shift can make an earlier validation score misleading.", "Describe how a new invoice format could affect extraction."]]],
["capstone","Responsible AI capstone","AI product portfolio","Submit a working demo link or reproducible instructions, 15 supported and five unsupported cases, citations, a failure and retest, limitations and an explanation of your design.","lab/#rag",[
["Define success", "Set acceptance criteria before building. A handbook assistant must cite relevant evidence, decline unsupported questions and avoid exposing personal data.", "Write a scope statement using fictional records and define who reviews mistakes."],
["Audit failures", "Break test results into meaningful groups. A strong average can hide systematic guesses on unsupported questions.", "Score 12 of 15 supported questions correct and five of five appropriate refusals."],
["Communicate limits", "Document what the system actually did, where simulation was used and which situations require human review. Preserve a reproducible example of a failure and its fix.", "Write a short release note with remaining risks and a rollback trigger."]]]
].map(([id,title,project,brief,resource,rows],index)=>{
  const rich=globalThis.COURSE_CONTENT?.[id]||{};
  return {
    id,title,project,brief,resource,index,
    overview:rich.overview,outcomes:rich.outcomes,rubric:rich.rubric,
    lessons:rows.map(([name,body,task],i)=>({
      id:id+"-"+(i+1),unit:id,name,body,task,minutes:30,...rich.lessons?.[i]
    }))
  };
});
const paths = {
  "AI foundations":"start python data vectors gradient stats ml neural",
  "AI engineering":catalog.map(m=>m.id).join(" "),
  "Generative AI":"start python data vectors gradient stats ml neural language generation rag agents deploy capstone",
  "Industrial AI":"start python data vectors gradient stats ml advanced neural vision deploy capstone",
  "AI for business":"start data stats ml generation rag agents deploy capstone"
};
