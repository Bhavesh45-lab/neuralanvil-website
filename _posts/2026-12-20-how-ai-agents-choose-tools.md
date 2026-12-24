---
title: "How an AI agent decides which tool to call"
description: "Tool choice is where most agents quietly fail. How models and routers pick tools, why the tool description is really a prompt, the five ways selection goes wrong, and a checklist for getting it right in production."
date: 2026-12-20 09:00:00 +0530
category: Agents
tags: [Agents, tool use, function calling, routing]
cover: /assets/img/blog/how-ai-agents-choose-tools.webp
cover_png: /assets/img/blog/how-ai-agents-choose-tools.png
og_image: /assets/img/blog/how-ai-agents-choose-tools.png
---

Ask an agent *"Which product sold the most units last year, and what share of the total was that?"* and the hard part isn't the reasoning. The hard part is the first decision: should it search documents, query the database, use a calculator, or answer from memory? Choose the database and the answer is exact. Choose document search and you get a confident paragraph about the wrong product.

When agents fail in production, it is usually here. They call the wrong tool, call no tool, or call a tool they should never have touched. This article walks through how tool choice actually works, why it goes wrong, and what we do about it.

You can watch every step of this in our [Agent Playground](/lab/playground/): open the **Analyst with tools** template, send the question above, then double-click the agent node to see how it scored each tool.

## What a tool looks like to a model

A model can't see your code. It sees a **name**, a **description** and a **parameter schema**, written as text in its prompt. That is the whole interface:

```json
{
  "name": "query_sales",
  "description": "Runs read-only SQL on the sales table (region, product, quarter, revenue, units). Use for totals, rankings and trends in sales figures. Do not use for company policies or general questions.",
  "parameters": {
    "type": "object",
    "properties": {
      "sql": { "type": "string", "description": "A single SELECT statement." }
    },
    "required": ["sql"]
  }
}
```

Everything the agent knows about when to use this tool is in those few lines. That makes the description less like documentation and more like a prompt, and it deserves the same care as one.

## Two ways an agent can choose

**1. The model chooses (function calling).** The tool definitions go into the prompt, and the model replies with a structured call such as `query_sales({"sql": "SELECT …"})` instead of text. This is how most agent frameworks work. It is flexible, because the model can reason about unusual requests, but every decision costs a model call, and the choice is only as good as the descriptions and the model's attention to them.

**2. A router chooses first.** Before the model is involved, a cheaper step scores each tool against the request, usually with embeddings, sometimes with rules, and passes only the best few to the model, or calls them directly. This is fast and predictable, and it keeps the model's shortlist small.

Real systems often combine the two: a router narrows fifty tools to five, then the model picks among the five.

## How the Playground's agent routes

The Playground's agent uses a router you can inspect. For every connected tool it computes two numbers:

- **Meaning match**: the similarity between your request's embedding and the tool's embedding. Each tool is embedded from its description plus a handful of example requests, averaged together.
- **Signal bonus**: +0.45 when the request contains a strong, unambiguous signal for that tool. Digits with a percent sign suggest the calculator; words like *revenue*, *units* or *Q3* suggest SQL; *email this to* suggests email.

The tool's score is the sum, capped at 1. A tool is called if its score clears **0.45** and is within 0.35 of the best score, with at most three tools per request. For the question at the top of this article, the result looks like this:

| Tool | Meaning match | Signal bonus | Score | Called? |
|---|---|---|---|---|
| SQL database | 0.49 | +0.45 (*sold*, *units*) | 0.94 | ✓ |
| Calculator | 0.26 | +0.45 (*share*) | 0.71 | ✓ |
| Knowledge base | 0.24 | none | 0.24 | |
| Web search | 0.17 | none | 0.17 | |
| Email | 0.09 | none | 0.09 | |

*Illustrative numbers. The live scores in the Playground depend on the embedding model your browser loads.*

Notice that meaning match alone is fairly weak (0.49 for the right tool). Embeddings are good at "this is about sales", but they don't reliably separate "about sales" from "needs arithmetic". The bonus gives a small, explicit nudge where a pattern is unambiguous. That is a common production pattern: **semantic similarity for coverage, rules for precision.**

> A router that never says "no tool" will always call something. The threshold is what lets the agent admit it has nothing suitable.

Ask the Playground *"What's on the cafeteria menu today?"* and nothing relevant clears the bar: either no tool scores high enough, or the handbook is searched and no passage passes the similarity threshold. Either way, the agent says it doesn't know instead of inventing a menu.

## The description is the prompt

Because the model (or the router) judges a tool by its description, vague descriptions produce vague choices. Compare:

| Weak description | Strong description |
|---|---|
| "Searches documents." | "Searches the company handbook: leave, refunds, travel, security, pricing. Use for questions about company policy. Not for sales figures or general AI questions." |
| "Does maths." | "Evaluates arithmetic exactly, including percentages and GST. Use whenever an answer needs a calculation; never calculate mentally." |
| "Sends email." | "Drafts an email for a human to approve before sending. Use only when the user explicitly asks to email or notify someone." |

Strong descriptions share three habits: they say **what is inside** the tool, **when to use it**, and **when not to**. The "when not" line is the one most teams skip, and it is the one that stops two similar tools competing for the same request.

## Five ways tool choice goes wrong

**1. Overlapping tools.** "Search documents" and "search knowledge base" sound identical to a model. Merge them, or make their descriptions mutually exclusive.

**2. The right tool isn't connected.** The agent can only choose from what it has. In the Playground, disconnect the calculator and ask the GST question: the agent warns that this looks like a job for a tool it doesn't have. Your agents should log the same thing, because a missing tool looks like a bad answer to users.

**3. Too many tools.** Every extra tool is another option to confuse with the right one, and more prompt for the model to read. Keep each agent's toolset small and focused, and route first when you have many.

**4. Irreversible actions without a check.** Searching is safe to get wrong. Sending an email, issuing a refund or deleting a record is not. The Playground's email tool always stops and asks you to approve or reject. In production, anything with side effects should require confirmation, or at least strict rules about when it may run.

**5. Unstable choices.** At high temperature, the same request can route to different tools on different runs. Use a low temperature for the turn that picks tools. Our [temperature, top-k and top-p guide](/blog/temperature-top-k-top-p/) has the settings we use for each agent role.

## A checklist for production

- **Write descriptions as prompts:** what's inside, when to use it, when not to.
- **Constrain parameters:** use enums and formats in the schema so the model can't invent a region or a date format.
- **Keep toolsets small:** a focused agent with five tools beats a general one with forty. Split work across agents when it grows ([how multi-agent systems work](/blog/how-multi-agent-systems-work/)).
- **Gate side effects:** human approval, or hard rules, for anything you can't undo.
- **Log every choice:** record the request, the tools considered, their scores and the tool called. When an answer is wrong, this tells you whether the choice or the tool failed.
- **Test tool choice on its own:** collect 50–100 real requests, label the tool(s) each should use, and measure how often the agent picks exactly those. Run it whenever you change a description, a model or a threshold.

That last point matters most. Teams test final answers and forget that most wrong answers began with a wrong tool. A small labelled set of requests catches that in seconds.

## Try it yourself

1. Open the [Agent Playground](/lab/playground/) and choose **Templates → Analyst with tools**.
2. Send *"Which product sold the most units, and what is its share of the total?"*
3. Double-click the agent node and look at **Output → Visual** to see the score for every tool.
4. Delete the calculator node and send the same question again. Watch the warning.
5. Ask something none of the tools covers, such as the cafeteria menu, and see the agent decline instead of guessing.

Five minutes there will teach you more about tool choice than any diagram, including this one.
