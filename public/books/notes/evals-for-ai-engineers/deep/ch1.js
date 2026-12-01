// Deep dive: Chapter 1, Introduction. Format: DeepDive in public/shared/notes.d.ts; guide: "Writing a deep dive" in README.md.
window.DEEP = window.DEEP || {};
DEEP.ch1 = {
  hook: `<p>In late 2022, a man named Jake Moffatt asked the Air Canada website's support chatbot whether he could book a flight now and claim a bereavement discount afterward. The chatbot said yes. The airline's real policy said the opposite: you had to ask for the discount before you flew. When Moffatt later applied for the refund, the airline refused, and the dispute reached the British Columbia Civil Resolution Tribunal, which ruled in his favor in February 2024. Nobody caught the wrong answer before a real customer relied on it.</p>
<p>This chapter gives you the vocabulary to talk about failures like that one without guessing. By the end, you will be able to say what evaluation means for an LLM application, place it against evaluation at earlier stages of a model's life, use the Three Gulfs framework to name where a project is breaking down, and run the Analyze-Measure-Improve loop that the rest of the book builds on.</p>`,
  sections: [
    {
      id: "agent-vs-application",
      title: "The agent and the application around it",
      kicker: "Start here",
      blocks: [
        {
          type: "problem",
          html: `<p>When a user says "the bot is wrong", that sentence hides two different problems. The model might have reasoned badly, or the software around it might have broken in a way that has nothing to do with the model. Without a name for each part, teams debug the wrong one.</p>`,
        },
        {
          type: "idea",
          html: `<p>Split the system into the <strong>LLM agent</strong>, the model-driven part that reasons, calls tools, and produces output, and the <strong>application</strong> around it: the interface, the database, the API layer, and the deployment infrastructure. This book evaluates the agent.</p>`,
        },
        {
          type: "text",
          html: `<p>"Agent" is used broadly. It covers a single LLM call with no tools at the simple end, up to a system that loops through many tool calls and decisions per request. Chapter 2 walks through that range. What matters now is the boundary. A wrong policy answer from the model is an agent failure. A correct answer that the interface never displays, or that a timeout swallows, is an application failure.</p>
<p>So if the complaint is "it never answered me", first check whether a response was generated and delivered at all. Only if a wrong response arrived do you look at the agent.</p>`,
        },
        {
          type: "callout",
          tone: "interview",
          html: `<p>An interviewer may ask how you would scope an evaluation project for an LLM feature. A strong answer draws the agent and application boundary first: what the model controls (prompt, retrieved context, tool calls, generated text) versus what the surrounding system controls (data pipelines, the interface, rate limiting). Then say you would build tests and metrics around the agent's inputs and outputs, and treat the application's reliability as a separate, more conventional engineering concern.</p>`,
        },
        {
          type: "quiz",
          q: `A travel-booking assistant produces a correct itinerary, but the mobile app's loading spinner never stops, so the user never sees it. Where is the failure?`,
          options: [
            `Gulf of Generalization, because the model should have adapted to the mobile client`,
            `Gulf of Specification, because the prompt did not describe the mobile format`,
            `An application failure outside the agent, most likely in the interface or delivery path`,
            `A gap in pretraining evaluation`,
          ],
          answer: 2,
          explain: `The model did its job. The failure happens after the agent finishes, where the response is delivered and shown. The Three Gulfs describe ways the agent itself goes wrong, so they do not apply here.`,
        },
      ],
    },
    {
      id: "what-is-evaluation",
      title: "What evaluation means here",
      kicker: "Definitions",
      blocks: [
        {
          type: "text",
          html: `<p><strong>Evaluation</strong> is the systematic process of understanding and measuring quality in an LLM application. It has two halves: qualitative analysis of how things go wrong, and quantitative measurement of how often. A result must be interpretable and actionable. A bare score does not tell you what to fix.</p>
<p>Some evaluations are fully quantitative, such as checking whether a travel assistant's proposed flights and hotels are valid and within budget. Others need judgment: reviewers or the product team rate outputs for clarity or tone. Both sit on a spectrum of rigor, from a quick informal check that guides early iteration to a defined rubric with systematic sampling for production. One application usually needs several evaluations, each aimed at a different dimension of quality.</p>`,
        },
        {
          type: "list",
          title: `Four ways to use an evaluation`,
          items: [
            `Monitoring: continuous background checks that watch for drift or degradation over time.`,
            `Guardrails: checks in the request path, so the system can block, retry, or fall back when an output fails predefined criteria.`,
            `Improvement: failures become labeled examples, few-shot examples placed in the prompt, or the trigger for a design change.`,
            `Model migration: comparing model versions so you can decide, with evidence, when to switch.`,
          ],
        },
        {
          type: "callout",
          tone: "insight",
          html: `<p>Monitoring and guardrails can use the same check. A rule that flags copied boilerplate can run quietly in the background to track a rate (monitoring), or it can stop that one response from going out (a guardrail). The logic is the same; only its place in the pipeline changes.</p>`,
        },
      ],
    },
    {
      id: "lifecycle-stages",
      title: "Evaluation across the model lifecycle",
      kicker: "The bigger picture",
      blocks: [
        {
          type: "problem",
          html: `<p>It is tempting to treat a leaderboard-topping model as proof that it will work for your task. The stages before your application measure different things than your application needs, so a high score upstream does not transfer automatically.</p>`,
        },
        {
          type: "text",
          html: `<p><strong>Pretraining</strong> exposes a large network to huge text and code collections with one objective: predict the next token. A token is the smallest unit of text the model reads or writes, roughly a word or part of a word, and API cost is usually counted in tokens. Evaluation here is intrinsic. <strong>Perplexity</strong> is the average negative log-likelihood per token on held-out text, so lower means the model is less surprised by unseen data. Scaling-law analysis tracks how loss falls as compute and data grow. These metrics show whether the model absorbed patterns of language. They do not show whether it is useful for a downstream job.</p>
<p><strong>Post-training</strong> steers the pretrained model toward behavior people want, such as following instructions and avoiding unsafe replies. Providers fine-tune on curated prompt-response pairs, then use preference data (pairs of responses where a human picked the better one). Newer methods include direct preference optimization, process reward models, and reinforcement learning with verifiable rewards. The method shapes the errors you later see, so it helps to know which one was used. Evaluation shifts to benchmarks that approximate user tasks: question answering, reasoning, safety and bias tests, and coding. Providers design and run these themselves.</p>
<p>The <strong>application</strong> stage is where most engineers and product managers work. The model is already trained, and your task is to fit it into a workflow such as triaging emails or reviewing contracts. A coding assistant can lean on established programming benchmarks. Most applications are not on any public leaderboard, so your team must define success, design metrics, and monitor behavior.</p>`,
        },
        {
          type: "diagram",
          title: `Three stages, three kinds of evaluation`,
          caption: `Each stage asks a narrower question than the last. Passing an earlier stage does not answer the question the next one needs answered.`,
          svg: `<svg viewBox="0 0 620 220" role="img" aria-label="Three stages from pretraining through post-training to application, each with its own evaluation question">
<defs><marker id="ev1-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" style="fill: var(--dg-line)"/></marker></defs>
<rect x="20" y="20" width="170" height="70" rx="8" style="fill: var(--dg-1-soft); stroke: var(--dg-1)" stroke-width="2"/>
<text x="105" y="44" text-anchor="middle" font-size="13" font-weight="700" style="fill: var(--dg-ink)">Pretraining</text>
<text x="105" y="62" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">perplexity,</text>
<text x="105" y="78" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">scaling laws</text>
<line x1="190" y1="55" x2="228" y2="55" stroke-width="1.5" style="stroke: var(--dg-line)" marker-end="url(#ev1-arrow)"/>
<rect x="228" y="20" width="170" height="70" rx="8" style="fill: var(--dg-2-soft); stroke: var(--dg-2)" stroke-width="2"/>
<text x="313" y="44" text-anchor="middle" font-size="13" font-weight="700" style="fill: var(--dg-ink)">Post-training</text>
<text x="313" y="62" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">reasoning, QA,</text>
<text x="313" y="78" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">safety benchmarks</text>
<line x1="398" y1="55" x2="436" y2="55" stroke-width="1.5" style="stroke: var(--dg-line)" marker-end="url(#ev1-arrow)"/>
<rect x="436" y="20" width="164" height="70" rx="8" style="fill: var(--dg-3-soft); stroke: var(--dg-3)" stroke-width="2"/>
<text x="518" y="44" text-anchor="middle" font-size="13" font-weight="700" style="fill: var(--dg-ink)">Application</text>
<text x="518" y="62" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">your own tests,</text>
<text x="518" y="78" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">your own data</text>
<text x="105" y="118" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">Did it learn</text>
<text x="105" y="134" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">language patterns?</text>
<text x="313" y="118" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">Can it follow</text>
<text x="313" y="134" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">instructions broadly?</text>
<text x="518" y="118" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">Does it meet</text>
<text x="518" y="134" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">my users' bar?</text>
<rect x="20" y="166" width="580" height="38" rx="6" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="1"/>
<text x="310" y="190" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">A stage-two benchmark does not answer stage three's question.</text>
</svg>`,
        },
        {
          type: "quiz",
          q: `A new model posts the best score yet on a public reasoning benchmark. Your contract-review assistant uses it, yet reviewers still flag a mistaken clause fairly often. What is the most defensible conclusion?`,
          options: [
            `The benchmark score must be wrong, since a leading model should not make this mistake`,
            `The benchmark measured a different task than contract review, so it does not predict your error rate`,
            `Switch to an older model, since newer models are less reliable here`,
            `This must be a Gulf of Comprehension problem, since the model is clearly capable`,
          ],
          answer: 1,
          explain: `Post-training benchmarks test general reasoning, question answering, safety, or coding, not your contract workflow. A high score shows broad capability only. Your own evaluation on your own contracts tells you the error rate that matters. Nothing here points to a specific gulf until you read traces.`,
        },
      ],
    },
    {
      id: "challenges-in-applications",
      title: "Why building the application is hard",
      kicker: "In practice",
      blocks: [
        {
          type: "text",
          html: `<p>At the application stage the model is trained and the work is everything built around it: decide what the product should achieve, turn that into prompts and agent logic, then check the outputs. Each step has its own way of going wrong.</p>`,
        },
        {
          type: "steps",
          title: `Three recurring difficulties`,
          items: [
            `Objectives are vague at first. "Summarize emails" sounds simple until you read outputs and see that nobody decided how detailed it should be, what format to use, or what to exclude.`,
            `Instructions have gaps. Natural-language prompts rarely capture full intent, which shows up as inconsistent or incomplete behavior.`,
            `Behavior changes on new data. A setup that works on a handful of test cases can fail on the variety of real inputs.`,
          ],
        },
        {
          type: "callout",
          tone: "mistake",
          html: `<p>A common mistake is treating a demo that works on a few examples as proof the system is ready. A prompt tuned on five clean emails can look perfect and still fail on the first forward with three levels of quoted replies. These three difficulties are what the Three Gulfs give names to.</p>`,
        },
      ],
    },
    {
      id: "three-gulfs",
      title: "The Three Gulfs framework",
      kicker: "The key idea",
      blocks: [
        {
          type: "idea",
          html: `<p>Most LLM application failures fall into one of three gaps. The <strong>Gulf of Comprehension</strong>: you do not understand your data or your system's behavior. The <strong>Gulf of Specification</strong>: your prompt does not say what you mean. The <strong>Gulf of Generalization</strong>: the model still fails even though your understanding and instructions are sound. Naming the gulf tells you which kind of fix to reach for.</p>`,
        },
        {
          type: "text",
          html: `<p>Picture an agent that reads incoming emails, extracts the sender's name, summarizes the key requests, and categorizes the message. Each gulf shows up differently.</p>
<p><strong>Comprehension (developer and data).</strong> If you only read a few clean emails while drafting the prompt, you design for an imagined task. Real traffic brings forwards, long quoted threads, signatures in several languages, and text pasted from PDFs. The prompt may then summarize a whole quoted thread or mistake a signature for the request. The gulf covers outputs too: you cannot read every response, but you must know how the system usually succeeds and fails, such as picking the wrong name when several appear, dropping key details in long messages, or copying a confidentiality notice into the summary. The remedy is to characterize inputs and outputs at scale.</p>
<p><strong>Specification (developer and agent).</strong> "Extract the sender's name and summarize the key requests" sounds precise. It does not say whether the summary is a paragraph or bullets, whether the sender is a display name or an address, or whether implicit requests count. The model cannot choose for you, so it guesses, and two runs may differ in format and detail. The remedy is to make expectations explicit.</p>
<p><strong>Generalization (data and agent).</strong> Suppose the prompt clearly says the sender comes from the header. Usually the model complies. Occasionally, when the body mentions a public figure, it returns that name instead. Your understanding and your prompt were fine; the model did not apply the rule consistently. These errors show up only against the full variety of real inputs, and they never fully go away, however capable models become.</p>`,
        },
        {
          type: "diagram",
          title: `Where each gulf sits`,
          caption: `Comprehension sits between you and the data, specification between you and the agent, generalization between the data and the agent's behavior on it.`,
          svg: `<svg viewBox="0 0 560 290" role="img" aria-label="Triangle of developer, data, and agent with the three gulfs as labeled edges">
<circle cx="280" cy="52" r="40" style="fill: var(--dg-1-soft); stroke: var(--dg-1)" stroke-width="2"/>
<text x="280" y="57" text-anchor="middle" font-size="13" font-weight="700" style="fill: var(--dg-ink)">Developer</text>
<circle cx="90" cy="226" r="42" style="fill: var(--dg-2-soft); stroke: var(--dg-2)" stroke-width="2"/>
<text x="90" y="231" text-anchor="middle" font-size="13" font-weight="700" style="fill: var(--dg-ink)">Data</text>
<circle cx="470" cy="226" r="42" style="fill: var(--dg-3-soft); stroke: var(--dg-3)" stroke-width="2"/>
<text x="470" y="231" text-anchor="middle" font-size="13" font-weight="700" style="fill: var(--dg-ink)">LLM agent</text>
<line x1="248" y1="78" x2="118" y2="192" stroke-width="1.5" style="stroke: var(--dg-line)"/>
<line x1="312" y1="78" x2="442" y2="192" stroke-width="1.5" style="stroke: var(--dg-line)"/>
<line x1="134" y1="226" x2="426" y2="226" stroke-width="1.5" style="stroke: var(--dg-line)"/>
<text x="60" y="130" font-size="12" style="fill: var(--dg-muted)">Gulf of</text>
<text x="60" y="146" font-size="12" style="fill: var(--dg-muted)">Comprehension</text>
<text x="390" y="130" font-size="12" style="fill: var(--dg-muted)">Gulf of</text>
<text x="390" y="146" font-size="12" style="fill: var(--dg-muted)">Specification</text>
<text x="280" y="256" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">Gulf of Generalization</text>
</svg>`,
        },
        {
          type: "lab",
          id: "c01ThreeGulfs",
          caption: `Read each trace and what the team already knows, pick the gulf, then check the recommended fix. Compare the cases that look alike (a wrong name, a wrong field) but call for different fixes.`,
        },
        {
          type: "callout",
          tone: "insight",
          html: `<p>The gulfs apply beyond email. In a support chatbot, comprehension is the variety of real queries (multilingual messages, typos, multi-part questions), specification is what a good reply looks like (a bot that apologizes when it should escalate is following the wrong instructions), and generalization shows when billing questions go well but product questions seen less often do not. In a code assistant, comprehension is how developers phrase vague requests, specification is output format and style, and generalization shows when correct Python does not carry over to less common languages.</p>`,
        },
        {
          type: "quiz",
          q: `A prompt says: "take the sender's name only from the email header, never the body." On most emails this works. On a few emails that mention a celebrity in the body, the agent still returns the celebrity. Which gulf is this?`,
          options: [
            `Gulf of Comprehension, because the team has not sampled enough emails yet`,
            `Gulf of Specification, because the instruction needs another clarifying sentence`,
            `An application failure, because this is a data pipeline problem`,
            `Gulf of Generalization, because the instruction is already clear and the model still fails to apply it consistently`,
          ],
          answer: 3,
          explain: `The rule is explicit and the multi-name cases are already known. The model simply does not follow a clear instruction every time. That is generalization, so measure how often it happens and consider a stronger fix, such as reading the sender from message metadata. Adding another sentence would target specification, which is not the gap here.`,
        },
      ],
    },
    {
      id: "why-challenging",
      title: "Why this makes evaluation hard",
      kicker: "Common pitfalls",
      blocks: [
        {
          type: "text",
          html: `<p>Every application must bridge all three gulfs again in its own context, so no universal checklist exists. Evaluation is not a one-time check. Requirements become clear only after you interact with real outputs, which makes the process iterative.</p>
<p>When you start reading outputs (closing the Gulf of Comprehension), you will find mistakes. Then ask whether each comes from incomplete specification or from failed generalization. If the prompt never stated the requirement, clarify it. If the prompt is already clear and the model still fails, that is generalization, and an automated evaluator can measure how often.</p>`,
        },
        {
          type: "callout",
          tone: "warning",
          html: `<p>Do not argue about whether "the model is not working" before naming the gulf involved. The vocabulary helps because "specification failure" (the prompt did not make the requirement clear) and "generalization failure" (the model is not applying instructions consistently) lead to different fixes, and a team that shares the words diagnoses faster.</p>`,
        },
        {
          type: "text",
          html: `<p>Applications also differ in how much they can rely on users to bridge gulfs. A programmer using a coding assistant has high agency: they can specify precisely, read the generated code, and run tests that expose generalization failures. A user of an LLM-powered personal stylist may not know how to state requirements, so the application may need to ask clarifying questions about weather or formality. That user also cannot easily spot a generalization failure. Good suggestions for casual winter wear may lead them to assume the same quality for a winter wedding.</p>
<p>So think about the stakes in each gulf for your application. Where users cannot catch mistakes themselves, or errors are costly, design a more rigorous process to close the gap.</p>`,
        },
      ],
    },
    {
      id: "analyze-measure-improve",
      title: "The Analyze-Measure-Improve lifecycle",
      kicker: "Putting it together",
      blocks: [
        {
          type: "idea",
          html: `<p>The Three Gulfs say where things break. <strong>Analyze-Measure-Improve</strong> is the repeatable loop for finding failures, quantifying them, and fixing them, then starting again.</p>`,
        },
        {
          type: "text",
          html: `<p><strong>Analyze.</strong> Read real inputs and outputs, called <strong>traces</strong> (the full record of what the agent did for each request), and talk to users or domain experts about what "correct" means. The goal is to name failure modes, not count them yet. This links most directly to the Gulf of Comprehension, but one reading session usually surfaces all three kinds of problem. Chapter 3 covers it in detail. Suppose you notice two patterns: summaries sometimes include signature text, and sometimes omit the most important request.</p>
<p><strong>Measure.</strong> Some failures are clearly specification gaps with an obvious fix. Others look like generalization errors: the prompt was clear and the model still misbehaves. Measure quantifies those by asking how often each failure mode occurs and whether the rate is low enough to be usable. Impressions from a few traces mislead in both directions. To measure at scale you build <strong>evaluators</strong>, automated checks that score traces without human review. They can be code-based rules or another LLM acting as a judge (Chapter 5).</p>`,
        },
        {
          type: "code",
          lang: "python",
          title: `A minimal flag-rate check`,
          code: `# Flags a summary that still contains boilerplate after the prompt forbade it.
BOILERPLATE = ["confidential", "this email and any files"]

def has_boilerplate(summary):
    lowered = summary.lower()
    return any(phrase in lowered for phrase in BOILERPLATE)

def flag_rate(summaries):
    if not summaries:
        return None  # nothing scored, so no rate
    flags = [has_boilerplate(s) for s in summaries]
    return sum(flags) / len(flags)

# One number per failure mode that you can track over time.`,
        },
        {
          type: "text",
          html: `<p>In the book's example, a rule-based check for boilerplate phrases runs across thousands of outputs, after the prompt was already clarified, and flags 8% of cases. The book gives only the rate, not the count behind it. Read it as the book does: a rate tells you whether a failure is an occasional annoyance or a systematic problem.</p>
<p><strong>Improve.</strong> Pick a fix that matches the diagnosis. Specification gaps call for a tighter prompt or adjusted agent logic. Generalization failures may need stronger moves: more examples, better retrieval, or fine-tuning on labeled data (Chapter 12 covers these). Suppose measurement shows missing requests come from a prompt that never set a level of detail. Revise it to ask for three concise bullets. If name confusion persists with a clear prompt, it is a generalization problem, and one option is to extract the sender from email metadata instead of asking the model to parse the body.</p>`,
        },
        {
          type: "diagram",
          title: `The Analyze-Measure-Improve loop`,
          caption: `Each pass names failure modes, estimates how common they are, applies a fix matched to the cause, and feeds the result into the next round of analysis.`,
          svg: `<svg viewBox="0 0 560 240" role="img" aria-label="A three-step loop from Analyze to Measure to Improve and back to Analyze">
<defs><marker id="ev1-arrow2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" style="fill: var(--dg-line)"/></marker></defs>
<rect x="30" y="30" width="150" height="60" rx="8" style="fill: var(--dg-1-soft); stroke: var(--dg-1)" stroke-width="2"/>
<text x="105" y="57" text-anchor="middle" font-size="13" font-weight="700" style="fill: var(--dg-ink)">Analyze</text>
<text x="105" y="75" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">read traces</text>
<rect x="380" y="30" width="150" height="60" rx="8" style="fill: var(--dg-2-soft); stroke: var(--dg-2)" stroke-width="2"/>
<text x="455" y="57" text-anchor="middle" font-size="13" font-weight="700" style="fill: var(--dg-ink)">Measure</text>
<text x="455" y="75" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">estimate rates</text>
<rect x="205" y="160" width="150" height="60" rx="8" style="fill: var(--dg-3-soft); stroke: var(--dg-3)" stroke-width="2"/>
<text x="280" y="187" text-anchor="middle" font-size="13" font-weight="700" style="fill: var(--dg-ink)">Improve</text>
<text x="280" y="205" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">apply a fix</text>
<line x1="180" y1="60" x2="378" y2="60" stroke-width="1.5" style="stroke: var(--dg-line)" marker-end="url(#ev1-arrow2)"/>
<line x1="440" y1="92" x2="340" y2="158" stroke-width="1.5" style="stroke: var(--dg-line)" marker-end="url(#ev1-arrow2)"/>
<line x1="220" y1="158" x2="120" y2="92" stroke-width="1.5" style="stroke: var(--dg-line)" marker-end="url(#ev1-arrow2)"/>
</svg>`,
        },
        {
          type: "lab",
          id: "c01EvalLoop",
          caption: `Move through Analyze, Measure, and Improve on the same replayed set of emails. Read a trace for each failure mode, check the baseline rates, then replay with the prompt fix, the metadata fix, or both, and see which rates move and which stay put.`,
        },
        {
          type: "realworld",
          title: `What the Air Canada case does and does not tell us`,
          items: [
            {
              org: `Air Canada (Moffatt v. Air Canada, British Columbia Civil Resolution Tribunal, February 2024)`,
              html: `<p>The chatbot told a customer he could book a regular fare and apply for the bereavement discount within 90 days afterward. The real policy allowed requests only before the flight. The tribunal rejected the airline's argument that the chatbot was a "separate legal entity", held Air Canada liable for the hallucinated policy, and ordered damages. The airline removed the chatbot from its website soon after.</p><p>The book is explicit that no one knows why the chatbot answered wrongly. It might have paraphrased policy text badly, or borrowed language from other airlines that do allow retroactive claims. So do not assign the incident to one of the Three Gulfs. What is known is that nobody caught the failure first, and the book says a systematic check of the chatbot's answers on common policy questions could have flagged the discrepancy before launch.</p>`,
            },
          ],
        },
        {
          type: "compare",
          title: `Two moments for evaluation`,
          items: [
            { title: `Prelaunch evaluation`, tone: "info", html: `<p>Tests the system before users see it. It finds failures you can anticipate and lets you probe known tricky cases on purpose.</p>` },
            { title: `Production monitoring`, tone: "info", html: `<p>Checks the live system continuously. It finds failures that appear only in the real world, where input distributions shift and user behavior is unpredictable. Chapter 9 covers it in depth.</p>` },
          ],
        },
        {
          type: "quiz",
          q: `A prelaunch test suite passes cleanly. Three weeks after launch, support tickets show the agent mishandles a request type nobody anticipated. What does this best illustrate?`,
          options: [
            `Prelaunch evaluation and production monitoring catch different problems, and passing one does not guarantee the other`,
            `The Gulf of Specification, since the test prompt must have been ambiguous`,
            `The model needs more pretraining data`,
            `The application layer, not the agent, is responsible`,
          ],
          answer: 0,
          explain: `Prelaunch tests cover cases the team thought of. Production monitoring exists for failures that appear only once input distributions shift and users do the unexpected. Nothing here says the prompt was ambiguous or that the problem sits outside the agent.`,
        },
      ],
    },
  ],
  takeaways: [
    `The LLM agent is the model-driven part of a product, the application is everything around it, and the two fail in different ways.`,
    `Evaluation combines qualitative analysis of failure patterns with quantitative measurement of how often they occur, and it should point to an action.`,
    `Pretraining and post-training evaluation measure broad capability; only your own application-stage evaluation tells you whether the agent meets your users' bar.`,
    `Comprehension gaps call for reading more traces, specification gaps for clearer instructions, and generalization gaps for measuring the rate and trying stronger fixes.`,
    `Analyze finds failure modes, Measure estimates how often each occurs, and Improve applies a fix matched to the diagnosed gulf, then the cycle repeats.`,
    `Prelaunch evaluation and production monitoring catch different failures, so you need both.`,
  ],
  furtherReading: [
    { title: `Moffatt v. Air Canada, 2024 BCCRT 149 (British Columbia Civil Resolution Tribunal)`, url: `https://www.canlii.org/en/bc/bccrt/doc/2024/2024bccrt149/2024bccrt149.html`, note: `The tribunal decision behind the chapter's opening story.` },
    { title: `Ward and Feldstein, "Evaluating Large Language Models" (2024), Center for Security and Emerging Technology`, note: `Cited for the point that adoption of LLM applications is outpacing systematic evaluation.` },
    { title: `Norman, "The Design of Everyday Things" (1988)`, note: `The Three Gulfs model is described as inspired by this book.` },
    { title: `DeepSeek-AI, "DeepSeek-R1: Incentivizing Reasoning Capability in LLMs via Reinforcement Learning" (2025)`, url: `https://arxiv.org/abs/2501.12948`, note: `Cited for reinforcement learning with verifiable rewards, a post-training method for long step-by-step reasoning.` },
  ],
};
