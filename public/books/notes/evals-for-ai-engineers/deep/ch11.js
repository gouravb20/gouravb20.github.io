// Deep dive: Chapter 11, Data Analysis for Traces. Format: DeepDive in public/shared/notes.d.ts; guide: "Writing a deep dive" in README.md.
window.DEEP = window.DEEP || {};
DEEP.ch11 = {
  hook: `<p>A team running a real estate assistant clusters their traces by the user's incoming query. The clusters come back clean: scheduling questions, search questions, email requests. Nothing new. They read a handful of traces from each group anyway and find nothing that explains why users keep complaining. Only when they cluster the agent's final emails instead, by what the agent wrote rather than what the user asked, does a pattern appear: emails that open with a long apology before mentioning a single listing. Error analysis had missed it because nobody had read enough emails back to back to notice the repetition.</p>
<p>This chapter is about that move: stepping back from one trace at a time to look at the whole set. By the end you will be able to cluster traces to generate hypotheses, read distributions and breakdowns to spot patterns you would miss trace by trace, use semantic search to find every other instance of a failure you already found once, and use an AI coding assistant for the mechanics of this without letting it hand you a false conclusion.</p>`,
  sections: [
    {
      id: "eda-mindset",
      title: "Exploratory data analysis: generating hypotheses, not conclusions",
      kicker: "Start here",
      blocks: [
        {
          type: "problem",
          html: `<p>Error analysis means reading traces one at a time and sorting what you see into a taxonomy. That works, but it only shows you what happens to be in front of you. A trace-by-trace read can miss a pattern that only becomes visible once you look at many traces side by side, or that lives in a metric you were not reading for, like latency or tool call count.</p>`,
        },
        {
          type: "idea",
          html: `<p>Exploratory data analysis (EDA) is the practice of plotting, grouping, and filtering a dataset to generate hypotheses worth checking, not to prove anything. The statistician John Tukey introduced the term in the 1970s as a counterweight to confirmatory analysis, the familiar routine of fitting a model and running a significance test. Before you can confirm a claim, you need a claim worth confirming, and EDA is how you get one.</p>`,
        },
        {
          type: "text",
          html: `<p>Error analysis, from Chapter 3, is itself a form of EDA applied to text: you read examples and organize your observations into categories. The techniques in this chapter extend that same loop beyond reading one trace at a time: clustering to see which traces group together, per-trace metrics to see how they are distributed and how they move with each other, and semantic search to find more examples of a pattern you already spotted. None of these techniques tell you what is wrong on their own. They tell you where to look next.</p>
<p>The single biggest mistake with EDA is treating its output, a cluster, a correlation, a bar chart, as the answer. A cluster is a place where traces look similar under some representation. It is not a failure mode until you have read the traces inside it and written down what they actually have in common. Expect to drop most of your first hypotheses after reading the traces behind them; that is the process working, not a sign you are doing it wrong.</p>`,
        },
        {
          type: "diagram",
          title: "The EDA loop",
          caption: "EDA is a loop, not a single step. Each pass either sharpens a hypothesis into something you can test, or kills it so you stop chasing it.",
          svg: `<svg viewBox="0 0 600 220" role="img" aria-label="A loop of four steps: rough hypothesis, pick a slice, read traces, sharpen or drop">
<defs><marker id="ev11-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" style="fill: var(--dg-line)"/></marker></defs>
<rect x="20" y="20" width="140" height="56" rx="8" style="fill: var(--dg-1-soft); stroke: var(--dg-1)" stroke-width="2"/>
<text x="90" y="44" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Rough</text>
<text x="90" y="60" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">hypothesis</text>
<rect x="230" y="20" width="140" height="56" rx="8" style="fill: var(--dg-2-soft); stroke: var(--dg-2)" stroke-width="2"/>
<text x="300" y="44" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Pick a slice</text>
<text x="300" y="60" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">cluster or filter</text>
<rect x="440" y="20" width="140" height="56" rx="8" style="fill: var(--dg-3-soft); stroke: var(--dg-3)" stroke-width="2"/>
<text x="510" y="44" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Read the</text>
<text x="510" y="60" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">traces</text>
<rect x="230" y="140" width="140" height="56" rx="8" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="2"/>
<text x="300" y="164" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Sharpen or</text>
<text x="300" y="180" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">drop it</text>
<line x1="160" y1="48" x2="226" y2="48" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev11-arrow)"/>
<line x1="370" y1="48" x2="436" y2="48" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev11-arrow)"/>
<line x1="500" y1="76" x2="370" y2="150" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev11-arrow)"/>
<line x1="230" y1="160" x2="95" y2="80" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev11-arrow)"/>
<text x="20" y="206" font-size="12" style="fill: var(--dg-muted)">Most first hypotheses get dropped. That is the loop working.</text>
</svg>`,
        },
        {
          type: "callout",
          tone: "insight",
          html: `<p>Confirmatory analysis answers a question you already know how to ask. EDA is for the much more common situation where you only know something feels off and need to turn that feeling into a question specific enough to test.</p>`,
        },
      ],
    },
    {
      id: "clustering-hypotheses",
      title: "Clustering to surface hypotheses",
      kicker: "Grouping traces",
      blocks: [
        {
          type: "text",
          html: `<p>Clustering groups traces that are similar under some representation, usually an embedding of a piece of the trace. The use here is different from Chapter 10's use of clustering to speed up review. Here you cluster, read a few representative traces from each group, and ask what their differences suggest about where the agent might be going wrong.</p>
<p>Sometimes clustering finds nothing useful. The groups come back as topics you already knew about, or they are not separable at all. That outcome is information too: either the representation you embedded does not capture the variation you care about, or that variation is not the dominant signal in the data you embedded. In the hook's real estate example, clustering on the user's query surfaced the obvious task categories (search, scheduling, email) but said nothing about failures. Clustering the agent's final email instead, a different piece of the same traces, surfaced the apology pattern. The fix for an unhelpful clustering result is usually to change what you embed, not to give up on clustering.</p>`,
        },
        {
          type: "lab",
          id: "c11TraceClusters",
          caption: "Switch the clustering field between the user's query and the agent's final email, inspect each group, and reveal the apology criterion to see which group actually supports it.",
        },
        {
          type: "quiz",
          q: "You cluster traces by the user's incoming query and get three clean groups: scheduling, search, and email requests. Reading a few traces from each group shows nothing about where the agent is failing. What should you try next?",
          options: [
            "Conclude clustering does not work on this dataset and rely only on manual review from here on",
            "Cluster a different part of the trace, such as the agent's final output, instead of the query",
            "Increase the number of clusters on the same query embeddings and look again",
            "Treat the three topic names as the failure taxonomy, since they are the clearest signal available",
          ],
          answer: 1,
          explain: "The query only describes what the user wanted, not what the agent did. Clustering a different part of the trace, like the final output, can surface a pattern the query embedding could never show. Adding more clusters to the same representation does not fix a representation problem, and the topic names are not failure modes at all.",
        },
      ],
    },
    {
      id: "metric-distributions",
      title: "Beyond clustering: distributions, breakdowns, and outliers",
      kicker: "Per-trace metrics",
      blocks: [
        {
          type: "text",
          html: `<p>Clustering is one tool. You can also look directly at per-trace metrics: turns, latency, tool calls, input and output tokens, sentiment, user segment, time of day. Four techniques do most of the work:</p>
<ul>
<li><strong>Plot the distribution of a metric.</strong> A histogram or box plot of latency or turns per session shows whether the metric is unimodal (one hump), bimodal (two humps, often two mixed groups of users or failure modes), or long-tailed (a few traces far bigger than the rest). A bimodal shape is a strong hint to split the dataset and read each mode separately.</li>
<li><strong>Cross-tabulate metadata against outcomes.</strong> If you log a thumbs-up or thumbs-down signal, break the rate down by persona, agent version, time of day, or session length. If long sessions fail more than short ones, that breakdown is your next hypothesis to read into.</li>
<li><strong>Look for correlations between metrics.</strong> Plotting tool calls against latency, or tool calls against thumbs-down rate, tells you whether two metrics move together and deserve a joint look.</li>
<li><strong>Filter to a slice and read it in one sitting.</strong> Pick a slice, thumbs-down traces, sessions over five turns, calls to one tool, and read about twenty back to back. A concentrated batch surfaces patterns one-at-a-time reading would miss.</li>
</ul>`,
        },
        {
          type: "diagram",
          title: "Three distribution shapes and what they suggest",
          caption: "A single peak usually means one population. Two peaks usually mean two populations mixed together. A long tail usually means a small set of unusual traces worth pulling out and reading.",
          svg: `<svg viewBox="0 0 600 190" role="img" aria-label="Three small bar charts showing a unimodal, a bimodal, and a long-tailed distribution">
<text x="90" y="20" text-anchor="middle" font-size="13" font-weight="700" style="fill: var(--dg-ink)">Unimodal</text>
<rect x="30" y="100" width="18" height="10" style="fill: var(--dg-1-soft); stroke: var(--dg-1)"/>
<rect x="52" y="80" width="18" height="30" style="fill: var(--dg-1-soft); stroke: var(--dg-1)"/>
<rect x="74" y="55" width="18" height="55" style="fill: var(--dg-1-soft); stroke: var(--dg-1)"/>
<rect x="96" y="75" width="18" height="35" style="fill: var(--dg-1-soft); stroke: var(--dg-1)"/>
<rect x="118" y="95" width="18" height="15" style="fill: var(--dg-1-soft); stroke: var(--dg-1)"/>
<line x1="25" y1="110" x2="145" y2="110" stroke-width="1.5" style="stroke: var(--dg-line)"/>
<text x="90" y="128" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">one population</text>
<text x="300" y="20" text-anchor="middle" font-size="13" font-weight="700" style="fill: var(--dg-ink)">Bimodal</text>
<rect x="240" y="60" width="18" height="50" style="fill: var(--dg-2-soft); stroke: var(--dg-2)"/>
<rect x="262" y="95" width="18" height="15" style="fill: var(--dg-2-soft); stroke: var(--dg-2)"/>
<rect x="284" y="100" width="18" height="10" style="fill: var(--dg-2-soft); stroke: var(--dg-2)"/>
<rect x="306" y="90" width="18" height="20" style="fill: var(--dg-2-soft); stroke: var(--dg-2)"/>
<rect x="328" y="55" width="18" height="55" style="fill: var(--dg-2-soft); stroke: var(--dg-2)"/>
<line x1="235" y1="110" x2="355" y2="110" stroke-width="1.5" style="stroke: var(--dg-line)"/>
<text x="300" y="128" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">two groups mixed</text>
<text x="510" y="20" text-anchor="middle" font-size="13" font-weight="700" style="fill: var(--dg-ink)">Long-tailed</text>
<rect x="450" y="55" width="18" height="55" style="fill: var(--dg-3-soft); stroke: var(--dg-3)"/>
<rect x="472" y="80" width="18" height="30" style="fill: var(--dg-3-soft); stroke: var(--dg-3)"/>
<rect x="494" y="95" width="18" height="15" style="fill: var(--dg-3-soft); stroke: var(--dg-3)"/>
<rect x="516" y="103" width="18" height="7" style="fill: var(--dg-bad-soft); stroke: var(--dg-bad)"/>
<rect x="538" y="106" width="18" height="4" style="fill: var(--dg-bad-soft); stroke: var(--dg-bad)"/>
<line x1="445" y1="110" x2="565" y2="110" stroke-width="1.5" style="stroke: var(--dg-line)"/>
<text x="510" y="128" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">a few outsized cases</text>
</svg>`,
        },
        {
          type: "text",
          html: `<p>Finally, hunt for outliers: traces with a latency, token count, or tool call count far outside the typical range. The interquartile range (IQR) rule uses the 25th and 75th percentiles, <span class="formula">Q<sub>1</sub></span> and <span class="formula">Q<sub>3</sub></span>, so <span class="formula">IQR = Q<sub>3</sub> &minus; Q<sub>1</sub></span>, and flags anything below <span class="formula">Q<sub>1</sub> &minus; 1.5 &times; IQR</span> or above <span class="formula">Q<sub>3</sub> + 1.5 &times; IQR</span>. It is robust to skew because a few very slow traces pull the mean but not the quartiles. The percentile cut simply flags the top and bottom 1%, simpler and giving a fixed, predictable amount of reading.</p>`,
        },
        {
          type: "table",
          title: "Two ways to flag an outlier",
          headers: ["Rule", "How it decides", "Better fit when"],
          rows: [
            ["IQR fence", "Flags values below Q1 minus 1.5 times the IQR, or above Q3 plus 1.5 times the IQR", "A metric is skewed, so a few huge values would distort a fixed cutoff"],
            ["Percentile cut", "Flags the top and bottom 1% of values", "You want a predictable, fixed-size batch to review"],
          ],
          note: "Neither rule means a flagged trace failed. It means the trace is unusual on that metric and worth a look.",
        },
        {
          type: "code",
          lang: "python",
          title: "Flagging a metric's long tail",
          caption: "Applies both rules side by side so you can compare them before picking one for a review session.",
          code: `def flag_outliers(values, pct_cut=0.01):
    s = sorted(values)
    n = len(s)
    q1, q3 = s[n // 4], s[(3 * n) // 4]
    iqr = q3 - q1
    low, high = q1 - 1.5 * iqr, q3 + 1.5 * iqr

    k = max(1, int(n * pct_cut))
    pct_low_set, pct_high_set = set(s[:k]), set(s[n - k:])

    flags = []
    for v in values:
        flags.append({
            "value": v,
            "iqr_flag": v < low or v > high,
            "pct_flag": v in pct_low_set or v in pct_high_set,
        })
    return flags`,
        },
        {
          type: "quiz",
          q: "A histogram of session latency shows two distinct humps, one around two seconds and one around fifteen seconds, with almost nothing in between. What should you do first?",
          options: [
            "Report the average latency, since it summarizes the overall performance in one number",
            "Flag only the top one percent of sessions by latency and stop there",
            "Split the dataset at the two modes and read a batch of traces from each mode separately",
            "Assume the embedding model used elsewhere in your pipeline is miscalibrated and needs replacing",
          ],
          answer: 2,
          explain: "Two separated humps usually mean two different populations or failure modes mixed into one metric. The average would land between them and describe neither. A top-one-percent cut is the right tool for a long tail, not for two separated modes, and embeddings are unrelated to a plain latency histogram.",
        },
      ],
    },
    {
      id: "cluster-confirmation",
      title: "From a cluster to a confirmed failure mode",
      kicker: "The key idea",
      blocks: [
        {
          type: "problem",
          html: `<p>A cluster of traces that look similar might contain several unrelated failure modes that happen to produce similar-looking outputs. Promoting a cluster straight into your failure taxonomy without checking it tends to produce taxonomy entries that are really several different problems wearing one label.</p>`,
        },
        {
          type: "idea",
          html: `<p>Before you act on a pattern, confirm it with a lightweight protocol: read a sample of the cluster, write a criterion you can check in each trace, and measure how often that criterion actually holds.</p>`,
        },
        {
          type: "steps",
          title: "The confirmation protocol",
          items: [
            "Read 20 traces from the candidate cluster carefully.",
            "Write a testable criterion based on what you actually observed, for example that the agent treats a neighborhood name as if it were a city name.",
            "Check whether the criterion holds for 70% to 80% of the traces in the cluster.",
            "If it does, the pattern is real and can become a failure mode in your taxonomy.",
            "If it does not, the cluster is too mixed and needs to be split or reexamined, often by changing what you embedded.",
          ],
        },
        {
          type: "diagram",
          title: "Promote or split",
          caption: "A criterion that holds for 70 to 80 percent or more of a cluster is solid enough to promote. Below that, the cluster is mixing more than one problem.",
          svg: `<svg viewBox="0 0 600 170" role="img" aria-label="Flow from candidate cluster through reading and a criterion check to either promote or split">
<defs><marker id="ev11-arrow2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" style="fill: var(--dg-line)"/></marker></defs>
<rect x="15" y="55" width="120" height="50" rx="8" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="2"/>
<text x="75" y="76" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Candidate</text>
<text x="75" y="92" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">cluster</text>
<rect x="175" y="55" width="130" height="50" rx="8" style="fill: var(--dg-1-soft); stroke: var(--dg-1)" stroke-width="2"/>
<text x="240" y="76" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Read 20,</text>
<text x="240" y="92" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">write criterion</text>
<rect x="345" y="55" width="110" height="50" rx="8" style="fill: var(--dg-2-soft); stroke: var(--dg-2)" stroke-width="2"/>
<text x="400" y="76" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Check</text>
<text x="400" y="92" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">70 to 80%</text>
<rect x="495" y="15" width="95" height="40" rx="8" style="fill: var(--dg-ok-soft); stroke: var(--dg-ok)" stroke-width="2"/>
<text x="542" y="40" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Promote</text>
<rect x="495" y="110" width="95" height="40" rx="8" style="fill: var(--dg-bad-soft); stroke: var(--dg-bad)" stroke-width="2"/>
<text x="542" y="135" text-anchor="middle" font-size="12" font-weight="700" style="fill: var(--dg-ink)">Split</text>
<line x1="135" y1="80" x2="171" y2="80" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev11-arrow2)"/>
<line x1="305" y1="80" x2="341" y2="80" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev11-arrow2)"/>
<line x1="455" y1="68" x2="491" y2="40" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev11-arrow2)"/>
<line x1="455" y1="92" x2="491" y2="125" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev11-arrow2)"/>
</svg>`,
        },
        {
          type: "text",
          html: `<p>If you use an LLM to extract features for clustering, labeling the failure type of each trace, validate that extraction against a small manually labeled set first. If its accuracy falls below 90% on that set, treat the resulting clusters as unreliable and fall back to rule-based extraction or manual labeling for the features that matter most. A convincing-looking cluster built on a bad extraction is still a bad cluster; it just takes longer to notice.</p>`,
        },
        {
          type: "code",
          lang: "python",
          title: "Checking a criterion against a cluster",
          caption: "A small check that turns a reading session into a number, so you can decide promote or split instead of trusting your gut.",
          code: `def criterion_support(labeled_traces):
    # labeled_traces: list of (trace_id, criterion_holds: bool)
    total = len(labeled_traces)
    matches = sum(1 for _, holds in labeled_traces if holds)
    share = matches / total if total else 0.0
    decision = "promote" if 0.70 <= share else "split or re-examine"
    return {"matches": matches, "total": total, "share": share, "decision": decision}`,
        },
        {
          type: "quiz",
          q: "You read 20 traces from a cluster labeled \"location ambiguity\" and find that the agent actually confuses a neighborhood name for a city name in 9 of them. What should you conclude?",
          options: [
            "The cluster is too heterogeneous for this criterion, so split it or look for a different criterion before trusting it",
            "The pattern is confirmed, because most of the traces are at least related to location in some way",
            "Promote the cluster straight to the taxonomy, since location is clearly the dominant theme",
            "The embedding model must be broken and should be replaced before doing anything else",
          ],
          answer: 0,
          explain: "Nine out of twenty is 45%, well below the 70% to 80% band the chapter uses as a practical check. That means the criterion you wrote does not describe most of the cluster, so the cluster likely mixes several different problems under one label. Being loosely about location is not the same as matching a specific, checkable criterion.",
        },
      ],
    },
    {
      id: "semantic-search",
      title: "Semantic search to find more of a known failure",
      kicker: "In practice",
      blocks: [
        {
          type: "text",
          html: `<p>Error analysis often surfaces only one or two bad examples of a given failure. What you want is the full population: how common is this failure, and does it hit one user segment more than others? Semantic search, using the same embeddings introduced in Chapter 10, is the usual way to expand one bad example into a reviewable set.</p>
<p>Two query patterns cover most cases: seed the search with a problematic trace you already found and retrieve its nearest neighbors, or, when you have a description but no single clean example, embed a plain-language description of the pattern instead.</p>`,
        },
        {
          type: "callout",
          tone: "warning",
          html: `<p>Embedding similarity is not the same thing as the similarity you actually care about. Two traces can land close together because they share topic words, both mention tour scheduling, say, even when the failure you are hunting (a double booking) is a much narrower slice of that topic. If too many irrelevant traces show up, precision is low; if too many real failures are missing, recall is low. Check both against a small labeled set before trusting a search result as a count of anything.</p>`,
        },
        {
          type: "text",
          html: `<p>One fix for topic dominance is to stop embedding the raw trace and instead have an LLM agent extract a handful of application-specific features first, whether the agent booked a tour, mentioned a conflicting time, or hedged, then embed those features or a short summary instead of the full text. The agent can propose the features itself given a few examples of the failure mode. Feature embeddings get closer to the similarity you actually want, at the cost of the extra extraction step, which needs the same validation against labels described above.</p>`,
        },
        {
          type: "lab",
          id: "c11FailureSearch",
          caption: "Search with the known double-booked trace and then with a plain description, switch between raw-trace and booking-feature embeddings, and move the similarity cutoff to see precision and recall trade off against each other.",
        },
        {
          type: "quiz",
          q: "You seed a semantic search with a trace where the agent double-booked a tour. Most of the nearest neighbors turn out to be about scheduling in general, not double bookings specifically. What does this tell you, and what should you try?",
          options: [
            "Lower the similarity cutoff even further so more candidates are retrieved",
            "Trust the ranked list as an estimate of how often double booking happens in production",
            "Switch from a seed trace to a longer natural-language description written more formally",
            "Represent the traces with extracted booking-specific features, such as whether a tour was booked and whether its time conflicted, and search again",
          ],
          answer: 3,
          explain: "The raw trace embedding is picking up the shared topic (scheduling) rather than the narrower failure (a conflict). Feature embeddings built from the specific behavior you care about get closer to that notion of similarity. Loosening the cutoff only adds more topic-similar, failure-dissimilar traces, a ranked list is never a population estimate on its own, and rewording the description does not address why raw text embeds on topic rather than on outcome.",
        },
      ],
    },
    {
      id: "ai-assistants",
      title: "Using AI coding assistants without letting them analyze for you",
      kicker: "Common pitfalls",
      blocks: [
        {
          type: "text",
          html: `<p>Loading traces, plotting, clustering, and running semantic search is mostly code you would rather not hand-write. AI coding assistants such as Claude Code or Codex, pointed at a directory with your trace file and a short description of the application, can produce most of these views quickly. Early in EDA ask for many charts at once: a thumbs-down breakdown by session length, segment, agent version, time of day, and tool call count together. Read only the handful that look interesting. Most charts will be uninformative, and that is expected.</p>
<p>Once you are hunting a pattern, asking the assistant to search traces directly in its context window is a lightweight alternative to an embedding index. This only works while the traces fit the context: a few thousand short traces typically do, but past tens of thousands, or with longer traces, fall back to embedding search or a proper index.</p>`,
        },
        {
          type: "callout",
          tone: "mistake",
          html: `<p>Do not ask an AI coding assistant to explain why your traces are failing. It will produce a plausible explanation built from whatever examples it happened to see, and that explanation can be wrong in a way that is hard to catch because it sounds confident. Treat any causal claim as a hypothesis, never a conclusion. Verify it by changing one variable, the prompt, a tool, a parameter, and comparing the failure rate on a golden set before and after. If the rate does not drop, the explanation was wrong no matter how convincing it sounded. Keep assistants finding, summarizing, searching, and plotting; keep the analysis with you.</p>`,
        },
        {
          type: "callout",
          tone: "interview",
          html: `<p>A question like "how would you find out why users are complaining about a chatbot" is really asking whether you know EDA generates hypotheses rather than confirming them. A strong answer walks the funnel: check distributions and breakdowns for something unusual, cluster a specific part of the trace to see if it splits meaningfully, read a concentrated batch of traces from the slice that looks off, write a checkable criterion, and confirm it against roughly 70% to 80% of the candidates before calling it a failure mode. A weak answer jumps straight from a chart to a root cause, or treats an assistant's explanation as the finding rather than something to verify.</p>`,
        },
      ],
    },
    {
      id: "pitfalls",
      title: "Common pitfalls and putting it together",
      kicker: "Wrapping up",
      blocks: [
        {
          type: "text",
          html: `<p>The most common mistake is treating a cluster label as ground truth. Cluster boundaries are arbitrary and the label you give a group is a hypothesis until confirmed by reading traces; a cluster you call "tone mismatch" might really be about missing information once you read closely.</p>
<p>A related mistake is jumping to a conclusion without checking for confounders. If traces with more than five tool calls fail more often, the tool calls might not be the cause: complex queries require more tool calls and are also harder to answer for unrelated reasons. Stratify by likely confounders, query complexity, user segment, time of day, and check whether the pattern still holds inside each stratum.</p>
<p>A third pitfall is sampling bias in your own review habits. If you only look at traces from clusters, outliers, and search results, your mental model skews toward the unusual. Include a plain random sample in every session as a baseline for ordinary traffic.</p>`,
        },
        {
          type: "compare",
          title: "Three lenses on the same trace set",
          items: [
            { title: "Clustering", tone: "info", html: "<p>Groups traces by similarity under a chosen representation. Good for finding categories you did not know to look for. Says nothing until you read the groups.</p>" },
            { title: "Distributions and breakdowns", tone: "info", html: "<p>Shows shape and comparison: bimodal metrics, thumbs-down rates by segment, correlations between metrics. Good for spotting where to dig, not why.</p>" },
            { title: "Semantic search", tone: "info", html: "<p>Expands one confirmed failure into a reviewable population. Good once you already know what you are looking for; weak at discovering something new.</p>" },
          ],
        },
        {
          type: "text",
          html: `<p>None of these lenses replaces reading traces. Error analysis gives you a taxonomy from close reading. Data analysis adds the aggregate view to spot what close reading would miss, and clustering and semantic search to move between a single example and the population it belongs to. AI assistants accelerate the mechanics, but their outputs are hypotheses to check, never the analysis itself. Chapter 12 picks up from here: once you have a confirmed failure mode, what do you change to fix it, and at what cost.</p>`,
        },
      ],
    },
  ],
  takeaways: [
    "EDA generates hypotheses through plotting, grouping, and filtering; it does not confirm them. Expect to drop most of your first ideas after reading the traces behind them.",
    "A cluster is a place to look, not a failure mode. Changing what you embed, the query instead of the output, the output instead of the query, can surface a pattern a different representation hid.",
    "Confirm a cluster with a checkable criterion and look for it to hold in about 70% to 80% of the cluster before promoting it to your taxonomy; below that, split the cluster or try a different representation.",
    "If an LLM extracts features for clustering, validate its accuracy against a small manually labeled set, and fall back to rules or manual labeling if it falls below 90%.",
    "Semantic search expands one known failure into a reviewable population, but check its precision and recall against labels; embedding similarity often tracks topic, not the narrower failure you care about.",
    "AI coding assistants are excellent at loading, plotting, searching, and summarizing traces, but their causal explanations are hypotheses that need a controlled before-and-after check, not conclusions.",
    "Stratify for confounders before acting on a correlation, and include a random sample in every analysis session so targeted findings do not become your whole picture of the system.",
  ],
};
