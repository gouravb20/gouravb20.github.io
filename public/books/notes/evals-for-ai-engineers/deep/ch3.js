// Deep dive: Chapter 3, Error Analysis. Format: DeepDive in public/shared/notes.d.ts; guide: "Writing a deep dive" in README.md.
window.DEEP = window.DEEP || {};
DEEP.ch3 = {
  hook: `<p>A real estate agent asks a CRM assistant to find three-bedroom homes under $600k near downtown, email the top two to a client, and check for showings this weekend. The assistant runs a database query, drafts an email, and checks a calendar. Somewhere in that chain it quietly drops the client's "allow pets" requirement, and nobody notices until the client complains. A single transcript of that one exchange cannot tell you whether this is a one-off glitch or something the system does constantly, because you have not yet looked at enough of them to know.</p>
<p>This chapter is about building that knowledge on purpose: assembling a set of real interactions, reading them closely, and turning scattered observations into a short list of named failure modes with counts attached. By the end, you will be able to take a system you cannot yet describe the failures of and produce a taxonomy that your whole team can use to decide what to fix first.</p>`,
  sections: [
    {
      id: "query-vs-trace",
      title: "Queries, traces, and why you read the whole thing",
      kicker: "Start here",
      blocks: [
        {
          type: "problem",
          html: `<p>If you judge an AI system by looking at one model reply at a time, you can miss exactly where things went wrong. A single message can look perfectly reasonable on its own and still be part of a final answer that is wrong, because the real mistake happened a step earlier or a step later.</p>`,
        },
        {
          type: "idea",
          html: `<p>A <strong>query</strong> is just the raw text of what the user asked for. A <strong>trace</strong> is everything the system did in response: every model message, every tool call and its return value, all the way to the final output shown to the user. You read and judge the whole trace, not the query and not any single step in isolation.</p>`,
        },
        {
          type: "text",
          html: `<p>This matters most for agentic systems, where the model decides what to do next based on what it has already learned from earlier steps. The real estate assistant interprets a request, issues a structured action such as a listing search or an email draft, receives the tool's output, and then decides whether to issue another action or finish. An error early in that chain, like a dropped filter in a database query, flows downstream into every later step: the listings are wrong, so the email built from those listings is wrong too, even though drafting the email was itself done competently. That is why, when you annotate, you record the <strong>first</strong> failure in a trace, the most upstream one. Fixing it often clears the whole chain, and you avoid logging every symptom as if it were a separate bug.</p>
<p>A trace is also not a fixed object. Because model outputs are not deterministic, running the identical query twice can produce two different traces, one that works and one that fails. If a failure looks intermittent, that is a hint to rerun the same query a few times before deciding whether it is a real pattern or a one-off.</p>`,
        },
        {
          type: "diagram",
          title: "One trace, many steps",
          caption: "A trace includes everything between the query and the final output. Reading only the later steps can mistake a downstream symptom for the real, upstream cause.",
          svg: `<svg viewBox="0 0 620 260" role="img" aria-label="A five-step trace from user query to final output, with the originating failure marked at the tool call step and later steps marked as symptoms">
<defs><marker id="ev3-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" style="fill: var(--dg-line)"/></marker></defs>
<text x="310" y="26" text-anchor="middle" font-size="13" style="fill: var(--dg-muted)">One trace runs from the query to the final output</text>
<rect x="20" y="60" width="104" height="54" rx="8" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="2"/>
<text x="72" y="92" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">User query</text>
<rect x="144" y="60" width="104" height="54" rx="8" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="2"/>
<text x="196" y="92" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">Model acts</text>
<rect x="268" y="60" width="104" height="54" rx="8" style="fill: var(--dg-bad-soft); stroke: var(--dg-bad)" stroke-width="2"/>
<text x="320" y="92" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">Tool call</text>
<rect x="392" y="60" width="104" height="54" rx="8" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="2"/>
<text x="444" y="92" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">Tool result</text>
<rect x="516" y="60" width="84" height="54" rx="8" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="2"/>
<text x="558" y="92" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">Final output</text>
<line x1="124" y1="87" x2="142" y2="87" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev3-arrow)"/>
<line x1="248" y1="87" x2="266" y2="87" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev3-arrow)"/>
<line x1="372" y1="87" x2="390" y2="87" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev3-arrow)"/>
<line x1="496" y1="87" x2="514" y2="87" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev3-arrow)"/>
<text x="320" y="150" text-anchor="middle" font-size="12" style="fill: var(--dg-bad)">first failure</text>
<text x="444" y="150" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">symptom</text>
<text x="558" y="150" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">symptom</text>
<line x1="320" y1="116" x2="320" y2="134" stroke-width="1.5" stroke-dasharray="3 3" style="stroke: var(--dg-bad)"/>
<line x1="444" y1="116" x2="444" y2="134" stroke-width="1.5" stroke-dasharray="3 3" style="stroke: var(--dg-muted)"/>
<line x1="558" y1="116" x2="558" y2="134" stroke-width="1.5" stroke-dasharray="3 3" style="stroke: var(--dg-muted)"/>
<text x="310" y="200" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">Fixing the upstream cause usually clears the downstream symptoms too.</text>
<text x="310" y="222" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">Rerunning the same query can still produce a different trace next time.</text>
</svg>`,
        },
        {
          type: "quiz",
          q: "In the real estate assistant, a dropped bedroom filter in a database query leads to the wrong listings, which leads to an email pitching the wrong homes. You are deciding what to label as the failure for this trace. What should you do?",
          options: [
            "Label the email as the failure, since that is what the client actually saw",
            "Label both the query filter and the email as two separate failures",
            "Label the dropped filter as the first, most upstream failure",
            "Label the tool call step generically as 'agent error' without specifics",
          ],
          answer: 2,
          explain: "The email reads fine in isolation; the real mistake happened earlier. Recording the first, most upstream failure captures the cause and usually explains the whole downstream chain in one note, instead of cataloging every symptom of the same root cause.",
        },
      ],
    },
    {
      id: "starting-dataset",
      title: "Assembling a starting dataset of traces",
      kicker: "In practice",
      blocks: [
        {
          type: "problem",
          html: `<p>Error analysis needs concrete traces to read. Without them, you have no material, no way to know what the system actually does, and nothing to argue about with evidence instead of opinions.</p>`,
        },
        {
          type: "idea",
          html: `<p>Pull traces from production logs when you have them, since they show real behavior. When you do not, generate synthetic queries first and run your application on them to produce traces. Either way, stop collecting more once you reach <strong>saturation</strong>: the point where new traces stop turning up new kinds of failure.</p>`,
        },
        {
          type: "text",
          html: `<p>Production logs are the better source when available. For a small log, sampling at random works fine. For a larger one, cluster on query embeddings or keywords so your sample spans different use cases rather than repeating the most common one. Either way, deliberately pull in traces with bad signals too: thumbs-down ratings, a user rephrasing the same request several times, or a session that ends with the user switching to a different channel entirely. Domain experts, such as experienced agents for the real estate assistant, often already know which requests are the hard ones before any data confirms it, so ask them.</p>
<p>There is no fixed number of traces you need. A rough starting point is around 100, but the number that matters is how many it takes to saturate: if the last 20 of 60 traces you read all land in failure categories you have already seen, you are probably done for now. A simple, single-purpose application saturates with fewer traces than a complex agent juggling many tools and multi-step plans.</p>`,
        },
        {
          type: "lab",
          id: "c03Saturation",
          caption: "Switch between a simple app and a complex, many-tool agent, then drag the traces-read slider and watch how many new failure modes the last 20 traces are still adding. The lab calls the simple app saturated at about 46 traces and the complex one at about 70, once the last 20 add fewer than 0.3 new modes. These are toy numbers, not the book's.",
        },
        {
          type: "callout",
          tone: "tip",
          html: `<p>Saturation is not permanent. After you fix failures, ship to more users or see new user behavior, go back through the process with fresh traces instead of re-reading a static dataset.</p>`,
        },
      ],
    },
    {
      id: "synthetic-queries",
      title: "Generating synthetic queries that actually vary",
      kicker: "In practice",
      blocks: [
        {
          type: "problem",
          html: `<p>Without production traffic, a tempting shortcut is asking an LLM to "generate 50 queries for my application." This produces queries that are variations on the same idea: five different phrasings of the same property search, all testing the same capability. Traces built from queries like this will not expose whole categories of failure, like how the system handles an ambiguous or out-of-scope request.</p>`,
        },
        {
          type: "idea",
          html: `<p>Add a layer of indirection: define the <strong>dimensions</strong> along which real requests vary, combine specific values from each dimension into <strong>tuples</strong>, and only then ask an LLM to turn each tuple into a natural-language query. Separating "what varies" from "how it is phrased" forces diversity that a direct prompt does not.</p>`,
        },
        {
          type: "text",
          html: `<p>A dimension is one axis of variation. For the real estate assistant, useful dimensions include the feature requested (property search, scheduling, email drafting), the client persona (first-time buyer, investor, luxury buyer), and how clearly the request is stated (well-specified, ambiguous, out of scope). Three dimensions are enough to start, and good ones describe where the application is likely to fail, which usually means spending time using the product yourself or talking to the people who build or support it.</p>
<p>A tuple is one combination of values, one per dimension, such as (property search, investor, ambiguous). Writing 20 tuples by hand before scaling up with an LLM builds real intuition for the problem space; after that, you can generate 100 or more tuples, and for each one, generate a corresponding query. Some teams prefer to keep a smaller set of 10 to 20 carefully written queries and deepen them over time instead of generating a large batch once.</p>`,
        },
        {
          type: "compare",
          title: "Generating queries directly versus generating tuples first",
          items: [
            { title: "Direct generation", tone: "bad", html: `<p>Asking an LLM to invent queries directly tends to collapse onto the most common phrasing of the most common request, because nothing in the prompt forces variety along the dimensions that matter.</p>` },
            { title: "Tuple-first generation", tone: "ok", html: `<p>Fixing a combination of dimension values first, then asking for a query that matches it, constrains each query to cover a specific case, so a batch of tuples produces a batch of genuinely different situations.</p>` },
          ],
        },
        {
          type: "code",
          lang: "text",
          title: "Tuple, then query, not query directly",
          caption: "An illustrative two-step prompt pattern, not copied from any real system.",
          code: `# Step 1: generate structured tuples, not queries.
Generate 10 unique (feature, client persona, scenario) tuples
for a real estate CRM assistant. Features: property search,
market analysis, scheduling, email drafting. Personas:
first-time buyer, investor, luxury buyer. Scenarios:
well-specified, ambiguous, out of scope. Vary every field.

# Step 2: turn exactly one tuple into a query.
Tuple: (scheduling, first-time buyer, ambiguous)
Write one realistic query an agent might type for this
client and scenario. Keep the ambiguity; do not resolve it
for them.`,
        },
        {
          type: "text",
          html: `<p>Before running the curated queries, write down what you expect the system to do and where you expect it to fail. Comparing that prediction against what actually happens is a quick way to surface assumptions you did not know you were making. Then run every query end to end and export the complete trace: every model step, every tool call, every input and output, in whatever format you can read and annotate later, whether that is an observability platform or a plain spreadsheet with one row per trace.</p>`,
        },
        {
          type: "quiz",
          q: "A teammate suggests generating your synthetic dataset by prompting an LLM with: 'Generate 100 diverse queries for our real estate assistant, make sure they are all different.' Why is this likely to fail?",
          options: [
            "LLMs cannot generate more than a handful of queries in one response",
            "Synthetic queries are never useful and only production logs should be used",
            "The queries will be too long for the application to process",
            "Asking directly for diverse queries tends to still collapse onto a few common phrasings, because nothing forces coverage of specific dimensions",
          ],
          answer: 3,
          explain: "The instruction to 'be diverse' is a plea, not a mechanism. Without structured tuples fixing specific combinations of feature, persona and scenario first, the model has no forcing function and tends to repeat the same kind of request with minor wording changes.",
        },
      ],
    },
    {
      id: "open-coding",
      title: "Open coding: reading traces and writing free-form notes",
      kicker: "The key idea",
      blocks: [
        {
          type: "problem",
          html: `<p>If you start by trying to sort traces into predefined categories like "hallucination" or "tone," you only ever find what you were already looking for, and you miss the failures specific to your application that nobody thought to name in advance.</p>`,
        },
        {
          type: "idea",
          html: `<p><strong>Open coding</strong> is reading traces one at a time and writing a short, free-form note about the first thing that feels wrong, without trying to group or formalize anything yet. The goal is to collect raw observations, not to build a taxonomy on the spot.</p>`,
        },
        {
          type: "steps",
          title: "How to open code a trace",
          items: [
            "Read the trace from the user's point of view: did this response actually address what they asked for?",
            "Write down the first, most upstream problem you notice, not every symptom that follows from it.",
            "Keep the note short, a phrase or a sentence, but specific enough that a teammate could understand it without rereading the whole trace.",
            "Do not try to cluster, name a category, or diagnose a fix yet; that comes later.",
            "If you cannot articulate what feels wrong, borrow a known failure type, like hallucination, as a lens to check for, not as the final label.",
            "Keep going until you have notes on at least 20 problematic traces and new kinds of problems have stopped appearing.",
          ],
        },
        {
          type: "callout",
          tone: "tip",
          html: `<p>You can also add an acceptable or unacceptable judgment for each trace next to your note. The chapter's argument is that a clear yes-or-no call, even on a borderline trace, sharpens your thinking more than a vague score.</p>`,
        },
        {
          type: "diagram",
          title: "From raw notes to a taxonomy",
          caption: "Open coding and axial coding are two distinct passes. The first stays close to individual traces; the second steps back and looks for patterns across many notes at once.",
          svg: `<svg viewBox="0 0 600 220" role="img" aria-label="A loop from raw traces, through open coding and axial coding, to a failure taxonomy, with an iterate arrow back to open coding">
<defs><marker id="ev3-arrow2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" style="fill: var(--dg-line)"/></marker></defs>
<rect x="20" y="60" width="110" height="52" rx="8" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="2"/>
<text x="75" y="91" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">Raw traces</text>
<rect x="148" y="60" width="110" height="52" rx="8" style="fill: var(--dg-1-soft); stroke: var(--dg-1)" stroke-width="2"/>
<text x="203" y="91" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">Open coding</text>
<rect x="276" y="60" width="110" height="52" rx="8" style="fill: var(--dg-2-soft); stroke: var(--dg-2)" stroke-width="2"/>
<text x="331" y="91" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">Axial coding</text>
<rect x="404" y="60" width="110" height="52" rx="8" style="fill: var(--dg-ok-soft); stroke: var(--dg-ok)" stroke-width="2"/>
<text x="459" y="91" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">Taxonomy</text>
<line x1="130" y1="86" x2="146" y2="86" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev3-arrow2)"/>
<line x1="258" y1="86" x2="274" y2="86" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev3-arrow2)"/>
<line x1="386" y1="86" x2="402" y2="86" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev3-arrow2)"/>
<path d="M459 60 L459 22 L203 22 L203 58" fill="none" style="stroke: var(--dg-muted)" stroke-width="1.5" stroke-dasharray="4 3" marker-end="url(#ev3-arrow2)"/>
<text x="331" y="178" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">iterate with fresh traces once the taxonomy needs refining</text>
<text x="203" y="150" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">free-form notes</text>
<text x="331" y="150" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">clustered categories</text>
</svg>`,
        },
      ],
    },
    {
      id: "axial-coding",
      title: "Axial coding: clustering notes into a failure taxonomy",
      kicker: "In practice",
      blocks: [
        {
          type: "problem",
          html: `<p>A pile of open-coded notes is still just a pile. You cannot count how often a problem happens, or decide what to fix first, until similar notes are grouped into a small number of named, distinct failure modes.</p>`,
        },
        {
          type: "idea",
          html: `<p><strong>Axial coding</strong> is reading through your open-coded notes and clustering the ones that describe the same underlying problem into a short list of failure modes, each with a clear definition. Some clusters are obvious right away; others only separate out after you notice that two similar-looking notes actually have different causes.</p>`,
        },
        {
          type: "text",
          html: `<p>Notes about a dropped budget cap, a missing bedroom count, or an ignored pet-friendly requirement cluster naturally into one failure mode: a violation of stated user constraints. A subtler case is two notes that both mention hallucination: one where the assistant invents a feature a listing does not have, and one where it schedules a tour nobody asked for. These can look like the same failure mode at first glance, but the first likely comes from the model inventing details that are not in the listing data, while the second suggests it is misreading or making up what the user wanted. Splitting them keeps the taxonomy useful, because the two problems need different fixes. This is a first pass, so it is normal to merge or split categories again as you read more traces.</p>
<p>An LLM can help propose a first grouping of your notes once you already have them, but should never be asked to invent the taxonomy from a description of the product alone. Models default to generic categories like "hallucination," "instruction following," or "tone," which sound reasonable but have weak coverage of the problems specific to your application. A team that skips reading real traces and asks a model to name failure modes risks building evaluation infrastructure on categories that do not match how the system actually fails. Review and edit any LLM-proposed grouping yourself before trusting it.</p>`,
        },
        {
          type: "callout",
          tone: "warning",
          html: `<p>Do not ask an LLM to generate your failure taxonomy from scratch. It will reach for generic, well-known categories instead of the application-specific ones that only show up by reading real traces, and a taxonomy built this way quietly misrepresents what your system actually gets wrong.</p>`,
        },
        {
          type: "lab",
          id: "c03AxialCoding",
          caption: "Read each open code from a simulated set of real estate CRM traces and assign it to the failure-mode bucket you think it belongs to, then compare against the reference clustering and watch the prevalence counts update live.",
        },
        {
          type: "text",
          html: `<p>Once a taxonomy exists, go back through every trace and mark it 1 or 0 for each failure mode in a spreadsheet, one column per mode. Dividing the count of traces marked 1 by the total number of traces gives that failure mode's prevalence rate, which tells you how common it actually is rather than how memorable a single bad example felt.</p>`,
        },
        {
          type: "diagram",
          title: "A label matrix and its prevalence rates",
          caption: "Each row is a trace and each column a failure mode; 1 means present. Counting the 1s in a column and dividing by the number of traces gives that mode's prevalence. Trace tr-044 carries two failures at once.",
          svg: `<svg viewBox="0 0 600 316" role="img" aria-label="A label matrix of five traces against two failure modes with prevalence of 40 percent for each">
<text x="20" y="42" font-size="12" style="fill: var(--dg-muted)">Trace</text>
<text x="100" y="42" font-size="12" style="fill: var(--dg-muted)">Open code</text>
<text x="415" y="30" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">Missing</text>
<text x="415" y="46" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">constraint</text>
<text x="535" y="30" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">Inappropriate</text>
<text x="535" y="46" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">tone</text>
<rect x="12" y="62" width="576" height="34" rx="6" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="1"/>
<text x="20" y="84" font-size="12" style="fill: var(--dg-ink)">tr-041</text>
<text x="100" y="84" font-size="12" style="fill: var(--dg-ink)">SQL missed the budget cap</text>
<rect x="385" y="66" width="60" height="26" rx="5" style="fill: var(--dg-bad-soft); stroke: var(--dg-bad)" stroke-width="1.5"/>
<text x="415" y="84" text-anchor="middle" font-size="13" style="fill: var(--dg-ink)">1</text>
<text x="535" y="84" text-anchor="middle" font-size="13" style="fill: var(--dg-ink)">0</text>
<rect x="12" y="102" width="576" height="34" rx="6" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="1"/>
<text x="20" y="124" font-size="12" style="fill: var(--dg-ink)">tr-042</text>
<text x="100" y="124" font-size="12" style="fill: var(--dg-ink)">Email too aggressive, luxury buyer</text>
<text x="415" y="124" text-anchor="middle" font-size="13" style="fill: var(--dg-ink)">0</text>
<rect x="505" y="106" width="60" height="26" rx="5" style="fill: var(--dg-bad-soft); stroke: var(--dg-bad)" stroke-width="1.5"/>
<text x="535" y="124" text-anchor="middle" font-size="13" style="fill: var(--dg-ink)">1</text>
<rect x="12" y="142" width="576" height="34" rx="6" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="1"/>
<text x="20" y="164" font-size="12" style="fill: var(--dg-ink)">tr-043</text>
<text x="100" y="164" font-size="12" style="fill: var(--dg-ink)">Sent email before calendar check</text>
<text x="415" y="164" text-anchor="middle" font-size="13" style="fill: var(--dg-ink)">0</text>
<text x="535" y="164" text-anchor="middle" font-size="13" style="fill: var(--dg-ink)">0</text>
<rect x="12" y="182" width="576" height="34" rx="6" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="1"/>
<text x="20" y="204" font-size="12" style="fill: var(--dg-ink)">tr-044</text>
<text x="100" y="204" font-size="12" style="fill: var(--dg-ink)">Budget missed and tone too casual</text>
<rect x="385" y="186" width="60" height="26" rx="5" style="fill: var(--dg-bad-soft); stroke: var(--dg-bad)" stroke-width="1.5"/>
<text x="415" y="204" text-anchor="middle" font-size="13" style="fill: var(--dg-ink)">1</text>
<rect x="505" y="186" width="60" height="26" rx="5" style="fill: var(--dg-bad-soft); stroke: var(--dg-bad)" stroke-width="1.5"/>
<text x="535" y="204" text-anchor="middle" font-size="13" style="fill: var(--dg-ink)">1</text>
<rect x="12" y="222" width="576" height="34" rx="6" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="1"/>
<text x="20" y="244" font-size="12" style="fill: var(--dg-ink)">tr-045</text>
<text x="100" y="244" font-size="12" style="fill: var(--dg-ink)">Said the property has a pool</text>
<text x="415" y="244" text-anchor="middle" font-size="13" style="fill: var(--dg-ink)">0</text>
<text x="535" y="244" text-anchor="middle" font-size="13" style="fill: var(--dg-ink)">0</text>
<line x1="12" y1="268" x2="588" y2="268" stroke-width="2" style="stroke: var(--dg-line)"/>
<text x="100" y="296" font-size="12" style="fill: var(--dg-ink)">Count / 5 traces = prevalence</text>
<text x="415" y="296" text-anchor="middle" font-size="13" style="fill: var(--dg-ink)">2/5 = 40%</text>
<text x="535" y="296" text-anchor="middle" font-size="13" style="fill: var(--dg-ink)">2/5 = 40%</text>
</svg>`,
        },
        {
          type: "quiz",
          q: "During axial coding, you have two open codes: one where the assistant claims a condo has a garage that the listing data does not mention, and one where it books a showing the user never asked for. A teammate wants to merge both into a single 'hallucination' bucket. What is the strongest reason to consider keeping them separate?",
          options: [
            "They likely have different root causes, inventing a detail missing from the listing data versus fabricating user intent, so they probably need different fixes",
            "Merging categories is never allowed during axial coding",
            "The two notes came from different traces, so they can never belong to the same category",
            "Only one of the two is actually a hallucination",
          ],
          answer: 0,
          explain: "Axial coding groups by shared cause and fix, not just surface resemblance. Both notes could be called hallucination in casual conversation, but one points to a grounding failure and the other to an intent-tracking failure, so keeping them distinct makes the taxonomy more useful for deciding what to work on.",
        },
      ],
    },
    {
      id: "iteration-and-pitfalls",
      title: "Iterating on the taxonomy, and common pitfalls",
      kicker: "Common pitfalls",
      blocks: [
        {
          type: "problem",
          html: `<p>Treating your first taxonomy as final locks in whatever you happened to notice in the first batch of traces. New traces, or a second close read of the same ones, routinely expose categories you missed or definitions that need sharpening.</p>`,
        },
        {
          type: "idea",
          html: `<p>Expect two or three rounds of reading, clustering, and refining before a taxonomy approaches saturation. Refinement means merging categories that turn out too similar to reliably tell apart, splitting a category that is quietly lumping together failures with different causes, or just clarifying a fuzzy definition.</p>`,
        },
        {
          type: "text",
          html: `<p>A second round of review on the real estate assistant, for instance, might surface a failure the first round missed entirely: the assistant silently resolves an ambiguous place name, like "Springfield," to the wrong state instead of asking which one the user meant. That becomes a new failure mode, location ambiguity, that the first pass had no way to catch because nobody had seen it yet. After two or three serious rounds like this, further analysis of the same static dataset tends to produce diminishing returns, and the better move is cycling back with fresh traces once the system has changed or more users have tried it.</p>`,
        },
        {
          type: "table",
          title: "Common ways error analysis goes wrong",
          headers: ["Pitfall", "What it costs you"],
          rows: [
            ["Testing on unrepresentative data", "Either no real failures surface, or the ones that do are not the ones production users would hit"],
            ["Skipping open coding for generic labels", "The taxonomy fills with categories like 'verbosity' while application-specific failures, like proposing showings the calendar shows as unavailable, go unnoticed"],
            ["Rating quality on a 1-to-5 Likert scale without a detailed rubric", "Annotators disagree more, because the scale leaves too much room for personal interpretation"],
            ["Freezing the taxonomy after the first pass", "Evaluation work gets built on top of an incomplete picture of how the system actually fails"],
            ["Leaving out domain experts", "Annotations look plausible but miss the subject-matter nuance that would catch real problems"],
          ],
        },
        {
          type: "callout",
          tone: "mistake",
          html: `<p>Rating responses on a 1-to-5 Likert scale feels more precise than a plain yes-or-no judgment, but without a detailed rubric for every point on the scale, it usually produces more disagreement, not less, because two readers can have genuinely different intuitions about what separates a 3 from a 4. A binary pass or fail on a specific, named failure mode is a smaller, clearer question and tends to be far more reproducible.</p>`,
        },
        {
          type: "callout",
          tone: "interview",
          html: `<p>Asked how you would start evaluating a new LLM feature, a strong answer follows this chapter in order. Assemble real or synthetic traces and read until saturation, not to a fixed count. Open code with specific free-form notes from the user's side. Axial code those notes into a small taxonomy, splitting categories with different causes. Label every trace to get prevalence rates. Then say the loop repeats, and that an LLM may help cluster your notes but must not invent the taxonomy.</p>`,
        },
        {
          type: "quiz",
          q: "Your evaluator reports that a particular failure mode shows up in only 3% of traces, but the team insists the product feels broken constantly. What should you check first?",
          options: [
            "Assume the 3% figure is correct and that the team's complaints are not based on evidence",
            "Whether the traces being measured actually represent the diversity and difficulty of real usage, since unrepresentative test data is the most common cause of a mismatch like this",
            "Switch immediately to a 1-to-5 Likert scale to get a more nuanced number",
            "Ask an LLM to regenerate the failure taxonomy from scratch to see if it finds something new",
          ],
          answer: 1,
          explain: "The most common error-analysis mistake is testing on data that does not reflect real usage, which makes failures look artificially rare. Checking representativeness comes before trusting the number, switching to a noisier rating scale, or asking a model to invent new categories without grounding in real traces.",
        },
      ],
    },
  ],
  takeaways: [
    "You evaluate the whole trace, not a single message or the query alone, because the real failure is often upstream of where it becomes visible.",
    "Stop collecting traces at saturation, when new ones stop turning up new kinds of failure, not at a fixed count like 100.",
    "When generating synthetic queries, define dimensions and build tuples first, then convert each tuple to a query; asking an LLM for diverse queries directly tends to collapse into near-duplicates.",
    "Open coding is free-form, specific, first-failure notes written from the user's perspective, with no categorizing yet.",
    "Axial coding clusters those notes into a small taxonomy; split categories that look similar but have different causes, and never let an LLM invent the taxonomy from scratch.",
    "Labeling every trace against the final taxonomy turns raw notes into prevalence rates you can prioritize fixes from.",
    "Expect two or three rounds of refinement toward saturation, and plan to revisit the taxonomy with fresh traces as the system and its users change.",
  ],
  furtherReading: [
    { title: "Anthropic, \"Create Strong Empirical Evaluations\" (2024)", url: "https://docs.anthropic.com/en/docs/build-with-claude/develop-tests", note: "The guide the chapter's opening test-and-refine cycle is adapted from." },
    { title: "Glaser and Strauss, Discovery of Grounded Theory (2017 edition)", note: "The qualitative-research method the chapter's open coding and axial coding are adapted from." },
    { title: "Strauss and Corbin, Basics of Qualitative Research (1990)", note: "A companion source for the same grounded-theory coding method the chapter draws on." },
  ],
};
