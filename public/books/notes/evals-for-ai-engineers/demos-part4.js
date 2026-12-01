// Evals for AI Engineers - interactive labs, part 4 (chapters 7-8). Depends on labkit.js.
(function () {
  "use strict";
  const K = window.LabKit;
  const { esc, clamp, sum, round, seg, wireSegs, rng, wireRanges, ctl, stat, note, hbars, svgWrap, pct, mulberry32 } = K;
  const D = window.DEMOS;
  const qk = (el, k) => el.querySelector(`[data-k="${k}"]`);
  const btn = (act, label, i) => `<button class="lab-btn ghost" style="padding:1px 7px;font-size:11px" data-act="${act}"${i != null ? ` data-i="${i}"` : ``}>${label}</button>`;
  const onAct = (el, fn) => el.addEventListener("click", e => {
    const b = e.target.closest("[data-act]");
    if (b && el.contains(b)) fn(b.dataset.act, b);
  });

  // =====================================================================
  // Ch7 - Ranking metrics on a list the reader can re-rank
  // =====================================================================
  const CHUNKS = [
    { t: `Luxury condo market report, Q3`, g: 3 },
    { t: `City economic overview`, g: 1 },
    { t: `Downtown restaurant guide`, g: 0 },
    { t: `Condo price trends by district`, g: 2 },
    { t: `HOA fee schedule, 123 Main St`, g: 0 },
    { t: `Commentary on mortgage rates`, g: 1 },
    { t: `Downtown rental listings`, g: 0 },
    { t: `Condo association meeting minutes`, g: 2 }
  ];
  const RETRIEVED = [1, 0, 2, 3, 4, 5, 6, 7];
  const G = i => CHUNKS[i].g;
  const isRel = i => G(i) > 1;

  function rankMetrics(order, k) {
    const top = order.slice(0, k);
    const totalRel = CHUNKS.filter(c => c.g > 1).length;
    const hits = top.filter(isRel).length;
    let mrr = 0;
    for (let i = 0; i < top.length; i++) if (isRel(top[i])) { mrr = 1 / (i + 1); break; }
    const dcg = sum(top.map((i, p) => G(i) / Math.log2(p + 2)));
    const idcg = sum(top.map(i => G(i)).sort((a, b) => b - a).map((g, p) => g / Math.log2(p + 2)));
    return {
      top, totalRel, hits,
      prec: hits / Math.max(1, top.length),
      rec: totalRel ? hits / totalRel : 0,
      mrr,
      hit: hits > 0 ? 1 : 0,
      dcg, idcg,
      ndcg: idcg > 0 ? dcg / idcg : 0
    };
  }

  D.c07RankMetrics = {
    title: `Precision@k, Recall@k, MRR and NDCG@k on one ranked list`,
    blurb: `Query: <em>"Summarize recent market trends for luxury condos downtown."</em> Eight retrieved chunks, each with a graded relevance from 0 (irrelevant) to 3 (highly relevant). Move a chunk up or down, change k, and watch the four metrics move. A chunk counts as relevant when its grade is above 1, which is how the book binarizes graded labels.`,
    mount(el) {
      const st = { k: 5 };
      let order = RETRIEVED.slice();
      el.innerHTML = `
        <div class="ctl-row">${ctl(`k`, rng(`k`, 1, 8, 1, st.k))}${ctl(`start from`, seg(`preset`, [[`retrieved`, `as retrieved`], [`ideal`, `ideal order`], [`worst`, `worst order`]], `retrieved`))}</div>
        <div class="stat-row" data-k="stats"></div>
        <div class="lab-grid">
          <div class="lab-panel"><h4>Ranked list (top k highlighted)</h4><div data-k="list"></div></div>
          <div class="lab-panel"><h4>Where the value comes from</h4><div data-k="side"></div></div>
        </div>
        <div data-k="note"></div>`;
      const draw = () => {
        const k = Math.round(st.k);
        const m = rankMetrics(order, k);
        qk(el, `stats`).innerHTML =
          stat(`Precision@${k}`, round(m.prec, 2)) +
          stat(`Recall@${k}`, round(m.rec, 2), m.rec === 1 ? `good` : m.rec === 0 ? `bad` : ``) +
          stat(`MRR@${k}`, round(m.mrr, 2)) +
          stat(`hit@${k}`, m.hit ? `yes` : `no`, m.hit ? `good` : `bad`) +
          stat(`NDCG@${k}`, round(m.ndcg, 2), m.ndcg > 0.999 ? `good` : ``);
        qk(el, `list`).innerHTML = `<table class="mini-table">` + order.map((d, p) => {
          const inTop = p < k;
          const contrib = inTop ? G(d) / Math.log2(p + 2) : 0;
          const chip = G(d) > 1 ? `<span class="chip ok">rel ${G(d)}</span>` : `<span class="chip muted">grade ${G(d)}</span>`;
          const pos = p + 1;
          const rowCls = (inTop && isRel(d) ? ` new` : ``) + (inTop ? `` : ` dim`);
          return `<tr class="${rowCls}">
            <td class="num">${pos}</td>
            <td style="white-space:normal;font-size:11.5px">${esc(CHUNKS[d].t)} ${chip}</td>
            <td class="num">${contrib ? round(contrib, 2) : `-`}</td>
            <td style="text-align:right">${btn(`up`, `↑`, p)}${btn(`dn`, `↓`, p)}</td>
          </tr>`;
        }).join(``) + `</table><div class="cs-note">The number column is this chunk's contribution to DCG: relevance divided by log2(rank + 1).</div>`;

        const maxG = Math.max(...order.slice(0, k).map(G), 0);
        qk(el, `side`).innerHTML = hbars([
          { label: `prec@${k}`, value: m.prec, text: pct(m.prec), cls: `alt` },
          { label: `recall@${k}`, value: m.rec, text: pct(m.rec), cls: `good` },
          { label: `MRR@${k}`, value: m.mrr, text: round(m.mrr, 2), cls: `warn` },
          { label: `NDCG@${k}`, value: m.ndcg, text: round(m.ndcg, 2) }
        ], 1) + `<div class="cs-note">DCG ${round(m.dcg, 2)} of a possible IDCG ${round(m.idcg, 2)}. IDCG re-sorts these same ${k} chunks, best grade first.</div>` +
          `<div class="cs-note">Best grade in the top ${k}: ${maxG}. There are ${m.totalRel} relevant chunks in total, and ${m.hits} of them are in the top ${k}.</div>`;

        let msg;
        if (m.hits === 0) msg = `No relevant chunk reached the top ${k}, so MRR is 0 and recall is 0. This is the case the generator cannot recover from: nothing in the context answers the question.`;
        else if (m.rec < 1) msg = `Coverage is the limit: ${m.totalRel - m.hits} relevant chunk(s) are still outside the top ${k}. Recall@${k} is below 1, so the first retrieval stage is losing information, and reordering alone cannot fix it. Raise k to see how much a wider candidate set recovers.`;
        else if (m.ndcg < 1) msg = `Everything relevant is inside the top ${k}, so recall is 1, but the order is not ideal. NDCG@${k} and MRR still see the difference, which is why the book uses them for the reranking stage. Move the grade 3 report to rank 1 and watch both rise.`;
        else msg = `Perfect on every metric: all relevant chunks retrieved, the best one first. Recall says the first stage did its job, and NDCG says the reranker did not spoil it.`;
        qk(el, `note`).innerHTML = note(msg, m.hits === 0 ? `bad` : m.rec < 1 ? `warn` : `good`) +
          note(`The discount is the point of NDCG: rank 2 keeps about 63% of a chunk's grade, rank 4 about 43%, rank 9 about 30%. This echoes the lost in the middle result, where accuracy dropped by more than 30 percentage points when the answer sat in the middle of 20 documents.`);
      };

      onAct(el, (a, b) => {
        const i = +b.dataset.i;
        if (a === `up` && i > 0) { const x = order[i - 1]; order[i - 1] = order[i]; order[i] = x; }
        if (a === `dn` && i < order.length - 1) { const x = order[i + 1]; order[i + 1] = order[i]; order[i] = x; }
        draw();
      });
      wireRanges(el, st, { k: v => `top ${v}` }, draw);
      wireSegs(el, st, k => {
        if (k !== `preset`) return;
        if (st.preset === `ideal`) order = CHUNKS.map((c, i) => i).sort((a, b) => G(b) - G(a));
        else if (st.preset === `worst`) order = CHUNKS.map((c, i) => i).sort((a, b) => G(a) - G(b));
        else order = RETRIEVED.slice();
        draw();
      });
      draw();
    }
  };

  // =====================================================================
  // Ch7 - Retrieval right/wrong against generation right/wrong
  // =====================================================================
  D.c07RagMatrix = {
    title: `Was it retrieval or generation? Cross the two labels`,
    blurb: `Thirty toy queries, each labelled twice: did the gold chunk reach the top k, and was the answer right? Retrieval quality and generation quality are separate knobs, and so is the luck of answering from the model's own knowledge after a retrieval miss. The two-by-two shows which half of the pipeline to fix.`,
    mount(el) {
      const N = 30;
      const st = { rec: 0.8, faith: 0.85, luck: 0.1 };
      el.innerHTML = `
        <div class="ctl-row">${ctl(`preset`, seg(`preset`, [[`healthy`, `healthy`], [`retrieval`, `weak retriever`], [`generation`, `ignores context`], [`custom`, `custom`]], `healthy`))}</div>
        <div class="ctl-row">${ctl(`Recall@k`, rng(`rec`, 0.1, 1, 0.01, st.rec))}${ctl(`faithful when retrieved`, rng(`faith`, 0.2, 1, 0.01, st.faith))}${ctl(`right by luck when missed`, rng(`luck`, 0, 0.6, 0.01, st.luck))}</div>
        <div class="stat-row" data-k="stats"></div>
        <div class="lab-grid">
          <div class="lab-panel"><h4>The two-by-two</h4><div data-k="grid"></div></div>
          <div class="lab-panel"><h4>Where the failures are</h4><div data-k="side"></div></div>
        </div>
        <div data-k="note"></div>`;
      const fmt = { rec: v => pct(v), faith: v => pct(v), luck: v => pct(v) };
      const sync = () => {
        [`rec`, `faith`, `luck`].forEach(k => {
          const inp = el.querySelector(`input[data-rng="${k}"]`);
          if (inp) inp.value = String(st[k]);
          const out = el.querySelector(`[data-rv="${k}"]`);
          if (out) out.textContent = fmt[k](st[k]);
        });
      };
      const draw = () => {
        const rr = Math.round(N * st.rec);
        const gg = Math.round(rr * st.faith);
        const rw = rr - gg;
        const wr = Math.round((N - rr) * st.luck);
        const ww = N - rr - wr;
        const fails = rw + ww;
        const acc = (gg + wr) / N;
        const cell = (n, label, cls) => `<td class="${cls}" style="text-align:center;white-space:normal;padding:10px 8px"><div style="font-size:20px;font-weight:700;color:var(--${cls === `okc` ? `good` : cls === `badc` ? `bad` : `warn`})">${n}</div><div class="cs-note" style="margin:0">${label}</div></td>`;
        qk(el, `grid`).innerHTML = `<table class="mini-table" style="table-layout:fixed">
          <tr><th></th><th style="text-align:center">answer right</th><th style="text-align:center">answer wrong</th></tr>
          <tr><th style="white-space:normal">retrieval right</th>${cell(gg, `grounded, correct`, `okc`)}${cell(rw, `ignored or misread`, `badc`)}</tr>
          <tr><th style="white-space:normal">retrieval wrong</th>${cell(wr, `right by luck`, `warnc`)}${cell(ww, `no chance`, `badc`)}</tr>
        </table><div class="cs-note">Rows: did the gold chunk reach the top k. Columns: was the answer right. Counts sum to ${N}.</div>`;
        qk(el, `stats`).innerHTML =
          stat(`end-to-end accuracy`, pct(acc, 1), acc > 0.9 ? `good` : acc < 0.6 ? `bad` : `warn`) +
          stat(`retrieval failures`, rr === N ? `0` : `${N - rr}`) +
          stat(`answers wrong despite retrieval`, rw, rw ? `bad` : `good`) +
          stat(`answered from memory`, wr) +
          stat(`wrong answers`, fails);
        const share = fails ? ww / fails : 0;
        const afterGen = (rr + wr) / N;      // every query that retrieved a gold chunk is now answered correctly
        const afterRet = st.faith;           // every query retrieves, and this share is answered correctly
        qk(el, `side`).innerHTML = hbars([
          { label: `fix generation`, value: afterGen, text: pct(afterGen, 1), cls: `good` },
          { label: `fix retrieval`, value: afterRet, text: pct(afterRet, 1), cls: `alt` }
        ], 1) + `<div class="cs-note">Accuracy if you repaired only that half. Fixing generation keeps the ${wr} lucky miss${wr === 1 ? `` : `es`} and turns every other retrieval hit into a correct answer. Fixing retrieval makes every query a hit, so accuracy becomes the faithfulness rate.</div>`;
        let msg;
        if (rr === N) msg = `Every query retrieved its gold chunk, so all remaining failures are generation: the context was there and the answer still went wrong. Work on the prompt and a faithfulness judge, not on the index.`;
        else if (rw === 0 && wr === 0) msg = `The two halves are cleanly separated: every retrieval hit produced a correct answer and every miss produced a wrong one. ${pct(share)} of the failures start in retrieval, so fix chunking, the query or the index first.`;
        else if (wr > 0) msg = `${wr} wrong-retrieval queries were still answered correctly, which is the case worth a context swap: replace the retrieved documents with unrelated ones and see whether those answers survive. If they do, the model is using parametric knowledge, and it will hallucinate once it meets a question it does not already know.`;
        else msg = `${rw} queries had the right chunk and still produced a wrong answer, so generation is the bottleneck for that cell. Read a few of those traces: the usual causes are irrelevant text crowding the context, the key chunk sitting in the middle of a long prompt, or an instruction that lets the model stray.`;
        qk(el, `note`).innerHTML = note(msg, rw > ww ? `warn` : `good`) +
          note(`The narrative is synthetic and toy-sized; the labelling scheme is the book's. Its test is the same one used here: judge retrieval and generation separately, then cross the labels, because a single correctness score cannot say which stage to fix.`);
      };
      wireSegs(el, st, k => {
        if (k !== `preset`) return;
        if (st.preset === `healthy`) { st.rec = 0.9; st.faith = 0.92; st.luck = 0.05; }
        else if (st.preset === `retrieval`) { st.rec = 0.55; st.faith = 0.9; st.luck = 0.1; }
        else if (st.preset === `generation`) { st.rec = 0.9; st.faith = 0.6; st.luck = 0.35; }
        sync();
        draw();
      });
      wireRanges(el, st, fmt, draw);
      draw();
    }
  };

  // =====================================================================
  // Ch8 - Four stages of a tool call, one failure injected at a time
  // =====================================================================
  const STAGE_NAMES = { select: `Tool selection`, args: `Argument generation`, exec: `Tool execution`, output: `Output handling` };

  function toolTrace(fail, validate) {
    const S = [];
    const push = (stage, ok, who, text, fix) => S.push({ stage, ok, who, text, fix });
    if (fail === `select`) {
      push(`select`, false, `LLM`, `User: "Are there showings available this weekend?" The model calls query_listings(city="Berkeley", bedrooms=3). The right tool was check_calendar.`, `Rewrite the tool names and descriptions so a calendar lookup cannot look like a property search.`);
    } else {
      push(`select`, true, `LLM`, `User: "Find 3-bedroom houses under $600k and email the top two to my client." The model calls query_listings(bedrooms=3, price_max=600000), the right tool for the first half of the task.`, ``);
    }
    if (fail === `args`) {
      push(`args`, false, `LLM`, `Arguments: {"bedrooms": 3, "price_max": "700k"}. The schema wants an integer number of dollars, not a string with a suffix.`, `Add a schema validator in front of every call, and check values, not only types.`);
    } else {
      push(`args`, true, `LLM`, `Arguments: {"bedrooms": 3, "price_max": 600000}. Types match the schema and the values match what the user asked for.`, ``);
    }
    if (fail === `exec`) {
      push(`exec`, false, `tool`, `The call runs cleanly and returns an empty list: the index has no 3-bedroom listings under $600k in that city today. Nothing throws, so the empty result looks like a fact about the market.`, `Log every tool response, including empty ones, and add tests with data that should return rows.`);
    } else {
      push(`exec`, true, `tool`, `Two listings come back, one with the agent note "structural issues reported".`, ``);
    }
    if (fail === `output`) {
      push(`output`, false, `LLM`, `The model reports the first listing as "over 2,000 sq ft" (the tool said 1,500) and drops the structural-issues note before drafting the email.`, `Judge the reply against the tool output for semantic consistency, and review write-tool traces by hand.`);
    } else {
      push(`output`, true, `LLM`, `The reply quotes 1,500 sq ft and repeats the structural-issues note before drafting the email for the top two matches.`, ``);
    }
    if (validate) {
      if (fail === `args`) push(`validate`, true, `validator`, `Rejected before execution: "700k" is not an integer. No tool ran, nothing was written, and the trace names the stage.`, ``);
      else if (fail === `exec` || fail === `output`) push(`validate`, false, `validator`, `Schema checks passed. They cannot see that the result is empty or that the reply misquotes it, so this failure reaches the user.`, ``);
      else push(`validate`, true, `validator`, `The call is valid, so the validator says nothing. Validation only guards Stage 2.`, ``);
    }
    return S;
  }

  D.c08ToolStages = {
    title: `Inject a failure into one of the four stages`,
    blurb: `Task: <em>"Find 3-bedroom houses under $600k and email the top two to my client."</em> Tools: <span class="mono">query_listings</span>, <span class="mono">send_email</span>, <span class="mono">check_calendar</span>. Pick the stage that fails and turn schema validation on or off. The trace shows where the error starts, and the panel on the right shows what the final answer looks like from outside.`,
    mount(el) {
      const st = { fail: `args`, validate: true, p: 0.95, calls: 5 };
      el.innerHTML = `
        <div class="ctl-row">${ctl(`inject a failure at`, seg(`fail`, [[`none`, `none`], [`select`, `1 selection`], [`args`, `2 arguments`], [`exec`, `3 execution`], [`output`, `4 output`]], st.fail))}</div>
        <div class="ctl-row">${ctl(`schema validation`, seg(`validate`, [[`true`, `on`], [`false`, `off`]], `true`))}</div>
        <div class="stat-row" data-k="stats"></div>
        <div class="lab-grid">
          <div class="lab-panel"><h4>The trace</h4><div data-k="trace"></div></div>
          <div class="lab-panel"><h4>What the user sees, and the fix</h4><div data-k="side"></div></div>
        </div>
        <div class="lab-panel" style="margin-top:12px"><h4>Errors cascade: a five-call task</h4>
          <div class="ctl-row">${ctl(`accuracy per call`, rng(`p`, 0.7, 0.999, 0.001, st.p))}${ctl(`calls to finish`, rng(`calls`, 1, 12, 1, st.calls))}</div>
          <div data-k="cascade"></div>
        </div>
        <div data-k="note"></div>`;
      const draw = () => {
        const T = toolTrace(st.fail, st.validate);
        const first = T.findIndex(s => !s.ok);
        qk(el, `trace`).innerHTML = T.map((s, i) => {
          const cls = s.ok ? `out` : `bad`;
          const loc = s.stage === `validate` ? `validator` : `stage ${[`select`, `args`, `exec`, `output`].indexOf(s.stage) + 1}`;
          return `<div class="pblock ${cls}"><div class="pblock-h">${esc(loc)} · ${esc(s.who)}${s.ok ? ` ✓` : ` ✗`}</div><pre>${esc(s.text)}</pre></div>`;
        }).join(``);
        const failedStage = first >= 0 ? T[first] : null;
        const caught = st.validate && st.fail === `args`;
        qk(el, `stats`).innerHTML =
          stat(`failure injected`, st.fail === `none` ? `none` : STAGE_NAMES[st.fail].split(` `)[0]) +
          stat(`first wrong stage`, failedStage ? STAGE_NAMES[failedStage.stage].split(` `)[0] : `none`, failedStage ? `bad` : `good`) +
          stat(`caught automatically`, st.fail === `none` ? `nothing to catch` : caught ? `yes` : `no`, caught ? `good` : `bad`) +
          stat(`task outcome`, st.fail === `none` || caught ? `completes` : `wrong answer`, st.fail === `none` || caught ? `good` : `bad`);
        const writeRisk = st.fail === `output` || st.fail === `exec` ? `The write happens on a bad read: send_email goes out with the wrong details, and that cannot be undone.` : st.fail === `none` ? `No failure, so the email goes out correctly. Remember that send_email is a write tool: evaluate it far more strictly than query_listings.` : `Nothing irreversible happened, because the error surfaced before send_email was drafted.`;
        qk(el, `side`).innerHTML = (failedStage ? note(`<strong>${esc(STAGE_NAMES[failedStage.stage])}.</strong> ${esc(failedStage.fix || `Start by isolating this transition across many traces.`)}`, `warn`) : note(`Every stage passed. Use this as the baseline trace you compare failures against.`, `good`)) +
          `<div class="stat-row" style="margin-top:8px">${stat(`stages passed`, `${T.filter(s => s.ok && s.stage !== `validate`).length} / 4`)}</div>` +
          note(writeRisk, st.fail === `output` || st.fail === `exec` ? `bad` : ``);

        const p = st.p, n = Math.round(st.calls);
        const allOk = Math.pow(p, n);
        qk(el, `cascade`).innerHTML = `<div class="stat-row">${stat(`every call correct`, pct(allOk, 1), allOk > 0.8 ? `good` : allOk < 0.5 ? `bad` : `warn`)}${stat(`probability of at least one bad call`, pct(1 - allOk, 1))}${stat(`calls`, n)}</div>` +
          hbars([
            { label: `1 call`, value: p, text: pct(p, 1), cls: `good` },
            { label: `${n} calls`, value: allOk, text: pct(allOk, 1), cls: allOk < 0.6 ? `bad` : `warn` }
          ], 1) +
          note(`At ${pct(p, 1)} accuracy per call, a task that needs ${n} calls finishes with no error only ${pct(allOk, 1)} of the time. This is why the four stages are scored separately: a single end-to-end number hides which step is the weak one.`);
        qk(el, `note`).innerHTML = note(`Tool descriptions are prompts too. This task looks like a success and a selection failure at the same time, and only the trace tells them apart.`);
      };
      wireSegs(el, st, draw);
      wireRanges(el, st, { p: v => pct(v, 1), calls: v => `${v} calls` }, draw);
      draw();
    }
  };

  // =====================================================================
  // Ch8 - Transition failure heatmap from a set of traces
  // =====================================================================
  const HSTATES = [`ParseReq`, `GenArgs`, `ExecTool`, `HandleOut`];

  // The book's reported counts for its real estate example: GenArgs column 8 (3 from ParseReq,
  // 5 from HandleOut), ExecTool 12 (all arriving from GenArgs), HandleOut 7. The book gives no
  // ParseReq column total (left at 0) and does not say which row the 7 HandleOut failures come
  // from; they are placed on the ExecTool to HandleOut row because that is the only other path
  // into HandleOut in a four-state chain.
  const BOOK_CELLS = {
    "ParseReq|GenArgs": 3,
    "GenArgs|ExecTool": 12,
    "ExecTool|HandleOut": 7,
    "HandleOut|GenArgs": 5
  };

  function buildHeat(seed, p) {
    const r = mulberry32(seed);
    const counts = {};
    HSTATES.forEach(a => HSTATES.forEach(b => { counts[a + `|` + b] = 0; }));
    const N = 60;
    const bump = k => { counts[k]++; };
    for (let t = 0; t < N; t++) {
      if (r() < p.sel) { bump(`ParseReq|GenArgs`); continue; }
      let failed = false;
      for (let c = 0; c < 4 && !failed; c++) {
        if (c > 0) {
          if (r() >= p.loop) break;                                  // task finished
          if (r() < p.loopFail) { bump(`HandleOut|GenArgs`); failed = true; break; }
        }
        if (r() < p.args) { bump(`GenArgs|ExecTool`); failed = true; break; }
        if (r() < p.out2) { bump(`ExecTool|HandleOut`); failed = true; break; }
      }
    }
    return { counts, N };
  }

  D.c08TransitionHeatmap = {
    title: `Transition failure heatmap: where does the first failure start?`,
    blurb: `Sixty synthetic traces of the real estate assistant. States: <strong>ParseReq</strong>, <strong>GenArgs</strong>, <strong>ExecTool</strong>, <strong>HandleOut</strong>. Rows are the last state that completed successfully, columns the state where the first failure happened. Column totals say which state fails most; the cell says what came before it.`,
    mount(el) {
      const st = { sel: 0.05, args: 0.22, out2: 0.18, loop: 0.45, loopFail: 0.12, seed: 7, mode: `sim` };
      el.innerHTML = `
        <div class="ctl-row">${ctl(`traces`, seg(`mode`, [[`sim`, `simulated`], [`book`, `book's counts`]], st.mode))}</div>
        <div class="ctl-row">${ctl(`wrong tool chosen`, rng(`sel`, 0, 0.4, 0.01, st.sel))}${ctl(`arguments break the tool`, rng(`args`, 0, 0.5, 0.01, st.args))}</div>
        <div class="ctl-row">${ctl(`result misread`, rng(`out2`, 0, 0.5, 0.01, st.out2))}${ctl(`follow-up call`, rng(`loop`, 0, 0.9, 0.01, st.loop))}${ctl(`bad arguments after a misread`, rng(`loopFail`, 0, 0.4, 0.01, st.loopFail))}
          <button class="lab-btn ghost" data-act="seed">Resample traces</button></div>
        <div class="stat-row" data-k="stats"></div>
        <div class="lab-grid">
          <div class="lab-panel" data-k="heat"></div>
          <div class="lab-panel"><h4>Column totals: failures in each state</h4><div data-k="cols"></div></div>
        </div>
        <div data-k="note"></div>`;
      const draw = () => {
        const book = st.mode === `book`;
        const { counts, N } = book ? { counts: { ...BOOK_CELLS }, N: 27 } : buildHeat(st.seed, st);
        if (book) HSTATES.forEach(a => HSTATES.forEach(b => { if (!(a + `|` + b in counts)) counts[a + `|` + b] = 0; }));
        let max = 0, hot = null;
        HSTATES.forEach(a => HSTATES.forEach(b => { const v = counts[a + `|` + b]; if (v > max) { max = v; hot = [a, b]; } }));
        const colSum = HSTATES.map(b => sum(HSTATES.map(a => counts[a + `|` + b])));
        const totalFail = sum(colSum);
        const x0 = 96, cw = 92, y0 = 44, rh = 34;
        let svg = ``;
        HSTATES.forEach((b, j) => { svg += `<text class="svg-label" x="${x0 + j * cw + cw / 2}" y="${y0 - 8}" text-anchor="middle" style="font-size:10.5px">${b}</text>`; });
        svg += `<text class="svg-label" x="${x0 - 8}" y="${y0 - 8}" text-anchor="end" style="font-size:10px">in state →</text>`;
        svg += `<text class="svg-label" x="12" y="${y0 + 4}" style="font-size:10px">from state ↓</text>`;
        HSTATES.forEach((a, i) => {
          svg += `<text class="svg-label" x="${x0 - 8}" y="${y0 + i * rh + rh / 2 + 4}" text-anchor="end" style="font-size:10.5px">${a}</text>`;
          HSTATES.forEach((b, j) => {
            const v = counts[a + `|` + b];
            const op = max ? 0.08 + 0.62 * (v / max) : 0;
            const isHot = hot && hot[0] === a && hot[1] === b;
            svg += `<rect x="${x0 + j * cw + 2}" y="${y0 + i * rh + 2}" width="${cw - 4}" height="${rh - 4}" rx="4" fill="var(--bad)" fill-opacity="${round(op, 2)}"${isHot ? ` stroke="var(--text)" stroke-width="2"` : ``}/>`;
            if (v) svg += `<text x="${x0 + j * cw + cw / 2}" y="${y0 + i * rh + rh / 2 + 4}" text-anchor="middle" fill="var(--text)" font-size="12" font-weight="600">${v}</text>`;
          });
        });
        qk(el, `heat`).innerHTML = `<h4>First failure by transition (${book ? `${totalFail} failed traces` : `${N} traces`})</h4>` + svgWrap(480, 190, svg) +
          `<div class="cs-note">Each cell counts traces that failed in the column's state right after the row's state succeeded. Darker means more traces.</div>`;
        qk(el, `stats`).innerHTML = book
          ? stat(`failed traces`, totalFail) +
            stat(`worst state`, HSTATES[colSum.indexOf(Math.max(...colSum))], `bad`) +
            stat(`worst transition`, hot ? `${hot[0]} → ${hot[1]}` : `none`, `bad`) +
            stat(`its count`, hot ? counts[hot[0] + `|` + hot[1]] : 0) +
            stat(`ExecTool column`, colSum[2], `bad`)
          : stat(`traces`, N) +
            stat(`with a failure`, totalFail, totalFail > 20 ? `bad` : ``) +
            stat(`failure-free`, N - totalFail, N - totalFail > 40 ? `good` : ``) +
            stat(`worst state`, totalFail ? HSTATES[colSum.indexOf(Math.max(...colSum))] : `none`, ``) +
            stat(`worst transition`, hot ? `${hot[0]} → ${hot[1]}` : `none`, hot ? `bad` : `good`);
        qk(el, `cols`).innerHTML = totalFail
          ? hbars(HSTATES.map((b, j) => ({
            label: b,
            value: colSum[j],
            // In book mode the chapter never states a ParseReq column total, so show it as unknown
            // rather than as a 0, which would read as a claim that no trace failed there.
            text: book && j === 0 ? `not stated` : String(colSum[j]),
            cls: j === colSum.indexOf(Math.max(...colSum)) ? `bad` : `alt`
          }))) +
            `<div class="cs-note">A failure from HandleOut means the model read one tool result and then built the next call on it, so the same state can be reached from different contexts.${book ? ` The chapter gives no ParseReq column total, so that bar is left unstated.` : ``}</div>`
          : note(`No first failures at this setting. Every trace ran to the end, so the heatmap is empty.`, `good`);
        let msg;
        if (book) msg = `These are the counts the chapter reports for its simplified real estate assistant: 12 traces fail entering ExecTool right after GenArgs, so ExecTool has the highest column total. The GenArgs column of 8 splits into 3 from ParseReq and 5 from HandleOut, which is the argument the book makes for reading rows as well as columns. The chapter does not give a ParseReq total or say which row the 7 HandleOut failures arrive from; they are shown on ExecTool to HandleOut because that is the other path into HandleOut.`;
        else if (!totalFail) msg = `Every trace finished cleanly. Pull a failure rate above zero: a heatmap that is all zeros usually means the thresholds are too loose, not that the agent is perfect.`;
        else if (hot && hot[0] === `GenArgs` && hot[1] === `ExecTool`) msg = `The hotspot is arguments that pass the schema and still break the tool, which is the book's own example. The arguments look valid, so a validator will not catch them. Isolate these traces and read them: the model may be inventing property IDs, or writing SQL the database does not accept. Note that the fix may live in the failing state (the database dialect) rather than in the preceding one.`;
        else if (hot && hot[1] === `GenArgs`) msg = `Failures land in argument generation, arriving from ${hot[0]}. Compare those traces with the ones that reach GenArgs from somewhere else: the same state can struggle in one context and do fine in another, which is exactly why the row matters and a column total is not enough.`;
        else msg = `The hotspot is ${hot[0]} → ${hot[1]}. Start there, fix it, then regenerate the heatmap: a hotspot that shrinks has been addressed, and a hotspot that moves tells you the next place to look.`;
        qk(el, `note`).innerHTML = note(msg, totalFail ? `` : `warn`) +
          note(book
            ? `Switch back to simulated traces to change the rates. Darker cells are the largest counts; the grid reproduces the book's stated figures only where it states them.`
            : `Synthetic traces drawn from the stated rates, fixed by the seed, so the same settings always give the same grid. The book's example, where 12 traces fail entering ExecTool right after GenArgs, is available from the traces switch above.`);
      };
      onAct(el, a => { if (a === `seed`) { st.seed += 1; draw(); } });
      wireRanges(el, st, { sel: v => pct(v), args: v => pct(v), out2: v => pct(v), loop: v => pct(v), loopFail: v => pct(v) }, draw);
      wireSegs(el, st, k => {
        if (k !== `mode`) return;
        el.querySelectorAll(`input[data-rng]`).forEach(r => { r.disabled = st.mode === `book`; });
        const b = el.querySelector(`[data-act="seed"]`);
        if (b) b.disabled = st.mode === `book`;
        draw();
      });
      draw();
    }
  };
})();
