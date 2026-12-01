// Evals for AI Engineers - interactive labs, part 3 (chapters 5-6). Depends on labkit.js.
(function () {
  "use strict";
  const K = window.LabKit;
  const { esc, clamp, sum, seg, wireSegs, rng, wireRanges, ctl, stat, note, hbars, mulberry32, pct } = K;
  const D = window.DEMOS;
  const verdict = ok => `<span class="chip ${ok ? "ok" : "no"}">${ok ? "Pass" : "Fail"}</span>`;
  const rateText = value => pct(value, 1);

  // =====================================================================
  // Ch5 - Judge confusion matrix
  // =====================================================================
  D.c05JudgeMatrix = {
    title: `Judge vs human: TPR and TNR`,
    blurb: `Edit a synthetic CRM judge's agreement counts for a tone rubric. Watch how each error changes one class rate, and how a pass-heavy set can hide poor failure detection.`,
    mount(el) {
      const st = { tp: 45, fn: 5, fp: 10, tn: 40 };
      const countControl = (key, label) => ctl(label, rng(key, 0, 100, 1, st[key]));
      el.innerHTML = `
        <div class="ctl-row">
          <button type="button" class="lab-btn ghost" data-act="always-pass">Try an always-Pass judge</button>
          <button type="button" class="lab-btn ghost" data-act="reset">Reset counts</button>
        </div>
        <div class="lab-grid even">
          <div class="lab-panel">
            <h4>Human Pass traces</h4>
            ${countControl("tp", "Judge Pass (TP)")}
            ${countControl("fn", "Judge Fail (FN)")}
          </div>
          <div class="lab-panel">
            <h4>Human Fail traces</h4>
            ${countControl("fp", "Judge Pass (FP)")}
            ${countControl("tn", "Judge Fail (TN)")}
          </div>
        </div>
        <div class="stat-row" data-k="stats" aria-live="polite"></div>
        <div class="lab-grid even">
          <div class="lab-panel scroll-x"><h4>Judge vs human</h4><div data-k="matrix"></div></div>
          <div class="lab-panel"><h4>Agreement within each human class</h4><div data-k="bars"></div></div>
        </div>
        <div data-k="note"></div>`;
      const q = k => el.querySelector(`[data-k="${k}"]`);
      const draw = () => {
        const { tp, fn, fp, tn } = st;
        const positives = tp + fn;
        const negatives = tn + fp;
        const total = positives + negatives;
        const rate = (hits, n) => n ? rateText(hits / n) : "No examples";
        q("stats").innerHTML = stat("True positive rate", rate(tp, positives)) +
          stat("True negative rate", rate(tn, negatives)) + stat("Overall agreement", rate(tp + tn, total));
        q("matrix").innerHTML = `<table class="mini-table">
          <thead><tr><th>Human label</th><th class="num">Judge Pass</th><th class="num">Judge Fail</th></tr></thead>
          <tbody>
            <tr><th scope="row">Pass (${positives})</th><td class="num">${tp} TP</td><td class="num">${fn} FN</td></tr>
            <tr><th scope="row">Fail (${negatives})</th><td class="num">${fp} FP</td><td class="num">${tn} TN</td></tr>
          </tbody></table>`;
        q("bars").innerHTML = hbars([
          { label: "TPR", value: positives ? tp / positives : 0, text: positives ? `${tp}/${positives}` : "No data", cls: "good" },
          { label: "TNR", value: negatives ? tn / negatives : 0, text: negatives ? `${tn}/${negatives}` : "No data", cls: "alt" }
        ], 1);
        q("note").innerHTML = !positives || !negatives
          ? note(`A missing human class has no denominator. Add examples of that class to measure its rate.`, "warn")
          : !fn && !tn
            ? note(`The judge never predicts Fail, yet agrees with humans on ${rate(tp, total)} of these traces. TNR shows that it catches none of the actual failures.`, "warn")
            : note(`Divide within a <strong>human-label row</strong>: TPR uses ${tp} of ${positives} human Passes; TNR uses ${tn} of ${negatives} human Fails. Overall agreement weights the two rates by class size.`);
      };
      wireRanges(el, st, {}, draw);
      el.addEventListener("click", event => {
        const button = event.target.closest("[data-act]");
        if (!button || !el.contains(button)) return;
        const next = button.dataset.act === "always-pass"
          ? { tp: 90, fn: 0, fp: 10, tn: 0 }
          : { tp: 45, fn: 5, fp: 10, tn: 40 };
        for (const [key, value] of Object.entries(next)) {
          st[key] = value;
          el.querySelector(`[data-rng="${key}"]`).value = value;
          el.querySelector(`[data-rv="${key}"]`).textContent = value;
        }
        draw();
      });
      draw();
    }
  };

  // =====================================================================
  // Ch5 - Rogan-Gladen estimate and paired bootstrap
  // =====================================================================
  const minimumSeparation = 0.05;
  // TPR + TNR - 1 is built from fractions, so an exact 0.05 can land a hair below it
  // (0.35 + 0.70 - 1 === 0.04999999999999982). Compare with a tolerance so a judge that
  // sits exactly on the cutoff is not rejected for the wrong reason.
  const separationSlack = 1e-9;
  const draws = 500;

  function corrected(observed, tpr, tnr) {
    const denominator = tpr + tnr - 1;
    if (denominator < minimumSeparation - separationSlack) return null;
    return clamp((observed + tnr - 1) / denominator, 0, 1);
  }

  function percentile(sorted, probability) {
    const index = (sorted.length - 1) * probability;
    const lo = Math.floor(index);
    return sorted[lo] + (sorted[Math.ceil(index)] - sorted[lo]) * (index - lo);
  }

  function resampleCalibration(observed, n, tp, tn, seed) {
    const random = mulberry32(seed);
    const estimates = [];
    const total = 2 * n;
    for (let b = 0; b < draws; b++) {
      let positives = 0, truePasses = 0, trueFails = 0;
      for (let j = 0; j < total; j++) {
        // Draw a pair by index: TP, FN, TN and FP occupy contiguous ranges.
        const i = Math.floor(random() * total);
        if (i < n) {
          positives++;
          if (i < tp) truePasses++;
        } else if (i < n + tn) {
          trueFails++;
        }
      }
      if (!positives || positives === total) continue;
      const estimate = corrected(observed, truePasses / positives, trueFails / (total - positives));
      if (estimate !== null) estimates.push(estimate);
    }
    estimates.sort((a, b) => a - b);
    if (!estimates.length) return { used: 0 };
    return { used: estimates.length, low: percentile(estimates, 0.025), high: percentile(estimates, 0.975) };
  }

  D.c05TrueRate = {
    title: `Recover a success rate from an imperfect judge`,
    blurb: `Change judge TPR, TNR and labeled test size to see the corrected rate and its bootstrap interval. Start with the chapter's synthetic 80% example or set the observed judge Pass rate yourself.`,
    mount(el) {
      const st = { mode: "example", tpr: 70, tnr: 100, n: 50, observed: 80, seed: 42 };
      el.innerHTML = `
        <div class="ctl-row">${ctl("Input mode", seg("mode", [["example", "Known 80%"], ["manual", "Set observed rate"]], st.mode))}</div>
        <div class="ctl-row">
          ${ctl("Judge TPR", rng("tpr", 0, 100, 2, st.tpr))}
          ${ctl("Judge TNR", rng("tnr", 0, 100, 2, st.tnr))}
          ${ctl("Test pairs per human class", rng("n", 50, 300, 50, st.n))}
          <span data-k="manual">${ctl("Observed Pass rate", rng("observed", 0, 100, 1, st.observed))}</span>
          <button type="button" class="lab-btn ghost" data-act="resample">Resample interval</button>
        </div>
        <div class="stat-row" data-k="stats" aria-live="polite"></div>
        <div class="lab-grid even">
          <div class="lab-panel"><h4>Observed vs corrected</h4><div data-k="bars"></div></div>
          <div class="lab-panel"><h4>Held-out test and bootstrap</h4><div data-k="details"></div></div>
        </div>
        <div data-k="note"></div>`;
      const q = k => el.querySelector(`[data-k="${k}"]`);
      const draw = () => {
        const { n, seed } = st;
        const example = st.mode === "example";
        q("manual").hidden = example;
        q("manual").querySelector("input").disabled = example;
        const tp = Math.round(n * st.tpr / 100), tn = Math.round(n * st.tnr / 100);
        const tpr = tp / n, tnr = tn / n;
        const observed = example ? 0.8 * tpr + 0.2 * (1 - tnr) : st.observed / 100;
        const point = corrected(observed, tpr, tnr);
        const ci = point === null ? { used: 0 } : resampleCalibration(observed, n, tp, tn, seed);
        q("stats").innerHTML = stat("Observed Pass rate", rateText(observed)) +
          stat("Corrected success rate", point === null ? "Not usable" : rateText(point), point === null ? "warn" : "") +
          stat("95% interval", ci.used ? `${rateText(ci.low)} to ${rateText(ci.high)}` : "Not available");
        const bars = [{ label: "Observed", value: observed, text: rateText(observed) }];
        if (point !== null) bars.push({ label: "Corrected", value: point, text: rateText(point), cls: "good" });
        if (example) bars.push({ label: "Known truth", value: 0.8, text: "80%", cls: "muted" });
        q("bars").innerHTML = hbars(bars, 1);
        const denominator = tpr + tnr - 1;
        q("details").innerHTML = `<div class="kv">
          <div class="kv-row"><span>Correct human Passes</span><b>${tp} / ${n}</b></div>
          <div class="kv-row"><span>Correct human Fails</span><b>${tn} / ${n}</b></div>
          <div class="kv-row"><span>TPR + TNR − 1</span><b>${denominator.toFixed(2)}</b></div>
          <div class="kv-row"><span>Bootstrap draws kept</span><b>${point === null ? "Not run" : `${ci.used} / ${draws}`}</b></div>
        </div>`;
        if (point === null) {
          q("note").innerHTML = note(`The denominator is below 0.05, so the judge does not separate the two classes well enough for this correction. Improve the judge before drawing conclusions.`, "warn");
          return;
        }
        const unclipped = (observed + tnr - 1) / denominator;
        const clipped = unclipped < 0 || unclipped > 1;
        const summary = example
          ? `In this thought experiment, missed human Passes pull the observed rate down and accepted human Fails push it up. The correction uses those same rates to recover the assumed 80%.`
          : `Here the observed rate comes from your input, not an assumed truth. The correction estimates the human Pass rate using the held-out judge rates.`;
        const interval = ci.used
          ? `The interval resamples test pairs, keeps the observed rate fixed and skips draws with a missing class or denominator below 0.05.`
          : `No bootstrap draws met the validity rules, so there is no interval.`;
        q("note").innerHTML = note(`${summary} ${clipped ? `The estimate fell outside [0, 1] and was clipped. ` : ""}${interval}`, clipped || !ci.used ? "warn" : "");
      };
      wireRanges(el, st, { tpr: v => `${v}%`, tnr: v => `${v}%`, observed: v => `${v}%` }, draw);
      wireSegs(el, st, draw);
      el.addEventListener("click", event => {
        const button = event.target.closest('[data-act="resample"]');
        if (button && el.contains(button)) { st.seed++; draw(); }
      });
      draw();
    }
  };

  // =====================================================================
  // Ch6 - Outcome first, then inspect turns
  // =====================================================================
  D.c06SessionVsTurn = {
    title: `Score the session, then inspect the turns`,
    blurb: `Swap the ending of a synthetic movie recommendation trace. Compare a goal-based session verdict with diagnostic scores for the very same turns.`,
    mount(el) {
      const prefix = [
        { user: "I'm looking for a movie.", reply: "What genre do you like?", ok: true,
          reason: "Asking about genre narrows an open-ended request." },
        { user: "I like sci-fi.", reply: "Sci-fi, got it. Any actors you prefer?", ok: true,
          reason: "The assistant records the genre and asks a relevant follow-up." }
      ];
      const endings = {
        forget: { reply: "Try The Love Llama, a romantic comedy.", genre: "romance", ok: false,
          reason: "The final recommendation ignores the sci-fi constraint from turn 2." },
        remember: { reply: "Try Orbit Signal, a sci-fi mystery set on a space station.", genre: "sci-fi", ok: true,
          reason: "The assistant recommends a title that respects the earlier genre preference." },
        ask: { reply: "Would you rather watch something set on Earth or in space?", genre: "", ok: true,
          reason: "The question is relevant to sci-fi, but no recommendation has been made by the end of the trace." }
      };
      const st = { ending: "forget", turn: 3 };
      const turnButtons = [[1, "Turn 1"], [2, "Turn 2"], [3, "Turn 3"]];
      el.innerHTML = `
        <div class="ctl-row">${ctl("Final reply", seg("ending", [["forget", "Wrong genre"], ["remember", "Matching genre"], ["ask", "More clarification"]], st.ending))}</div>
        <div class="stat-row" data-k="stats" aria-live="polite"></div>
        <div class="lab-grid">
          <div class="lab-panel"><h4>Conversation trace</h4><div data-k="trace"></div></div>
          <div class="lab-panel">
            <h4>Drill down by turn</h4>
            <div class="ctl-row">${ctl("Inspect", seg("turn", turnButtons, st.turn))}</div>
            <div data-k="inspect" aria-live="polite"></div>
          </div>
        </div>
        <div data-k="note"></div>`;
      const q = k => el.querySelector(`[data-k="${k}"]`);
      const draw = () => {
        const ending = endings[st.ending];
        const turns = [...prefix, { user: "No actor preference.", ...ending }];
        const matchedGoal = ending.genre === "sci-fi";
        const localPasses = turns.filter(turn => turn.ok).length;
        q("stats").innerHTML = stat("Session verdict", matchedGoal ? "Pass" : "Fail", matchedGoal ? "good" : "bad") +
          stat("Appropriate turns", `${localPasses} / ${turns.length}`);
        q("trace").innerHTML = turns.map((turn, index) => {
          const selected = st.turn === index + 1;
          return `<div class="pblock ${selected ? "ctx" : ""}">
            <div class="pblock-h">Turn ${index + 1}${selected ? " (inspecting)" : ""}</div>
            <p><strong>User:</strong> ${esc(turn.user)}</p>
            <p><strong>Assistant:</strong> ${esc(turn.reply)}</p>
          </div>`;
        }).join("");
        const picked = turns[st.turn - 1];
        q("inspect").innerHTML = `${verdict(picked.ok)} ${note(esc(picked.reason))}
          <div class="cs-note">Turn rubric: Is the reply appropriate for this exchange in context?</div>`;
        const result = matchedGoal ? "The final reply supplies a matching title."
          : ending.genre ? "The final reply supplies a title in the wrong genre."
            : "Every reply is appropriate for its turn, but the session ends without a title.";
        q("note").innerHTML = note(`<strong>Session rubric:</strong> Recommend a sci-fi movie by the end of the conversation. ${esc(result)} The session verdict is not a vote over turn verdicts.`, matchedGoal ? "good" : "warn");
      };
      wireSegs(el, st, draw);
      draw();
    }
  };

  // =====================================================================
  // Ch6 - Session success stratified by conversation length
  // =====================================================================
  D.c06LengthStrata = {
    title: `See what the pooled session rate hides`,
    blurb: `Change the share of long conversations or how often they pass. Compare the pooled rate with success in the chapter's three length buckets.`,
    mount(el) {
      const total = 200;
      const st = { longShare: 10, longSuccess: 50 };
      el.innerHTML = `
        <div class="ctl-row">
          ${ctl("Share of 10+ turn sessions", rng("longShare", 0, 100, 10, st.longShare))}
          ${ctl("Success on 10+ turns", rng("longSuccess", 0, 100, 5, st.longSuccess))}
        </div>
        <div class="stat-row" data-k="stats" aria-live="polite"></div>
        <div class="lab-grid even">
          <div class="lab-panel"><h4>Success within each bucket</h4><div data-k="rates"></div></div>
          <div class="lab-panel"><h4>Share of test sessions</h4><div data-k="mix"></div></div>
        </div>
        <div class="lab-panel scroll-x" style="margin-top:12px"><h4>Pass and Fail counts</h4><div data-k="counts"></div></div>
        <div data-k="note"></div>`;
      const q = k => el.querySelector(`[data-k="${k}"]`);
      const draw = () => {
        const longN = total * st.longShare / 100;
        const otherN = (total - longN) / 2;
        const buckets = [
          { label: "2–4 turns", n: otherN, passed: otherN * 9 / 10 },
          { label: "5–9 turns", n: otherN, passed: otherN * 7 / 10 },
          { label: "10+ turns", n: longN, passed: longN * st.longSuccess / 100 }
        ];
        const passes = sum(buckets.map(bucket => bucket.passed));
        q("stats").innerHTML = stat("Pooled session success", rateText(passes / total)) +
          stat("Passing sessions", `${passes} / ${total}`);
        q("rates").innerHTML = hbars(buckets.map(({ label, n, passed }) => ({
          label: esc(label), value: n ? passed / n : 0,
          text: n ? rateText(passed / n) : "No data", cls: "good", dim: !n
        })), 1);
        q("mix").innerHTML = hbars(buckets.map(({ label, n }) => ({
          label: esc(label), value: n / total, text: pct(n / total), cls: "alt"
        })), 1);
        q("counts").innerHTML = `<table class="mini-table">
          <thead><tr><th>Length</th><th class="num">Pass</th><th class="num">Fail</th><th class="num">Total</th></tr></thead>
          <tbody>${buckets.map(({ label, n, passed }) => `<tr>
            <th scope="row">${esc(label)}</th><td class="num">${passed}</td><td class="num">${n - passed}</td><td class="num">${n}</td>
          </tr>`).join("")}</tbody></table>`;
        const message = !longN
          ? `There are no long sessions in this mix. Changing their success setting cannot change the pooled rate, and the sample tells you nothing about long-session performance.`
          : !otherN
            ? `All sessions are long, so the pooled rate equals the long-session rate. The sample tells you nothing about the shorter buckets.`
            : `The pooled rate weights each bucket by its size. With a small long bucket, even a substantial change in its success rate can move the overall rate only slightly.`;
        q("note").innerHTML = note(`<strong>Synthetic data:</strong> The two shorter buckets split the remaining sessions evenly and keep fixed success rates. ${message}`);
      };
      const formatPercent = v => `${v}%`;
      wireRanges(el, st, { longShare: formatPercent, longSuccess: formatPercent }, draw);
      draw();
    }
  };
})();
