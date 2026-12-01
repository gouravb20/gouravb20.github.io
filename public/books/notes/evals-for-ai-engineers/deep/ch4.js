// Deep dive: Chapter 4, Collaborative Evaluation Practices. Format: DeepDive in public/shared/notes.d.ts; guide: "Writing a deep dive" in README.md.
window.DEEP = window.DEEP || {};
DEEP.ch4 = {
  hook: `<p>Three annotators read the same response from a real estate CRM assistant to an investor client: "This duplex is in a growing neighborhood with a strong rental market. The 3-bed/2-bath layout is popular with families, and the backyard is a nice bonus." One marks it Pass because it mentions rental income. One marks it Fail because "popular with families" sounds like it was written for a homebuyer, not an investor. One marks it Pass because the family language explains tenant appeal. All three applied the same rubric in good faith and landed in three different places.</p>
<p>Chapter 3 gave you a taxonomy of failure modes. This chapter is about whether people actually agree on when a failure mode applies, how to measure that agreement honestly instead of being fooled by a high-looking percentage, and how to run a session that turns a disagreement like this one into a sharper rubric instead of an argument about who was right.</p>`,
  sections: [
    {
      id: "one-expert-or-many",
      title: "When one expert's judgment is enough",
      kicker: "Start here",
      blocks: [
        {
          type: "problem",
          html: `<p>Error analysis runs on human judgment at every step: deciding what counts as a failure, and how to categorize it. That judgment is subjective (what one person calls helpful, another calls verbose) and inconsistent even within one person from day to day. Everything built on top of a label, including failure-mode counts and the automated evaluators you build in Chapter 5, inherits whatever noise is in that label.</p>`,
        },
        {
          type: "idea",
          html: `<p>Before building a multi-person workflow, ask whether you need one. The <strong>benevolent dictator model</strong>, a term borrowed from open source project governance, appoints a single trusted domain expert whose judgment is the standard. With one person deciding, there are no annotator conflicts to resolve.</p>`,
        },
        {
          type: "text",
          html: `<p>This works when three conditions hold together: there is a clear authority figure the team actually trusts, the evaluation criteria sit within that person's expertise, and the volume of labeling is something one person can keep up with. A psychologist can be the benevolent dictator for a mental health assistant, a lawyer for a legal-document tool, or a founder at a small startup. Reading real traces also helps that person articulate what a "good" interaction looks like, which they may not have been able to state upfront.</p>
<p>Do not default to yourself, or to a convenient proxy like your manager, as the de facto expert. If you are an independent developer you may be the expert by necessity, but stay honest about the limits of your expertise and check your judgments against real user feedback.</p>`,
        },
        {
          type: "diagram",
          title: "Choosing between one expert and a collaborative workflow",
          caption: "All three conditions need to hold for a single expert to be enough. If any one fails, you need multiple annotators and the workflow later in this chapter.",
          svg: `<svg viewBox="0 0 620 280" role="img" aria-label="A decision flow checking three conditions, ending in either a single benevolent dictator or a collaborative workflow with multiple annotators">
<defs><marker id="ev4-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" style="fill: var(--dg-line)"/></marker></defs>
<rect x="190" y="12" width="240" height="46" rx="8" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="2"/>
<text x="310" y="40" text-anchor="middle" font-size="13" style="fill: var(--dg-ink)">Do these three hold?</text>
<rect x="30" y="92" width="170" height="52" rx="8" style="fill: var(--dg-1-soft); stroke: var(--dg-1)" stroke-width="1.5"/>
<text x="115" y="112" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">Trusted authority</text>
<text x="115" y="128" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">figure exists</text>
<rect x="225" y="92" width="170" height="52" rx="8" style="fill: var(--dg-1-soft); stroke: var(--dg-1)" stroke-width="1.5"/>
<text x="310" y="112" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">Criteria fit their</text>
<text x="310" y="128" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">own expertise</text>
<rect x="420" y="92" width="170" height="52" rx="8" style="fill: var(--dg-1-soft); stroke: var(--dg-1)" stroke-width="1.5"/>
<text x="505" y="112" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">Volume fits one</text>
<text x="505" y="128" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">person's time</text>
<line x1="310" y1="58" x2="115" y2="90" stroke-width="1.5" style="stroke: var(--dg-line)" marker-end="url(#ev4-arrow)"/>
<line x1="310" y1="58" x2="310" y2="90" stroke-width="1.5" style="stroke: var(--dg-line)" marker-end="url(#ev4-arrow)"/>
<line x1="310" y1="58" x2="505" y2="90" stroke-width="1.5" style="stroke: var(--dg-line)" marker-end="url(#ev4-arrow)"/>
<rect x="110" y="210" width="190" height="50" rx="8" style="fill: var(--dg-ok-soft); stroke: var(--dg-ok)" stroke-width="2"/>
<text x="205" y="232" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">All three hold:</text>
<text x="205" y="248" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">benevolent dictator</text>
<rect x="340" y="210" width="230" height="50" rx="8" style="fill: var(--dg-bad-soft); stroke: var(--dg-bad)" stroke-width="2"/>
<text x="455" y="232" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">Any one fails:</text>
<text x="455" y="248" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">collaborative workflow</text>
<line x1="115" y1="144" x2="205" y2="208" stroke-width="1.5" style="stroke: var(--dg-ok)" marker-end="url(#ev4-arrow)"/>
<line x1="505" y1="144" x2="455" y2="208" stroke-width="1.5" style="stroke: var(--dg-bad)" marker-end="url(#ev4-arrow)"/>
</svg>`,
        },
        {
          type: "realworld",
          items: [
            { org: "Notion", title: "A dedicated team just for defining \"good\"", html: "Notion runs evaluations across roughly 70 engineers and built a team whose job is to define what good looks like for each AI feature and write it down as a rubric. Their framework explicitly accounts for criteria drift, the fact that what counts as good shifts as the team's understanding of users and edge cases deepens." },
          ],
        },
        {
          type: "text",
          html: `<p>The model breaks down if the domain is too broad for one person, if stakeholders genuinely contest the criteria, or if you must show an outside party that your process is rigorous and unbiased. Any of these pushes you toward the collaborative workflow in the rest of this chapter.</p>`,
        },
        {
          type: "quiz",
          q: "A 12-person startup wants to evaluate a new feature that drafts legal disclaimers. The founder, who is not a lawyer, wants to be the sole judge of quality because decisions are faster that way. What is the problem with this plan?",
          options: [
            "Startups are always too small to use the benevolent dictator model",
            "The criteria (legal correctness) do not sit within the founder's expertise, so their judgment cannot serve as a reliable standard even though speed and authority are not the issue",
            "A single annotator can never produce a usable gold-standard dataset",
            "The founder should instead ask every engineer in the company to vote on each disclaimer",
          ],
          answer: 1,
          explain: "The model needs authority, fitting expertise, and manageable volume together. Here the founder has authority and speed but not the expertise, so their judgment cannot serve as ground truth.",
        },
      ],
    },
    {
      id: "nine-step-workflow",
      title: "A nine-step collaborative annotation workflow",
      kicker: "In practice",
      blocks: [
        {
          type: "problem",
          html: `<p>With more than one annotator, an unstructured process produces disagreements with no way to learn from them. You need a process that turns disagreement into a better rubric.</p>`,
        },
        {
          type: "idea",
          html: `<p>The chapter lays out a nine-step workflow: build a team, draft rubrics, label independently, measure agreement, align, revise, repeat until agreement is good enough, then freeze the rubric and produce a gold-standard dataset. Most teams label several criteria in one pass through each trace, since they are already reading it, but always measure agreement and run alignment sessions one criterion at a time, because a combined score hides which rubric needs work.</p>`,
        },
        {
          type: "steps",
          title: "The nine steps",
          items: [
            "Assemble two or more annotators with relevant domain expertise or stakeholder perspective, and clarify their roles.",
            "Draft an initial rubric per criterion, with a working definition and a few Pass or Fail examples, often formalized from your Chapter 3 failure modes.",
            "Curate a shared set of 20 to 50 representative traces, deliberately including borderline and ambiguous cases.",
            "Each annotator labels every trace independently, with no discussion, using only the draft rubrics.",
            "Measure inter-annotator agreement separately for each criterion.",
            "Run an alignment session focused on one criterion at a time to understand the disagreements.",
            "Revise each rubric based on what the session surfaced: clearer definitions, better examples, explicit decision rules.",
            "Iterate: new examples, independent labeling, remeasure agreement, revise again, until agreement reaches an acceptable level for every criterion you care about, typically a Cohen's kappa of 0.6 or higher.",
            "Finalize the rubrics and generate a consensus-labeled, gold-standard dataset.",
          ],
        },
        {
          type: "diagram",
          title: "The workflow as a loop with an exit",
          caption: "Steps 4 through 8 repeat until every criterion clears the agreement bar; only then do you move on to a frozen rubric and a gold-standard dataset.",
          svg: `<svg viewBox="0 0 620 230" role="img" aria-label="A loop of label, measure and align that repeats until agreement is high, then exits to a finalized rubric and gold-standard dataset">
<defs><marker id="ev4-arrow2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" style="fill: var(--dg-line)"/></marker></defs>
<rect x="20" y="30" width="130" height="50" rx="8" style="fill: var(--dg-1-soft); stroke: var(--dg-1)" stroke-width="2"/>
<text x="85" y="59" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">Label independently</text>
<rect x="190" y="30" width="130" height="50" rx="8" style="fill: var(--dg-2-soft); stroke: var(--dg-2)" stroke-width="2"/>
<text x="255" y="52" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">Measure</text>
<text x="255" y="68" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">agreement</text>
<rect x="360" y="30" width="130" height="50" rx="8" style="fill: var(--dg-3-soft); stroke: var(--dg-3)" stroke-width="2"/>
<text x="425" y="52" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">Align and</text>
<text x="425" y="68" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">revise rubric</text>
<line x1="150" y1="55" x2="188" y2="55" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev4-arrow2)"/>
<line x1="320" y1="55" x2="358" y2="55" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev4-arrow2)"/>
<path d="M425 80 L425 110 L85 110 L85 82" fill="none" style="stroke: var(--dg-muted)" stroke-width="1.5" stroke-dasharray="4 3" marker-end="url(#ev4-arrow2)"/>
<text x="255" y="126" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">repeat while kappa is below the bar for any criterion</text>
<rect x="190" y="160" width="240" height="50" rx="8" style="fill: var(--dg-ok-soft); stroke: var(--dg-ok)" stroke-width="2"/>
<text x="310" y="182" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">Finalize rubric and</text>
<text x="310" y="198" text-anchor="middle" font-size="12" style="fill: var(--dg-ink)">gold-standard dataset</text>
<line x1="425" y1="80" x2="310" y2="158" stroke-width="1.5" style="stroke: var(--dg-ok)" marker-end="url(#ev4-arrow2)"/>
<text x="310" y="140" text-anchor="middle" font-size="12" style="fill: var(--dg-ok)">exit once kappa clears the bar</text>
</svg>`,
        },
        {
          type: "callout",
          tone: "tip",
          html: `<p>Choosing borderline traces on purpose is what actually tests a rubric. If everyone agrees on easy cases but splits on hard ones, that split is the signal you want to find early.</p>`,
        },
      ],
    },
    {
      id: "percent-agreement-and-chance",
      title: "Percent agreement and the problem of chance",
      kicker: "The key idea",
      blocks: [
        {
          type: "problem",
          html: `<p>The simplest check is to count how often annotators give the same label and divide by the total. This percent agreement, or Po, feels intuitive, but it can look reassuring even when annotators are not reading carefully.</p>`,
        },
        {
          type: "idea",
          html: `<p>Percent agreement does not subtract the agreement you would expect from chance alone, given how skewed the labels are. As more traces become Pass, two annotators can agree often just by both leaning on the same label.</p>`,
        },
        {
          type: "text",
          html: `<p>Formally, Po = (number of items both annotators agree on) / (total items). If two annotators label 100 traces and agree on 85, Po is 85%, which sounds like a healthy number on its own. The problem shows up once you consider the base rate of the labels. If 90% of your traces are genuinely Pass, two annotators who always just answer Pass, without reading a single trace, would already agree 0.9 &times; 0.9 + 0.1 &times; 0.1 = 0.82, or 82%, of the time by pure chance. An observed 85% in that setting is barely above what chance predicts on its own.</p>
<p>This gets worse as your system improves. Early on, Pass and Fail are roughly balanced and chance agreement sits near 50%. As more traces pass, chance agreement climbs with the skew, and a high Po increasingly reflects the label distribution, not annotator skill.</p>`,
        },
        {
          type: "lab",
          id: "c04PrevalenceSkew",
          caption: "Drag the percent of traces that are truly Pass toward the high end and watch percent agreement climb while chance agreement climbs with it. Then try the book's 90% Pass preset to reproduce the 0.82 chance-agreement figure.",
        },
        {
          type: "callout",
          tone: "insight",
          html: `<p>The 0.82 figure is a simplified illustration: two annotators who ignore the trace and answer with the base rate. It is a different quantity from the Pe = 0.71 in the worked kappa example below, which comes from each annotator's own Pass and Fail rates on a specific dataset. Both show that raw agreement flatters annotators once labels skew, but do not swap one for the other.</p>`,
        },
        {
          type: "quiz",
          q: "A dashboard reports 88% raw agreement between two annotators on a Pass/Fail criterion, and the team is ready to treat the rubric as solid. What additional fact would most change that conclusion?",
          options: [
            "The two annotators used different browsers while labeling",
            "The dataset has exactly 100 traces",
            "92% of the traces in the dataset are actually Pass, so two annotators who leaned heavily toward Pass would already agree close to that often by chance",
            "One annotator labeled faster than the other",
          ],
          answer: 2,
          explain: "Skewed labels inflate percent agreement independent of skill. At 92% Pass, chance agreement alone is already near 88%, so the raw number says little about consistency.",
        },
      ],
    },
    {
      id: "cohens-kappa",
      title: "Cohen's kappa: agreement beyond chance",
      kicker: "In practice",
      blocks: [
        {
          type: "idea",
          html: `<p><strong>Cohen's kappa</strong> fixes percent agreement's blind spot by comparing it against the agreement you would expect from each annotator's actual label distribution. The formula is <span class="formula">kappa = (Po &minus; Pe) / (1 &minus; Pe)</span>, where Po is observed agreement and Pe is expected chance agreement. For binary labels, <span class="formula">Pe = (P_Pass,1 &times; P_Pass,2) + (P_Fail,1 &times; P_Fail,2)</span>, using how often each annotator personally used each label.</p>`,
        },
        {
          type: "text",
          html: `<p>A kappa of 1 means perfect agreement with none attributable to chance. A kappa of 0 means they agreed exactly as often as their individual label rates predict by chance, so the agreement carries no information. A negative kappa means they agreed less than chance would predict, which suggests systematically opposite readings of the rubric.</p>`,
        },
        {
          type: "diagram",
          title: "The book's worked example, as a 2x2 table",
          caption: "100 email summaries rated for informativeness by two annotators. Po counts the diagonal; Pe comes from each annotator's own Pass and Fail rates, not from the diagonal.",
          svg: `<svg viewBox="0 0 560 240" role="img" aria-label="A 2 by 2 agreement table with 75, 10, 5 and 10 in its cells, row and column totals, and the resulting Po, Pe and kappa values">
<text x="20" y="24" font-size="12" style="fill: var(--dg-muted)">A \\ B</text>
<text x="230" y="24" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">B: Pass</text>
<text x="350" y="24" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">B: Fail</text>
<text x="470" y="24" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">A total</text>
<text x="20" y="62" font-size="12" style="fill: var(--dg-ink)">A: Pass</text>
<rect x="170" y="38" width="120" height="40" rx="6" style="fill: var(--dg-ok-soft); stroke: var(--dg-ok)" stroke-width="2"/>
<text x="230" y="63" text-anchor="middle" font-size="14" style="fill: var(--dg-ink)">75</text>
<rect x="290" y="38" width="120" height="40" rx="6" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="1.5"/>
<text x="350" y="63" text-anchor="middle" font-size="14" style="fill: var(--dg-ink)">10</text>
<text x="470" y="63" text-anchor="middle" font-size="13" style="fill: var(--dg-muted)">85</text>
<text x="20" y="104" font-size="12" style="fill: var(--dg-ink)">A: Fail</text>
<rect x="170" y="80" width="120" height="40" rx="6" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="1.5"/>
<text x="230" y="105" text-anchor="middle" font-size="14" style="fill: var(--dg-ink)">5</text>
<rect x="290" y="80" width="120" height="40" rx="6" style="fill: var(--dg-ok-soft); stroke: var(--dg-ok)" stroke-width="2"/>
<text x="350" y="105" text-anchor="middle" font-size="14" style="fill: var(--dg-ink)">10</text>
<text x="470" y="105" text-anchor="middle" font-size="13" style="fill: var(--dg-muted)">15</text>
<text x="230" y="140" text-anchor="middle" font-size="13" style="fill: var(--dg-muted)">B total 80</text>
<text x="350" y="140" text-anchor="middle" font-size="13" style="fill: var(--dg-muted)">B total 20</text>
<line x1="12" y1="160" x2="548" y2="160" stroke-width="1.5" style="stroke: var(--dg-line)"/>
<text x="20" y="182" font-size="13" style="fill: var(--dg-ink)">Po = (75 + 10) / 100 = 0.85</text>
<text x="20" y="204" font-size="13" style="fill: var(--dg-ink)">Pe = 0.85 &times; 0.80 + 0.15 &times; 0.20 = 0.71</text>
<text x="20" y="226" font-size="13" style="fill: var(--dg-ink)">kappa = (0.85 &minus; 0.71) / (1 &minus; 0.71) &asymp; 0.48</text>
</svg>`,
        },
        {
          type: "text",
          html: `<p>Annotator A labeled 85% of items Pass and annotator B 80%, so Pe = 0.68 + 0.03 = 0.71 and kappa = 0.14 / 0.29, about 0.48 (0.4828 unrounded). Despite 85% raw agreement, the book calls this moderate, because much of that 85% comes from both annotators favoring Pass rather than from reading the rubric the same way.</p>`,
        },
        {
          type: "lab",
          id: "c04KappaTable",
          caption: "Starts loaded with the book's 75/10/5/10 example. Shift counts between the two agreement cells while keeping the off-diagonal cells fixed, and watch how kappa responds, since the marginals, not just the diagonal, drive Pe.",
        },
        {
          type: "code",
          lang: "python",
          title: "Cohen's kappa from two label lists",
          caption: "A compact version of the idea; the chapter's own implementation also handles the degenerate all-one-label case explicitly.",
          code: `def cohens_kappa(a, b):
    n = len(a)
    po = sum(x == y for x, y in zip(a, b)) / n
    labels = set(a) | set(b)
    pe = sum((a.count(v) / n) * (b.count(v) / n) for v in labels)
    if pe == 1.0:
        return 1.0 if po == 1.0 else 0.0
    return (po - pe) / (1 - pe)

a = ["Pass"] * 85 + ["Fail"] * 15
b = ["Pass"] * 75 + ["Fail"] * 10 + ["Pass"] * 5 + ["Fail"] * 10
print(round(cohens_kappa(a, b), 2))  # 0.48`,
        },
        {
          type: "table",
          title: "Interpreting kappa, following Landis and Koch",
          headers: ["Kappa range", "Label"],
          rows: [
            ["below 0", "Poor (worse than chance)"],
            ["0.00 to 0.20", "Slight"],
            ["0.21 to 0.40", "Fair"],
            ["0.41 to 0.60", "Moderate"],
            ["0.61 to 0.80", "Substantial"],
            ["0.81 to 1.00", "Almost perfect"],
          ],
          note: "The book treats 0.6 as a practical bar for trusting labels, depending on use: about 0.5 is workable for rubric iteration, at least 0.6 for validating an LLM judge, and 0.7 or higher for training or regulatory labels. For subjective tasks 0.6 is a high bar, and kappa around 0.4 can already be meaningful progress.",
        },
        {
          type: "quiz",
          q: "Two annotators get Po = 0.90 on a criterion where 85% of the dataset is Pass. A second criterion on the same traces gets Po = 0.78, but the label split there is closer to 50/50 Pass and Fail. Which criterion more likely has the higher kappa?",
          options: [
            "The first, since 0.90 is a higher raw number than 0.78",
            "They must be equal, since kappa always tracks Po directly",
            "Likely the second, since its lower chance agreement (near 0.50) means less of its raw agreement is attributable to chance, while the first criterion's 0.90 sits closer to what an 85/15 skew predicts by chance alone",
            "Neither can be compared without knowing the exact number of traces",
          ],
          answer: 2,
          explain: "Kappa subtracts chance agreement, which rises with skew. A near-even split keeps Pe low, so a lower Po can still give a respectable kappa, while a skewed split can make a high Po mostly chance. Only computing Pe for both settles it, but the second is the likelier winner.",
        },
      ],
    },
    {
      id: "beyond-two-raters",
      title: "When Cohen's kappa is not the right tool",
      kicker: "In practice",
      blocks: [
        {
          type: "problem",
          html: `<p>Cohen's kappa assumes exactly two annotators who both labeled every item with categorical labels. Real setups break this: a third reviewer joins, ratings have a natural order, or someone misses a batch of traces.</p>`,
        },
        {
          type: "text",
          html: `<p><strong>Fleiss's kappa</strong> generalizes the same (Po &minus; Pe) / (1 &minus; Pe) form to three or more raters on the same items, with Po and Pe computed across all of them instead of one pair; it is read on the same scale as Cohen's kappa. <strong>Weighted kappa</strong> is for ordinal ratings, like a 1-to-5 quality scale, where a 4-versus-5 disagreement should count as less serious than a 1-versus-5 one; it applies a weight matrix, commonly quadratic weights, so a 1-versus-5 gap is penalized far more than a 1-versus-2 gap. <strong>Krippendorff's alpha</strong>, written <span class="formula">alpha = 1 &minus; (Do / De)</span> with Do the observed disagreement and De the expected disagreement by chance, handles missing data gracefully by only considering pairs of labels that actually exist, and works across any number of raters and any measurement scale.</p>
<p>The book favors binary Pass/Fail over ordinal scales. A 5-point scale forces you to define what separates a 3 from a 4, a new source of disagreement you do not need. Reach for one only once your application is mature enough to need finer distinctions among already-acceptable responses.</p>`,
        },
        {
          type: "table",
          title: "Which metric fits the situation",
          headers: ["Situation", "Metric", "Typical bar"],
          rows: [
            ["Two annotators, full overlap, categorical labels", "Cohen's kappa", "0.6 or higher to trust the labels"],
            ["Three or more annotators on the same items", "Fleiss's kappa", "Same scale as Cohen's kappa"],
            ["Labels have a natural order", "Weighted kappa", "Same scale, heavier penalty for distant disagreements"],
            ["Missing data, mixed scales, or more than two raters", "Krippendorff's alpha", "0.8 reliable, 0.67 to 0.8 tentative"],
          ],
        },
        {
          type: "compare",
          title: "Measuring peer agreement versus validating a judge",
          items: [
            { title: "Two human peers", tone: "ok", html: `<p>Cohen's kappa fits: neither annotator is assumed correct, and the question is only whether they read the rubric the same way.</p>` },
            { title: "An LLM judge against gold labels", tone: "bad", html: `<p>Against gold labels, checking a judge is a classification problem. Use precision, recall, and false positive and negative rates to see whether it is too lenient or too strict; kappa alone does not show the direction.</p>` },
          ],
        },
        {
          type: "text",
          html: `<p>Human kappa is also a ceiling. If annotators only agree at kappa = 0.7, you cannot expect a judge measured against those noisy labels to clear that bar reliably, so keep this in mind before blaming the judge.</p>`,
        },
      ],
    },
    {
      id: "alignment-sessions",
      title: "Running an alignment session",
      kicker: "In practice",
      blocks: [
        {
          type: "problem",
          html: `<p>Low agreement tells you something is wrong, but not what. Without structure, a meeting turns into arguing about who was right on one trace, which a vote resolves while teaching nothing about why the disagreement happened.</p>`,
        },
        {
          type: "idea",
          html: `<p>Prepare before the session: calculate and share the kappa for each criterion, pull out the specific traces where annotators disagreed, and appoint a neutral moderator who was not one of the annotators. During the session, work one criterion at a time and keep every discussion aimed at the rubric's future wording, not at relitigating a past label.</p>`,
        },
        {
          type: "steps",
          title: "For each disagreement, ask in order",
          items: [
            "What did each annotator think, in their own words, without interruption.",
            "Where exactly does the rubric's wording fail to specify this case.",
            "What change to the rubric would make future annotators agree on this kind of case.",
          ],
        },
        {
          type: "text",
          html: `<p>Return to the duplex example from the hook. The rubric said a response should be "tailored to the client's background and goals," which did not say whether family-oriented language counts as tailored for an investor. Working through the three questions, the team can land on a decision rule: family language is acceptable if it explicitly connects to investment value, such as family tenants keeping vacancy low, and a fail if it does not. Timebox each disagreement, about five minutes, and flag anything unresolved for follow-up.</p>`,
        },
        {
          type: "text",
          html: `<h3>Ways to actually improve the rubric</h3>
<p>Clarify vague wording by naming the boundary that caused the split. Add a Pass and a Fail example from the disputed trace. Write an explicit decision rule, like the family-language rule above. Split a criterion that bundles two judgments, such as whether relevant information is present versus whether the framing matches the audience. And when a case is genuinely borderline, record it as acknowledged ambiguity with a tiebreaker.</p>`,
        },
        {
          type: "callout",
          tone: "interview",
          html: `<p>Asked how you would run an alignment session, separate preparation from execution: share kappa per criterion and the disputed traces beforehand, use a neutral moderator, and work one criterion at a time. For each disagreement, cover what each annotator thought, where the wording allowed different readings, and what change would align future labels, timeboxed. Stress that the goal is fixing the rubric, not deciding who was right, and that majority voting resolves a trace without improving anything.</p>`,
        },
        {
          type: "quiz",
          q: "During an alignment session, two annotators spend 20 minutes debating whether a specific trace from last week should have been Pass or Fail, without changing the rubric at all. What went wrong with how the session was run?",
          options: [
            "Nothing; resolving every individual disagreement by discussion is the goal of an alignment session",
            "The annotators should have voted immediately instead of discussing at all",
            "The session should have used a Likert scale instead of Pass/Fail to resolve the dispute",
            "The session focused on relitigating a past label instead of asking what rubric change would make future annotators agree on cases like this one",
          ],
          answer: 3,
          explain: "A session should produce a forward-looking rubric change, not a verdict on one past trace.",
        },
      ],
    },
    {
      id: "common-pitfalls",
      title: "Common pitfalls in collaborative evaluation",
      kicker: "Common pitfalls",
      blocks: [
        {
          type: "problem",
          html: `<p>Collaborative evaluation fails in predictable ways that quietly produce agreement numbers that look fine while telling you nothing about whether the rubric works.</p>`,
        },
        {
          type: "callout",
          tone: "mistake",
          html: `<p>Letting annotators discuss traces or the rubric before labeling independently correlates their judgments through conversation, not through the written rubric, so the resulting kappa measures groupthink, not clarity. Annotators who both lean on the same LLM hit a related trap, synthetic-annotator collusion: their labels converge because they share one model's biases, so a high kappa is misleading. Neither applies to a single benevolent dictator, who has no second judgment to correlate with.</p>`,
        },
        {
          type: "table",
          title: "More pitfalls to watch for",
          headers: ["Pitfall", "What goes wrong"],
          rows: [
            ["Starting from a vague rubric", "The first round produces low agreement and frustrated annotators; invest effort in clear definitions and a few concrete examples before labeling begins"],
            ["Trusting percent agreement alone", "Teams celebrate a high raw number without realizing chance alone, given their label skew, predicts something close to it"],
            ["Ignoring temporal drift", "Annotators become more lenient or stricter after labeling hundreds of traces; periodically relabel a small anchor set of 10 to 15 traces from early on to catch this"],
            ["Treating rubrics as fixed once written", "New examples routinely expose edge cases the first draft never anticipated"],
          ],
        },
        {
          type: "text",
          html: `<p>Drift is not necessarily bad; the point is to notice it and recalibrate deliberately, either restoring the original standard or updating the rubric to the new one. What is not fine is discovering it after month-one and month-six labels have been mixed as if they meant the same thing.</p>`,
        },
        {
          type: "text",
          html: `<p>The outputs are a rubric sharp enough for a new annotator to apply without coaching, a consensus-labeled gold-standard dataset, and documentation of the edge cases behind the rubric's wording. The rubric and the gold-standard dataset are the bridge into Chapter 5, where you calibrate an LLM-as-judge against this ground truth.</p>`,
        },
      ],
    },
  ],
  takeaways: [
    "Use a single benevolent-dictator expert only when a trusted authority exists, the criteria fit their expertise, and the labeling volume is manageable for one person; otherwise use the nine-step collaborative workflow.",
    "Label several criteria per trace in one pass for efficiency, but always measure agreement and run alignment sessions one criterion at a time.",
    "Percent agreement does not subtract out chance: at 90% Pass, two annotators who just answer Pass already agree 82% of the time with no real judgment involved.",
    "Cohen's kappa, (Po minus Pe) divided by (1 minus Pe), corrects for this; the book's own 85% raw agreement example works out to a kappa around 0.48, moderate agreement on the Landis and Koch scale.",
    "Pick the right agreement metric for your setup: Fleiss's kappa for three or more raters, weighted kappa for ordinal scales, Krippendorff's alpha for missing data or mixed scales.",
    "Validating an LLM judge against gold labels is a classification problem, not a peer-agreement one; use precision, recall and false positive or negative rates instead of kappa.",
    "Independent labeling, a neutral moderator, and timeboxed, rubric-focused discussion are what make an alignment session produce a sharper rubric instead of an argument.",
  ],
  furtherReading: [
    { title: "Cohen, \"A Coefficient of Agreement for Nominal Scales\" (1960)", note: "The original paper defining Cohen's kappa, the chapter's main inter-annotator agreement metric." },
    { title: "Landis and Koch, \"The Measurement of Observer Agreement for Categorical Data\" (1977)", note: "Source of the kappa interpretation bands (slight, fair, moderate, substantial, almost perfect) the chapter uses." },
    { title: "Fleiss, \"Measuring Nominal Scale Agreement Among Many Raters\" (1971)", note: "The generalization of Cohen's kappa to three or more annotators that the chapter points to." },
    { title: "Krippendorff, \"Computing Krippendorff's Alpha-Reliability\" (2011)", note: "Reference for the alpha metric the chapter recommends when data is missing or raters exceed two." },
    { title: "Shankar, Zamfirescu-Pereira, Hartmann, Parameswaran and Arawjo, \"Who Validates the Validators?\" (2024)", note: "The study the chapter cites on developers revising past labels as they see more examples, and on aligning LLM-assisted evaluation with human preferences." },
  ],
};
