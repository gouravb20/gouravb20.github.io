// Evals for AI Engineers (Shreya Shankar & Hamel Husain, O'Reilly) - interactive notes data: book info.
// Chapters are pushed by data-part1.js ... data-part6.js (two chapters each).
window.DATA = {
  book: {
    title: `Evals for AI Engineers`,
    subtitle: `Chapter-wise interactive notes on Shreya Shankar and Hamel Husain's <em>Evals for AI Engineers: Systematically Measuring and Improving AI Applications</em>. Every chapter has core concepts, hands-on labs (the Three Gulfs, open and axial coding, Cohen's kappa, judge TPR and TNR, the corrected success rate, ranking metrics, the transition failure heatmap, model cascades...), a cheatsheet, interview Q&amp;A and a long-form deep dive.`,
    storageKey: `evals_for_ai_engineers_notes_v1`,
    appId: `evals-for-ai-engineers-notes`,
    exportPrefix: `evals-for-ai-engineers-progress`,
    pillarsTitle: `Four ideas that run through the whole book`,
    takeawaysTitle: `Twelve takeaways to remember`,
    labsIntro: `Each lab is a small, self-contained simulator of an idea from the chapter. The traces, labels and numbers are synthetic and toy-sized, but the formulas (Cohen's kappa, TPR and TNR, the Rogan-Gladen correction, Recall@k, MRR, NDCG) are the ones the book uses. Change the knobs and watch what moves. Labs reset when you leave the tab.`,
    mono: `Ev`,
    shortTitle: `Evals for AI Engineers Notes`,
    tagline: `Interactive interview prep`
  },
  parts: {
    1: `Foundations`,
    2: `The Analyze phase`,
    3: `The Measure phase`,
    4: `Production and improvement`
  },
  fourQuestions: [
    { cls: `what`, q: `Look at the data first`, text: `You cannot measure a failure you have not seen. Read real traces, write down what went wrong in plain words, and group those notes into a taxonomy of failure modes before you build a single metric.`, answer: `Ch 1, 3-4 and 10-11: the Three Gulfs, open and axial coding, annotator agreement, review interfaces, trace analysis.` },
    { cls: `where`, q: `Measure with evaluators you have checked`, text: `Turn each failure mode into an automated evaluator: code where the rule is precise, an LLM judge where it takes judgment. A judge is a model too, so score it against human labels before you believe its numbers.`, answer: `Ch 5: code-based checks, LLM-as-judge prompts, train/dev/test splits, TPR and TNR, the corrected success rate with a confidence interval.` },
    { cls: `when`, q: `Evaluate each stage, not only the answer`, text: `Conversations, retrieval pipelines and tool-calling agents each fail in their own places. Scoring only the final answer hides where the chain broke, so evaluate the stages separately.`, answer: `Ch 2 and 6-8: session vs turn level, retrieval vs generation, the four stages of a tool call, the transition failure heatmap.` },
    { cls: `how`, q: `Keep the loop running`, text: `Analyze, Measure, Improve is a cycle. Every fix changes the failure distribution, datasets go stale and models change underneath you, so evaluation has to live in CI, in production monitoring and in a regular review habit.`, answer: `Ch 9 and 12: golden datasets in CI, online evaluators and guardrails, judge drift, accuracy and cost optimization.` }
  ],
  takeaways: [
    `LLM applications fail in three places, the <strong>Three Gulfs</strong>: <strong>comprehension</strong> (you do not know your data or how the system behaves on it), <strong>specification</strong> (the prompt does not say what you meant) and <strong>generalization</strong> (the instructions are clear and the model still gets some inputs wrong). Name the gulf before you pick a fix.`,
    `The book's method is the <strong>Analyze-Measure-Improve</strong> lifecycle: find the failure modes by reading traces, count how often each one happens with automated evaluators, then fix them and go around again.`,
    `An <strong>agent</strong> here means anything from one LLM call to a loop with retrieval and tools. Evaluation is either <strong>absolute</strong> (is this output good enough?) or <strong>comparative</strong> (which of two versions is better?).`,
    `<strong>Error analysis</strong> comes before metrics. Start with about 100 varied traces, write free-form notes on what went wrong (<strong>open coding</strong>), cluster the notes into failure modes (<strong>axial coding</strong>), and stop at <strong>saturation</strong>, when new traces stop revealing new kinds of failure.`,
    `If one trusted expert can define quality, let them (the <strong>benevolent dictator</strong>). Otherwise have annotators label independently, measure agreement with <strong>Cohen's kappa</strong> instead of raw percent agreement, and use the disagreements to sharpen the rubric.`,
    `Fix obvious specification gaps in the prompt before building an evaluator for them. Then prefer <strong>code-based checks</strong> where the criterion is precise and an <strong>LLM-as-judge</strong> with a narrow <strong>Pass/Fail</strong> question where it takes judgment.`,
    `Validate every judge against human labels on held-out data and report its <strong>TPR</strong> and <strong>TNR</strong>. A judge's raw pass rate is biased, so correct it, <span class="formula">(p<sub>obs</sub> + TNR &minus; 1) / (TPR + TNR &minus; 1)</span>, and put a bootstrap confidence interval around the result.`,
    `For <strong>multi-turn conversations</strong>, judge the whole session first. Check whether a failure reproduces as a single turn before blaming the conversation, and report success by conversation length.`,
    `For <strong>RAG</strong>, score retrieval (<strong>Recall@k</strong>, <strong>MRR</strong>, <strong>NDCG@k</strong>) separately from generation (<strong>faithfulness</strong> to the retrieved text and <strong>relevance</strong> to the question), so you know which half to fix. Chunking is a variable to tune, not a constant.`,
    `A <strong>tool call</strong> has four stages to evaluate separately: selecting the tool, generating arguments, executing, and handling the output. A <strong>transition failure heatmap</strong> over many traces shows where multi-step agents break most often.`,
    `In <strong>CI</strong>, a curated <strong>golden dataset</strong> catches regressions on known failure modes; it does not predict production accuracy. In production, run evaluators on live traffic, put <strong>guardrails</strong> in the critical path only where needed, and re-check your judges for drift.`,
    `Improve in order of effort: <strong>prompt refinement</strong>, then changing how the agent works (decomposition, retrieval, tools), then model-level changes. Cut cost by matching model size to the task, trimming tokens, cache-friendly prompts, batching, distillation, <strong>cascades</strong> and routing, and re-run the evals after every change.`
  ],
  chapters: []
};
