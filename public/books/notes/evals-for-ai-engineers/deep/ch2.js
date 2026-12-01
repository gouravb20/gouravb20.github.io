// Deep dive: Chapter 2, LLMs and Evaluation Basics. Format: DeepDive in public/shared/notes.d.ts; guide: "Writing a deep dive" in README.md.
window.DEEP = window.DEEP || {};
DEEP.ch2 = {
  hook: `<p>Before you can evaluate anything, you need something to evaluate. Picture a team told to build an email summarizer for their support desk: take an incoming message, pull out the sender's name, and list their requests. The simplest version is a single prompt sent to a model. It works, mostly, until someone asks a follow-up question, or the email references an old ticket the model has never seen, or a caller's phone number needs to come back in a consistent format. Each need pulls in a new piece: conversation history, retrieval, a tool.</p>
<p>This chapter walks through those pieces in increasing order of complexity, shows how to write the prompts that drive them, and then draws the line between two evaluation questions you will ask constantly: is this configuration good enough to ship, and which of several configurations is better. By the end you will know what an LLM agent is actually made of, and which evaluation question fits which situation.</p>`,
  sections: [
    {
      id: "message-roles",
      title: "How you talk to a model: message roles",
      kicker: "Start here",
      blocks: [
        {
          type: "problem",
          html: `<p>Every call to an LLM API is a conversation represented as data. If you get that structure wrong, for example by sending turns out of order, debugging the output is confusing because the model received something different from what you think you sent.</p>`,
        },
        {
          type: "idea",
          html: `<p>LLM APIs take a list of message objects, each with a <strong>role</strong> and <strong>content</strong>. Four roles cover everything: <code>system</code> sets overall behavior, <code>user</code> carries the human or application's input, <code>assistant</code> carries the model's own prior replies, and <code>tool</code> carries the result of a tool call back to the model.</p>`,
        },
        {
          type: "text",
          html: `<p>A single request is usually an optional system message plus one user message. A multi-turn conversation appends each exchange as alternating user and assistant messages, so the model sees the relevant history on every call. This matters for evaluation because a wrong answer on turn three might not be the model's fault: an earlier turn may have been dropped, or two messages may have the wrong role, so the model answers a question it was not asked the way you think.</p>`,
        },
        {
          type: "callout",
          tone: "tip",
          html: `<p>When debugging a conversation issue, check the literal list of messages sent before you touch the prompt wording. Confirm that user and assistant messages alternate as expected and that nothing you meant to keep, like the original email, fell out of the history.</p>`,
        },
        {
          type: "diagram",
          title: `One request, drawn as the list of messages the API receives`,
          caption: `The system message sets behavior once; user and assistant turns alternate. A tool result arrives as its own message with the tool role, not as part of the assistant text.`,
          svg: `<svg viewBox="0 0 520 200" role="img" aria-label="A stacked list of four messages: system, user, assistant, and tool, each labelled with its role">
<rect x="20" y="14" width="130" height="36" rx="6" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="1.5"/>
<text x="32" y="37" font-size="12" font-weight="700" style="fill: var(--dg-ink)">system</text>
<rect x="160" y="14" width="340" height="36" rx="6" style="fill: var(--dg-1-soft); stroke: var(--dg-1)" stroke-width="1.5"/>
<text x="172" y="37" font-size="12" style="fill: var(--dg-ink)">Summarize the email and name the sender.</text>
<rect x="20" y="60" width="130" height="36" rx="6" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="1.5"/>
<text x="32" y="83" font-size="12" font-weight="700" style="fill: var(--dg-ink)">user</text>
<rect x="160" y="60" width="340" height="36" rx="6" style="fill: var(--dg-2-soft); stroke: var(--dg-2)" stroke-width="1.5"/>
<text x="172" y="83" font-size="12" style="fill: var(--dg-ink)">Summarize this: Hi, please call me back...</text>
<rect x="20" y="106" width="130" height="36" rx="6" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="1.5"/>
<text x="32" y="129" font-size="12" font-weight="700" style="fill: var(--dg-ink)">assistant</text>
<rect x="160" y="106" width="340" height="36" rx="6" style="fill: var(--dg-3-soft); stroke: var(--dg-3)" stroke-width="1.5"/>
<text x="172" y="129" font-size="12" style="fill: var(--dg-ink)">Looking up their past ticket now.</text>
<rect x="20" y="152" width="130" height="36" rx="6" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="1.5"/>
<text x="32" y="175" font-size="12" font-weight="700" style="fill: var(--dg-ink)">tool</text>
<rect x="160" y="152" width="340" height="36" rx="6" style="fill: var(--dg-4-soft); stroke: var(--dg-4)" stroke-width="1.5"/>
<text x="172" y="175" font-size="12" style="fill: var(--dg-ink)">{ "number": "+15551234567" }</text>
</svg>`,
        },
      ],
    },
    {
      id: "agent-components",
      title: "The components of an LLM agent",
      kicker: "Building blocks",
      blocks: [
        {
          type: "text",
          html: `<p>Chapter 1 defined an LLM agent broadly: something that takes input, calls a model one or more times, possibly uses tools or retrieval, and produces output. That covers a huge range, from one plain model call to a system that loops through many decisions. What changes across that range is how many components you wire together and how much the model decides along the way.</p>
<p>One design choice cuts across every component: how much autonomy to give the agent. At one end you constrain it to a fixed sequence with no discretion. At the other you let it decide what to do at each turn, including which tools to call and when to stop. More autonomy makes the agent more flexible, but also harder to evaluate, because the space of possible behaviors grows with every decision you hand over. Decide this early; it determines what you will need to test later.</p>`,
        },
        {
          type: "table",
          title: `What changes as you add each component`,
          headers: [`Component`, `New capability`, `New evidence to inspect when evaluating`],
          rows: [
            [`Single call`, `One prompt in, one response out`, `The prompt and the generated answer`],
            [`Conversation`, `Follow-up questions using dialogue history`, `Which turns were kept and whether roles alternate correctly`],
            [`Retrieval`, `Background knowledge pulled from a document store`, `What was retrieved, and whether the model used it correctly`],
            [`Tools`, `Precise actions handled by code instead of the model`, `Which tool was called, with what arguments, and what came back`],
            [`Agent loop`, `The model decides each step and when to stop`, `Every intermediate decision, not only the final answer`],
          ],
        },
        {
          type: "text",
          html: `<p><strong>Single LLM call.</strong> The simplest agent: no tools, no retrieval, no memory, one prompt in and one response out. For the email summarizer this might be one prompt that takes the email body and asks for the sender's name and a short list of requests. One detail matters for evaluation: at the default temperature setting (usually above 0), outputs are nondeterministic, so the same input can produce different answers on different runs. Set temperature to 0 for reproducibility, or run multiple samples and report a range (Chapter 5).</p>
<p><strong>Conversations.</strong> A series of calls that resend the dialogue so far, or at least its recent turns, so the model can answer a follow-up like "does she mention her preferred contact method?" using context from the first turn. The new questions are how much history to keep, how to manage context length, and how to keep answers consistent.</p>
<p><strong>Retrieval.</strong> Sometimes the model needs background knowledge that is not in the immediate input, for example a prior support ticket from the same sender. Retrieval-augmented generation (RAG) searches a document store for relevant passages and inserts them into the prompt alongside the query. There are two common families: keyword methods, which rank documents by shared terms (BM25 is the standard algorithm, and it has worked well since the 1990s), and embedding methods, which turn text into vectors so that similar meanings land close together even when the wording differs.</p>
<p><strong>Tools.</strong> Some tasks are more reliable in code than in free text: exact math, pulling a record from a system of truth, or normalizing a phone number into one format. A tool is a function the model can call; you describe its name and arguments, the model requests a call when it judges one useful, your runtime executes it, and the result returns as a <code>tool</code> message. The Model Context Protocol (MCP) standardizes how a tool server advertises functions and how a client discovers and calls them, avoiding custom glue code per service.</p>
<p><strong>Agent loops.</strong> The most complex pattern: at each step the model looks at the current state, decides whether to act or produce a final answer, and receives an observation after any action, repeating until done. The email agent might retrieve past correspondence, decide to normalize a callback number, and only then write the summary. Because decisions depend on intermediate results, loops need a step cap (the book's own sketch uses 10) or a timeout, so the model cannot keep deciding to act forever.</p>`,
        },
        {
          type: "code",
          lang: "python",
          title: `From a single call to a bounded loop (sketch)`,
          code: `from litellm import completion

messages = [
    {"role": "system", "content": "You can retrieve past emails, call "
                                   "tools, and summarize."},
    {"role": "user", "content": f"Summarize this new email:\\n\\n{email}"},
]

for step in range(10):  # cap the number of steps
    reply = completion(model=MODEL, messages=messages, tools=TOOLS)
    msg = reply["choices"][0]["message"]

    if msg.get("tool_calls"):
        messages.append(msg)                 # the assistant's own turn
        for call in msg["tool_calls"]:
            result = run_tool(call)           # execute it in your runtime
            messages.append({"role": "tool", "tool_call_id": call["id"],
                              "content": result})
        continue

    print("Final summary:", msg["content"])
    break`,
        },
        {
          type: "callout",
          tone: "warning",
          html: `<p>Tools give a model the ability to take actions, not just describe them. Always validate tool inputs, and think through the security implications before letting an agent call anything that modifies data or an external system. An agent loop that is not bounded by a step cap or timeout can, in principle, run indefinitely.</p>`,
        },
        {
          type: "diagram",
          title: `Five components, from simplest to most complex`,
          caption: `Each stage can appear on its own; a real agent may use any subset, not all five in sequence.`,
          svg: `<svg viewBox="0 0 620 160" role="img" aria-label="Five boxes from single call through conversation, retrieval, tools, to agent loop, in increasing complexity">
<defs><marker id="ev2-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" style="fill: var(--dg-line)"/></marker></defs>
<rect x="15" y="30" width="100" height="56" rx="7" style="fill: var(--dg-1-soft); stroke: var(--dg-1)" stroke-width="2"/>
<text x="65" y="53" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Single</text>
<text x="65" y="69" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">call</text>
<line x1="115" y1="58" x2="140" y2="58" stroke-width="1.5" style="stroke: var(--dg-line)" marker-end="url(#ev2-arrow)"/>
<rect x="140" y="30" width="105" height="56" rx="7" style="fill: var(--dg-2-soft); stroke: var(--dg-2)" stroke-width="2"/>
<text x="192" y="63" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Conversation</text>
<line x1="245" y1="58" x2="270" y2="58" stroke-width="1.5" style="stroke: var(--dg-line)" marker-end="url(#ev2-arrow)"/>
<rect x="270" y="30" width="95" height="56" rx="7" style="fill: var(--dg-3-soft); stroke: var(--dg-3)" stroke-width="2"/>
<text x="317" y="63" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Retrieval</text>
<line x1="365" y1="58" x2="390" y2="58" stroke-width="1.5" style="stroke: var(--dg-line)" marker-end="url(#ev2-arrow)"/>
<rect x="390" y="30" width="80" height="56" rx="7" style="fill: var(--dg-4-soft); stroke: var(--dg-4)" stroke-width="2"/>
<text x="430" y="63" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Tools</text>
<line x1="470" y1="58" x2="495" y2="58" stroke-width="1.5" style="stroke: var(--dg-line)" marker-end="url(#ev2-arrow)"/>
<rect x="495" y="30" width="110" height="56" rx="7" style="fill: var(--dg-5-soft); stroke: var(--dg-5)" stroke-width="2"/>
<text x="550" y="53" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Agent</text>
<text x="550" y="69" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">loop</text>
<text x="310" y="120" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">Increasing autonomy and increasing evaluation surface</text>
<line x1="20" y1="134" x2="600" y2="134" stroke-width="1.5" style="stroke: var(--dg-line)" marker-end="url(#ev2-arrow)"/>
</svg>`,
        },
        {
          type: "lab",
          id: "c02AgentSpectrum",
          caption: `Move through the five stages, then inject a fault either at the stage itself or in how its result gets used afterward. Compare a clean run with a broken step and with a mishandled result to see why "the agent failed" is not specific enough on its own.`,
        },
        {
          type: "quiz",
          q: `An agent loop retrieves the right past ticket and calls the phone-normalizing tool with the right number, getting back a correctly formatted result. The final summary it writes, however, never mentions the phone number at all. Where does the evaluation evidence point?`,
          options: [
            `The model's use of a correct tool result, not the tool or the retrieval step`,
            `The retrieval step, since it must have returned the wrong ticket`,
            `The tool's implementation, since it must have returned a badly formatted number`,
            `A broken step count, since the loop must have stopped too early`,
          ],
          answer: 0,
          explain: `Both retrieval and the tool call succeeded and returned correct results, by the scenario's own description. The failure is that the model had the right evidence and did not use it in the final answer. Judging only the end-to-end output would blur this together with a tool or retrieval failure, so you need to inspect each step's result separately from how the final answer uses it.`,
        },
      ],
    },
    {
      id: "prompting-fundamentals",
      title: "Writing the prompts that drive each component",
      kicker: "In practice",
      blocks: [
        {
          type: "idea",
          html: `<p>A good first-draft prompt is specific enough to guide the model and consistent enough for predictable output. A handful of recurring pieces cover most of what a first draft needs: role, objective, instructions, context, optionally a reasoning instruction, output format, examples, and delimiters that keep those sections apart.</p>`,
        },
        {
          type: "text",
          html: `<p>Role tells the model who it is meant to be. Objective states the task and what success looks like. Instructions spell out dos and don'ts, such as how many bullet points to return or what to exclude. Context is the data the model should act on. A reasoning instruction can help on harder tasks, but it is model-dependent: older models often benefit from an explicit "think step by step," while newer reasoning models generate their own internal chains of thought, so the instruction can interfere and hurt performance. Output format describes the shape of the answer so it is easy to consume downstream, and examples are optional but useful for showing style and detail. Delimiters, such as section headers or tags, keep instructions, context, and examples visibly separate.</p>
<p>In practice you organize these into a <strong>prompt template</strong>: a reusable structure with placeholders for content that changes at runtime, such as the email text. Templates are easier to maintain and debug, because when you discover a problem (say, the model keeps including quoted threads), you know which section to edit rather than hunting through one long block of ad hoc instructions.</p>`,
        },
        {
          type: "callout",
          tone: "tip",
          html: `<p>Store prompt templates as separate files or configuration, not hardcoded strings, and version them. Record the prompt version alongside the model version and the input in your traces. That is what lets you later tell whether a behavior change came from a prompt edit, a model update, or a data shift.</p>`,
        },
        {
          type: "callout",
          tone: "interview",
          html: `<p>An interview question here might be: "how would you make a first prompt maintainable and testable?" A strong answer describes splitting the prompt into named sections (role, objective, instructions, context, format), naming exclusions explicitly rather than leaving them implied, keeping variable content in a clearly delimited context section, and versioning the prompt and model separately so a regression can be traced to one or the other. It also notes that a reasoning instruction is not a free win, since it can hurt models that already reason internally.</p>`,
        },
        {
          type: "callout",
          tone: "mistake",
          html: `<p>Adding "think step by step" out of habit is a common mistake. On an older model it can help. On a newer reasoning model that already produces an internal chain of thought, it can interfere with that process and make answers slower and slightly worse, so a prompt copied from an older project can quietly degrade a new one.</p>`,
        },
      ],
    },
    {
      id: "retrieval-and-tools-fundamentals",
      title: "Starting points for retrieval and tools",
      kicker: "Fundamentals",
      blocks: [
        {
          type: "text",
          html: `<p>When you add retrieval, start with keyword search such as BM25. It is fast to set up, and because it ranks documents by shared terms, you can see exactly why something was retrieved: the query words are right there in the document. That transparency makes debugging straightforward, and in domains with stable vocabulary, such as support tickets, keyword search performs surprisingly well on its own. If you find it missing relevant items phrased differently (for instance, "sign in" when the query says "log in"), move to embedding search, or combine both rankings with hybrid search, typically using reciprocal rank fusion to merge the two ranked lists. Hybrid search is the default in many production RAG systems, because keyword matching catches exact terms that embeddings miss, while embeddings catch meaning that keywords miss.</p>
<p>When you add tools, the main job is describing them precisely. Most modern APIs expect a function name, a short description, and a schema for the arguments. State exactly what the function does and define arguments unambiguously: if a number must be passed as a string, say so; if a tool only works for US phone numbers, say that too. The clearer the specification, the less room the model has to misuse it.</p>`,
        },
        {
          type: "code",
          lang: "python",
          title: `A tool specification worth being explicit about`,
          code: `TOOLS = [{
    "type": "function",
    "function": {
        "name": "normalize_phone",
        "description": "Convert a phone number to standardized "
                        "E.164 format",
        "parameters": {
            "type": "object",
            "properties": {
                "number": {
                    "type": "string",
                    "description": "Phone number to normalize; "
                                    "assumed US if no country code "
                                    "is given",
                }
            },
            "required": ["number"],
        },
    },
}]`,
        },
        {
          type: "text",
          html: `<p>Once prompts, retrieval, and tools are in place, you can combine them into an agent that loops: reason about the state, decide whether to act, observe the result, and continue until a final answer is ready. This pattern is often called <strong>ReAct</strong>, short for Reason and Act. Modern tool-calling APIs handle much of this internally, interleaving reasoning and action without an explicit ReAct-style prompt, but the underlying structure, decide, act, observe, repeat, is the same one worth understanding.</p>`,
        },
        {
          type: "diagram",
          title: `The ReAct cycle`,
          caption: `The model reasons about the state, acts, observes the result, and repeats until it has a final answer.`,
          svg: `<svg viewBox="0 0 560 190" role="img" aria-label="A four-step cycle of Thought, Action, Observation, repeating until a final answer">
<defs><marker id="ev2-arrow2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" style="fill: var(--dg-line)"/></marker></defs>
<rect x="20" y="20" width="110" height="52" rx="7" style="fill: var(--dg-1-soft); stroke: var(--dg-1)" stroke-width="2"/>
<text x="75" y="51" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Thought</text>
<line x1="130" y1="46" x2="160" y2="46" stroke-width="1.5" style="stroke: var(--dg-line)" marker-end="url(#ev2-arrow2)"/>
<rect x="160" y="20" width="110" height="52" rx="7" style="fill: var(--dg-2-soft); stroke: var(--dg-2)" stroke-width="2"/>
<text x="215" y="51" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Action</text>
<line x1="270" y1="46" x2="300" y2="46" stroke-width="1.5" style="stroke: var(--dg-line)" marker-end="url(#ev2-arrow2)"/>
<rect x="300" y="20" width="130" height="52" rx="7" style="fill: var(--dg-3-soft); stroke: var(--dg-3)" stroke-width="2"/>
<text x="365" y="51" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Observation</text>
<path d="M 365 72 C 365 120, 150 140, 75 120 C 40 108, 30 90, 30 72" fill="none" stroke-width="1.5" style="stroke: var(--dg-line)" marker-end="url(#ev2-arrow2)"/>
<text x="195" y="142" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">Repeat until the model stops with a final answer</text>
<rect x="150" y="150" width="130" height="30" rx="6" style="fill: var(--dg-ok-soft); stroke: var(--dg-ok)" stroke-width="2"/>
<text x="215" y="170" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Final answer</text>
</svg>`,
        },
        {
          type: "callout",
          tone: "mistake",
          html: `<p>A common mistake is leaving a tool-enabled agent's ambiguity policy unstated. If the prompt never says whether to ask a clarifying question or infer the likely intent, the agent picks one behavior inconsistently, making it less predictable and harder to evaluate, since you cannot tell whether a run's choice was right.</p>`,
        },
        {
          type: "quiz",
          q: `A support-ticket search tool returns poor results for the query "I can't sign in" even though a highly relevant ticket says "please reset my password, I cannot log in." What does this best suggest about the retrieval setup?`,
          options: [
            `The index needs to be rebuilt because it is corrupted`,
            `The ticket should be deleted since it uses nonstandard phrasing`,
            `The tool specification's JSON schema is malformed`,
            `A pure keyword method like BM25 is missing a semantic match that an embedding method would likely catch`,
          ],
          answer: 3,
          explain: `"Sign in" and "log in" share no exact words, which is exactly the case keyword methods struggle with: they rank by shared terms, not shared meaning. An embedding method represents both phrases as similar vectors because the meanings are close, even though the wording differs. This is the textbook reason to add embedding or hybrid search once a keyword baseline starts missing cases like this.`,
        },
      ],
    },
    {
      id: "absolute-evaluation",
      title: "Absolute evaluation: is this good enough to ship?",
      kicker: "Evaluation setups",
      blocks: [
        {
          type: "problem",
          html: `<p>Once you have a working first draft, you need to know if it clears a bar, and "it looks pretty good" is not an answer anyone can act on or defend later.</p>`,
        },
        {
          type: "idea",
          html: `<p><strong>Absolute evaluation</strong> judges whether one configuration (a prompt, model, or tool setup) meets a defined standard of correctness. It splits into reference-based and reference-free methods.</p>`,
        },
        {
          type: "text",
          html: `<p><strong>Reference-based evaluation</strong> compares the model's output against labeled ground truth: a human-written summary, an extracted field, a classification label, or a structured record. It gives clean right-or-wrong comparisons, but has two costs. Labeled data is expensive, and many open-ended tasks have more than one valid output, so scoring against a single reference can unfairly penalize an equally good answer phrased differently. The book recommends reference-based methods mainly where there genuinely is one correct answer, such as checking whether a field was extracted correctly.</p>
<p><strong>Reference-free evaluation</strong> checks an output against criteria you define directly, without a gold answer for every input: does the summary include a sender field, does it stick to a specified number of bullet points, does it avoid quoting old threads, does it avoid inventing details the email never mentioned. These checks can be simple code rules or an LLM acting as a judge. Most teams do not start with a labeled dataset for their application, which is why reference-free evaluation tends to be the practical starting point. Even so, a small golden dataset, on the order of 50 to 100 human-labeled examples, pays off where you can manage it: it gives you something to validate automated judges against, catch regressions on known-good cases, and measure improvement over time.</p>`,
        },
        {
          type: "table",
          title: `Choosing between the two`,
          headers: [`Question`, `Approach`, `Why`],
          rows: [
            [`Did it extract the correct sender?`, `Reference-based`, `There is one genuinely correct field value`],
            [`Is this whole summary acceptable?`, `Reference-free`, `Multiple phrasings can all be correct; check criteria instead`],
          ],
        },
        {
          type: "lab",
          id: "c02EvalModes",
          caption: `Keep the same pair of synthetic summaries fixed and switch between an absolute rubric and a pairwise comparison. Notice that a prompt can win a head-to-head comparison while still failing an absolute release bar, because the two questions are not the same question.`,
        },
        {
          type: "callout",
          tone: "insight",
          html: `<p>For a field like sender extraction, reference-based scoring is not a compromise: there is one right value, so a labeled field turns evaluation into a simple comparison. Reach for a judge or rubric only when the task has more than one acceptable shape.</p>`,
        },
        {
          type: "quiz",
          q: `A team wants to check whether their email summarizer's extracted sender field matches the actual sender for 500 labeled emails. Which approach fits best, and why?`,
          options: [
            `Reference-free evaluation, because sender extraction involves judgment`,
            `Reference-based evaluation, because the sender field has one genuinely correct value per email`,
            `Pairwise comparison, because it is the fastest way to validate correctness`,
            `Ranking and leaderboards, because sender extraction needs comparison across many models`,
          ],
          answer: 1,
          explain: `Sender extraction is close to the ideal case for reference-based evaluation: for a given email, there is one correct value for who sent it, so comparing extracted output to a labeled field gives a clean right-or-wrong answer. Reference-free checks suit open-ended qualities like tone or coverage, where several answers can be equally valid.`,
        },
      ],
    },
    {
      id: "comparative-evaluation",
      title: "Comparative evaluation: which option is better?",
      kicker: "Evaluation setups",
      blocks: [
        {
          type: "idea",
          html: `<p>Once something works reasonably well, the question changes from "is this correct enough" to "which of these alternatives is better." <strong>Comparative evaluation</strong> answers that by having a human or model compare outputs directly, rather than scoring each against a fixed standard.</p>`,
        },
        {
          type: "text",
          html: `<p><strong>Pairwise comparison</strong> generates two outputs for the same input, one per configuration, and has an evaluator pick which better meets a stated criterion, for example which summary captures the sender's requests more accurately without adding extra details. <strong>Ranking and leaderboards</strong> extend this to three or more options per input, aggregating many per-input rankings into system-level scores; public benchmarks such as LMArena use this format, and teams often run a private version to track configurations over time. Comparative evaluation is a cheap way to make quick development decisions once you have a viable system, but for production changes with measurable user impact, a statistically rigorous A/B test is the right tool (Chapter 9).</p>`,
        },
        {
          type: "callout",
          tone: "warning",
          html: `<p>A pairwise winner is not automatically ready to ship. Both outputs can share the same flaw, for instance both omitting a key request, with one winning only because it captures more of what remains. A relative preference answers "which is better," not "is the winner good enough," so check the winner against your absolute release criteria before shipping it on the strength of a comparison alone.</p>`,
        },
        {
          type: "quiz",
          q: `Prompt B beats prompt A in a pairwise review for an email summarizer: reviewers consistently say B captures the sender's request more accurately. What should the team still verify before shipping B?`,
          options: [
            `That A and B were generated by the same model`,
            `Nothing further; a clear pairwise win is sufficient evidence to ship`,
            `That B's absolute quality clears the team's release rubric on representative inputs, since preference alone does not confirm that`,
            `That the pairwise reviewers used a leaderboard format instead`,
          ],
          answer: 2,
          explain: `Pairwise comparison answers which of two outputs a reviewer prefers, not whether the winner meets a release standard. A and B could both omit something important, with B simply doing a little better. The team needs a separate absolute check against its rubric, and ideally a golden dataset of known-good cases, before treating the win as proof the output is ready to ship.`,
        },
      ],
    },
  ],
  takeaways: [
    `LLM API calls are message lists with roles: system, user, assistant, and tool, and a wrong answer can trace back to a role or history mistake rather than the model's reasoning.`,
    `An agent can be as simple as one call or as complex as a bounded loop, and conversation, retrieval, and tools can each be added independently, not only as one fixed build order.`,
    `A good first prompt template separates role, objective, instructions, context, output format, and examples, so you know exactly which section to edit when a problem shows up.`,
    `Start retrieval with keyword search for its transparency, and move to embeddings or hybrid search only once you see it missing cases phrased differently from the query.`,
    `Absolute evaluation asks whether one configuration meets a standard; reference-based methods suit tasks with one correct answer, reference-free methods suit open-ended output judged by criteria.`,
    `Comparative evaluation asks which of several configurations is better, and a pairwise or ranking win is not the same thing as meeting an absolute release bar.`,
  ],
  furtherReading: [
    { title: `Yao et al., "ReAct: Synergizing Reasoning and Acting in Language Models" (2023)`, url: `https://openreview.net/forum?id=WE_vluYUL-X`, note: `The paper behind the Reason-and-Act pattern the chapter uses for tool-using agents.` },
    { title: `Robertson and Zaragoza, "The Probabilistic Relevance Framework: BM25 and Beyond" (2009)`, note: `The keyword-ranking method the chapter recommends as a retrieval baseline.` },
    { title: `Cormack, Clarke, and Büttcher, "Reciprocal Rank Fusion Outperforms Condorcet and Individual Rank Learning Methods" (2009)`, url: `https://dl.acm.org/doi/10.1145/1571941.1572114`, note: `The reciprocal rank fusion method the chapter cites for combining keyword and embedding search in hybrid retrieval.` },
  ],
};
