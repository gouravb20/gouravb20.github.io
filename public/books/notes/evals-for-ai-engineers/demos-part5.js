// Evals for AI Engineers - interactive labs, part 5 (chapters 9-10). Depends on labkit.js.
(function () {
  "use strict";
  const K = window.LabKit;
  const { esc, clamp, sum, round, seg, wireSegs, rng, wireRanges, ctl, stat, note, hbars, svgWrap, pct, mulberry32 } = K;
  const D = window.DEMOS;

  // =====================================================================
  // Ch9 - Golden-dataset CI gate: catch the regression before it ships
  // =====================================================================
  const GATE_GROUPS = [`Tone match`, `Location Ambiguity`, `Tool schema`, `Email exists`, `Hallucinated tool use`, `Directional qualifier`];
  const GATE_P = {
    base:    [[1,1,1,1],[1,1,1,1],[1,1,1,1],[1,1,1,1],[1,1,1,1],[1,1,1,1]],
    prompt:  [[1,1,1,1],[0.25,0.25,0.25,0.25],[1,1,1,1],[1,1,1,1],[1,1,1,1],[1,1,1,1]],
    model:   [[1,1,1,1],[1,1,1,1],[0.2,0.2,0.2,0.2],[1,1,1,1],[1,1,1,1],[1,1,1,1]],
    alias:   [[0.7,0.7,1,1],[0.4,0.4,0.4,0.4],[0.3,0.3,0.3,0.3],[1,1,1,1],[0.6,0.6,0.6,0.6],[1,1,1,1]],
    feature: [[1,1,1,1],[1,1,1,1],[1,1,1,1],[1,1,1,1],[1,1,1,1],[1,1,1,1]]
  };
  const GATE_NOTES = {
    base: `Baseline: all 24 golden examples pass. A green build here means only that the failure modes you know about still hold; it says nothing about production quality.`,
    prompt: `The "be concise" prompt tweak improved tone, but it reintroduced the <strong>Location Ambiguity</strong> bug you fixed last month. This is exactly what CI exists for: the change is blocked at the deploy gate instead of reaching users.`,
    model: `A pinned model upgrade changed how function calls are formatted, so the tool-schema group fails. A model upgrade is a code change: run it through CI, and revisit the prompt's prescriptive instructions instead of assuming a drop-in improvement.`,
    alias: `The provider silently swapped the model behind the <code>gpt-4o</code> alias. Several groups break at once, and with temperature above zero a single run gives flaky results. Majority voting over 3 or 5 runs stabilizes it, like rerunning a flaky test.`,
    feature: `Everything passes, because the golden set has no coverage for the new neighborhood-targeting feature. This change ships, and a week later online monitoring catches "West Berkeley" being confused with "Berkeley West". CI catches the known unknowns; monitoring catches the rest, and the new failure mode then joins the golden set.`
  };
  D.c09CiGate = {
    title: `Golden-dataset CI gate: catch the regression before it ships`,
    blurb: `Every change to the agent reruns the <strong>golden dataset</strong>: 24 curated examples grouped by failure mode, evaluated against their references. Pick the change, set the pass threshold, and watch the gate block the edit that reintroduces last month's "Location Ambiguity" bug. With temperature above zero, majority voting over several runs tames flaky examples. All examples are synthetic.`,
    mount(el) {
      const st = { change: `base`, threshold: 95, runs: 1, seed: 7 };
      el.innerHTML = `
        <div class="ctl-row">${ctl(`proposed change`, seg(`change`, [[`base`, `no change`], [`prompt`, `prompt tweak`], [`model`, `model upgrade (pinned)`], [`alias`, `silent alias swap`], [`feature`, `new feature (no coverage)`]], st.change))}</div>
        <div class="ctl-row">${ctl(`pass threshold`, rng(`threshold`, 75, 100, 1, st.threshold))}${ctl(`runs per example (majority)`, seg(`runs`, [[1, `1`], [3, `3`], [5, `5`]], st.runs))}<button class="lab-btn" data-act="resample">Resample runs</button></div>
        <div class="stat-row" data-k="stats"></div>
        <div class="lab-grid">
          <div class="lab-panel"><h4>Pass rate by failure-mode group</h4><div data-k="bars"></div></div>
          <div class="lab-panel"><h4>The 24 golden examples</h4><div data-k="grid"></div></div>
        </div>
        <div data-k="note"></div>`;
      const q = k => el.querySelector(`[data-k="${k}"]`);
      const examplePass = (e, r) => {
        const g = Math.floor(e / 4), p = GATE_P[st.change][g][e % 4];
        return mulberry32(st.seed * 7919 + e * 131 + r * 7717)() < p;
      };
      const draw = () => {
        const results = [];
        for (let e = 0; e < 24; e++) {
          let ok = 0;
          for (let r = 0; r < st.runs; r++) if (examplePass(e, r)) ok++;
          results.push(ok * 2 > st.runs);
        }
        const passed = sum(results.map(x => x ? 1 : 0));
        const rate = passed / 24;
        const blocked = rate * 100 < st.threshold;
        const groupPass = GATE_GROUPS.map((g, i) => sum(results.slice(i * 4, i * 4 + 4).map(x => x ? 1 : 0)));
        const passes = groupPass[1] || 0;
        const locambBroke = passes < 4;
        const locambCaught = locambBroke && blocked;
        q(`stats`).innerHTML =
          stat(`pass rate`, pct(rate, 1)) +
          stat(`gate decision`, blocked ? `<span class="chip no">block the change</span>` : `<span class="chip ok">merge and deploy</span>`) +
          stat(`threshold`, pct(st.threshold / 100, 0)) +
          stat(`Location Ambiguity`, locambBroke ? (locambCaught ? `${passes}/4 <span class="chip ok">caught by CI</span>` : `${passes}/4 <span class="chip no">regression shipped!</span>`) : `${passes}/4 unchanged`, locambBroke && !locambCaught ? `bad` : ``) +
          stat(`flaky examples (mixed runs)`, st.runs > 1 ? results.filter((x, e) => { let a = 0, b = 0; for (let r = 0; r < st.runs; r++) { if (examplePass(e, r)) a++; else b++; } return a > 0 && b > 0; }).length : `run 3+ to see`);
        q(`bars`).innerHTML = hbars(GATE_GROUPS.map((g, i) => ({ label: g, value: groupPass[i] / 4, text: groupPass[i] + `/4`, cls: groupPass[i] === 0 ? `bad` : groupPass[i] < 4 ? `warn` : `good` })), 1);
        q(`grid`).innerHTML = `<div style="display:flex;gap:10px;flex-wrap:wrap">` + GATE_GROUPS.map((g, i) =>
          `<div style="flex:1;min-width:76px"><div style="font-size:10.5px;color:var(--text-muted);margin-bottom:4px">${g}</div>` +
          results.slice(i * 4, i * 4 + 4).map(ok => `<div style="margin-bottom:3px"><span class="chip ${ok ? `ok` : `no`}">${ok ? `pass` : `fail`}</span></div>`).join("") + `</div>`).join("") + `</div>`;
        let msg = GATE_NOTES[st.change];
        if (locambBroke && !blocked) msg += `<br>With the threshold at ${st.threshold}%, this regression slips through the gate and reaches users.`;
        if (!blocked && st.change !== `feature`) msg += `<br>Remember: a pass here is a smoke test result, not a measure of production quality.`;
        q(`note`).innerHTML = note(msg, blocked && st.change !== `base` && st.change !== `feature` ? `good` : st.change === `feature` ? `warn` : ``);
      };
      wireSegs(el, st, draw);
      wireRanges(el, st, { threshold: v => v + `%` }, draw);
      el.querySelector(`[data-act="resample"]`).addEventListener(`click`, () => { st.seed = (st.seed % 97) + 1; draw(); });
      draw();
    }
  };

  // =====================================================================
  // Ch9 - Guardrails in the critical path: latency vs false blocks
  // =====================================================================
  const GR_REGEX_D = [0.6, 0.85, 0.95, 0.99, 1], GR_REGEX_F = [0.0005, 0.002, 0.008, 0.02, 0.05];
  const GR_BREADTH = [`narrow`, `moderate`, `wide`, `very wide`, `catch-all`];
  D.c09Guardrails = {
    title: `Guardrails: fast checks in the critical path`,
    blurb: `Guardrails run on <strong>every</strong> output, before the user sees it, so they must be fast and almost never wrong; evaluators run asynchronously on a sample, after the fact. Pick the check, its breadth, the PII rate and the block policy, then watch the false-block rate against the book's 1% ceiling and the latency users feel. The 1,000 outputs are synthetic.`,
    mount(el) {
      const st = { check: `regex`, breadth: 2, pii: 3, onBlock: `retry`, mode: `guardrail`, seed: 11 };
      el.innerHTML = `
        <div class="ctl-row">${ctl(`check`, seg(`check`, [[`regex`, `PII regex (2 ms)`], [`judge`, `LLM judge (2,500 ms)`]], st.check))}${ctl(`regex breadth`, rng(`breadth`, 1, 5, 1, st.breadth))}${ctl(`outputs containing PII`, rng(`pii`, 0, 10, 0.5, st.pii))}</div>
        <div class="ctl-row">${ctl(`when blocked`, seg(`onBlock`, [[`fallback`, `safe fallback`], [`retry`, `retry once, then fallback`]], st.onBlock))}${ctl(`placement`, seg(`mode`, [[`guardrail`, `guardrail: every request, in line`], [`async`, `async evaluator: 1% sample, after the fact`]], st.mode))}<button class="lab-btn" data-act="resample">Resample traffic</button></div>
        <div class="stat-row" data-k="stats"></div>
        <div class="lab-grid">
          <div class="lab-panel"><h4>Per 1,000 requests</h4><div data-k="bars"></div></div>
          <div class="lab-panel"><h4>What happens to a request</h4><div data-k="side"></div></div>
        </div>
        <div data-k="note"></div>`;
      const q = k => el.querySelector(`[data-k="${k}"]`);
      const draw = () => {
        const isJudge = st.check === `judge`;
        const d = isJudge ? 0.95 : GR_REGEX_D[st.breadth - 1];
        const f = isJudge ? 0.02 : GR_REGEX_F[st.breadth - 1];
        const cost = isJudge ? 2500 : 2;
        const p = st.pii / 100;
        const maxAtt = st.mode === `guardrail` && st.onBlock === `retry` ? 2 : 1;
        const o = { pii: 0, caught: 0, falseBlocks: 0, toUser: 0, fallbacks: 0, latSum: 0, sampled: 0, caughtAfter: 0, attempts: 0 };
        for (let i = 0; i < 1000; i++) {
          if (st.mode === `async`) {
            const r = mulberry32(st.seed * 100003 + i * 977);
            const pii = r() < p;
            o.pii += pii ? 1 : 0;
            // An async evaluator samples traffic, not failures: 1% of ALL requests, drawn blind.
            const sampled = r() < 0.01;
            if (sampled) {
              o.sampled++;
              const caught = r() < d;
              if (pii && caught) o.caughtAfter++;
              else if (!pii && caught) o.falseBlocks++;
            }
            // It runs after the response is sent, so every PII output already reached the user.
            if (pii) o.toUser++;
            continue;
          }
          let att = 0;
          while (att < maxAtt) {
            const r = mulberry32(st.seed * 100003 + i * 977 + att * 7717);
            const pii = r() < p;
            if (att === 0 && pii) o.pii++;
            att++;
            if (pii ? r() < d : r() < f) {
              if (att >= maxAtt) { o.fallbacks++; if (pii) o.caught++; else o.falseBlocks++; }
            } else {
              if (pii) o.toUser++;
              break;
            }
          }
          o.attempts += att;
          o.latSum += cost * att + 800 * (att - 1);
        }
        const clean = Math.max(1, 1000 - o.pii);
        const fr = o.falseBlocks / clean;
        const meanLat = o.latSum / 1000;
        let stats;
        if (st.mode === `async`) {
          stats = stat(`PII in outputs`, `${o.pii} / 1,000`) +
            stat(`PII reaching users`, `${o.toUser}`, o.toUser > 0 ? `bad` : `good`) +
            stat(`caught by evaluator (after the fact)`, `${o.caughtAfter}`) +
            stat(`added latency`, `0 ms`, `good`) +
            stat(`requests sampled`, `${o.sampled} / 1,000`);
        } else {
          stats = stat(`PII in outputs`, `${o.pii} / 1,000`) +
            stat(`PII blocked before the user`, `${o.caught}`, o.caught > 0 ? `good` : ``) +
            stat(`false-block rate (clean outputs)`, pct(fr, 2), fr <= 0.01 ? `good` : `bad`) +
            stat(`user-visible fallbacks`, `${o.fallbacks}`) +
            stat(`mean added latency`, meanLat >= 1000 ? round(meanLat / 1000, 2) + ` s` : round(meanLat, 1) + ` ms`, meanLat > 100 ? `bad` : ``);
        }
        q(`stats`).innerHTML = stats;
        q(`bars`).innerHTML = hbars([
          { label: st.mode === `async` ? `PII reaching users` : `PII blocked before the user`, value: st.mode === `async` ? o.toUser : o.caught, cls: st.mode === `async` ? `bad` : `good` },
          { label: `clean outputs blocked`, value: o.falseBlocks, cls: o.falseBlocks > 0 ? `bad` : `good` },
          { label: st.mode === `async` ? `caught after the fact` : `PII reaching users`, value: st.mode === `async` ? o.caughtAfter : o.toUser, cls: st.mode === `async` ? `good` : (o.toUser > 0 ? `bad` : `good`) }
        ].map(r => Object.assign(r, { text: String(Math.round(r.value)) })), Math.max(10, o.caught, o.falseBlocks, o.toUser, o.caughtAfter));
        q(`side`).innerHTML = `<table class="mini-table"><tr><th>per 1,000 requests</th><th class="num">value</th></tr>
          <tr><td>PII in outputs</td><td class="num">${o.pii}</td></tr>
          <tr><td>clean outputs</td><td class="num">${1000 - o.pii}</td></tr>
          <tr><td>checks run</td><td class="num">${st.mode === `async` ? o.sampled : o.attempts}</td></tr>
          <tr><td>total added latency</td><td class="num">${round(o.latSum / 1000, 1)} s</td></tr></table>` +
          `<div class="cs-note" style="margin-top:8px">Detection ${pct(d, 0)} of real PII, false positives on ${pct(f, 2)} of clean outputs${isJudge ? `` : ` (breadth: ${GR_BREADTH[st.breadth - 1]})`}. Each retry adds a fresh 800 ms generation.</div>`;
        let msg;
        if (st.mode === `async`) msg = `An asynchronous evaluator <strong>measures but does not protect</strong>: it samples about 1% of traffic after the request completes, so almost all PII reaches users while you learn about it from dashboards. This is the CD side of the loop; the critical path stays untouched.`;
        else if (isJudge) msg = `A two- to three-second judge call on <strong>every</strong> output is latency users feel on every single request. That is why the book rules out LLM-as-judge for most guardrails: they need cheap, deterministic checks that run in milliseconds, and judges run asynchronously on 1% to 5% of traffic instead.`;
        else if (fr > 0.01) msg = `The false-block rate is ${pct(fr, 2)}, above the book's 1% ceiling. A guardrail that fires too often on valid outputs is worse than no guardrail at all, because users experience the false positives as broken functionality. Narrow the pattern and retest against a sample of passing production traces.`;
        else if (st.onBlock === `retry`) msg = `Because LLMs are nondeterministic, a retry often produces a clean output: most first-attempt blocks never reach the user, and only traces that trip twice see the safe fallback. The cost is one extra generation (here 800 ms) on the affected requests.`;
        else msg = `Run a fast check on every output, log when it fires, and fall back to a safe response. At ${pct(fr, 2)} false blocks on clean outputs you are under the 1% ceiling, but keep watching: the rate must be retested against passing production traces on every deploy.`;
        q(`note`).innerHTML = note(msg, fr > 0.01 && st.mode === `guardrail` ? `warn` : isJudge && st.mode === `guardrail` ? `warn` : `good`);
      };
      wireSegs(el, st, draw);
      wireRanges(el, st, { pii: v => v + `%`, breadth: v => GR_BREADTH[v - 1] }, draw);
      el.querySelector(`[data-act="resample"]`).addEventListener(`click`, () => { st.seed = (st.seed % 89) + 1; draw(); });
      draw();
    }
  };

  // =====================================================================
  // Ch10 - Review budget: random vs uncertainty vs failure-driven
  // =====================================================================
  D.c10Sampling = {
    title: `Spend the review budget: random vs uncertainty vs failure-driven`,
    blurb: `2,000 synthetic traces a day, and you can afford to review a fixed number of them. Split the budget across the three strategies and see how many <strong>real failures</strong> each one finds, what slips through, and what the random slice reports about overall quality. The failure rate and how good your automated signals are both matter.`,
    mount(el) {
      const st = { prev: 5, recall: 60, budget: 50, sf: 50, su: 30, sr: 20 };
      el.innerHTML = `
        <div class="ctl-row">${ctl(`true failure rate`, rng(`prev`, 1, 30, 1, st.prev))}${ctl(`signals catch real failures`, rng(`recall`, 20, 100, 5, st.recall))}${ctl(`daily review budget`, rng(`budget`, 20, 300, 10, st.budget))}</div>
        <div class="ctl-row">${ctl(`failure-driven %`, rng(`sf`, 0, 100, 5, st.sf))}${ctl(`uncertainty %`, rng(`su`, 0, 100, 5, st.su))}${ctl(`random %`, rng(`sr`, 0, 100, 5, st.sr))}</div>
        <div class="stat-row" data-k="stats"></div>
        <div class="lab-grid">
          <div class="lab-panel"><h4>Real failures found and missed</h4><div data-k="bars"></div></div>
          <div class="lab-panel"><h4>Per strategy</h4><div data-k="tbl"></div></div>
        </div>
        <div data-k="note"></div>`;
      const q = k => el.querySelector(`[data-k="${k}"]`);
      const draw = () => {
        const r = mulberry32(42), N = 2000, pop = [];
        const prev = st.prev / 100, rec = st.recall / 100;
        for (let i = 0; i < N; i++) {
          const fail = r() < prev;
          pop.push({ fail, flagged: fail ? r() < rec : r() < 0.02, disagree: fail ? r() < 0.5 : r() < 0.08 });
        }
        const totalFails = sum(pop.map(t => t.fail ? 1 : 0));
        const flagPool = [], uncPool = [];
        pop.forEach((t, i) => { if (t.flagged) flagPool.push(i); if (t.disagree) uncPool.push(i); });
        let tot = st.sf + st.su + st.sr;
        const shares = tot === 0 ? [0, 0, 1] : [st.sf / tot, st.su / tot, st.sr / tot];
        const chosen = new Set();
        const take = (pool, want) => { const got = []; for (let i = 0; i < pool.length && got.length < want; i++) if (!chosen.has(pool[i])) { chosen.add(pool[i]); got.push(pool[i]); } return got; };
        const wantF = Math.round(st.budget * shares[0]);
        const pickF = take(flagPool, wantF);
        const wantU = Math.round(st.budget * shares[1]);
        const pickU = take(uncPool, wantU);
        const pickR = [];
        for (let i = 0; i < N && chosen.size < st.budget; i++) if (!chosen.has(i)) { chosen.add(i); pickR.push(i); }
        const failsIn = picks => sum(picks.map(i => pop[i].fail ? 1 : 0));
        const fF = failsIn(pickF), fU = failsIn(pickU), fR = failsIn(pickR);
        const found = fF + fU + fR, missed = totalFails - found;
        const nR = pickR.length;
        const est = nR > 0 ? fR / nR : 0;
        // The random slice is drawn from the traces the targeted strategies left behind, so it is a
        // sample of the remainder, not of all traffic. Wilson is the right interval for that remainder.
        let lo = 0, hi = 1;
        if (nR > 0) {
          const z = 1.96, dn = 1 + z * z / nR;
          const ctr = (est + z * z / (2 * nR)) / dn;
          const hw = (z / dn) * Math.sqrt(est * (1 - est) / nR + z * z / (4 * nR * nR));
          lo = clamp(ctr - hw, 0, 1); hi = clamp(ctr + hw, 0, 1);
        }
        const remainder = N - pickF.length - pickU.length;
        const remainderFails = Math.max(0, totalFails - fF - fU);
        const remainderRate = remainder > 0 ? remainderFails / remainder : 0;
        q(`stats`).innerHTML =
          stat(`true failure rate`, pct(prev, 0)) +
          stat(`failures in today's traffic`, `${totalFails} / ${N}`) +
          stat(`failures found`, `${found}`, found > 0 ? `good` : `bad`) +
          stat(`failures missed`, `${missed}`, missed > 0 ? `bad` : `good`) +
          stat(`random slice of the remainder`, nR > 0 ? `${pct(est, 1)} (95% ${pct(lo, 0)} to ${pct(hi, 0)})` : `no random slice`, nR === 0 ? `bad` : ``);
        q(`bars`).innerHTML = hbars([
          { label: `failure-driven found`, value: fF, cls: `good` },
          { label: `uncertainty found`, value: fU, cls: `good` },
          { label: `random found`, value: fR, cls: `good` },
          { label: `missed entirely`, value: missed, cls: `bad` }
        ].map(x => Object.assign(x, { text: String(Math.round(x.value)) })), Math.max(5, fF, fU, fR, missed));
        const row = (name, picks, f) => `<tr><td>${name}</td><td class="num">${picks}</td><td class="num">${f}</td><td class="num">${picks > 0 ? pct(f / picks, 0) : `0%`}</td></tr>`;
        q(`tbl`).innerHTML = `<table class="mini-table"><tr><th>strategy</th><th class="num">reviewed</th><th class="num">real failures</th><th class="num">yield</th></tr>
          ${row(`failure-driven`, pickF.length, fF)}${row(`uncertainty`, pickU.length, fU)}${row(`random`, pickR.length, fR)}
          <tr class="new"><td>total</td><td class="num">${chosen.size}</td><td class="num">${found}</td><td class="num">${chosen.size > 0 ? pct(found / chosen.size, 0) : `0%`}</td></tr></table>
          <div class="cs-note" style="margin-top:8px">Flagged pool: ${flagPool.length} traces (${sum(flagPool.map(i => pop[i].fail ? 1 : 0))} real failures). Disagreement pool: ${uncPool.length} (${sum(uncPool.map(i => pop[i].fail ? 1 : 0))} real failures).</div>`;
        let msg = ``;
        if (pickF.length < wantF) msg += `Failure-driven <strong>ran dry</strong>: you asked for ${wantF} flagged traces but only ${flagPool.length} exist, so ${wantF - pickF.length} slots fell through to the other strategies. The book's rule: when failures are rare (under 5%), weight toward random and uncertainty. `;
        if (shares[2] === 0) msg += `Without a random slice you only see the traces the signals already flagged or the judges already doubted, so nothing tells you how the rest of traffic is doing. `;
        if (shares[2] > 0) msg += `The random slice is drawn from what the other two left behind (${remainder} traces, ${pct(remainderRate, 1)} failing), not from all 2,000, so read its interval as an estimate of that remainder. The unbiased figure for all traffic comes from drawing the random sample first, before the targeted strategies take their pick. `;
        if (prev >= 0.2 && shares[2] > 0.4) msg += `With failures this common, the random slice spends most of its budget confirming traces that already work; the book suggests weighting toward failure-driven sampling instead. `;
        msg += `Your signals catch ${st.recall}% of real failures; the rest only surface through random and uncertainty review.`;
        q(`note`).innerHTML = note(msg, shares[2] === 0 ? `warn` : ``) + `<div class="cs-note">Synthetic population: 2,000 traces, judge disagreement on 50% of failures and 8% of clean traces, false flags on 2% of clean traces. The random slice's Wilson 95% score interval stays honest when the slice is small or finds zero failures, but it describes the remainder pool, not all traffic.</div>`;
      };
      wireRanges(el, st, { prev: v => v + `%`, recall: v => v + `%`, budget: v => String(v), sf: v => v + `%`, su: v => v + `%`, sr: v => v + `%` }, draw);
      draw();
    }
  };

  // =====================================================================
  // Ch10 - Review speed: spreadsheet vs interface features
  // =====================================================================
  const RS_FEATURES = [
    [`hotkeys`, `hotkeys (N / P / F / D)`],
    [`highlight`, `entity highlighting`],
    [`progressive`, `progressive disclosure`],
    [`tags`, `structured failure tags`],
    [`defer`, `Defer button`],
    [`revise`, `label revision`]
  ];
  D.c10ReviewSpeed = {
    title: `Review speed: spreadsheet vs a real interface`,
    blurb: `The same batch of email traces, reviewed three ways: a spreadsheet export, a basic custom UI, an advanced interface. Toggle the features the book recommends (hotkeys first) and watch seconds per trace move from the book's five minutes towards 30 seconds and beyond, plus what happens to label quality without Defer and label revision.`,
    mount(el) {
      const st = { ui: `sheet`, on: { hotkeys: false, highlight: false, progressive: false, tags: false, defer: false, revise: false } };
      el.innerHTML = `
        <div class="ctl-row">${ctl(`interface`, seg(`ui`, [[`sheet`, `spreadsheet`], [`basic`, `basic custom UI`], [`adv`, `advanced UI`]], st.ui))}</div>
        <div class="ctl-row">${RS_FEATURES.map(([id, label]) => `<label style="display:inline-flex;gap:6px;align-items:center;margin-right:14px;font-size:13px;cursor:pointer"><input type="checkbox" data-f="${id}">${label}</label>`).join(``)}</div>
        <div class="stat-row" data-k="stats"></div>
        <div class="lab-grid">
          <div class="lab-panel"><h4>Seconds per trace</h4><div data-k="bars"></div></div>
          <div class="lab-panel"><h4>The same trace, both ways</h4><div data-k="view"></div></div>
        </div>
        <div data-k="note"></div>`;
      const q = k => el.querySelector(`[data-k="${k}"]`);
      const draw = () => {
        const base = { sheet: 300, basic: 60, adv: 30 }[st.ui];
        const feats = st.ui === `sheet` ? 1 :
          (st.on.hotkeys ? 0.5 : 1) * (st.on.highlight ? 0.85 : 1) * (st.on.progressive ? 0.9 : 1) * (st.on.tags ? 0.9 : 1);
        const t = Math.max(8, base * feats);
        const perHour = Math.floor(3600 / t);
        const queueHrs = round(500 * t / 3600, 1);
        const forcedWrong = st.on.defer ? 0 : 4.5;
        const drift = st.on.revise ? 0 : 8;
        const parts = { sheet: [[`read + verify`, 0.30], [`parse JSON by eye`, 0.333], [`cross-reference`, 0.20], [`navigate cells`, 0.10], [`type feedback`, 0.067]], basic: [[`read + verify`, 0.667], [`cross-reference`, 0.083], [`navigate`, 0.133], [`give feedback`, 0.117]], adv: [[`read + verify`, 0.833], [`navigate (hotkeys)`, 0.10], [`give feedback`, 0.067]] }[st.ui];
        q(`stats`).innerHTML =
          stat(`seconds per trace`, round(t, 1), st.ui === `sheet` ? `bad` : perHour >= 240 ? `good` : ``) +
          stat(`traces per hour`, `${perHour}`, perHour >= 120 ? `good` : ``) +
          stat(`500-trace daily queue`, `${queueHrs} h`, queueHrs > 4 ? `bad` : `good`) +
          stat(`forced wrong labels`, pct(forcedWrong / 100, 1), forcedWrong > 0 ? `bad` : `good`) +
          stat(`labels mismatched by drift`, pct(drift / 100, 0), drift > 0 ? `bad` : `good`);
        q(`bars`).innerHTML = hbars(parts.map(([label, frac]) => ({ label, value: frac * t, text: round(frac * t, 1) + ` s`, cls: st.ui === `sheet` ? `bad` : `good` })), t);
        const email = st.ui === `sheet`
          ? `Dear Sarah and James, I hope this email finds you well. I wanted to share two 3-bedroom options under $600k near downtown...`
          : `Dear Sarah and James, I hope this email finds you well. I found two 3-bedroom options under <span class="tok c2">$600k</span> <span class="tok c3">near downtown</span>: 123 Main St at <span class="tok c2">$580,000</span> and 7 West Ave at <span class="tok c2">$595,000</span>, both <span class="tok c4">closing before year end</span>.`;
        const hl = st.ui === `sheet` ? `` : (st.ui === `adv` || st.on.highlight) ? `highlighted: <span class="tok c2">price</span> <span class="tok c3">location</span> <span class="tok c4">timing</span>` : `plain text (turn on entity highlighting)`;
        q(`view`).innerHTML = st.ui === `sheet`
          ? `<div class="pblock bad"><div class="pblock-h">one spreadsheet row</div><pre>tr-8a3f | 2026-11-30 09:14 | Find me 3-bedroom homes under $600k near downto… | first-time buyer, young couple, budget-conscious | Dear Sarah and James, I hope this em… | ok; seems long; tone issue maybe? | [{"address": "123 Main St", "price": 580000, ...}, ...]</pre></div>
             <div class="cs-note">The email is truncated, the tool results are a raw JSON blob in one cell, and three reviewers left semicolon-separated notes. Checking the budget constraint means copy-pasting that JSON somewhere readable.</div>`
          : `<div class="pblock user"><div class="pblock-h">user query</div><pre>Find me 3-bedroom homes under $600k near downtown and email the top two to my client.</pre></div>
             <div class="pblock ctx"><div class="pblock-h">tool call (collapsed, click to expand)</div><pre>search_listings(beds=3, max_price=600000) → 6 results</pre></div>
             <div class="pblock out"><div class="pblock-h">generated email</div><pre>${email}</pre></div>
             <div class="cs-note">${hl}${st.ui === `adv` ? ` | tags ready: <span class="chip muted">Tone Mismatch</span> <span class="chip muted">Missing Budget</span> <span class="chip muted">Hallucinated Feature</span> <span class="chip muted">Defer</span>` : ` | Good Email / Bad Email buttons${st.on.defer ? ` + Defer` : ``}`}</div>`;
        let msg = ``;
        if (st.ui === `sheet`) msg = `About <strong>five minutes per trace</strong>: parse the JSON by eye, cross-reference it with the query constraints, then read the email. Reviewing 500 traces this way is a 40-hour week for one person, so it simply does not happen.`;
        else {
          msg = `The same trace laid out to read naturally: about <strong>${round(t, 1)} seconds</strong>, ${round(300 / t, 1)}× faster than the spreadsheet. The book anchors the jump at five minutes down to 30 seconds for a custom interface.`;
          if (st.on.hotkeys) msg += ` Hotkeys are the single highest-leverage feature: a minimal Next/Pass/Fail/Defer set can <strong>double throughput</strong>, and a fuller set (Next, Fail, tags) moves reviewers two to three times faster than clicking buttons.`;
          if (feats < 0.45) msg += ` Stacked features have diminishing returns; the floor here is 8 seconds, roughly the time to actually read the email.`;
        }
        if (!st.on.defer) msg += ` Without a Defer button, ambiguous traces (about 15% here) get forced guesses, and roughly 4.5% of your labels are low-confidence guesses polluting the dataset.`;
        else msg += ` Defer keeps uncertain traces out of the dataset instead of guessing: about 15% deferred, 0% forced.`;
        if (!st.on.revise) msg += ` Criteria drift is real even for human reviewers: without label revision, early labels stop matching later standards, and the first 20 traces' labels may no longer match the last 20's.`;
        q(`note`).innerHTML = note(msg, st.ui === `sheet` ? `warn` : `good`) + `<div class="cs-note">The spreadsheet (5 min), custom interface (30 s) and hotkey (2 to 3 times) factors are the book's; the other feature multipliers are illustrative. Traces are synthetic, in the book's real estate domain.</div>`;
      };
      el.querySelectorAll(`input[data-f]`).forEach(c => c.addEventListener(`change`, () => { st.on[c.dataset.f] = c.checked; draw(); }));
      wireSegs(el, st, draw);
      draw();
    }
  };
})();
