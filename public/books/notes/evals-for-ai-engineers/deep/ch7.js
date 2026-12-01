// Deep dive: Chapter 7, Evaluating Retrieval-Augmented Generation. Format: DeepDive in public/shared/notes.d.ts; guide: "Writing a deep dive" in README.md.
window.DEEP = window.DEEP || {};
DEEP.ch7 = {
  hook: `<p>A real estate search assistant answers "What are the property taxes for 123 Main St?" with a confident, fluent paragraph, and the number in it is wrong. Suppose the retriever handed the model a chunk about a different address, and the generator wrote a smooth answer from the wrong evidence. A single end-to-end accuracy score would tell you the system failed, but not where: the retriever, the generator, or the gap between them.</p>
<p>This chapter gives you a way to find that "where." You will build a retrieval evaluation set when you do not have one, measure retrieval with metrics that each answer a different question, tune chunking instead of guessing at it, and check whether the generator is grounded in what it was given or quietly relying on what it already knew.</p>`,
  sections: [
    {
      id: "two-stage-retrieval",
      title: "Why RAG needs its own evaluation",
      kicker: "Start here",
      blocks: [
        {
          type: "problem",
          html: `<p>A retrieval-augmented generation (RAG) system answers questions by pulling relevant text from a document collection and feeding it to a language model. That retrieval stage can quietly sabotage everything after it: if the retriever never finds the document that holds the answer, no prompt tuning on the generation side will fix the output. For any wrong answer, you need to tell whether the fault lies in what was retrieved or in what the model did with it.</p>`,
        },
        {
          type: "idea",
          html: `<p>Evaluate retrieval and generation as two separate questions. Retrieval asks: did we find the right chunks? Generation asks: did the model use them correctly? Only once you can answer both separately can you tell which half of the pipeline to fix.</p>`,
        },
        {
          type: "text",
          html: `<p>A common production shape is two-stage retrieval. The first stage scans the whole document collection cheaply, using sparse keyword search such as BM25 over an inverted index, or dense embedding search over an approximate nearest neighbor index such as FAISS or HNSW. This stage aims for high recall, meaning it tries to make sure the right chunk is somewhere in its output, even if the output set is noisy. The second stage, reranking, takes that broad candidate set and reorders it more carefully. A reranker looks at the query and a candidate chunk together rather than comparing two separate embeddings, so it can catch nuances a first-pass embedding comparison misses. Because it is slower per item, it only runs on the small candidate set, not the whole collection. A cross-encoder model or an LLM prompted to reorder the candidates are both common ways to build a reranker.</p>
<p>Hybrid retrieval, which fuses keyword search and dense embeddings with reciprocal rank fusion, is common because it catches exact-term matches that embeddings miss and semantic matches that keywords miss. Late-interaction models such as ColBERT sit between independent embeddings and full reranking. Even with very long context windows, RAG stays useful because it gives attribution, keeps costs down and keeps the context focused.</p>
<p>Some systems let the model decide when to retrieve and what query to write, and reformulate if the first attempt comes back thin. That agentic pattern adds questions like whether the model retrieved at the right time, which Chapter 8 covers. This chapter uses the fixed two-stage pattern, because the core questions (right chunks found, used faithfully) are the same either way.</p>`,
        },
        {
          type: "diagram",
          title: "Two-stage retrieval: recall first, then precision",
          caption: "Stage 1 casts a wide net over the whole corpus so relevant chunks are not missed. Stage 2 reorders a small candidate set so the best chunks land near the top.",
          svg: `<svg viewBox="0 0 600 190" role="img" aria-label="A corpus feeds a broad first retrieval stage optimized for recall, then a reranking stage optimized for precision, producing the top chunks for generation">
<defs><marker id="ev7-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" style="fill: var(--dg-line)"/></marker></defs>
<rect x="10" y="40" width="110" height="60" rx="8" style="fill: var(--dg-panel); stroke: var(--dg-line)" stroke-width="2"/>
<text x="65" y="76" text-anchor="middle" font-size="13" font-weight="700" style="fill: var(--dg-ink)">Corpus</text>
<rect x="150" y="40" width="150" height="60" rx="8" style="fill: var(--dg-1-soft); stroke: var(--dg-1)" stroke-width="2"/>
<text x="225" y="63" text-anchor="middle" font-size="13" font-weight="700" style="fill: var(--dg-ink)">Stage 1</text>
<text x="225" y="81" text-anchor="middle" font-size="13" font-weight="700" style="fill: var(--dg-ink)">broad retrieval</text>
<rect x="330" y="40" width="130" height="60" rx="8" style="fill: var(--dg-2-soft); stroke: var(--dg-2)" stroke-width="2"/>
<text x="395" y="63" text-anchor="middle" font-size="13" font-weight="700" style="fill: var(--dg-ink)">Stage 2</text>
<text x="395" y="81" text-anchor="middle" font-size="13" font-weight="700" style="fill: var(--dg-ink)">rerank</text>
<rect x="490" y="40" width="100" height="60" rx="8" style="fill: var(--dg-ok-soft); stroke: var(--dg-ok)" stroke-width="2"/>
<text x="540" y="72" text-anchor="middle" font-size="13" font-weight="700" style="fill: var(--dg-ink)">Top</text>
<text x="540" y="88" text-anchor="middle" font-size="13" font-weight="700" style="fill: var(--dg-ink)">chunks</text>
<line x1="120" y1="70" x2="146" y2="70" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev7-arrow)"/>
<line x1="300" y1="70" x2="326" y2="70" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev7-arrow)"/>
<line x1="460" y1="70" x2="486" y2="70" stroke-width="2" style="stroke: var(--dg-line)" marker-end="url(#ev7-arrow)"/>
<text x="225" y="128" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">optimize for recall</text>
<text x="395" y="128" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">optimize for precision</text>
<text x="300" y="166" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">cheap search over the whole corpus, then a careful reorder of the shortlist</text>
</svg>`,
        },
        {
          type: "callout",
          tone: "warning",
          html: `<p>It is tempting to retrieve as much as possible "just in case." Context windows are finite, irrelevant text can crowd out relevant text, and providers charge per token. Aim for high recall within a manageable candidate set, not a dump of everything related.</p>`,
        },
      ],
    },
    {
      id: "building-retrieval-datasets",
      title: "Building a dataset to evaluate retrieval",
      kicker: "Building the eval set",
      blocks: [
        {
          type: "problem",
          html: `<p>To measure retrieval quality you need queries paired with the specific chunks that answer them. Writing that by hand, one realistic question mapped to one exact chunk at a time, gives the best supervision but is slow and expensive to produce in volume.</p>`,
        },
        {
          type: "idea",
          html: `<p>Generate the dataset synthetically. Split documents into the same chunks the retriever indexes, then ask an LLM to read one chunk and write a question that only that chunk's content answers. Because you built the question from the chunk, you know the correct answer by construction, with no manual labeling needed.</p>`,
        },
        {
          type: "text",
          html: `<p>For each chunk, the LLM extracts one specific, self-contained fact and writes a question answered only by that fact. The chunk, the fact, and the question together form a (question, answer, context) triple. This gets you a working dataset quickly, but a question generated from one chunk tends to reuse that chunk's own wording, which makes retrieval artificially easy.</p>
<p>To stress-test retrieval, you can generate harder, discriminative questions. Pick a target chunk that contains a clear fact-based answer. Find other chunks that are similar in topic or vocabulary but do not contain that answer. Then ask the LLM to write a question that only the target chunk answers, while deliberately borrowing terminology from the distractor chunks. Suppose a financial news corpus has one chunk reporting a 17% revenue drop in April 2020, the largest since 2008, and another on the same company's losses in the 2008 financial crisis. A question about the largest decline since the 2008 crisis is answered only by the first, but a keyword search may rank the second higher. Real users ask this way too, with vocabulary that overlaps several documents.</p>
<p>Synthetic questions can also be unrealistic or off-domain, so filter them before trusting the set. Rate a small sample by hand for realism on a numeric scale, then use those rated examples in a prompt that asks another LLM to score the rest, keeping only the ones judged realistic. This rating scale is for filtering, not for measuring system failures: binary pass or fail labels remain the better choice once you get to evaluating actual outputs.</p>`,
        },
        {
          type: "quiz",
          q: "You generate synthetic retrieval questions by extracting one fact per chunk and writing a question for it. Recall@5 comes out at 0.95. What is the most likely explanation?",
          options: [
            "The retriever is production-ready and no further testing is needed",
            "The questions reuse each chunk's own wording, so retrieval is easier than it would be for real user queries",
            "Recall@5 is the wrong metric and MRR should be used instead",
            "The corpus must be too small to produce a meaningful score",
          ],
          answer: 1,
          explain: "A question written from a single chunk, using that chunk's own vocabulary, is easy for keyword or embedding search to find again. A high score here does not rule out poor performance on real, messier queries. Swapping metrics would not fix the underlying issue with how the questions were generated.",
        },
      ],
    },
    {
      id: "retrieval-metrics",
      title: "Measuring retrieval quality",
      kicker: "The key idea",
      blocks: [
        {
          type: "idea",
          html: `<p>Once you have queries paired with the chunks that should answer them, score the retriever with ranking metrics. Different metrics answer different questions, and the right one depends on whether one chunk is enough, how many chunks matter, and whether relevance is a yes-or-no label or a graded score.</p>`,
        },
        {
          type: "text",
          html: `<p><strong>Precision@k</strong> is the fraction of the top k retrieved chunks that are actually relevant. <strong>Recall@k</strong> is the fraction of all relevant chunks for the query that appear somewhere in the top k. Both treat relevance as binary, so a graded score has to be binarized first (for example, treating a grade above 1 as relevant). For the first retrieval stage, recall usually matters more: a relevant chunk that never makes the candidate set cannot help the generator, while some extra irrelevant chunks are a smaller problem.</p>
<p><strong>Mean reciprocal rank (MRR)</strong> looks at how early the first relevant chunk shows up. For one query, the reciprocal rank is 1 divided by the rank of the first relevant chunk, or 0 if none appears in the top k; MRR averages that across queries. A simpler relative, <strong>hit rate@k</strong> (also called Success@k), is just the fraction of queries where at least one relevant chunk made the top k. MRR suits questions that need exactly one fact, because getting that fact near the top reduces noise for the generator. It is less useful for multi-hop questions, where the answer requires combining facts from two or more chunks; Recall@k or NDCG@k fits those better, since MRR only credits the first hit.</p>
<p><strong>NDCG@k</strong> (normalized discounted cumulative gain) is built for graded relevance, where some chunks are more useful than others rather than simply relevant or not. For each of the top k chunks, take its relevance grade and divide by a discount that grows with rank position, using a logarithm base 2: a chunk at rank 1 keeps its full grade, a chunk at rank 2 keeps about 63% of it, and a chunk further down keeps less and less. Summing those discounted grades gives DCG@k. To make scores comparable across queries with different numbers of relevant chunks, divide by the ideal DCG, the best possible score you would get by re-sorting the same chunks in the best order. A result of 1.0 means the ranking was already perfect.</p>`,
        },
        {
          type: "diagram",
          title: "The rank discount behind NDCG",
          caption: "Each bar is how much of a chunk's relevance grade survives the 1 / log2(rank + 1) discount. The book states the rank 2 and rank 9 figures directly; the rank 4 figure is computed here from 1 / log2(5).",
          svg: `<svg viewBox="0 0 520 220" role="img" aria-label="A bar chart showing that a chunk keeps 100 percent of its relevance score at rank 1, about 63 percent at rank 2, about 43 percent at rank 4, and about 30 percent at rank 9">
<line x1="30" y1="180" x2="490" y2="180" stroke-width="1.5" style="stroke: var(--dg-line)"/>
<rect x="45" y="30" width="70" height="150" rx="4" style="fill: var(--dg-1-soft); stroke: var(--dg-1)" stroke-width="2"/>
<rect x="165" y="86" width="70" height="94" rx="4" style="fill: var(--dg-1-soft); stroke: var(--dg-1)" stroke-width="2"/>
<rect x="285" y="116" width="70" height="64" rx="4" style="fill: var(--dg-1-soft); stroke: var(--dg-1)" stroke-width="2"/>
<rect x="405" y="135" width="70" height="45" rx="4" style="fill: var(--dg-1-soft); stroke: var(--dg-1)" stroke-width="2"/>
<text x="80" y="22" text-anchor="middle" font-size="13" font-weight="700" style="fill: var(--dg-ink)">100%</text>
<text x="200" y="78" text-anchor="middle" font-size="13" font-weight="700" style="fill: var(--dg-ink)">63%</text>
<text x="320" y="108" text-anchor="middle" font-size="13" font-weight="700" style="fill: var(--dg-ink)">43%</text>
<text x="440" y="127" text-anchor="middle" font-size="13" font-weight="700" style="fill: var(--dg-ink)">30%</text>
<text x="80" y="200" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">rank 1</text>
<text x="200" y="200" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">rank 2</text>
<text x="320" y="200" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">rank 4</text>
<text x="440" y="200" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">rank 9</text>
</svg>`,
        },
        {
          type: "realworld",
          items: [
            {
              org: "N. F. Liu et al., 2024",
              title: "Lost in the middle",
              html: `<p>This study hid the answer among 20 retrieved documents and measured accuracy by the answer's position. The curve was U-shaped: accuracy was highest at position 1 or 20 and dropped by more than 30 percentage points at position 10. Where a chunk lands matters as well as whether it is retrieved, which is why MRR and NDCG, both of which reward early placement, stay useful even when several chunks are relevant.</p>`,
            },
          ],
        },
        {
          type: "lab",
          id: "c07RankMetrics",
          caption: "Use the arrow buttons to move the grade 3 report to rank 1 and watch MRR and NDCG@5 rise while Recall@5 stays put. Then lower k to 3 and see recall fall, because a relevant chunk now sits outside the cutoff.",
        },
        {
          type: "code",
          lang: "python",
          caption: "A compact scorer that takes one ranked list and a dict of relevance grades, and returns recall and NDCG together.",
          code: `import math

def score_ranking(ranked_ids, grades, k, relevant_grade=2):
    top = ranked_ids[:k]
    total_relevant = sum(1 for g in grades.values() if g >= relevant_grade)
    hits = sum(1 for doc in top if grades.get(doc, 0) >= relevant_grade)
    recall = hits / total_relevant if total_relevant else None

    def discounted(order):
        return sum(grades.get(doc, 0) / math.log2(i + 2) for i, doc in enumerate(order))

    dcg = discounted(top)
    ideal_order = sorted(top, key=lambda d: grades.get(d, 0), reverse=True)
    idcg = discounted(ideal_order)
    ndcg = dcg / idcg if idcg else None
    return {"recall": recall, "ndcg": ndcg, "hits_in_top_k": hits}`,
        },
        {
          type: "quiz",
          q: "A support search tool only ever needs one fact to answer each query, and users scan just the first result. Which metric best tracks whether the tool is improving?",
          options: [
            "Recall@10, since it checks whether the fact is anywhere in a wide candidate set",
            "Precision@10, since it checks how much noise surrounds the fact",
            "Hit rate@10, since it checks that at least one relevant chunk is somewhere in the top ten",
            "MRR, since it rewards the fact appearing as early as possible, ideally first",
          ],
          answer: 3,
          explain: "When one fact is enough and only the top result gets read, what matters is how early that fact appears, which is exactly what reciprocal rank measures. Recall@10 and hit rate@10 would both look fine with the fact buried at position 9, where the user would never see it.",
        },
      ],
    },
    {
      id: "chunking-strategies",
      title: "Chunking is a parameter to tune",
      kicker: "In practice",
      blocks: [
        {
          type: "problem",
          html: `<p>Before a retriever can search anything, documents have to be split into chunks, the units it indexes and returns. Chunks that are too small can split one idea across two pieces, so the retriever only finds half of it. Chunks that are too large dilute a relevant passage with surrounding noise and waste tokens in the generator's context window.</p>`,
        },
        {
          type: "idea",
          html: `<p>Do not guess a chunk size and move on. Treat chunk size and overlap as parameters you sweep and measure, the same way you would tune any other setting that affects quality.</p>`,
        },
        {
          type: "text",
          html: `<p>The simplest approach, fixed-size chunking, splits each document into consecutive segments of a set token count, say 256 tokens. Adding overlap between consecutive chunks, where the tail of one chunk repeats at the head of the next, reduces the chance that an idea near a boundary gets cut in half and missed entirely. With 256-token chunks and 128 tokens of overlap, chunk one covers tokens 1 through 256, and chunk two starts at token 129 and covers through 384.</p>
<p>A grid search tries several chunk sizes and overlaps, reindexes the corpus for each combination, and measures retrieval metrics on the same evaluation set. The table after the next diagram is a hypothetical illustration of what a grid search can turn up.</p>`,
        },
        {
          type: "diagram",
          title: "Fixed-size chunking with overlap",
          caption: "With 256-token chunks and 128 tokens of overlap, content near the token-256/129 boundary appears in both chunks, so the retriever gets a second chance to find it.",
          svg: `<svg viewBox="0 0 560 170" role="img" aria-label="Chunk 1 spans tokens 1 to 256 and chunk 2 spans tokens 129 to 384, overlapping between tokens 129 and 256">
<rect x="190" y="30" width="160" height="110" rx="6" style="fill: var(--dg-ok-soft); stroke: none"/>
<rect x="30" y="40" width="320" height="40" rx="6" style="fill: var(--dg-1-soft); stroke: var(--dg-1)" stroke-width="2"/>
<text x="190" y="65" text-anchor="middle" font-size="13" font-weight="700" style="fill: var(--dg-ink)">Chunk 1: tokens 1-256</text>
<rect x="190" y="100" width="320" height="40" rx="6" style="fill: var(--dg-2-soft); stroke: var(--dg-2)" stroke-width="2"/>
<text x="350" y="125" text-anchor="middle" font-size="13" font-weight="700" style="fill: var(--dg-ink)">Chunk 2: tokens 129-384</text>
<text x="270" y="157" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">overlap: tokens 129-256 appear in both chunks</text>
</svg>`,
        },
        {
          type: "table",
          title: "A hypothetical chunking grid search",
          headers: ["Chunk size", "Overlap", "Recall@5", "NDCG@5"],
          rows: [
            ["128 tokens", "0", "0.82", "0.69"],
            ["128 tokens", "64", "0.88", "0.75"],
            ["256 tokens", "0", "0.86", "0.74"],
            ["256 tokens", "128", "0.89", "0.77"],
            ["512 tokens", "0", "0.80", "0.72"],
            ["512 tokens", "256", "0.83", "0.74"],
          ],
          note: "Illustrative numbers from the book. The 256-token, 128-overlap row wins on both metrics. Overlap helps at every chunk size, and 512-token chunks do worse than 256-token chunks even with overlap, likely because the larger chunks carry more irrelevant text alongside the useful passage.",
        },
        {
          type: "text",
          html: `<p>Fixed-size chunking is not the only option. Structural chunking splits at natural boundaries, such as section headings or paragraph breaks, so a report with a "Market Trends" section and a "Pricing" section becomes two chunks regardless of token count, each holding one coherent topic. Contextual augmentation prepends useful context, such as a document's title and section heading, to a chunk before it is embedded, which helps when a chunk on its own (a bare table, for instance) would otherwise mean little to a retriever.</p>`,
        },
      ],
    },
    {
      id: "generation-quality",
      title: "Evaluating what the generator does with the context",
      kicker: "Generation side",
      blocks: [
        {
          type: "problem",
          html: `<p>Suppose retrieval is working well: the right chunks reliably reach the generator. The pipeline can still produce a wrong answer, because retrieving good evidence does not guarantee the model actually uses it correctly.</p>`,
        },
        {
          type: "idea",
          html: `<p>Score generation along two separate dimensions: faithfulness, whether the answer is grounded in the retrieved context, and relevance, whether the answer addresses what the user actually asked.</p>`,
        },
        {
          type: "text",
          html: `<p>Faithfulness failures take three forms. A <strong>hallucination</strong> is information in the answer that is not in the retrieved documents at all. An <strong>omission</strong> is relevant information in the retrieved documents that the answer ignores. A <strong>misinterpretation</strong> is information from the documents that the answer distorts or represents inaccurately, such as reporting a 1,500 square foot property as over 2,000 square feet. An LLM-as-judge works well here: give it the retrieved context and the generated answer, and ask it to check whether every claim in the answer is actually supported by that context.</p>
<p>Relevance is a different question. An answer can be completely faithful to the context and still miss the point: if the user asks about HOA fees and the retrieved context happens to contain both HOA fees and tax information, an answer that discusses taxes instead is faithful to what it says but not relevant to what was asked. Simple programmatic checks, like confirming the answer mentions the entity the user named, can sometimes catch this; open-ended queries usually need an LLM judge instead.</p>
<p>A useful debugging technique, not a metric you run at scale, is context swapping. Replace the retrieved documents with unrelated ones from a different topic and rerun the same query. If the answer barely changes, the model is ignoring the retrieved context and answering from its own pretrained knowledge instead, which is risky because it will hallucinate the moment it meets a question it does not already know the answer to. If a context-swap test uncovers this, the fix is usually in the prompt: adding an instruction like "base your answer only on the provided documents" or "say so if the documents do not contain the answer" often resolves it.</p>`,
        },
        {
          type: "lab",
          id: "c07RagMatrix",
          caption: "Pick the 'weak retriever' preset: the bars show fixing retrieval lifts accuracy to about 90%, while fixing generation reaches only about 60%. Then pick 'ignores context' and watch the two bars swap.",
        },
        {
          type: "callout",
          tone: "interview",
          html: `<p>A strong answer to "how would you evaluate a RAG system?" names both halves: retrieval with Recall@k or hit rate for coverage and NDCG@k or MRR for ordering, generation with faithfulness and relevance. Then it crosses the two labels per query. Retrieval right and answer wrong points at the generator or the prompt. Retrieval wrong points at the index or the chunking. Saying that one end-to-end number cannot make this distinction is what makes the answer complete.</p>`,
        },
        {
          type: "quiz",
          q: "You run a context swap on a query that the pipeline answers correctly: you replace the retrieved chunks with unrelated ones, and the answer stays almost the same and still happens to be right. What does this tell you?",
          options: [
            "The model likely answered from its own parametric knowledge rather than from the retrieved context, so it is at risk of hallucinating on questions it does not already know",
            "Retrieval is working correctly for this query",
            "The generator is faithfully summarizing whatever context it receives",
            "The evaluation dataset has a labeling error",
          ],
          answer: 0,
          explain: "An answer that does not change when the context is swapped for something unrelated means the model is not actually grounding its response in what was retrieved. It happened to already know the right answer this time. On a question outside its own knowledge, the same pattern would produce a confident, fluent, and wrong answer.",
        },
      ],
    },
    {
      id: "pitfalls-and-workflow",
      title: "Common pitfalls and putting it together",
      kicker: "Common pitfalls",
      blocks: [
        {
          type: "callout",
          tone: "mistake",
          html: `<p>Synthetic QA pairs often reuse the exact vocabulary of their source chunk, which makes retrieval look artificially easy. If Recall@k looks great on synthetic data but real users still get bad answers, that gap is the warning sign, not a contradiction. Supplement the synthetic set with 20 to 30 real user queries from logs before drawing any conclusion about whether the retriever is actually ready.</p>`,
        },
        {
          type: "list",
          title: "Other pitfalls that recur",
          items: [
            "Relying only on an end-to-end score, which cannot tell you whether retrieval or generation caused a failure.",
            "Assuming the synthetic gold chunk is the only, or the best, target for a question.",
            "Treating chunk size and overlap as fixed, when a grid search can move Recall@k by several points on its own.",
            "Scoring generation on fluency or overlap with a reference answer instead of checking whether it is actually grounded in the retrieved evidence.",
            "Not separating retrieval correctness from answer correctness, which hides whether a right answer was earned or just lucky.",
          ],
        },
        {
          type: "text",
          html: `<p>The workflow in short: build queries with labeled gold chunks, measure coverage with hit rate@k or Recall@k and ordering with MRR or NDCG@k, score generation separately for faithfulness and relevance, and for each failure check whether the right chunks arrived before blaming the generator. Pick the metric to fit the question: MRR for a single fact, Recall@k or NDCG@k when several chunks must be combined. Treat chunking, overlap and structural boundaries as variables to sweep.</p>`,
        },
        {
          type: "quiz",
          q: "End-to-end accuracy is 70%. You check the failing cases and find that for most of them, the correct chunk was in the top k but the answer was still wrong. Where should you focus first?",
          options: [
            "Rebuild the embedding index with a different model",
            "Investigate the generator: check faithfulness, review the prompt, and consider whether the relevant chunk is getting lost among other context",
            "Reduce the chunk size and rerun the grid search",
            "Lower k so fewer chunks reach the generator",
          ],
          answer: 1,
          explain: "If the right chunk is already reaching the generator in most of the failing cases, the retrieval side is doing its job for those queries. Reindexing the embeddings or resweeping chunking would not fix an answer that already had the right evidence. The next step is to look at how the generator is using that evidence: is it faithful, is the prompt clear, and is the useful chunk buried where the model pays less attention to it.",
        },
      ],
    },
  ],
  takeaways: [
    "Evaluate retrieval and generation separately, because a single end-to-end score cannot tell you which one caused a failure.",
    "Recall@k matters most for the first retrieval stage: a missing relevant chunk cannot be recovered by the generator.",
    "MRR suits single-fact questions; Recall@k or NDCG@k suits multi-hop questions and graded relevance.",
    "Chunk size and overlap are tunable: in the book's illustrative sweep, 256 tokens with 128 overlap wins, overlap helps at every size, and 512-token chunks underperform 256-token ones.",
    "Faithfulness failures are hallucination, omission, and misinterpretation; relevance is a separate question from faithfulness.",
    "Context swapping is a debugging tool, not a scaled metric, for checking whether a model is actually grounded in retrieved context.",
    "Synthetic retrieval datasets tend to overstate quality because questions echo their source chunk's wording; validate with real queries.",
  ],
  furtherReading: [
    { title: "Reciprocal Rank Fusion Outperforms Condorcet and Individual Rank Learning Methods (Cormack, Clarke, and Büttcher, 2009)", url: "https://dl.acm.org/doi/10.1145/1571941.1572114", note: "The hybrid-search fusion method the chapter cites for combining keyword and dense retrieval rankings." },
    { title: "ColBERT: Efficient and Effective Passage Search via Contextualized Late Interaction over BERT (Khattab and Zaharia, 2020)", url: "https://arxiv.org/abs/2004.12832", note: "The late-interaction retrieval model the chapter names as a middle ground between embeddings and full reranking." },
    { title: "Lost in the Middle: How Language Models Use Long Contexts (N. F. Liu et al., 2024)", note: "The source of the U-shaped position-accuracy curve the chapter uses to motivate MRR and NDCG." },
  ],
};
