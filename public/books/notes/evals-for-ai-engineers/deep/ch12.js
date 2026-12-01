// Ch12 Deep Dive: Improving LLM Agents
window.DEEP = window.DEEP || {};
DEEP.ch12 = {
  hook: `<p>A support chatbot is misbehaving and the evaluator running over its traces is costing $200 a day. The temptation is to jump straight to fine-tuning or to switch providers. Neither is usually the right first move. The cheapest accuracy fix is often a one-line prompt edit that says what you actually meant. The cheapest cost save is often restructuring prompts so a cached prefix can be reused, which you were throwing away by putting user data before instructions.</p>
<p>This chapter is about the order in which to try improvements: cheapest first, measured always. By the end you will know when to refine a prompt, when to decompose a task, when fine-tuning earns its weight, and how cascades and routing trade off accuracy, latency, and spend.</p>`,
  sections: [
    {
      id: "accuracy-low-effort",
      title: "Low-effort accuracy: fix specification errors and prompts",
      kicker: "Accuracy first",
      blocks: [
        {
          type: "problem",
          title: "Why your first pass at evaluators measures the wrong thing",
          html: `<p>When an agent fails, the cheap explanation is "the model." The expensive reality is the Gulf of Specification: the prompt never said what you actually wanted, so the model made a reasonable guess that was wrong. Building an evaluator on top of an underspecified prompt wastes weeks measuring behavior on a task nobody defined.</p>`,
        },
        {
          type: "text",
          html: `<p>Prompt refinement is the lowest-effort, highest-leverage fix: clarifying ambiguous instructions, adding two or three few-shot examples drawn from observed failures, giving the model a role ("you are a careful tax advisor"), and, on older reasoning classes, asking for step-by-step thinking. None of these change model weights.</p>
<p>The asymmetry matters: a one-line clarification often removes half of the failures surfaced in your first batch of error analysis. Skim your ten worst traces and ask, for each: did the prompt actually say what I wanted? If the answer is no, the fix is the prompt, not the evaluator.</p>`,
        },
        {
          type: "callout",
          tone: "tip",
          html: `<p><strong>Before building an evaluator, skim your ten worst traces.</strong> Ask whether the prompt actually specified what you wanted. Roughly half of early failures are specification errors that disappear with a one-line edit; building a careful evaluator on a vaguely defined task is wasted work.</p>`,
        },
        {
          type: "text",
          html: `<p>Few-shot examples work when they target the specific failure you saw: pull two or three representative input and output pairs into the prompt. <strong>Keep them distinct from CI test cases.</strong> Reusing CI cases as few-shot examples inflates the numbers you see in regression runs without improving behavior on genuinely new inputs. If you have a large library of good examples, retrieve the most similar ones at request time using embedding similarity and include only those.</p>
<p>For tasks involving multi-step logic, chain-of-thought prompting helps older models. For modern reasoning models such as OpenAI's o-series or DeepSeek R1, which generate chains of thought internally, verbal "think step by step" instructions can actually degrade performance. Tune the thinking-budget parameter instead if the provider exposes one.</p>`,
        },
        {
          type: "diagram",
          title: "Specification error versus generalization error",
          caption: "A model that guesses wrong on an underspecified task looks identical to a model that cannot learn the task. The first is a prompt fix; only the second warrants heavy machinery.",
          svg: `<svg viewBox="0 0 600 200" role="img" aria-label="A failure is first diagnosed as a specification error or a generalization error">
<defs><marker id="ev12-diag" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" style="fill: var(--dg-line)"/></marker></defs>
<rect x="15" y="80" width="140" height="50" rx="8" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="2"/>
<text x="85" y="102" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Failure observed</text>
<text x="85" y="118" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">wrong output</text>
<rect x="195" y="80" width="130" height="50" rx="8" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="2"/>
<text x="260" y="102" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Read trace</text>
<text x="260" y="118" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">did prompt say?</text>
<rect x="365" y="15" width="200" height="50" rx="8" style="fill: var(--dg-1-soft); stroke: var(--dg-1)" stroke-width="2"/>
<text x="465" y="37" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Specification error</text>
<text x="465" y="53" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">edit the prompt</text>
<rect x="365" y="135" width="200" height="50" rx="8" style="fill: var(--dg-2-soft); stroke: var(--dg-2)" stroke-width="2"/>
<text x="465" y="157" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Generalization error</text>
<text x="465" y="173" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">build the evaluator</text>
<line x1="155" y1="105" x2="191" y2="105" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev12-diag)"/>
<line x1="325" y1="92" x2="361" y2="48" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev12-diag)"/>
<line x1="325" y1="118" x2="361" y2="160" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev12-diag)"/>
</svg>`,
        },
        {
          type: "code",
          lang: "python",
          title: "Few-shot citing real failures, not CI cases",
          caption: "Illustrates pulling in observed mistakes without leaking the regression suite.",
          code: `FEW_SHOT = [
    # Pulled from error analysis, NOT from the CI test suite
    {"user": "homes near downtown",
     "assistant": "Single-family houses within 2 miles of downtown"},
    {"user": "condos near downtown",
     "assistant": "Condos within 2 miles of downtown"},
]

def build_prompt(user_query, examples=FEW_SHOT):
    shots = "\\n".join(
        f"User: {e['user']}\\nAssistant: {e['assistant']}" for e in examples
    )
    return (
        "When the user says 'homes,' default to single-family houses "
        "unless they specify otherwise.\\n\\n"
        f"Examples:\\n{shots}\\n\\nUser: {user_query}\\nAssistant:"
    )`,
        },
        {
          type: "quiz",
          q: "Error analysis shows the agent returns mixed houses and condos when the user asks for \"homes,\" but you expected only single-family. You have not yet built an evaluator. What do you do first?",
          options: [
            "Build an LLM-as-judge evaluator to score how often the agent returns only single-family houses when asked for homes",
            "Fine-tune a small model on labeled examples of \"homes\" interpreted as single-family",
            "Add a single line to the prompt defining \"homes\" as single-family unless otherwise specified",
            "Switch to the largest available model to improve instruction-following",
          ],
          answer: 2,
          explain: "The traces show a specification error: the prompt never defined \"homes.\" A one-line clarification is the cheapest, highest-leverage fix, and there is no point measuring generalization on a task that was never properly specified. Fine-tuning, model upgrades, and even building the evaluator are premature until the spec error is removed.",
        },
      ],
    },
    {
      id: "accuracy-medium-effort",
      title: "Medium-effort accuracy: architecture and retrieval",
      kicker: "When prompt edits plateau",
      blocks: [
        {
          type: "idea",
          title: "Decompose the task so failures have a name",
          html: `<p>A monolithic prompt that extracts preferences, queries a tool, filters results, and writes an answer hides where it went wrong. Splitting into focused steps turns each stage into a separate evaluable artifact.</p>`,
        },
        {
          type: "steps",
          title: "A research agent, decomposed",
          items: [
            "Extract the user's preferences or constraints.",
            "Query the database or search tool.",
            "Filter or summarize the retrieved results.",
            "Generate the final answer or message.",
            "If the final report has errors, trace them to the specific step that produced bad input rather than re-prompting the whole pipeline.",
          ],
        },
        {
          type: "text",
          html: `<p>Two of the highest-leverage medium-effort moves are <strong>tuning RAG retrieval</strong> and <strong>tightening tool contracts</strong>. Retrieval quality drives overall accuracy more than generation quality in most systems, and tool argument format errors are easy to fix by writing the format into the tool description.</p>
<p>The chapter's canonical retrieval example is DoorDash's support chatbot for drivers. The bot was hallucinating answers about refund policies and order details. The root cause was not the model: it was the volume of raw input. Every delivery event (pickup times, GPS pings, chat messages, status changes) was being dumped into the prompt verbatim. The fix was a summarization layer that compressed delivery history into a structured form before the chatbot call. Tested across thousands of simulated dasher conversations, hallucination rates dropped by roughly 90%, and the improvement held in production.</p>`,
        },
        {
          type: "compare",
          title: "Tool descriptions: before and after",
          items: [
            { title: "Before", tone: "bad", html: "<p><code>date: string</code>. The model passes \"next Saturday,\" \"March 10th,\" \"3/10.\" The tool rejects most inputs.</p>" },
            { title: "After", tone: "ok", html: "<p><code>date: string in YYYY-MM-DD format (e.g., '2025-03-10')</code>. Argument-format errors drop to near zero.</p>" },
          ],
        },
        {
          type: "text",
          html: `<p>Other medium-effort tools: <strong>self-consistency</strong> runs the prompt several times with non-zero temperature and takes the majority answer, useful for high-stakes classification. <strong>Verification calls</strong> add a second LLM pass that checks the first, useful when correctness outweighs the latency cost. <strong>Synchronous guardrails</strong> (regex checks, SQL parsers, schema validators) run before the user sees output and catch the most embarrassing failures cheaply.</p>`,
        },
        {
          type: "quiz",
          q: "A customer-service agent keeps inventing refund policies. Traces show every delivery event, GPS ping, and chat message in order, all dumped into the prompt. Prompt edits have not helped. Which is the highest-leverage next move?",
          options: [
            "Increase the temperature variety and use self-consistency to take the majority answer",
            "Add a summarization layer that turns raw delivery history into a structured summary before the chatbot call",
            "Fine-tune the chat model on hand-labeled correct refund answers",
            "Add a synchronous regex filter that blocks outputs mentioning refund policies",
          ],
          answer: 1,
          explain: "Volume and noise, not capability, are causing the hallucinations. Summarization addresses the root cause by giving the model less, better-organized input. Self-consistency averages but does not clean the noise, fine-tuning is unnecessary before the input is cleaned up, and a regex filter would silently drop valid answers and is a last-resort guardrail, not a fix for the underlying bad input.",
        },
      ],
    },
    {
      id: "accuracy-high-effort",
      title: "High-effort accuracy: PEFT, fine-tuning, and automated prompt optimization",
      kicker: "Invest only after cheap options",
      blocks: [
        {
          type: "text",
          html: `<p>When prompts and architecture plateau on a narrow, well-defined task, <strong>fine-tuning</strong> becomes an option. Most teams start with parameter-efficient methods, LoRA or QLoRA. LoRA freezes the base model and trains low-rank adapter matrices, which means a single A100 or H100 is enough. QLoRA goes further by quantizing the base model to 4-bit precision during training, so a 70B-parameter model fits on a single GPU with 48 GB of memory. Often 50 to 200 high-quality labeled examples are sufficient for a meaningful improvement on a narrow task.</p>
<p>For <strong>style or quality failures</strong>, "the answer is correct but too verbose," preference fine-tuning fits better than supervised tuning. Direct preference optimization (DPO) trains on pairs where one output is preferred over the other. Kahneman-Tversky optimization (KTO) needs only individual outputs labeled desirable or undesirable.</p>`,
        },
        {
          type: "callout",
          tone: "warning",
          html: `<p>Fine-tuning brings serving costs: run the model yourself (vLLM, TGI), or pay a host like Together AI, Fireworks, or Modal. The economics only work if savings from a smaller fine-tuned model outweigh training, serving, and maintenance over time. Run that arithmetic before committing.</p>`,
        },
        {
          type: "text",
          html: `<p>A gentler high-effort path is <strong>automated prompt optimization</strong>. Frameworks like DSPy, TextGrad, and OPRO search over prompt variations using evaluation metrics as the objective. They find wordings a human would not try, but need a trustworthy evaluator and at least 50 labeled examples. Treat the prompt as a tunable artifact: generate variations, score them on a held-out golden set, keep what wins.</p>`,
        },
        {
          type: "diagram",
          title: "Effort ladder for accuracy",
          caption: "Exhaust each rung before moving up. Each step is roughly an order of magnitude more expensive per unit of accuracy.",
          svg: `<svg viewBox="0 0 600 220" role="img" aria-label="Effort ladder from prompt refinement up to preference tuning">
<defs><marker id="ev12-ladder" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" style="fill: var(--dg-line)"/></marker></defs>
<rect x="20" y="170" width="170" height="40" rx="8" style="fill: var(--dg-1-soft); stroke: var(--dg-1)" stroke-width="2"/>
<text x="105" y="188" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Prompt refinement</text>
<text x="105" y="203" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">a few failing traces</text>
<rect x="220" y="170" width="170" height="40" rx="8" style="fill: var(--dg-1-soft); stroke: var(--dg-1)" stroke-width="2"/>
<text x="305" y="188" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Architecture changes</text>
<text x="305" y="203" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">failure pattern analysis</text>
<rect x="420" y="170" width="170" height="40" rx="8" style="fill: var(--dg-1-soft); stroke: var(--dg-1)" stroke-width="2"/>
<text x="505" y="188" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Automated prompt opt.</text>
<text x="505" y="203" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">50+ labels, evaluator</text>
<rect x="220" y="15" width="170" height="40" rx="8" style="fill: var(--dg-2-soft); stroke: var(--dg-2)" stroke-width="2"/>
<text x="305" y="33" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">PEFT: LoRA, QLoRA</text>
<text x="305" y="48" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">50 to 200 labels</text>
<rect x="420" y="15" width="170" height="40" rx="8" style="fill: var(--dg-2-soft); stroke: var(--dg-2)" stroke-width="2"/>
<text x="505" y="33" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Preference tuning</text>
<text x="505" y="48" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">500+ pairs</text>
<line x1="190" y1="190" x2="216" y2="190" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev12-ladder)"/>
<line x1="390" y1="190" x2="416" y2="190" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev12-ladder)"/>
<line x1="505" y1="170" x2="505" y2="60" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev12-ladder)"/>
<line x1="420" y1="35" x2="394" y2="35" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev12-ladder)"/>
<text x="305" y="100" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">cost per improvement grows upward and rightward</text>
</svg>`,
        },
      ],
    },
    {
      id: "cost-model-selection-tokens",
      title: "Cost: model sizing, tokens, and prefix caching",
      kicker: "Cut spend, keep accuracy",
      blocks: [
        {
          type: "text",
          html: `<p>Cost savings come from three places: <strong>match model size to task</strong>, <strong>cut tokens</strong>, and <strong>structure prompts to be cache-friendly</strong>. The real estate assistant's intent classifier does not need GPT-4-class capability; a small model handles "listing question versus scheduling request" with near-perfect accuracy. Reserve the largest model for tasks that genuinely require advanced reasoning.</p>
<p>Token reduction is the most direct cut: shorter instructions, fewer retrieved documents per prompt, one summarization pass so subsequent specialized extraction calls operate on a short summary rather than the full text. For structured output, request YAML over JSON; fewer braces and brackets means fewer tokens.</p>`,
        },
        {
          type: "callout",
          tone: "insight",
          html: `<p><strong>Prefix caching is the most underused cost lever.</strong> When Anthropic introduced prompt caching for Claude in 2024, they reported cache hits cost 10% of the base input token price, a 90% reduction, and latency on long prompts dropped by up to 85%. These numbers apply only when the prefix matches byte for byte. A single-token change early in the prompt invalidates the cache from that point forward.</p>`,
        },
        {
          type: "text",
          html: `<p>The mechanism is the KV cache. At each generation step, a Transformer computes key and value vectors for every token processed so far. Recomputing all of these every request is expensive, so inference engines cache them. When a new request begins with the exact same token sequence as a previous one, the engine reuses the cached KV states for that prefix and only computes states for the suffix.</p>
<p>The prompting rule: <strong>put static instructions before any user-provided or changing data.</strong> "Translate the following: {user_input}" caches the instruction and reuses it across every request. "{user_input} translate the above" puts variable data first, so each request recomputes everything. Even whitespace differences break the prefix. Variable-length content like a username ahead of the main instructions defeats caching entirely.</p>`,
        },
        {
          type: "diagram",
          title: "KV cache prefix reuse",
          caption: "Identical prefixes reuse cached keys and values. Move instructions first and the variable content last.",
          svg: `<svg viewBox="0 0 600 220" role="img" aria-label="Two prompt layouts, one with instructions first so prefixes are cacheable, one with user data first so prefixes differ">
<text x="20" y="22" font-size="13" font-weight="700" style="fill: var(--dg-ink)">Panel A: instructions first</text>
<rect x="20" y="35" width="180" height="22" rx="4" style="fill: var(--dg-1-soft); stroke: var(--dg-1)" stroke-width="1.5"/>
<text x="110" y="50" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">Static instructions</text>
<rect x="205" y="35" width="110" height="22" rx="4" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="1.5"/>
<text x="260" y="50" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">User query 1</text>
<rect x="20" y="62" width="180" height="22" rx="4" style="fill: var(--dg-1-soft); stroke: var(--dg-1)" stroke-width="1.5"/>
<text x="110" y="77" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">Static (cached)</text>
<rect x="205" y="62" width="110" height="22" rx="4" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="1.5"/>
<text x="260" y="77" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">User query 2</text>
<text x="330" y="68" font-size="12" style="fill: var(--dg-muted)">prefix matches: cache hit</text>
<text x="20" y="125" font-size="13" font-weight="700" style="fill: var(--dg-ink)">Panel B: user data first</text>
<rect x="20" y="138" width="110" height="22" rx="4" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="1.5"/>
<text x="75" y="153" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">User query 1</text>
<rect x="135" y="138" width="180" height="22" rx="4" style="fill: var(--dg-2-soft); stroke: var(--dg-2)" stroke-width="1.5"/>
<text x="225" y="153" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">Static instructions</text>
<rect x="20" y="165" width="110" height="22" rx="4" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="1.5"/>
<text x="75" y="180" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">User query 2</text>
<rect x="135" y="165" width="180" height="22" rx="4" style="fill: var(--dg-2-soft); stroke: var(--dg-2)" stroke-width="1.5"/>
<text x="225" y="180" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">Static instructions</text>
<text x="330" y="170" font-size="12" style="fill: var(--dg-muted)">prefix differs: recompute</text>
</svg>`,
        },
        {
          type: "code",
          lang: "python",
          title: "Two prompts, one cacheable",
          caption: "Both prompts produce the answer; only the first enables prefix caching across requests.",
          code: `# Cacheable: instructions first, user data last
CACHEABLE = (
    "Summarize the text below in 3 bullet points. "
    "Be concise.\\n\\nText:\\n{user_input}"
)

# Not cacheable: user data first, instructions at end
NOT_CACHEABLE = (
    "{user_input}\\n\\nSummarize the above in 3 bullet points. "
    "Be concise."
)

# Even whitespace in the prefix matters!
TEMPLATES_DIFFER = (
    "Summarize the text below in 3 bullet points.\\n\\nText:\\n{user_input}"
)  # Different whitespace = different token sequence = no prefix reuse`,
        },
        {
          type: "quiz",
          q: "A prompt template currently puts a username before the system instructions, then the user's query. Usage is high, cost is rising. What single change captures the largest cost reduction you would expect from caching?",
          options: [
            "Switch to a cheaper model",
            "Use a shorter username format to reduce input tokens",
            "Enable temperature sampling to cheaper regions of the model",
            "Move static instructions before any user-provided data",
          ],
          answer: 3,
          explain: "Placing the username before instructions defeats caching because each user has a different prefix. Moving all static instructions to the top creates a shared prefix across every request, which is what enables the provider to reuse KV states and charge the reduced cache-hit rate. Smaller models would also help but change behavior; username trimming saves a few tokens but is dwarfed by caching savings; temperature has no effect on cost.",
        },
      ],
    },
    {
      id: "cost-batching-distillation",
      title: "Cost: batching and distillation",
      kicker: "Offline and scale",
      blocks: [
        {
          type: "text",
          html: `<p><strong>Batching</strong> trades latency for cost on tasks that do not need an immediate answer. OpenAI's Batch API processes requests within a 24-hour window at half the cost of synchronous calls. The pattern fits running evaluators over a day's worth of production traces, generating backfill summaries, or scoring datasets for CI. Not a fit for requests where a user is waiting.</p>
<p><strong>Distillation</strong> uses a large, capable model as a teacher to generate labeled outputs, then fine-tunes a smaller student on those outputs. Training data is cheaper to produce than human labels because you just run the teacher on unlabeled inputs. The catch is that the student never exceeds the teacher's quality, and it can show worse calibration on rare or distribution-shifted inputs because those cases are underrepresented in what the teacher demonstrates.</p>`,
        },
        {
          type: "text",
          html: `<p>Evaluate a distilled student with the same rigor as any other change: golden dataset checks in CI and online monitoring in production. Compare its error profile to the teacher's to confirm it has not picked up new failure modes. Like fine-tuning, distillation requires serving infrastructure, so the economics only work for high-volume tasks where per-query savings justify the setup. For lower-volume systems, a <strong>model cascade</strong> is almost always a better fit because it needs neither training nor custom hosting.</p>`,
        },
      ],
    },
    {
      id: "model-cascades",
      title: "Model cascades and confidence calibration",
      kicker: "In practice",
      blocks: [
        {
          type: "text",
          html: `<p>A model cascade escalates only hard queries to an expensive model. The chapter's example is concrete: an LLM-as-judge evaluator costs $0.02 per trace over 10,000 traces a day, which is $200/day. The goal is to keep a 95% agreement rate with the expensive model while routing most calls to a cheaper proxy.</p>
<p>Two terms matter. The <strong>oracle</strong> is your best system right now, not a perfect one. The <strong>proxy</strong> is the cheap model you are testing against it. Every query goes to the proxy first; if the proxy's confidence exceeds a calibrated threshold, you accept its answer, otherwise you escalate to the oracle.</p>`,
        },
        {
          type: "diagram",
          title: "Cascade flow",
          caption: "Each query takes the cheap path unless confidence falls below the calibrated threshold.",
          svg: `<svg viewBox="0 0 600 200" role="img" aria-label="Cascade flow: each query hits a cheap proxy; low confidence escalates to oracle">
<defs><marker id="ev12-casc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" style="fill: var(--dg-line)"/></marker></defs>
<rect x="15" y="80" width="110" height="40" rx="8" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="2"/>
<text x="70" y="104" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Query</text>
<rect x="165" y="80" width="140" height="40" rx="8" style="fill: var(--dg-1-soft); stroke: var(--dg-1)" stroke-width="2"/>
<text x="235" y="104" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Proxy (cheap)</text>
<rect x="395" y="20" width="195" height="45" rx="8" style="fill: var(--dg-2-soft); stroke: var(--dg-2)" stroke-width="2"/>
<text x="492" y="48" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Oracle (expensive)</text>
<rect x="395" y="140" width="195" height="45" rx="8" style="fill: var(--dg-ok-soft); stroke: var(--dg-ok)" stroke-width="2"/>
<text x="492" y="168" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Accept proxy answer</text>
<line x1="125" y1="100" x2="161" y2="100" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev12-casc)"/>
<line x1="305" y1="85" x2="391" y2="50" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev12-casc)"/>
<line x1="305" y1="115" x2="391" y2="160" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev12-casc)"/>
<text x="348" y="56" font-size="12" style="fill: var(--dg-muted)">conf &lt; t</text>
<text x="348" y="153" font-size="12" style="fill: var(--dg-muted)">conf &gt;= t</text>
</svg>`,
        },
        {
          type: "text",
          html: `<p>The cascade needs two things from the proxy: a <strong>binary verdict</strong> and a <strong>confidence score</strong>. This is why LLM-as-judge is the chapter's example: judges are binary classifiers by design.</p>
<p>For single-token classification, confidence comes from <strong>logprobs</strong>: the model internally computes probabilities for <code>true</code> and <code>false</code>, you normalize them, the higher is the confidence. For open-ended answers logprobs do not apply, so you ask the model to <strong>verbalize</strong> a score in structured output. Verbalized scores are noisier, especially for instruction-tuned models whose RLHF biases them toward confidence. Base models tend to be better calibrated (Tian et al. 2023).</p>`,
        },
        {
          type: "callout",
          tone: "mistake",
          html: `<p><strong>Do not treat model confidence as a reliable measure of correctness.</strong> It is just another signal. The right question is narrower: when the proxy reports high confidence, does its answer actually match the oracle? You do not validate against humans; you validate against the oracle on held-out data. If the confidence scores do not separate matches from mismatches, the calibration step will fail to find a valid threshold and the cascade will default to routing everything to the oracle, which is safe.</p>`,
        },
        {
          type: "steps",
          title: "Offline calibration procedure",
          items: [
            "Take a held-out evaluation set of N examples and a target agreement rate r, e.g. 0.95.",
            "Run the proxy on every example. Record its answer and confidence score.",
            "Run the oracle on every example. Record its answer.",
            "Mark whether each proxy answer matches the oracle answer.",
            "Sort examples by proxy confidence, highest first.",
            "Walk down the sorted list, computing match rate among the first i examples.",
            "Set threshold t to the confidence score at the last position where match rate is at least r.",
            "At runtime, queries with proxy confidence at or above t return the proxy answer; below t they escalate to the oracle.",
          ],
        },
        {
          type: "lab",
          id: "c12ModelCascade",
          caption: "Drag the manual confidence cutoff and watch the daily cost drop. Switch to Calibrate mode to let the algorithm find the lowest cutoff that meets the target. Try the all-scores-tie mode to see a case where calibration fails and everything routes to the oracle.",
        },
        {
          type: "text",
          html: `<p>Cascades impose a <strong>latency penalty on escalated queries</strong> because they pass through both models. Acceptable when 70 to 80% of traffic is handled by the proxy alone, since the average latency still drops. With three or more models at different cost levels, chain cascades: each pair has its own calibrated threshold.</p>
<p>The FrugalGPT paper (Chen et al. 2023) showed cascades could match GPT-4 quality at a fraction of the cost. <strong>Task cascades</strong> vary the prompt at each stage, not just the model: the cheap model answers a simplified version, and only queries it cannot handle go to the expensive model with the full prompt.</p>`,
        },
      ],
    },
    {
      id: "routing-and-lifecycle",
      title: "Routing and the improvement loop",
      kicker: "Choosing where to send a query",
      blocks: [
        {
          type: "text",
          html: `<p><strong>Routing</strong> is different from cascading. In a cascade every query starts at the cheap model and escalates if confidence is low. In routing a classifier decides up front which model receives the query. There is no first try at the cheap model.</p>
<p>Routing avoids the latency penalty of escalation but requires a reliable complexity classifier, and misrouted queries get <strong>no second chance</strong>. Many teams combine both: a router handles the obvious cases, a cascade handles the ambiguous middle.</p>
<p>Off-the-shelf routers exist. RouteLLM (Ong et al. 2024) is an open-source router trained on Chatbot Arena preference data, reporting roughly 85% cost reduction on MT-Bench while retaining about 95% of GPT-4 quality. Microsoft Foundry's model router and Martian's managed router adapt to your traffic without requiring you to build a classifier yourself.</p>`,
        },
        {
          type: "lab",
          id: "c12ComplexityRouting",
          caption: "Move the large-model cutoff and watch cost, accuracy, and misrouting shift together. Slide the comparison-share control to see how the best cutoff depends on what your traffic actually contains.",
        },
        {
          type: "quiz",
          q: "A user query arrives. A cascade would always try a cheap model first and escalate if confidence is low. A router would instead classify complexity up front. Which statement best captures the trade-off?",
          options: [
            "Routing trades a confidence-uncertainty guarantee for lower latency on obviously easy queries, at the risk of misrouting without a second chance",
            "Routing always gives higher accuracy because the classifier is trained on all previous queries",
            "A cascade never makes mistakes because escalated queries are checked by the oracle",
            "A cascade and a router are equivalent in accuracy and latency given the same models",
          ],
          answer: 0,
          explain: "Routing avoids the two-call latency hit on escalation and lets the cheap model handle only what it is good at, which improves latency on the obvious cases. But a misrouted query never gets escalated, so you accept misrouting risk. Cascades have a built-in recovery step, but pay a latency cost when escalation happens. Combining both is common.",
        },
        {
          type: "callout",
          tone: "interview",
          html: `<p>Interviewers often ask "how would you reduce the cost of an LLM system without losing accuracy." A strong answer walks the ladder: measure where the spend goes (model size per task, token volume, prompt caching), exhaust the cheap moves first (smaller models for simple subtasks, tighter instructions, fewer retrieved docs, concise output, prefix-friendly prompt layout), then reach for heavier moves (batching for offline jobs, distillation for high-volume narrow tasks, a calibrated cascade). Always close with how you would measure that accuracy has not regressed.</p>`,
        },
        {
          type: "text",
          html: `<p>The chapter closes by returning to the lifecycle. Improvements change the failure distribution: a prompt fix for one error class can introduce another, a cost optimization that shifts traffic to a cheaper model can quietly degrade accuracy. The response is the same Analyze-Measure-Improve loop used throughout the book. Evaluation datasets go stale, taxonomies need revisiting, new evaluators emerge alongside new failure modes, and improvements go through CI so they survive model updates.</p>`,
        },
        {
          type: "table",
          title: "Choosing an improvement strategy",
          headers: ["Strategy", "Effort", "Data needed", "Best for"],
          rows: [
            ["Prompt refinement", "Low", "A few failing traces", "Specification failures, formatting, missing constraints"],
            ["Architectural changes", "Medium", "Understanding of failure patterns", "Multi-step reasoning, missing information, complex workflows"],
            ["Automated prompt optimization", "Medium", "50+ labeled examples plus an evaluator", "Systematic quality gains when manual iteration plateaus"],
            ["PEFT (LoRA/QLoRA)", "High", "50 to 200+ labeled examples", "Narrow tasks where prompting cannot generalize"],
            ["Preference tuning (DPO)", "High", "500+ preference pairs", "Style and tone issues across many tasks"],
            ["Distillation + cascade", "High", "Large labeled dataset plus oracle model", "Cost reduction on high-volume, well-understood tasks"],
          ],
          note: "Start at the top and work down. Each row requires more effort and data than the one above it.",
        },
      ],
    },
  ],
  takeaways: [
    "Before building an evaluator, skim your ten worst traces and ask if the prompt actually specified what you wanted. About half of early failures vanish with a one-line prompt edit.",
    "Few-shot examples target observed failures, not CI test cases; reusing CI cases inflates regression scores without improving real behavior.",
    "Decompose monolithic agents into focused steps so each failure can be traced to a specific stage rather than to a black-box pipeline.",
    "DoorDash's chatbot cut hallucinations by roughly 90% by adding a summarization layer over raw delivery history; no model change, no retraining, only better input organization.",
    "KV prefix caching is the most underused cost lever: put static instructions first and variable data last, and keep prefixes byte-for-byte identical across requests.",
    "A model cascade routes every query through a cheap proxy first, escalates to an oracle when proxy confidence is below a calibrated threshold, and is tuned offline by walking down confidence-sorted held-out data until match rate meets the target (e.g., 95%).",
    "Routing skips the cheap-model first try and sends each query directly to a model chosen up front; it eliminates cascade latency on escalations but offers no second chance when misrouted.",
    "Improvements change the failure distribution. Close the loop by analyzing new behavior, measuring impact with evaluators and CI, and improving again.",
  ],
  furtherReading: [
    {
      title: "FrugalGPT: How to Use Large Language Models While Reducing Cost and Improving Performance (Chen et al., 2023)",
      url: "https://arxiv.org/abs/2305.05176",
      note: "Introduced the cascade of LLMs with a learned scoring function and empirically demonstrated near-GPT-4 quality at a fraction of the cost.",
    },
    {
      title: "RouteLLM: Learning to Route LLMs with Preference Data (Ong et al., 2024)",
      url: "https://arxiv.org/abs/2406.18665",
      note: "Open-source router trained on Chatbot Arena preference data; the chapter cites it for the routing-without-cascade pattern.",
    },
    {
      title: "Just Ask for Calibration (Tian et al., 2023)",
      url: "https://aclanthology.org/2023.emnlp-main.223/",
      note: "Evidence that base models are better calibrated than instruction-tuned ones, and strategies for eliciting calibrated confidence scores from RLHF'd models.",
    },
    {
      title: "A Simulation and Evaluation Flywheel to Develop LLM Chatbots at Scale (DoorDash Engineering, 2026)",
      url: "https://careersatdoordash.com/blog/doordashsimulation-evaluation-flywheel-to-develop-llm-chatbotsat-scale",
      note: "The engineering writeup behind the chapter's dasher chatbot case, including the structured-summary fix that cut hallucinations by roughly 90% in simulation.",
    },
    {
      title: "Prompt Caching with Claude (Anthropic, 2024)",
      url: "https://www.anthropic.com/news/prompt-caching",
      note: "Original announcement of Anthropic's prompt caching; the source of the 90% input-token cost reduction and 85% latency numbers quoted in the chapter.",
    },
  ],
};
