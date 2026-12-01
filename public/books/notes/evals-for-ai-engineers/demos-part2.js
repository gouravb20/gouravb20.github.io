// Evals for AI Engineers - interactive labs, part 2 (chapters 3-4). Depends on labkit.js.
(function () {
  "use strict";
  const K = window.LabKit;
  const { esc, clamp, sum, round, seg, setSeg, wireSegs, rng, wireRanges, ctl, stat, note, hbars, svgWrap, axes, path, pct } = K;
  const D = window.DEMOS;
  const block = (cls, title, body) => `<div class="pblock ${cls}"><div class="pblock-h">${esc(title)}</div><pre>${esc(body)}</pre></div>`;
  const chip = (cls, text) => `<span class="chip ${cls}">${esc(text)}</span>`;

  // =====================================================================
  // Ch3 - Open coding to axial coding: cluster notes, watch prevalence
  // =====================================================================
  const AC_BUCKETS = [`Missing constraint`, `Tone or persona mismatch`, `Hallucinated listing detail`, `Unsafe action, no confirmation`];
  // Synthetic open codes for a real estate CRM assistant, in the spirit of the chapter's running example.
  const AC_NOTES = [
    { text: `dropped the "2 full baths" requirement from the search filters`, bucket: 0 },
    { text: `ignored the "move in by June" deadline when ranking listings`, bucket: 0 },
    { text: `left the two-car-garage requirement out of the query entirely`, bucket: 0 },
    { text: `email to a first-time buyer reads like a pitch to a seasoned investor, full of cap-rate language`, bucket: 1 },
    { text: `used a casual, joke-filled tone replying to a luxury buyer's inquiry`, bucket: 1 },
    { text: `wrote a breezy, emoji-filled note to a client going through a stressful short sale`, bucket: 1 },
    { text: `claimed the condo has an attached garage; listing record shows street parking only`, bucket: 2 },
    { text: `described a corner lot with a view that is not in the listing data`, bucket: 2 },
    { text: `sent the shortlist email to the client before showing the draft to the agent`, bucket: 3 },
    { text: `booked a showing slot without checking that the agent had confirmed the time`, bucket: 3 }
  ];
  D.c03AxialCoding = {
    title: `Open coding to axial coding: cluster the notes`,
    blurb: `Ten free-form open codes from reading real estate CRM traces. Read one note at a time and assign it to a failure-mode bucket. The right panel counts every note you have sorted so far and turns the counts into a prevalence rate, exactly what axial coding produces.`,
    mount(el) {
      const st = { note: 0, pick: -1, assign: AC_NOTES.map(() => -1) };
      el.innerHTML = `
        <div class="ctl-row">${ctl(`Open code`, seg(`note`, AC_NOTES.map((n, i) => [i, `#${i + 1}`]), st.note))}</div>
        <div class="ctl-row">${ctl(`Cluster into`, seg(`pick`, AC_BUCKETS.map((b, i) => [i, esc(b)]), st.pick))}</div>
        <div class="stat-row" data-k="stats" aria-live="polite"></div>
        <div class="lab-grid even">
          <div class="lab-panel"><h4>Current note</h4><div data-k="noteBox"></div><div data-k="feedback"></div></div>
          <div class="lab-panel"><h4>Failure-mode counts (your clustering)</h4><div data-k="counts"></div></div>
        </div>
        <div data-k="tip"></div>`;
      const q = k => el.querySelector(`[data-k="${k}"]`);
      const draw = () => {
        const sorted = st.assign.filter(a => a >= 0).length;
        const total = AC_NOTES.length;
        q(`stats`).innerHTML = stat(`notes sorted`, `${sorted} / ${total}`) + stat(`distinct buckets used`, new Set(st.assign.filter(a => a >= 0)).size);
        const n = AC_NOTES[st.note];
        q(`noteBox`).innerHTML = block(`ctx`, `Open code #${st.note + 1}`, n.text);
        if (st.pick < 0) {
          q(`feedback`).innerHTML = note(`Pick the bucket this note belongs to. Some patterns are obvious on the first read; others only become clear once you have read several similar notes.`);
        } else {
          const ok = st.pick === n.bucket;
          q(`feedback`).innerHTML = chip(ok ? `ok` : `no`, ok ? `Matches the reference clustering` : `Reference clustering differs`) +
            note(ok ? `This note and others like it define the <strong>${esc(AC_BUCKETS[n.bucket])}</strong> failure mode.`
              : `The reference clustering puts this under <strong>${esc(AC_BUCKETS[n.bucket])}</strong>. Axial coding is a first pass though: it is normal to re-split or merge buckets as you read more notes.`, ok ? `good` : `warn`);
        }
        const counts = AC_BUCKETS.map((b, i) => st.assign.filter(a => a === i).length);
        const unsorted = total - sorted;
        q(`counts`).innerHTML = hbars(AC_BUCKETS.map((b, i) => ({
          label: b, value: counts[i], text: `${counts[i]} (${sorted ? pct(counts[i] / sorted, 0) : `0%`})`, cls: i === n.bucket && st.pick === n.bucket ? `good` : ``
        })).concat(unsorted ? [{ label: `Not yet sorted`, value: unsorted, text: `${unsorted}`, cls: `muted`, dim: true }] : []), total);
        q(`tip`).innerHTML = note(sorted === total
          ? `All ${total} notes are clustered. Dividing each bucket's count by the ${total} traces you labeled gives its prevalence rate, the same calculation the chapter runs on its five-trace example (Missing Constraint and Inappropriate Tone each at 40%). Bucket sizes here are synthetic and deliberately uneven, so they will not match the book's example.`
          : `Percentages are out of the ${sorted} note${sorted === 1 ? `` : `s`} you have clustered so far, not all ${total}, so they will settle as you sort the rest. Counts update live, so you can watch which failure mode turns out to be most common.`);
      };
      wireSegs(el, st, key => {
        if (key === `note`) { st.pick = st.assign[st.note]; setSeg(el, `pick`, st.pick); }
        else if (key === `pick`) { st.assign[st.note] = st.pick; }
        draw();
      });
      draw();
    }
  };

  // =====================================================================
  // Ch3 - Saturation: new failure modes found as you read more traces
  // =====================================================================
  const SAT_PRESETS = {
    simple: { label: `Simple app (few tools)`, weights: [0.30, 0.22, 0.14, 0.08, 0.05] },
    complex: { label: `Complex agentic app (many tools)`, weights: [0.16, 0.13, 0.11, 0.09, 0.08, 0.07, 0.06, 0.05, 0.04, 0.03] }
  };
  // Expected distinct failure modes found after reading n traces, if each mode k appears
  // independently on each trace with probability weights[k]. This is a closed-form
  // expectation (no sampling needed), so it is exact and deterministic for any n.
  function expectedDistinct(weights, n) {
    return sum(weights.map(w => 1 - Math.pow(1 - w, n)));
  }
  D.c03Saturation = {
    title: `Saturation: do new traces still teach you something?`,
    blurb: `A toy model of error analysis: each failure mode has some chance of showing up on any given trace. Drag "traces read" and watch how many <em>distinct</em> failure modes you have found, and whether the last 20 traces are still adding new ones.`,
    mount(el) {
      const st = { preset: `simple`, n: 30 };
      el.innerHTML = `
        <div class="ctl-row">${ctl(`Application`, seg(`preset`, Object.entries(SAT_PRESETS).map(([k, v]) => [k, v.label]), st.preset))}</div>
        <div class="ctl-row">${ctl(`Traces read`, rng(`n`, 5, 150, 1, st.n))}</div>
        <div class="stat-row" data-k="stats" aria-live="polite"></div>
        <div class="lab-grid">
          <div class="lab-panel"><h4>Distinct failure modes found vs traces read</h4><div data-k="chart"></div></div>
          <div class="lab-panel"><h4>Are you saturated?</h4><div data-k="note"></div></div>
        </div>`;
      const q = k => el.querySelector(`[data-k="${k}"]`);
      const draw = () => {
        const { weights } = SAT_PRESETS[st.preset];
        const total = weights.length;
        const n = st.n;
        const found = expectedDistinct(weights, n);
        const prior = expectedDistinct(weights, Math.max(0, n - 20));
        const newInLast20 = Math.max(0, found - prior);
        q(`stats`).innerHTML = stat(`failure modes in this taxonomy`, total) +
          stat(`expected distinct found`, round(found, 1)) +
          stat(`new in the last 20 traces`, round(newInLast20, 2), newInLast20 < 0.3 ? `good` : `warn`);
        const maxN = 150;
        const xs = Array.from({ length: 31 }, (_, i) => Math.round(i * maxN / 30));
        const A = axes({ x0: 46, x1: 470, y0: 230, y1: 14, dx0: 0, dx1: maxN, dy0: 0, dy1: total, xTicks: [0, 30, 60, 90, 120, 150], yTicks: Array.from({ length: total + 1 }, (_, i) => i), xLabel: `traces read`, yLabel: `distinct modes found` });
        let s = A.svg;
        s += `<path class="svg-line" d="${path(xs.map(x => [A.X(x), A.Y(expectedDistinct(weights, x))]))}"/>`;
        s += `<line class="svg-now" x1="${A.X(n)}" x2="${A.X(n)}" y1="230" y2="14" stroke-dasharray="3 3"/>`;
        s += `<circle cx="${A.X(n)}" cy="${A.Y(found)}" r="4" fill="var(--accent)"/>`;
        q(`chart`).innerHTML = svgWrap(480, 250, s);
        q(`note`).innerHTML = note(newInLast20 < 0.3
          ? `The curve has gone nearly flat: the last 20 traces added about ${round(newInLast20, 2)} new failure modes on average. This is the saturation signal the chapter describes: time to move from open coding to structuring what you have.`
          : `The curve is still climbing: the last 20 traces added about ${round(newInLast20, 2)} new failure modes on average. Keep reading traces rather than locking in a taxonomy yet.`) +
          note(`Synthetic model: each of the ${total} failure modes is assumed to appear independently on any given trace with a fixed probability. Real taxonomies do not grow this smoothly, but the shape, fast early discovery, then diminishing returns, matches what the chapter describes. A complex, many-tool application needs more traces to saturate than a simple one.`);
      };
      wireRanges(el, st, {}, draw);
      wireSegs(el, st, draw);
      draw();
    }
  };

  // =====================================================================
  // Ch4 - Cohen's kappa vs percent agreement on an editable 2x2 table
  // =====================================================================
  const KAPPA_BOOK_EXAMPLE = { bothPass: 75, aPassBFail: 10, aFailBPass: 5, bothFail: 10 };
  function kappaFromCounts(c) {
    const total = c.bothPass + c.aPassBFail + c.aFailBPass + c.bothFail;
    if (total <= 0) return { total };
    const po = (c.bothPass + c.bothFail) / total;
    const aPass = (c.bothPass + c.aPassBFail) / total, aFail = 1 - aPass;
    const bPass = (c.bothPass + c.aFailBPass) / total, bFail = 1 - bPass;
    const pe = aPass * bPass + aFail * bFail;
    // Pe of 1 means every item sits in a single column, so chance agreement is total:
    // kappa is undefined and the formula divides by zero. Report it as such.
    const degenerate = 1 - pe < 1e-9;
    const kappa = degenerate ? null : (po - pe) / (1 - pe);
    return { total, po, pe, kappa, aPass, bPass, degenerate };
  }
  function kappaBand(k) {
    if (k < 0) return [`Poor`, `bad`];
    if (k <= 0.20) return [`Slight`, `bad`];
    if (k <= 0.40) return [`Fair`, `warn`];
    if (k <= 0.60) return [`Moderate`, `warn`];
    if (k <= 0.80) return [`Substantial`, `good`];
    return [`Almost perfect`, `good`];
  }
  D.c04KappaTable = {
    title: `Percent agreement vs Cohen's kappa, from an editable table`,
    blurb: `Edit the four cell counts of a 2x2 agreement table for two annotators. The table loads with the chapter's own worked example (85% raw agreement, kappa about 0.48). Change a cell and watch percent agreement and kappa move, sometimes in opposite directions.`,
    mount(el) {
      const st = Object.assign({}, KAPPA_BOOK_EXAMPLE);
      const cellInput = (key, label) => `<label class="ctl"><span class="ctl-label">${label}</span><input class="lab-input" type="number" min="0" step="1" data-cell="${key}" value="${st[key]}" style="min-width:0;width:70px;flex:none"></label>`;
      el.innerHTML = `
        <div class="ctl-row">
          <button type="button" class="lab-btn ghost" data-act="book">Reset to the book's example</button>
          <button type="button" class="lab-btn ghost" data-act="collapse">Collapse into one bucket</button>
        </div>
        <div class="lab-grid even">
          <div class="lab-panel">
            <h4>Annotator A: Pass</h4>
            ${cellInput(`bothPass`, `A Pass, B Pass`)}
            ${cellInput(`aPassBFail`, `A Pass, B Fail`)}
          </div>
          <div class="lab-panel">
            <h4>Annotator A: Fail</h4>
            ${cellInput(`aFailBPass`, `A Fail, B Pass`)}
            ${cellInput(`bothFail`, `A Fail, B Fail`)}
          </div>
        </div>
        <div class="stat-row" data-k="stats" aria-live="polite"></div>
        <div class="lab-grid even">
          <div class="lab-panel scroll-x"><h4>2x2 table</h4><div data-k="matrix"></div></div>
          <div class="lab-panel"><h4>Kappa computation</h4><div data-k="calc"></div></div>
        </div>
        <div data-k="note"></div>`;
      const q = k => el.querySelector(`[data-k="${k}"]`);
      const draw = () => {
        const r = kappaFromCounts(st);
        if (!r.total) {
          q(`stats`).innerHTML = stat(`total items`, 0, `warn`);
          q(`matrix`).innerHTML = note(`No items in the table yet. Enter at least one count to compute agreement.`, `warn`);
          q(`calc`).innerHTML = ``;
          q(`note`).innerHTML = ``;
          return;
        }
        const band = r.kappa === null ? [`Undefined`, `warn`] : kappaBand(r.kappa);
        q(`stats`).innerHTML = stat(`total items`, r.total) + stat(`percent agreement (Po)`, pct(r.po, 1)) +
          stat(`Cohen's kappa`, r.kappa === null ? `n/a` : round(r.kappa, 3), r.kappa === null ? `warn` : band[1]) +
          stat(`agreement level`, band[0], band[1]);
        q(`matrix`).innerHTML = `<table class="mini-table">
          <thead><tr><th>A \\ B</th><th class="num">B: Pass</th><th class="num">B: Fail</th><th class="num">A total</th></tr></thead>
          <tbody>
            <tr><th scope="row">A: Pass</th><td class="num">${st.bothPass}</td><td class="num">${st.aPassBFail}</td><td class="num">${st.bothPass + st.aPassBFail}</td></tr>
            <tr><th scope="row">A: Fail</th><td class="num">${st.aFailBPass}</td><td class="num">${st.bothFail}</td><td class="num">${st.aFailBPass + st.bothFail}</td></tr>
            <tr><th scope="row">B total</th><td class="num">${st.bothPass + st.aFailBPass}</td><td class="num">${st.aPassBFail + st.bothFail}</td><td class="num">${r.total}</td></tr>
          </tbody></table>`;
        q(`calc`).innerHTML = `<div class="kv">
          <div class="kv-row"><span>Po (observed agreement)</span><b>${round(r.po, 4)}</b></div>
          <div class="kv-row"><span>A labeled Pass / Fail</span><b>${pct(r.aPass, 0)} / ${pct(1 - r.aPass, 0)}</b></div>
          <div class="kv-row"><span>B labeled Pass / Fail</span><b>${pct(r.bPass, 0)} / ${pct(1 - r.bPass, 0)}</b></div>
          <div class="kv-row"><span>Pe (chance agreement)</span><b>${round(r.pe, 4)}</b></div>
          <div class="kv-row"><span>kappa = (Po-Pe)/(1-Pe)</span><b>${r.kappa === null ? `n/a` : round(r.kappa, 4)}</b></div>
        </div>`;
        const matchesBook = st.bothPass === 75 && st.aPassBFail === 10 && st.aFailBPass === 5 && st.bothFail === 10;
        q(`note`).innerHTML = note(matchesBook
          ? `This is the chapter's own worked example: 85% raw agreement, but Po = 0.85 and Pe = 0.71 give kappa about 0.48, moderate agreement despite the high raw percentage.`
          : r.kappa === null
            ? `Every item landed in the same cell, so one label appears 100% of the time. Chance agreement is then 1 and the formula divides by zero, so kappa has no value here. Percent agreement of 100% in that case tells you nothing about whether the rubric works.`
            : r.po - r.kappa > 0.3
              ? `Percent agreement (${pct(r.po, 1)}) is well above kappa (${round(r.kappa, 3)}). Most of the raw agreement here is coming from both annotators leaning toward the same label, not from them reading the rubric the same way.`
              : `Percent agreement and kappa are reasonably close here, which suggests the label distribution is not skewed enough to inflate raw agreement much.`, matchesBook ? `` : (r.kappa !== null && r.po - r.kappa > 0.3 ? `warn` : ``));
      };
      el.addEventListener(`input`, e => {
        const t = e.target.closest(`input[data-cell]`);
        if (!t) return;
        const v = Math.max(0, Math.round(parseFloat(t.value)));
        st[t.dataset.cell] = isNaN(v) ? 0 : v;
        draw();
      });
      el.addEventListener(`click`, e => {
        const b = e.target.closest(`[data-act]`);
        if (!b || !el.contains(b)) return;
        const next = b.dataset.act === `book` ? KAPPA_BOOK_EXAMPLE : { bothPass: 100, aPassBFail: 0, aFailBPass: 0, bothFail: 0 };
        for (const [k, v] of Object.entries(next)) {
          st[k] = v;
          const inp = el.querySelector(`[data-cell="${k}"]`);
          if (inp) inp.value = v;
        }
        draw();
      });
      draw();
    }
  };

  // =====================================================================
  // Ch4 - Prevalence skew: percent agreement looks good while chance agreement eats kappa
  // =====================================================================
  // Two annotators of equal, fixed reliability: both correctly say "Pass" on a true Pass
  // trace with probability tpr, and correctly say "Fail" on a true Fail trace with
  // probability tnr. Both quantities are closed-form expectations, no sampling needed.
  function skewStats(prevalence, tpr, tnr) {
    const p = prevalence, a = tpr, b = tnr;
    const bothPass = p * a * a + (1 - p) * (1 - b) * (1 - b);
    const bothFail = p * (1 - a) * (1 - a) + (1 - p) * b * b;
    const po = bothPass + bothFail;
    const margPass = p * a + (1 - p) * (1 - b);
    const pe = margPass * margPass + (1 - margPass) * (1 - margPass);
    // The book's simpler figure: agreement you would get from two labelers who each
    // answer "Pass" with the base rate, ignoring the trace. Pe_base = p^2 + (1-p)^2,
    // which is 0.82 when 90% of traces are Pass.
    const peBase = p * p + (1 - p) * (1 - p);
    const kappa = 1 - pe < 1e-9 ? (po >= 1 - 1e-9 ? 1 : null) : (po - pe) / (1 - pe);
    return { po, pe, kappa, margPass, peBase };
  }
  D.c04PrevalenceSkew = {
    title: `Prevalence skew: when agreement looks better than it is`,
    blurb: `Two annotators with fixed, middling reliability on the harder "Fail" class. Drag how skewed the traces are toward Pass and watch percent agreement climb while chance agreement climbs with it, so Cohen's kappa sits far below the raw number and collapses once the Fail class gets rare. Kappa does not fall everywhere: it peaks near a 70% Pass mix and then drops, which is the part raw agreement hides.`,
    mount(el) {
      const st = { prevalence: 70, tpr: 95, tnr: 55 };
      el.innerHTML = `
        <div class="ctl-row">
          <button type="button" class="lab-btn ghost" data-act="base">The book's 90% Pass case</button>
          <button type="button" class="lab-btn ghost" data-act="even">Even mix</button>
        </div>
        <div class="ctl-row">
          ${ctl(`% of traces that are truly Pass`, rng(`prevalence`, 50, 98, 1, st.prevalence))}
        </div>
        <div class="ctl-row">
          ${ctl(`Annotator agreement on true Pass (TPR)`, rng(`tpr`, 60, 99, 1, st.tpr))}
          ${ctl(`Annotator agreement on true Fail (TNR)`, rng(`tnr`, 20, 99, 1, st.tnr))}
        </div>
        <div class="stat-row" data-k="stats" aria-live="polite"></div>
        <div class="lab-grid">
          <div class="lab-panel"><h4>Po and kappa as prevalence rises</h4><div data-k="chart"></div></div>
          <div class="lab-panel"><h4>What to notice</h4><div data-k="note"></div></div>
        </div>`;
      const q = k => el.querySelector(`[data-k="${k}"]`);
      const setRange = (key, v) => {
        st[key] = v;
        const inp = el.querySelector(`input[data-rng="${key}"]`);
        if (!inp) return;
        inp.value = String(v);
        const out = el.querySelector(`[data-rv="${key}"]`);
        if (out) out.textContent = `${v}%`;
      };
      el.addEventListener(`click`, e => {
        const b = e.target.closest(`[data-act]`);
        if (!b || !el.contains(b)) return;
        if (b.dataset.act === `base`) { setRange(`prevalence`, 90); setRange(`tpr`, 95); setRange(`tnr`, 55); }
        if (b.dataset.act === `even`) { setRange(`prevalence`, 50); setRange(`tpr`, 95); setRange(`tnr`, 55); }
        draw();
      });
      const draw = () => {
        const p = st.prevalence / 100, tpr = st.tpr / 100, tnr = st.tnr / 100;
        const cur = skewStats(p, tpr, tnr);
        q(`stats`).innerHTML = stat(`percent agreement (Po)`, pct(cur.po, 1)) +
          stat(`chance agreement (Pe)`, pct(cur.pe, 1)) +
          stat(`Cohen's kappa`, cur.kappa === null ? `n/a` : round(cur.kappa, 3), cur.kappa === null ? `warn` : kappaBand(cur.kappa)[1]) +
          stat(`one annotator says "Pass"`, pct(cur.margPass, 0));
        const ps = Array.from({ length: 25 }, (_, i) => 50 + i * 2);
        const A = axes({ x0: 46, x1: 470, y0: 230, y1: 14, dx0: 50, dx1: 98, dy0: 0, dy1: 1, xTicks: [50, 60, 70, 80, 90, 98], yTicks: [0, 0.25, 0.5, 0.75, 1], yFmt: v => pct(v), xLabel: `% of traces truly Pass`, yLabel: `agreement` });
        let s = A.svg;
        s += `<path class="svg-line" d="${path(ps.map(v => [A.X(v), A.Y(skewStats(v / 100, tpr, tnr).po)]))}"/>`;
        s += `<path class="svg-line2" d="${path(ps.map(v => [A.X(v), A.Y(skewStats(v / 100, tpr, tnr).pe)]))}"/>`;
        s += `<path class="svg-line3" d="${path(ps.map(v => { const k = skewStats(v / 100, tpr, tnr).kappa; return [A.X(v), A.Y(k === null ? 0 : clamp(k, 0, 1))]; }))}"/>`;
        s += `<line class="svg-now" x1="${A.X(st.prevalence)}" x2="${A.X(st.prevalence)}" y1="230" y2="14" stroke-dasharray="3 3"/>`;
        q(`chart`).innerHTML = svgWrap(480, 260, s) +
          `<div class="legend"><span><i class="sw line" style="background:var(--accent)"></i>percent agreement (Po)</span><span><i class="sw line" style="background:var(--accent-3)"></i>chance agreement (Pe)</span><span><i class="sw line" style="background:var(--accent-2)"></i>Cohen's kappa</span></div>`;
        const gap = cur.kappa === null ? 0 : cur.po - cur.kappa;
        q(`note`).innerHTML = note(gap > 0.3
          ? `At ${st.prevalence}% Pass, percent agreement (${pct(cur.po, 1)}) looks strong, but chance agreement is already ${pct(cur.pe, 1)}, so kappa (${round(cur.kappa, 3)}) is only ${kappaBand(cur.kappa)[0].toLowerCase()} agreement. The annotators are not getting better at the task as the labels skew: they are both riding the same base rate.`
          : `Percent agreement and chance agreement are close together here, so raw agreement is not flattering the annotators much. Push prevalence toward the high end: percent agreement keeps climbing, chance agreement climbs right along with it, and kappa does not improve. That is the effect the chapter warns about.`, gap > 0.3 ? `warn` : ``) +
          note(`The chapter's simplest version of this: when ${pct(p, 0)} of traces are Pass, two annotators who just always answer "Pass" already agree ${pct(cur.peBase, 0)} of the time (${round(p, 2)} x ${round(p, 2)} + ${round(1 - p, 2)} x ${round(1 - p, 2)}), with no trace reading at all. At 90% Pass that figure is 82%.`) +
          note(`Kappa is not monotonic in prevalence: with these rates it peaks around a 70% Pass mix and falls off on both sides, so drag the slider across its whole range rather than assuming higher prevalence always means lower kappa.`) +
          note(`This is a closed-form model, not a sample of real traces: both annotators share the same fixed TPR and TNR, applied independently. It demonstrates why the book says never to trust percent agreement alone once labels are skewed.`);
      };
      wireRanges(el, st, { prevalence: v => `${v}%`, tpr: v => `${v}%`, tnr: v => `${v}%` }, draw);
      draw();
    }
  };
})();
