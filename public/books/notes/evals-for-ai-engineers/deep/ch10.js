// Deep dive: Chapter 10, Interfaces for Human Review.
window.DEEP = window.DEEP || {};
DEEP.ch10 = {
  hook: `<p>You open a trace to check whether a real estate assistant emailed the right listings. The request is cut off, the properties are buried in a JSON cell, and the email body is a wall of text. Before you can decide whether the agent did a good job, you have to reconstruct what it did.</p><p>You will design a review screen that puts the evidence next to the decision, spend a limited review budget on the right traces, and turn human judgments into better tests, judges, and prompts.</p>`,
  sections: [
    { id: `why-custom-ui`, title: `Why traces do not fit in spreadsheet rows`, kicker: `Start here`, blocks: [
      { type: `text`, html: `<p>A <strong>trace</strong> records one request end to end. In the chapter's example, a user wants three-bedroom homes under $600,000 near downtown and asks the agent to email the top two to a client. The trace holds three tool calls, six retrieved listings, intermediate steps, and a two-paragraph email. In a spreadsheet, you have to reconstruct the tool sequence, find the constraints, and check whether the email represents the results. Each bit of reconstruction takes time and can introduce a review error of its own.</p><p>Put the user's request where you can keep it in view, render the email as an email, and put the supporting listings nearby. Show tool arguments and results in expandable panels. Now you can inspect the filter if an expensive listing appears in the email, without opening every tool call to review every draft. The chapter's example goes from five minutes in a spreadsheet to about 30 seconds in a custom layout. Use that comparison to see where time goes, not as a benchmark for your own team. Automation still handles much of the monitoring; this screen gives people a practical way to investigate what automated evaluators miss.</p>` },
      { type: `diagram`, title: `Put the claim next to its evidence`, caption: `With the request still in view, you can compare each price in the email with the listings the agent actually retrieved.`, svg: `<svg viewBox="0 0 600 152" role="img" aria-label="An exported row becomes a review screen with a visible request above adjacent evidence and output panels">
        <defs><marker id="ev10-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" style="fill: var(--dg-line)"/></marker></defs>
        <rect x="16" y="55" width="177" height="42" rx="7" style="fill: var(--dg-panel); stroke: var(--dg-line)"/>
        <line x1="196" y1="76" x2="256" y2="76" style="stroke: var(--dg-line)" marker-end="url(#ev10-arrow)"/>
        <rect x="264" y="14" width="320" height="40" rx="7" style="fill: var(--dg-panel); stroke: var(--dg-line)"/>
        <rect x="264" y="68" width="151" height="66" rx="7" style="fill: var(--dg-1-soft); stroke: var(--dg-1)"/>
        <rect x="433" y="68" width="151" height="66" rx="7" style="fill: var(--dg-2-soft); stroke: var(--dg-2)"/>
        <text x="104" y="81" text-anchor="middle" font-size="14" style="fill: var(--dg-ink)">One exported row</text>
        <text x="424" y="39" text-anchor="middle" font-size="14" style="fill: var(--dg-ink)">Full user request</text>
        <text x="339" y="106" text-anchor="middle" font-size="14" style="fill: var(--dg-ink)">Retrieved listings</text>
        <text x="508" y="106" text-anchor="middle" font-size="14" style="fill: var(--dg-ink)">Rendered email</text>
      </svg>` },
      { type: `compare`, title: `Export format versus review workspace`, items: [
        { title: `Spreadsheet`, tone: `info`, html: `<p>Keep it for quick exports and simple summaries. As nested data takes over, reviewers end up opening cells and copying JSON elsewhere, and a shared notes column makes individual judgments hard to recover.</p>` },
        { title: `Trace review interface`, tone: `ok`, html: `<p>Use it to read evidence in context and collect structured verdicts. Start with your observability platform if it already supports annotation. Spend a week noting friction before building a custom view, so you solve the problems reviewers actually encounter.</p>` }
      ] }
    ] },
    { id: `nielsen-heuristics`, title: `Turn usability principles into review controls`, kicker: `Interface design`, blocks: [
      { type: `text`, html: `<p>Suppose you can read the email easily, but you do not know whether your previous verdict saved or how to correct it. Readable content alone does not make a good tool. Jakob Nielsen's <strong>usability heuristics</strong> are practical checks for how well an interface supports the person using it. Start with one trace at a time, keep the most relevant evidence visible, and give reviewers predictable ways to record or revisit a decision.</p>` },
      { type: `table`, title: `Apply heuristics to a trace reviewer`, headers: [`Principle`, `What you can put on the screen`], rows: [
        [`Visibility of status`, `Show queue progress and whether feedback has saved.`],
        [`Match the real world`, `Use the team's rubric terms, such as Missing Budget, instead of internal field names.`],
        [`User control`, `Offer Previous, undo, and Defer instead of locking a decision on advance.`],
        [`Consistency`, `Place actions and key evidence in the same locations from trace to trace.`],
        [`Error prevention`, `Separate Pass and Fail clearly and ask for a reason on Fail.`],
        [`Recognition over recall`, `Display available failure tags and their meanings where you choose them.`],
        [`Flexibility and efficiency`, `Keep controls visible for beginners and provide shortcuts for frequent reviewers.`],
        [`Minimal design`, `Keep evidence relevant to the decision visible; collapse details you rarely need.`]
      ] },
      { type: `text`, html: `<p>Test the screen by watching someone use it on a genuinely disputed trace. Can they find the standard, point to the evidence, and reverse a mistaken click? A beautiful panel that hides the exact location constraint makes it harder to reach the right verdict. Requiring a rationale on Fail can improve interpretability, but you should give reviewers a quick way to record it and leave room for a failure that has not yet been named.</p>` }
    ] },
    { id: `speed-and-quality`, title: `Remove wasted actions without forcing guesses`, kicker: `Review controls`, blocks: [
      { type: `text`, html: `<p>Even a readable interface gets tiring if you move the mouse for every verdict and open every detail panel. Start with keyboard shortcuts for Next, Pass, Fail, and Defer. The chapter reports that a minimal set can double throughput. Treat that as a reason to try shortcuts early, not as a guaranteed speedup. Keep the buttons available and the bindings discoverable, and avoid firing a verdict shortcut while the reviewer types a note.</p><p>Use <strong>visual hierarchy</strong> to make the most important content easy to find, such as prices and locations in a real estate email. With <strong>progressive disclosure</strong>, you keep the principal actions visible and reveal details when the reviewer needs them. Show failure tags after Fail, for example, but let a reviewer inspect a tool result before making the decision. Hiding the rubric or the relevant evidence until after the verdict defeats the purpose.</p><p>Inline annotations link feedback to the exact sentence or field that prompted it. Templates save retyping common comments, but reviewers still need free text for unfamiliar issues. Give <strong>Defer</strong> its own action so a reviewer without enough context can move on without recording a guess. Keep deferred traces visible for later review. Filters for features or versions, trace identifiers for handoff, and progress indicators all make it easier to continue a review across more than one sitting.</p>` },
      { type: `lab`, id: `c10ReviewSpeed`, caption: `Switch from the spreadsheet to the custom views, then toggle hotkeys to compare review time. Turn off Defer and label revision to see how the simulator distinguishes speed from label quality.` },
      { type: `quiz`, q: `Reviewers rapidly pass emails when tool results take too long to interpret. Which change best reduces the pressure to guess?`, options: [`Make Pass the default when the reviewer advances.`, `Require more mandatory fields on every trace.`, `Show the tool evidence in a readable panel and offer a visible Defer action for unresolved cases.`, `Remove the tool panel and judge only the email's readability.`], answer: 2, explain: `<p>Readable evidence can resolve the uncertainty, and Defer preserves it when the evidence is still incomplete. Default Pass makes the queue move faster by turning unknown judgments into false confidence.</p>` }
    ] },
    { id: `evalgen-study`, title: `Let the review standard evolve`, kicker: `EvalGen study`, blocks: [
      { type: `text`, html: `<p>Imagine that at the start of a review you pass any email whose listed prices are correct. After reading more examples, you decide that an email that omits the user's budget cap can also fail, even if its prices are accurate. That change is <strong>criteria drift</strong>: the working definition of quality moved as you saw more evidence. Unless you revisit old labels, a Pass from the beginning can mean something different from a Pass at the end.</p>` },
      { type: `realworld`, title: `EvalGen supports revision`, items: [
        { org: `EvalGen and ChainForge`, title: `A minimal review interface with editable labels`, html: `<p>EvalGen shows one output at a time and supports binary feedback, comments, and editing past labels. It proposes candidate rubric criteria from the original prompt, and judge disagreement helps prioritize examples. The second version is available in ChainForge. In the EvalGen user studies, reviewers refined quality criteria as they worked, revised prior judgments, and found failure categories they had not planned for.</p>` }
      ] },
      { type: `callout`, tone: `warning`, title: `Do not mix old and new meanings silently`, html: `<p>Let reviewers propose new categories, revise old labels, and update the rubric with the team. When a rule changes, identify the earlier cases it might affect and review them under the new rule. Do not assume every earlier Pass flips to Fail. What matters is checking the examples for which the changed criterion could alter the conclusion.</p>` },
      { type: `quiz`, q: `Halfway through labeling, the team decides an unsupported claim about a school district should fail even if everything else in the email is correct. What keeps the dataset useful for judge calibration?`, options: [`Add the criterion, align on examples, and revisit earlier labels it could affect.`, `Apply the new rule only to traces nobody has reviewed yet and pool all labels.`, `Freeze the old rubric so agreement stays comparable, even if it misses the problem.`, `Mark all early traces as failures to compensate for the looser rule.`], answer: 0, explain: `<p>Judge calibration needs consistent labels under the current standard. Pooling both definitions makes it look like the judge or some reviewers are inconsistent when they may simply be following different rules.</p>` }
    ] },
    { id: `sampling-traces`, title: `Sample for both discovery and measurement`, kicker: `Sampling`, blocks: [
      { type: `text`, html: `<p>You cannot read every trace. If you only read what the monitors flag, you spend your whole review budget confirming problems you already know how to detect. Select traces with two jobs in mind: finding useful failures and estimating how often the overall system fails.</p><p><strong>Random sampling</strong> from the full traffic population gives you an unbiased estimate for that population, but a small sample can miss rare problems. <strong>Uncertainty sampling</strong> brings you cases on which judges disagree, a judge changes its mind on repeated runs, or different checks send mixed signals. Those are useful for clarifying the rubric, but agreement among similar judges does not mean they are all right. <strong>Failure-driven sampling</strong> pulls alerts, failed tool calls, or other traces with a known failure signal. It helps you diagnose suspected problems quickly. Its yield can be high, but it cannot uncover cases that never trigger the signals you select on.</p>` },
      { type: `diagram`, title: `A starting allocation for one review queue`, caption: `Spend half the budget on flags, some on disagreement, and reserve a random draw across all traffic. Record why each trace was selected so you can separate detection yield from overall quality.`, svg: `<svg viewBox="0 0 600 148" role="img" aria-label="The starting review allocation is 50 percent failure-driven, 30 percent uncertainty, and 20 percent random">
        <rect x="20" y="58" width="280" height="44" style="fill: var(--dg-1-soft); stroke: var(--dg-1)"/>
        <rect x="300" y="58" width="168" height="44" style="fill: var(--dg-2-soft); stroke: var(--dg-2)"/>
        <rect x="468" y="58" width="112" height="44" style="fill: var(--dg-3-soft); stroke: var(--dg-3)"/>
        <text x="160" y="43" text-anchor="middle" font-size="14" style="fill: var(--dg-ink)">Failure-driven</text>
        <text x="384" y="43" text-anchor="middle" font-size="14" style="fill: var(--dg-ink)">Uncertainty</text>
        <text x="524" y="43" text-anchor="middle" font-size="14" style="fill: var(--dg-ink)">Random</text>
        <text x="160" y="85" text-anchor="middle" font-size="14" style="fill: var(--dg-ink)">50%</text>
        <text x="384" y="85" text-anchor="middle" font-size="14" style="fill: var(--dg-ink)">30%</text>
        <text x="524" y="85" text-anchor="middle" font-size="14" style="fill: var(--dg-ink)">20%</text>
      </svg>` },
      { type: `code`, lang: `python`, title: `Reserve the random draw before filling targeted slots`, caption: `This illustration takes unique trace IDs and explicit slot counts. Report prevalence from the random draw alone; use targeted labels for diagnosis.`, code: `from random import sample


def select_traces(traces, random_slots, failure_slots, uncertain_slots):
    remaining = {t.id: t for t in traces}

    def draw(ids, slots):
        picked = sample(ids, min(len(ids), slots))
        return [remaining.pop(trace_id) for trace_id in picked]

    baseline = draw(list(remaining), random_slots)
    flagged = draw([t.id for t in remaining.values() if t.flagged], failure_slots)
    uncertain = draw(
        [t.id for t in remaining.values() if t.judges_disagree], uncertain_slots
    )
    return baseline, flagged, uncertain` },
      { type: `lab`, id: `c10Sampling`, caption: `Start at 50/30/20, then lower the signal's recall or reduce the random share. Compare failures found with failures missed, and watch how a small slice affects the displayed interval. The lab fills that slice after targeted picks; use the independent draw above when you need an overall estimate.` },
      { type: `text`, html: `<p>The 50/30/20 split is a starting point. When failures are rare, for example under 5%, the flagged pool can run dry; the chapter suggests shifting toward random and uncertain cases. When failures are common, for example over 20%, you may get more diagnostic value from flagged traces. Keep a random draw from all eligible traffic for the overall estimate. Also make time to inspect some traces that passed every check. That additional inspection can uncover blind spots, but a pass-only sample is not an estimate for all traffic.</p>` },
      { type: `quiz`, q: `The weekly batch is mostly flagged traces and disagreements, and reviewers find many failures. A manager asks for the product-wide failure rate. What should you report?`, options: [`Report the combined rate because all traces came from production.`, `Use the largest targeted group to minimize statistical noise.`, `Use only cases that the automated judges unanimously passed.`, `Use labels from a separately recorded random draw from all traffic and report its uncertainty.`], answer: 3, explain: `<p>Targeted samples deliberately overrepresent signals associated with failure. More targeted reviews do not remove that selection bias. An independent random draw supports an overall estimate, though a small sample can leave it imprecise.</p>` }
    ] },
    { id: `clustering-search`, title: `Find recurring problems across trace groups`, kicker: `Pattern discovery`, blocks: [
      { type: `text`, html: `<p>When you find an email that ignores a buyer's budget, the next question is whether you found one bad answer or a repeated failure. <strong>Semantic clustering</strong> groups examples by similarity in meaning: turn the text into vectors called embeddings and group nearby vectors, for example with k-means. <strong>Metadata grouping</strong> instead uses existing fields, such as client persona, tool, or pipeline version. The same trace can be relevant to more than one group in the interface.</p><p>Choose what you group based on the question. If apartment-search requests seem risky, group by request or feature. If the failure involves misleading language in the email, look for similar outputs. Keyword search finds exact terms, and similarity search helps when people describe the same problem in different words. Narrow the results with a version or feature filter when you want to isolate a change.</p>` },
      { type: `diagram`, title: `Two ways to group the same traces`, caption: `Text similarity can reveal groups you did not specify in advance. Metadata can isolate a known segment. Neither view tells you that every member has the same failure.`, svg: `<svg viewBox="0 0 600 167" role="img" aria-label="The same trace pool branches into groups by meaning and groups by metadata">
        <defs><marker id="ev10-arrow2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" style="fill: var(--dg-line)"/></marker></defs>
        <rect x="210" y="14" width="180" height="42" rx="7" style="fill: var(--dg-panel); stroke: var(--dg-line)"/>
        <line x1="266" y1="59" x2="157" y2="102" style="stroke: var(--dg-line)" marker-end="url(#ev10-arrow2)"/>
        <line x1="334" y1="59" x2="443" y2="102" style="stroke: var(--dg-line)" marker-end="url(#ev10-arrow2)"/>
        <rect x="47" y="108" width="207" height="42" rx="7" style="fill: var(--dg-1-soft); stroke: var(--dg-1)"/>
        <rect x="346" y="108" width="207" height="42" rx="7" style="fill: var(--dg-2-soft); stroke: var(--dg-2)"/>
        <text x="300" y="40" text-anchor="middle" font-size="14" style="fill: var(--dg-ink)">Same trace pool</text>
        <text x="150" y="134" text-anchor="middle" font-size="14" style="fill: var(--dg-ink)">Group by meaning</text>
        <text x="450" y="134" text-anchor="middle" font-size="14" style="fill: var(--dg-ink)">Group by metadata</text>
      </svg>` },
      { type: `text`, html: `<p>Inspect several members before applying a tag to a group. Two emails can be close in meaning because they discuss similar listings, even if only one forgot the budget. If you support bulk labeling, make it easy to remove exceptions and undo the action. Overlapping groups are useful for exploration, but do not add their counts to estimate the number of affected requests.</p>` }
    ] },
    { id: `workflow-integration`, title: `Make review part of the engineering cycle`, kicker: `Engineering workflow`, blocks: [
      { type: `text`, html: `<p>A review tool is not doing its job if labels go in and nothing changes. Set up a daily or weekly sampling job and notify reviewers when the batch is ready. Route urgent safety issues, broken tool calls, or major regressions to an on-call reviewer rather than waiting for the next routine batch. Make the handoff clear: whoever sees the alert should know who owns the investigation and which trace to open.</p><p>Use reviewed traces in two ways. Select representative failures with clear expectations for the golden dataset so CI can catch a repeat. Use up-to-date human labels to calibrate automated judges and see where they are passing bad answers or failing good ones. Send a trace to the test queue or create a prefilled bug report from the interface so the person fixing the problem can recover the evidence without asking the reviewer to reproduce it from memory.</p>` },
      { type: `callout`, tone: `interview`, title: `Explain what happens after someone clicks Fail`, html: `<p>A strong answer describes how a reviewer records the failure, how a maintainer decides whether it belongs in CI or judge validation, and how the team checks that the fix helped. A dashboard showing counts is useful for triage, but it is not a workflow unless someone acts on the evidence.</p>` }
    ] },
    { id: `review-to-refinement`, title: `From real estate email review to prompt refinement`, kicker: `Putting it together`, blocks: [
      { type: `text`, html: `<p>In the chapter's real estate walkthrough, a basic custom screen lets you read the input, client persona, and generated email without unpacking a spreadsheet row. The advanced view helps you investigate why a draft failed. It exposes tool steps, highlights items such as prices and locations, and offers failure tags alongside free-form comments. Look beyond the text as well: the order of tool calls, retrieved evidence actually used, cost, and step latency can reveal an expensive loop even when the final email is correct.</p>` },
      { type: `realworld`, title: `DocWrangler connects notes to the next prompt revision`, items: [
        { org: `DocWrangler`, title: `Source, output, and prompt in one workspace`, html: `<p>DocWrangler runs an extraction or reasoning prompt over a document batch, then places the original document, output, and prompt side by side. Reviewers leave informal notes as they see problems, a practice called open coding. Once patterns emerge, the tool can use the comments and current prompt to suggest a revision. It shows both versions so the user can inspect the change. Treat the suggestion as a candidate to test, not as proof that the recurring problem is fixed.</p>` }
      ] },
      { type: `callout`, tone: `mistake`, title: `Do not stop at the examples the judges surface`, html: `<p>Reviewing just a handful of traces after a change can miss rare but costly errors. Related judges can share blind spots, so include a different kind of signal such as a rule-based check and keep inspecting automated passes. Add domain-specific views where they help you spot or explain failures. More interface features are not a substitute for reaching enough of the right examples.</p>` },
      { type: `quiz`, q: `A batch reviewer repeatedly sees a second source table omitted. The system proposes a prompt revision based on the notes. What should the reviewer do before recommending the revision?`, options: [`Accept it because repeated comments establish that the suggested wording is correct.`, `Compare the prompts, test cases with a second table and cases that already worked, and inspect what changed.`, `Replace the notes with a general Pass/Fail label and rerun only the old prompt.`, `Review only outputs that now include a second table and report the improvement.`], answer: 1, explain: `<p>Notes identify a recurring issue and inform the candidate fix. They do not validate it. Checking the failure cases and previously good cases tests whether you fixed the omission without breaking other behavior.</p>` }
    ] }
  ],
  takeaways: [
    `Put the request, evidence, and output close enough together that reviewers can verify a claim without reconstructing the trace.`,
    `Add keyboard shortcuts early and preserve label quality with clear actions, Defer, and revision.`,
    `Update the rubric as your team learns and revisit labels affected by the change.`,
    `Keep a random draw for measurement and use flags and uncertainty for diagnosis.`,
    `Use groups and search to find repeated problems, not to infer a label for every similar trace.`,
    `Feed human review into regression tests, judge calibration, and prompt changes that you can verify.`
  ],
  furtherReading: [
    { title: `Nielsen (1994a), Enhancing the Explanatory Power of Usability Heuristics`, note: `Read the usability work behind the review-interface principles.` },
    { title: `Shankar et al. (2024d), Who Validates the Validators? Aligning LLM-Assisted Evaluation of LLM Outputs with Human Preferences`, note: `Read how reviewers refine quality criteria as they inspect examples.` },
    { title: `Arawjo et al. (2024), ChainForge: A Visual Toolkit for Prompt Engineering and LLM Hypothesis Testing`, note: `Learn about the toolkit that hosts EvalGen v2.` },
    { title: `Shankar et al. (2025), Steering Semantic Data Processing with DocWrangler`, note: `See how document review and lightweight notes support prompt refinement.` }
  ]
};
