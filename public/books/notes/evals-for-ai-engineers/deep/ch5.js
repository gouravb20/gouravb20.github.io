// Deep dive: Chapter 5, Implementing Automated Evaluators. Format: DeepDive in public/shared/notes.d.ts; guide: "Writing a deep dive" in README.md.
window.DEEP = window.DEEP || {};
DEEP.ch5 = {
  hook: `<p>Your real estate CRM assistant writes client emails, queries listings, and calls tools. In trace review you find missing budget details, dropped SQL filters, and messages written in the wrong tone. The team agrees these matter, but it cannot reread every trace each time you change the assistant.</p><p>You will turn those observations into focused checks, teach a judge to apply your rubric, and find out where it disagrees with people. Then you will use its measured errors to estimate how often the agent really succeeds and decide whether that estimate is precise enough to act on.</p>`,
  sections: [
    {
      id: `define-the-metric`, title: `Fix the specification before measuring`, kicker: `What to measure`,
      blocks: [
        { type: `problem`, html: `<p>The CRM leaves the client's budget out of an email. Before you score the omission as a model failure, read the instructions the agent actually received. If nobody told it to include a known budget, a metric would penalize it for not guessing what the team wanted.</p>` },
        { type: `idea`, html: `<p>Fix the <strong>Gulf of Specification</strong>, the gap between your intent and your instructions, before measuring the <strong>Gulf of Generalization</strong>, the gap between those instructions and the agent's behavior on new cases.</p>` },
        { type: `text`, html: `<p>Start with the failure categories from trace review. For each one, locate the requirement in the prompt, tool definitions, or context. If the email instructions are incomplete, explicitly list the mandatory details and when they apply. If an agent cannot reschedule because it has only a scheduling tool, fix the available actions. Revisit traces after the fix. If clear requirements still get ignored, turn the observed failure into an observable test. For missing SQL constraints, ask whether the query preserves the requested restrictions, not whether its wording resembles the prompt.</p><p>Sketch two versions of the check. A <strong>reference-based</strong> metric uses a curated example of correct behavior for that input. A <strong>reference-free</strong> metric uses a rule or criterion that does not need a model answer written in advance. The latter can still inspect the user request, relevant context, or rubric.</p>` },
        { type: `compare`, title: `Two checks for a missing SQL constraint`, items: [
          { title: `With a reference`, tone: `info`, html: `<p>Pair the request with expert-written SQL. Compare the relevant filter conditions after parsing both queries. You can catch a restriction that is absent even if the generated query looks plausible.</p>` },
          { title: `Without a reference`, tone: `info`, html: `<p>When the user mentions a price cap, check for a corresponding price filter. You can run that check on fresh requests without paying someone to write the ideal query for each one.</p>` }
        ] },
        { type: `text`, html: `<p>Comparing exact query strings can reject equivalent SQL. Conversely, a simple column-presence check might accept the wrong comparison operator. Decide what evidence is enough. In either design you can also check executability by running the query against a test database. Running without an error tells you it can execute, not that it returned the right listings. Name the metric after the property it actually verifies.</p>` },
        { type: `quiz`, q: `The CRM omits a client's budget, and its prompt never says whether the budget belongs in the draft. What should you do first?`, options: [`Specify when the budget is required, then see if the omission persists.`, `Write a golden draft for every input and compare wording.`, `Tune a judge to infer the team’s intended policy from omissions.`, `Log the omission as proof that the model cannot follow the requirement.`], answer: 0, explain: `The requirement has not been specified. A reference or judge could detect the omission but would not establish that the agent ignored a clear instruction. Fix the instruction before measuring whether the model can follow it.` }
      ]
    },
    {
      id: `choose-the-evaluator`, title: `Choose code or a narrow LLM judge`, kicker: `How to measure`,
      blocks: [
        { type: `problem`, html: `<p>Suppose two CRM traces fail. One invokes a nonexistent tool. The other uses a breezy tone with a client who expects a formal email. Sending both to an LLM costs extra, but forcing both into string rules loses the distinction between a typo and a judgment about style.</p>` },
        { type: `idea`, html: `<p>Use code for a precise rule. Use a separate LLM as a judge when applying the rule requires interpretation. This choice is independent of whether there is a reference answer.</p>` },
        { type: `text`, html: `<p>A code-based evaluator can parse structured output, check a registry, count required elements, or test an operation in a controlled environment. For a missing SQL filter, you can walk the <strong>abstract syntax tree</strong>, a parsed representation of the query, rather than assuming a keyword marks a meaningful constraint. With fixed inputs, a deterministic check gives the same verdict each time. You can usually inspect the exact condition that triggered it.</p><p>An <strong>LLM-as-judge</strong> is a model call separate from the application under test. Give it the evidence a person would use and ask it to decide whether one specific failure occurred. A narrowly scoped Pass or Fail makes disagreements interpretable: if the tone judge says Fail, you know it is not also issuing an unannounced verdict about the email's facts or completeness.</p>` },
        { type: `table`, title: `Match the implementation to the evidence`, headers: [`Failure`, `Check`, `What it does not establish`], rows: [
          [`Invented tool name`, `Look up the name in the registered tool list.`, `Whether a valid tool was justified.`],
          [`Email written in the wrong tone`, `Ask a judge to compare the phrasing with the persona rubric.`, `Whether the email got the client’s details right.`],
          [`Missing listing lookup before an email`, `Check the order of trace events when the workflow requires the lookup.`, `Whether the lookup returned the right data.`]
        ] },
        { type: `text`, html: `<p>Keep the unit of measurement clear. A failure-specific metric answers how often that criterion is met, not whether the whole CRM is ready to ship. Also distinguish a known failure from missing evidence: if a tool trace was not captured, you cannot infer that no tool was called. If logs cannot support the distinction, improve what you record before interpreting the rate.</p>` }
      ]
    },
    {
      id: `write-the-judge-prompt`, title: `Teach a judge what Pass and Fail mean`, kicker: `Prompt design`,
      blocks: [
        { type: `problem`, html: `<p>Ask whether a draft is good and the judge can reward polished writing while ignoring a tone mismatch. Even a convincing explanation does not tell you whether the model used your team's decision rule.</p>` },
        { type: `idea`, html: `<p>Write one criterion with explicit Pass and Fail definitions, demonstrate both verdicts, and request a structured response. You are teaching a decision boundary, not asking for general editorial advice.</p>` },
        { type: `text`, html: `<p>Supply both the persona and the email. Define Pass as absence of the tone failure and Fail as its presence. A luxury buyer expects polished language without excessive familiarity. A first-time buyer may need a warm explanation without jargon. An investor may prefer concise, data-driven communication. Spell out those differences so the judge does not simply reward the same style for every client.</p><p>Use <strong>few-shot examples</strong>, labeled demonstrations inside the prompt, to show what the definitions mean. A clear Pass and a clear Fail give the model starting points; well-chosen boundary examples can show what to do when the difference is subtle. Request JSON with a one- or two-sentence <code>reasoning</code> field and an <code>answer</code> field whose value is exactly Pass or Fail. Use the verdict for aggregation and the reason to investigate disagreements.</p>` },
        { type: `code`, lang: `text`, title: `A focused tone prompt`, caption: `Illustrative wording only. In a real judge, use human-labeled training traces as demonstrations.`, code: `Judge tone only. Ignore factual accuracy, completeness, and length.
Pass: the level of formality suits the supplied persona.
Fail: slang, formality, or jargon conflicts with that persona's needs.
Luxury buyer: professional and polished. First-time buyer: warm and clear.

Luxury buyer | "Yo, these listings are a steal!"
{"reasoning":"The slang clashes with the expected formality.","answer":"Fail"}
First-time buyer | "I can walk you through what to expect at the viewing."
{"reasoning":"The offer is reassuring and free of jargon.","answer":"Pass"}

Persona: {persona}
Email: {email}
Return only JSON: reasoning (one or two sentences), then answer (Pass or Fail).` },
        { type: `realworld`, items: [{ org: `LMSYS`, title: `Bias in judge comparisons`, html: `<p>Zheng and colleagues tested judge ratings against human preferences. They documented position bias, where the order of responses affects a comparison; verbosity bias, where longer answers get credit without being better; and self-enhancement bias, where a judge favors outputs from its own model. A narrow binary prompt avoids needing a pairwise order, but you still have to measure agreement on your task.</p>` }] },
        { type: `callout`, tone: `mistake`, title: `A verdict you cannot diagnose`, html: `<p>Do not combine tone, correctness, and next steps into one verdict. If the judge fails the draft and the team cannot say which property failed, the evaluator offers little direction. Do not omit examples and assume a generic judging prompt has learned your product's standards.</p>` }
      ]
    },
    {
      id: `separate-and-refine`, title: `Refine on dev and validate on held-out test`, kicker: `Alignment loop`,
      blocks: [
        { type: `problem`, html: `<p>The judge fails a difficult example. You put that very trace in the prompt, rerun the evaluation, and agreement improves. You have learned that the judge can repeat a shown label, not that it can apply the rule to a new trace.</p>` },
        { type: `idea`, html: `<p>Split labeled traces into disjoint training, development, and test sets. Use each split for one job: demonstrate, refine, or measure final alignment.</p>` },
        { type: `text`, html: `<p>Draw prompt examples only from training. Run each prompt revision against the same <strong>dev set</strong> and read the errors. Leave the test set untouched until you freeze the prompt. A typical allocation is 10% to 20% for training and 40% to 45% each for dev and test. Aim for 30 to 50 examples of each human class in each evaluation split. When Fail is rare, deliberately collect enough Fails. You want reliable rates <em>within</em> each class, not a calibration sample that reproduces the production Pass share.</p>` },
        { type: `diagram`, title: `Three splits, three jobs`, caption: `Train supplies prompt examples. Dev can influence revisions but supplies no examples verbatim. Test is used only after the prompt is frozen.`, svg: `<svg viewBox="0 0 600 154" role="img" aria-label="Three separate labeled sets feed prompt examples, revisions, and final alignment respectively">
<defs><marker id="ev5-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><polygon points="0,0 10,5 0,10" style="fill: var(--dg-line)"/></marker></defs>
<rect x="18" y="16" width="164" height="44" rx="8" style="fill: var(--dg-1-soft); stroke: var(--dg-1)"/>
<rect x="218" y="16" width="164" height="44" rx="8" style="fill: var(--dg-2-soft); stroke: var(--dg-2)"/>
<rect x="418" y="16" width="164" height="44" rx="8" style="fill: var(--dg-3-soft); stroke: var(--dg-3)"/>
<text x="100" y="43" text-anchor="middle" font-size="15" style="fill: var(--dg-ink)">Train</text>
<text x="300" y="43" text-anchor="middle" font-size="15" style="fill: var(--dg-ink)">Dev</text>
<text x="500" y="43" text-anchor="middle" font-size="15" style="fill: var(--dg-ink)">Held-out test</text>
<line x1="100" y1="62" x2="100" y2="95" style="stroke: var(--dg-line)" marker-end="url(#ev5-arrow)"/>
<line x1="300" y1="62" x2="300" y2="95" style="stroke: var(--dg-line)" marker-end="url(#ev5-arrow)"/>
<line x1="500" y1="62" x2="500" y2="95" style="stroke: var(--dg-line)" marker-end="url(#ev5-arrow)"/>
<rect x="18" y="100" width="164" height="38" rx="8" style="fill: var(--dg-panel); stroke: var(--dg-line)"/>
<rect x="218" y="100" width="164" height="38" rx="8" style="fill: var(--dg-panel); stroke: var(--dg-line)"/>
<rect x="418" y="100" width="164" height="38" rx="8" style="fill: var(--dg-panel); stroke: var(--dg-line)"/>
<text x="100" y="123" text-anchor="middle" font-size="13" style="fill: var(--dg-ink)">Prompt examples</text>
<text x="300" y="123" text-anchor="middle" font-size="13" style="fill: var(--dg-ink)">Prompt revisions</text>
<text x="500" y="123" text-anchor="middle" font-size="13" style="fill: var(--dg-ink)">Final TPR and TNR</text>
</svg>` },
        { type: `text`, html: `<p>Human Pass is positive; human Fail is negative. The <strong>true positive rate</strong> (TPR) is the share of human Passes judged Pass. The <strong>true negative rate</strong> (TNR) is the share of human Fails judged Fail. In a confusion matrix, a grid of paired human and judge labels, divide within the human-label row. Dividing by the total judge Passes instead would tell you how often a predicted Pass is right, a different question.</p>` },
        { type: `lab`, id: `c05JudgeMatrix`, caption: `Click “Try an always-Pass judge.” Compare overall agreement with TNR, then move the Judge Fail slider in the Human Fail panel to see which class rate changes.` },
        { type: `text`, html: `<p>Read false passes and false fails separately. If the judge accepts drafts that experts reject as too casual, clarify the boundary and find a different training example that illustrates it. If it rejects suitable drafts, check whether the rubric is overly rigid or the judge is focusing on the wrong features. If revisions stall, confirm the labels, narrow a compound criterion, add better training cases, or try a more capable judge before relying on the results.</p><p>The chapter offers above 90% for both rates as an example goal, not a requirement. A false pass can conceal a real failure, while a false fail can send reviewers chasing a problem that did not happen. Set targets for those consequences, then measure both rates again on held-out test. If you inspect test mistakes to tune the prompt, that set is no longer a clean final check for the revision.</p>` },
        { type: `quiz`, q: `Most dev traces pass, and overall judge agreement is high. But almost every draft rejected by a human gets a judge Pass. What is the next move?`, options: [`Freeze the prompt because agreement is high.`, `Copy those dev drafts into the prompt and report the rerun as validation.`, `Inspect the false passes, refine using distinct training examples, and recheck TNR on dev.`, `Increase the share of human Passes to reflect production more closely.`], answer: 2, explain: `The judge is missing actual failures, so TNR is the rate to investigate. Overall agreement hides the problem when Pass dominates. Copying dev examples into the prompt would contaminate the check, and adding Passes would not improve failure detection.` }
      ]
    },
    {
      id: `correct-the-observed-rate`, title: `Correct the observed Pass rate`, kicker: `Bias correction`,
      blocks: [
        { type: `problem`, html: `<p>A frozen judge labels a new unlabeled batch. Its Pass fraction is not necessarily what a human would report. Missed successes pull the fraction down; missed failures push it up. Even an apparently reasonable raw rate can be the result of errors partly canceling.</p>` },
        { type: `idea`, html: `<p>Use the held-out TPR and TNR to undo the judge's estimated bias. The Rogan-Gladen correction treats a judge Pass as the sum of two paths: an actual Pass caught and an actual Fail missed.</p>` },
        { type: `text`, html: `<p>Let <code>p_obs</code> be judge Passes divided by all traces in the new batch. Let <code>theta</code> be the unknown fraction a person would pass under the same rubric. If the test-set rates apply to this batch, then:</p><p><span class="formula">p<sub>obs</sub> = theta × TPR + (1 − theta) × (1 − TNR)</span></p><p>Collect the terms in <code>theta</code> and solve:</p><p><span class="formula">theta_hat = (p<sub>obs</sub> + TNR − 1) / (TPR + TNR − 1)</span></p><p>The numerator subtracts the false-pass rate. The denominator is the gap between the chance of a judge Pass on a human Pass and the chance of a judge Pass on a human Fail. If that gap is below 0.05, do not use the correction. A near-chance judge tells you too little about the underlying mix. For a usable denominator, clip the result to [0, 1]; sampling variation can otherwise push it beyond the bounds of a fraction.</p>` },
        { type: `diagram`, title: `Two paths to an observed Pass`, caption: `Weight each path by how often its human class occurs. The judge can accept a real success or mistakenly accept a real failure. The raw tally cannot distinguish those paths.`, svg: `<svg viewBox="0 0 600 173" role="img" aria-label="True passes weighted by TPR and true fails weighted by one minus TNR both contribute to judge Passes">
<defs><marker id="ev5-arrow2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><polygon points="0,0 10,5 0,10" style="fill: var(--dg-line)"/></marker></defs>
<rect x="16" y="16" width="138" height="53" rx="8" style="fill: var(--dg-ok-soft); stroke: var(--dg-ok)"/>
<rect x="16" y="104" width="138" height="53" rx="8" style="fill: var(--dg-bad-soft); stroke: var(--dg-bad)"/>
<text x="85" y="47" text-anchor="middle" font-size="14" style="fill: var(--dg-ink)">Human Pass</text>
<text x="85" y="135" text-anchor="middle" font-size="14" style="fill: var(--dg-ink)">Human Fail</text>
<line x1="159" y1="45" x2="430" y2="76" style="stroke: var(--dg-line)" marker-end="url(#ev5-arrow2)"/>
<line x1="159" y1="128" x2="430" y2="97" style="stroke: var(--dg-line)" marker-end="url(#ev5-arrow2)"/>
<text x="281" y="41" text-anchor="middle" font-size="13" style="fill: var(--dg-muted)">Accepted at TPR</text>
<text x="281" y="145" text-anchor="middle" font-size="13" style="fill: var(--dg-muted)">Accepted at 1 − TNR</text>
<rect x="434" y="59" width="150" height="55" rx="8" style="fill: var(--dg-1-soft); stroke: var(--dg-1)"/>
<text x="509" y="91" text-anchor="middle" font-size="14" style="fill: var(--dg-ink)">Judge Pass</text>
</svg>` },
        { type: `text`, html: `<p>The chapter illustrates the correction with 50 human-labeled successes and 50 failures and a known 80% success rate on a larger unlabeled set. It holds one judge error rate fixed while varying the other. With TPR 0.70 and TNR 1.00, only real successes reach the Pass tally: the observed rate is 56%, and dividing by 0.70 recovers 80%. With TPR 1.00 and TNR 0.70, no real successes are missed, but some failures are accepted. The raw rate is 86%; subtracting the false-pass rate and dividing by the separation recovers 80% again.</p>` },
        { type: `lab`, id: `c05TrueRate`, caption: `In Known 80% mode, compare TPR 70% and TNR 100% with TPR 100% and TNR 70%. Watch the raw rate move in opposite directions while the corrected rate stays put. Increase the test pairs per human class to explore interval width.` },
        { type: `callout`, tone: `interview`, title: `Defend the assumptions, not just the formula`, html: `<p>If asked how to estimate success without labeling every trace, name both sources of a judge Pass and explain why you measure TPR and TNR on untouched data. Then state the key assumption: those within-class rates still apply to the new batch. A change in the overall proportion of Pass is what you are estimating. A change in the kinds of Passes or Fails the judge encounters can invalidate the calibration itself.</p>` },
        { type: `quiz`, q: `A batch contains both successes and failures. The judge catches every real success but accepts some actual failures. Assuming calibration transfers and the denominator is usable, what should the correction do?`, options: [`Raise the raw Pass rate to give the judge credit for finding all successes.`, `Lower the raw Pass rate to account for false passes.`, `Leave the raw rate unchanged because TPR is perfect.`, `Replace the raw rate with TNR, since only failures are misclassified.`], answer: 1, explain: `False passes add to the raw tally while no missed successes offset them. Perfect TPR eliminates only one source of error. TNR describes failure detection, not the prevalence of success.` }
      ]
    },
    {
      id: `bootstrap-and-decide`, title: `Bootstrap uncertainty before deciding to ship`, kicker: `Quantify uncertainty`,
      blocks: [
        { type: `problem`, html: `<p>A corrected rate looks good enough to ship, but your TPR and TNR came from one finite test set. A different set could give different judge rates and therefore a different correction. The point estimate alone hides that uncertainty.</p>` },
        { type: `idea`, html: `<p>A <strong>bootstrap</strong> approximates that variation by repeatedly sampling the held-out pairs with replacement. Keep the new batch's observed Pass rate fixed and recompute the corrected estimate on each draw.</p>` },
        { type: `text`, html: `<p>Draw as many pairs as were in the original test set. Sampling with replacement means the same pair can appear more than once. Keep human labels paired with predictions, because their agreement is what you are measuring. Recompute both class rates, skip draws missing either class or falling below the denominator threshold, and clip each valid estimate. Use the 2.5th and 97.5th percentiles of the valid estimates for the 95% interval. If none are valid, do not report an interval.</p>` },
        { type: `diagram`, title: `What changes across bootstrap draws`, caption: `Each draw produces new test-set rates from paired labels. The observed Pass fraction is an input to every correction, not a quantity resampled here.`, svg: `<svg viewBox="0 0 600 190" role="img" aria-label="Resampled test pairs change TPR and TNR while the observed Pass fraction stays fixed for each correction">
<defs><marker id="ev5-arrow3" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><polygon points="0,0 10,5 0,10" style="fill: var(--dg-line)"/></marker></defs>
<rect x="16" y="16" width="170" height="48" rx="8" style="fill: var(--dg-1-soft); stroke: var(--dg-1)"/>
<rect x="215" y="16" width="170" height="48" rx="8" style="fill: var(--dg-1-soft); stroke: var(--dg-1)"/>
<rect x="215" y="126" width="170" height="48" rx="8" style="fill: var(--dg-panel); stroke: var(--dg-line)"/>
<rect x="414" y="71" width="170" height="48" rx="8" style="fill: var(--dg-ok-soft); stroke: var(--dg-ok)"/>
<line x1="189" y1="40" x2="210" y2="40" style="stroke: var(--dg-line)" marker-end="url(#ev5-arrow3)"/>
<line x1="388" y1="42" x2="410" y2="83" style="stroke: var(--dg-line)" marker-end="url(#ev5-arrow3)"/>
<line x1="388" y1="148" x2="410" y2="107" style="stroke: var(--dg-line)" marker-end="url(#ev5-arrow3)"/>
<text x="101" y="44" text-anchor="middle" font-size="13" style="fill: var(--dg-ink)">Resample test pairs</text>
<text x="300" y="44" text-anchor="middle" font-size="13" style="fill: var(--dg-ink)">New TPR and TNR</text>
<text x="300" y="154" text-anchor="middle" font-size="13" style="fill: var(--dg-ink)">Fixed observed rate</text>
<text x="499" y="99" text-anchor="middle" font-size="13" style="fill: var(--dg-ink)">Corrected estimate</text>
</svg>` },
        { type: `code`, lang: `python`, title: `Paired bootstrap with a fixed observed rate`, caption: `Use aligned human and judge label pairs, with 1 for Pass and 0 for Fail. The code takes an already measured observed Pass fraction.`, code: `from random import choices
import numpy as np


def estimate(pairs, observed, draws=20_000):
    def adjust(sample):
        passes = [pred for human, pred in sample if human == 1]
        fails = [pred for human, pred in sample if human == 0]
        if not passes or not fails:
            return None
        p, f = len(passes), len(fails)
        tp, tn = sum(passes), fails.count(0)
        gap_num = tp * f + tn * p - p * f
        if 20 * gap_num < p * f:  # Exact comparison with 0.05 (1/20).
            return None
        gap = gap_num / (p * f)
        return min(1, max(0, (observed + tn / f - 1) / gap))

    point = adjust(pairs)
    if point is None:
        raise ValueError("Need both classes and a usable judge")
    estimates = []
    for _ in range(draws):
        value = adjust(choices(pairs, k=len(pairs)))
        if value is not None:
            estimates.append(value)
    interval = np.percentile(estimates, [2.5, 97.5]) if estimates else None
    return point, interval` },
        { type: `text`, html: `<p>In the 80% illustration, judge errors mainly widen the interval rather than shifting the corrected point. When TNR is perfect, the correction is just the observed rate divided by TPR. With a small TPR, small changes in that divisor across resamples can produce large changes in the estimate. Improving TPR is especially helpful for narrowing the interval in the chapter's setup. More labeled test traces can also improve the rate estimates.</p><p>This interval addresses uncertainty from calibrating the judge, not uncertainty from a small production sample or a shift in what the judge sees. The 95% describes the long-run coverage intended by the interval procedure, not a guarantee that the particular interval contains the true rate. If a corrected 87% has an interval of 81% to 93%, a team requiring 85% should weigh the cost of being wrong. A range of 85% to 89% supports that decision more strongly, but is not a promise of future performance.</p>` },
        { type: `quiz`, q: `A costly workflow needs at least 85% success. The corrected rate is 87% with a 95% interval of 81% to 93%. What is the strongest next step?`, options: [`Ship because the point estimate exceeds the target.`, `Reject permanently because the lower bound proves actual success is 81%.`, `Run the same bootstrap more times until its interval clears the target.`, `Get more labeled calibration evidence or improve the judge before claiming the bar is met.`], answer: 3, explain: `The interval includes under-target outcomes and the cost of being wrong is high. The lower bound is not the actual success rate. More draws on the same pairs can stabilize the percentile calculation but cannot supply new calibration evidence.` }
      ]
    },
    {
      id: `score-groups-and-maintain`, title: `Score groups of outputs and keep judges aligned`, kicker: `After launch`,
      blocks: [
        { type: `problem`, html: `<p>If your agent offers several candidates, one Pass or Fail per answer may not describe whether the group was useful. Once you choose a metric for that group, a second problem appears: the judge that worked before launch may not behave the same on today's traces.</p>` },
        { type: `idea`, html: `<p>Define what makes a set of candidates useful, then keep checking whether automated verdicts still match people. Neither metric choice nor judge alignment is permanent.</p>` },
        { type: `text`, html: `<p><strong>Success@k</strong>, often called Pass@k for code, asks whether at least one of the top k candidates is correct, then averages that outcome across problems. <strong>Precision@k</strong> divides relevant candidates by k. <strong>Recall@k</strong> divides relevant candidates found by the total number of relevant items. If the user needs any usable suggestion, Success@k fits; if they need comprehensive retrieval, recall asks a different question.</p><p>You may also care how similar each candidate is to a reference or how different the candidates are from one another. An <strong>embedding</strong> represents text as a vector. Cosine similarity compares the directions of two vectors as a proxy for semantic closeness. Averaging similarity over selected pairs can reveal repetition. Choose the pairs to fit the risk: for an outfit recommender, comparing today's suggestion with recent days is better targeted at short-term repetition than averaging away that signal over the entire history.</p>` },
        { type: `callout`, tone: `warning`, title: `An aligned judge can drift`, html: `<p>Label fresh traces regularly, for example weekly, and check both rates and interval widths. Do so when the judge model changes or production reveals new failure modes. For a stability check, rerun the same trace three to five times with temperature, the sampling randomness setting, above zero. If the explanation varies but the verdict stays put, that is different from a label flip. Read flip cases for unclear boundaries and improve the rubric or examples before assuming the labels are dependable.</p>` },
        { type: `text`, html: `<p>For example, if a CRM changes the types of clients it serves, sample the new emails for human review. A more confident tone judge does not help if the original rubric never described those clients. Clarify the new criterion, collect representative traces without mixing the splits, and repeat alignment. The goal is an automatic measure you can still explain after the product changes.</p>` }
      ]
    }
  ],
  takeaways: [
    `Clarify the agent's specification before measuring failures to generalize from it.`,
    `Use code for objective checks and a narrow binary judge when the criterion requires interpretation.`,
    `Draw demonstrations from training, revise on dev, and reserve the final TPR and TNR estimates for the frozen judge on held-out test.`,
    `The Rogan-Gladen correction uses both class rates to estimate the human Pass fraction on a new batch.`,
    `Bootstrap paired test examples to show calibration uncertainty, and compare the interval with your decision threshold.`,
    `Recheck alignment with fresh human labels as traffic, rubrics, and models change.`
  ],
  furtherReading: [
    { title: `Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena (Zheng et al., 2023)`, note: `See the judge comparison study and its evidence for position, verbosity, and self-enhancement bias.` },
    { title: `Rethinking the Role of Demonstrations: What Makes In-Context Learning Work? (Min et al., 2022)`, note: `Read about what demonstrations contribute when you supply examples in the prompt.` },
    { title: `Estimating Prevalence from the Results of a Screening Test (Rogan and Gladen, 1978)`, note: `Read the original correction for estimating an underlying rate from an imperfect test.` },
    { title: `LLM Evaluation Guidebook (Fourrier and the Hugging Face Community, 2024)`, url: `https://github.com/huggingface/evaluation-guidebook`, note: `Explore notebooks for implementing automated evaluation metrics.` }
  ]
};
