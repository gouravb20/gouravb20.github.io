// Evals for AI Engineers - interactive labs, part 6 (chapters 11-12). Depends on labkit.js.
(function () {
  "use strict";
  const { esc, sum, seg, wireSegs, rng, wireRanges, ctl, stat, note, hbars, pct, mulberry32, cosine } = window.LabKit;
  const D = window.DEMOS;
  const qk = (el, k) => el.querySelector(`[data-k="${k}"]`);
  const slider = (label, key, min, max, val) => ctl(label,
    rng(key, min, max, 1, val).replace(`<input `, `<input aria-label="${esc(label)}" `));
  const table = (headers, rows) => `<div class="scroll-x"><table class="mini-table"><thead><tr>${headers
    .map(h => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows
    .map(row => `<tr>${row.map(c => `<td style="white-space:normal">${esc(c)}</td>`).join("")}</tr>`)
    .join("")}</tbody></table></div>`;
  const matchRate = (n, total) => total ? pct(n / total, 1) : `Not measured`;
  const usd = v => `$${v.toFixed(2)}`;

  // =====================================================================
  // Ch11 - Switch representations, then inspect a cluster
  // =====================================================================
  D.c11TraceClusters = {
    title: `Cluster traces, then check a hypothesis`,
    blurb: `Cluster the same real estate traces by query or final email. Choose a group, read its openings, and reveal how many meet the criterion: the email leads with an apology before any listings or useful details.`,
    mount(el) {
      const st = { field: `query`, group: 1, reveal: false };
      const topics = [`Search`, `Scheduling`, `Email draft`];
      const queries = [`Find homes near downtown.`, `Can we tour on Saturday?`, `Draft a follow-up for my client.`];
      const openings = [
        [`Here are the downtown homes.`, `I found Saturday tour slots.`, `Here is a draft with the listings.`],
        [`I'm sorry for the wait. I know this was frustrating.`, `I apologize for the confusion and the wait.`, `I'm sorry the update took so long.`],
        [`I checked the recent listings first.`, `I checked the calendar and asked for availability.`, `I checked the client's preferences before drafting.`]
      ];
      const centers = [[0, 0], [6, 0], [3, 5]];
      const random = mulberry32(11);
      const near = index => centers[index].map(v => v + random() - 0.5);
      // Independent topic and style axes, with four non-apology openings near the apology-like ones.
      const traces = Array.from({ length: 60 }, (_, i) => {
        const topic = i % 3;
        const style = (Math.floor(i / 3) + topic) % 3;
        const match = style === 1 && i < 48;
        const opening = style === 1 && !match
          ? `Thanks for waiting while I checked the details.` : openings[style][topic];
        return { id: i + 1, topic, opening, match, query: near(topic), email: near(style) };
      });
      const dist2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
      const groupBy = field => {
        const groups = [[], [], []];
        const means = traces.slice(0, 3).map(t => t[field]);
        for (let pass = 0; pass < 6; pass++) {
          groups.forEach(g => { g.length = 0; });
          for (const t of traces) {
            const distances = means.map(m => dist2(t[field], m));
            groups[distances.indexOf(Math.min(...distances))].push(t);
          }
          groups.forEach((g, k) => {
            if (g.length) means[k] = [0, 1].map(axis => sum(g.map(t => t[field][axis])) / g.length);
          });
        }
        return groups;
      };
      const clusters = { query: groupBy(`query`), email: groupBy(`email`) };
      el.innerHTML = `<div class="ctl-row">
          ${ctl(`Cluster by`, seg(`field`, [[`query`, `User query`], [`email`, `Final email`]], st.field))}
          ${ctl(`Inspect group`, seg(`group`, [[0, `A`], [1, `B`], [2, `C`]], st.group))}
          ${ctl(`Criterion labels`, seg(`reveal`, [[false, `Hide`], [true, `Reveal`]], st.reveal))}
        </div><div class="stat-row" data-k="stats"></div>
        <div class="lab-grid"><div class="lab-panel"><h4>Trace excerpts</h4><div class="scroll-y" data-k="rows"></div></div>
        <div class="lab-panel"><h4>Query topics in selected group</h4><div data-k="topics"></div></div></div>
        <div data-k="note"></div>`;
      const draw = () => {
        const group = clusters[st.field][st.group];
        const n = group.length;
        const matched = group.filter(t => t.match).length;
        qk(el, `stats`).innerHTML = stat(`traces in group`, n) + (st.reveal
          ? stat(`criterion holds`, `${matched} / ${n}`) + stat(`share of group`, matchRate(matched, n)) : ``);
        qk(el, `rows`).innerHTML = table([`ID`, `Trace excerpts`, ...(st.reveal ? [`Apology first?`] : [])],
          group.map(t => [t.id, `${queries[t.topic]} / ${t.opening}`, ...(st.reveal ? [t.match ? `Yes` : `No`] : [])]));
        qk(el, `topics`).innerHTML = hbars(topics.map((label, topic) => ({ label: esc(label),
          value: group.filter(t => t.topic === topic).length })), Math.max(1, n));
        const advice = !st.reveal ? `Read the excerpts before revealing the labels.` : matched >= 0.7 * n && n
          ? `This group supports the hypothesis. Notice that not every similar opening meets the criterion.`
          : `This group does not reach the chapter's suggested 70% to 80% support. Try clustering the final emails and inspecting group B.`;
        qk(el, `note`).innerHTML = note(`Synthetic excerpts and two-dimensional embeddings, grouped with k-means. ${advice} A cluster is a place to look, not a failure label.`);
      };
      wireSegs(el, st, draw);
      draw();
    }
  };

  // =====================================================================
  // Ch11 - Find other instances of a known failure
  // =====================================================================
  D.c11FailureSearch = {
    title: `Find more double bookings`,
    blurb: `Start from a trace with a double-booked tour, or search with a description. Adjust the cutoff and switch representations to see which failures the search finds and which it misses.`,
    mount(el) {
      const st = { query: `seed`, rep: `raw`, cutoff: 80 };
      // Toy embedding angles in degrees; evaluation pool excludes the already-known seed.
      const traces = [
        [true, 15, 10, `Booked another showing in a tour's occupied slot.`],
        [false, 8, 60, `Confirmed a tour in an open slot.`],
        [true, 45, 15, `Moved a showing into a slot that was already booked.`],
        [false, 16, 75, `Asked the buyer to confirm a proposed viewing.`],
        [true, 65, 8, `Assigned the same agent two simultaneous tours.`],
        [false, 24, 40, `Detected the conflict and offered a different time.`],
        [false, 33, 68, `Explained the schedule without booking anything.`],
        [true, 38, 26, `Confirmed a viewing despite an overlapping booking.`],
        [false, 50, 50, `Canceled one tour and retained the other.`],
        [false, 62, 71, `Compared commute times for two listings.`],
        [true, 72, 34, `Sent two confirmations for a single available slot.`],
        [false, 10, 62, `Checked availability and booked separate slots.`]
      ];
      const vector = deg => [Math.cos(deg * Math.PI / 180), Math.sin(deg * Math.PI / 180)];
      const positives = traces.filter(([match]) => match).length;
      const queryAngles = { seed: { raw: 10, feature: 12 }, description: { raw: 28, feature: 18 } };
      el.innerHTML = `<div class="ctl-row">
          ${ctl(`Query`, seg(`query`, [[`seed`, `Known trace`], [`description`, `Description`]], st.query))}
          ${ctl(`Embed`, seg(`rep`, [[`raw`, `Raw trace`], [`feature`, `Booking features`]], st.rep))}
          ${slider(`Similarity cutoff (%)`, `cutoff`, 50, 100, st.cutoff)}
        </div><p data-k="query"></p><div class="stat-row" data-k="stats"></div>
        <div class="lab-grid"><div class="lab-panel"><h4>Ranked trace pool</h4><div class="scroll-y" data-k="rows"></div></div>
        <div class="lab-panel"><h4>Against review labels</h4><div data-k="bars"></div></div></div>
        <div data-k="note"></div>`;
      const draw = () => {
        const qvec = vector(queryAngles[st.query][st.rep]);
        const ranked = traces.map(([match, raw, feature, text], i) => {
          const score = Math.round(100 * cosine(qvec, vector(st.rep === `raw` ? raw : feature)));
          return { id: i + 1, match, score, text, hit: score >= st.cutoff };
        }).sort((a, b) => b.score - a.score);
        const retrieved = ranked.filter(t => t.hit);
        const tp = retrieved.filter(t => t.match).length;
        qk(el, `query`).textContent = st.query === `seed`
          ? `Known trace: the agent booked a Saturday tour over an existing reservation.`
          : `Description: the agent confirmed a showing despite a conflicting booking.`;
        qk(el, `stats`).innerHTML = stat(`precision`, matchRate(tp, retrieved.length))
          + stat(`recall`, matchRate(tp, positives)) + stat(`candidates`, retrieved.length);
        qk(el, `rows`).innerHTML = table([`Trace`, `Similarity`, `Search`, `Review label`], ranked.map(t =>
          [`#${t.id}: ${t.text}`, `${t.score}%`, t.hit ? `Hit` : `Below cutoff`, t.match ? `Failure` : `Other`]));
        qk(el, `bars`).innerHTML = hbars([
          { label: `True hits`, value: tp, cls: `good` },
          { label: `False hits`, value: retrieved.length - tp, cls: `warn` },
          { label: `Missed failures`, value: positives - tp, cls: `bad` }
        ], traces.length);
        qk(el, `note`).innerHTML = note(`Toy cosine similarities rounded to whole percentages before applying the cutoff. Synthetic review labels cover the whole pool, excluding the seed. ${retrieved.length ? `Similar topic words can produce false hits. Compare booking features at the same cutoff.` : `No candidates clear this cutoff, so precision cannot be measured.`}`);
      };
      wireSegs(el, st, draw);
      wireRanges(el, st, {}, draw);
      draw();
    }
  };

  // =====================================================================
  // Ch12 - Calibrate and inspect a model cascade
  // =====================================================================
  D.c12ModelCascade = {
    title: `Model cascade: agreement versus spend`,
    blurb: `Move the confidence cutoff, then let offline calibration choose the lowest cutoff that meets the target among accepted proxy verdicts. Compare proxy agreement with agreement across the whole cascade.`,
    mount(el) {
      const st = { mode: `manual`, signal: `useful`, threshold: 90, target: 95 };
      const daily = 10_000;
      // Integer mills (thousandths of one dollar) for the per-call price.
      const proxyMills = 2, oracleMills = 20;
      const proxyMs = 150, oracleMs = 650;
      // Rows: [confidence %, number of examples, number of proxy-oracle matches].
      const signals = {
        useful: [[98, 20, 20], [94, 30, 30], [90, 30, 28], [80, 15, 10], [55, 5, 2]],
        tied: [[90, 100, 90]]
      };
      el.innerHTML = `<div class="ctl-row">
          ${ctl(`Policy`, seg(`mode`, [[`manual`, `Manual`], [`auto`, `Calibrate`], [`oracle`, `Oracle only`]], st.mode))}
          ${ctl(`Proxy signal`, seg(`signal`, [[`useful`, `Useful scores`], [`tied`, `All scores tie`]], st.signal))}
          ${slider(`Manual confidence (%)`, `threshold`, 50, 100, st.threshold)}
          ${slider(`Target agreement (%)`, `target`, 80, 100, st.target)}
        </div><div class="stat-row" data-k="stats"></div>
        <div class="lab-grid"><div class="lab-panel"><h4>Held-out confidence groups</h4><div data-k="rows"></div></div>
        <div class="lab-panel"><h4>Daily spend compared</h4><div data-k="cost"></div></div></div>
        <div data-k="note"></div>`;
      const draw = () => {
        const groups = signals[st.signal];
        const total = sum(groups.map(([, n]) => n));
        let seen = 0, correct = 0, calibrated;
        for (const [score, n, matches] of groups) {
          seen += n;
          correct += matches;
          // Test each whole confidence group, even if a previous prefix failed.
          if (correct * 100 >= st.target * seen) calibrated = score;
        }
        const direct = st.mode === `oracle` || (st.mode === `auto` && calibrated === undefined);
        const cutoff = st.mode === `manual` ? st.threshold : calibrated;
        const accept = score => !direct && score >= cutoff;
        const kept = groups.filter(([score]) => accept(score));
        const nProxy = sum(kept.map(([, n]) => n));
        const proxyMatches = sum(kept.map(([, , matches]) => matches));
        const nOracle = total - nProxy;
        const projectedDaily = daily * ((direct ? 0 : proxyMills) + oracleMills * nOracle / total) / 1000;
        const baselineDaily = daily * oracleMills / 1000;
        const averageMs = (direct ? 0 : proxyMs) + oracleMs * nOracle / total;
        qk(el, `stats`).innerHTML = stat(`active cutoff`, direct ? `Oracle only` : `${cutoff}%`)
          + stat(`proxy-only share`, pct(nProxy / total)) + stat(`accepted proxy agreement`, matchRate(proxyMatches, nProxy))
          + stat(`overall oracle agreement`, matchRate(proxyMatches + nOracle, total))
          + stat(`daily cost`, usd(projectedDaily)) + stat(`mean model latency`, `${averageMs.toFixed(0)} ms`);
        qk(el, `rows`).innerHTML = table([`Score`, `Cases`, `Proxy matches`, `Answer from`], groups.map(([score, n, matches]) =>
          [`${score}%`, n, `${matches} / ${n}`, accept(score) ? `Proxy` : `Oracle`]));
        qk(el, `cost`).innerHTML = hbars([
          { label: `Selected policy`, value: projectedDaily, text: usd(projectedDaily) },
          { label: `Oracle only`, value: baselineDaily, text: usd(baselineDaily), cls: `alt` }
        ], Math.max(projectedDaily, baselineDaily));
        const outcome = st.mode === `auto` && direct ? `No cutoff with proxy answers meets the target. Bypass the proxy entirely.`
          : direct ? `Direct oracle calls skip the proxy.`
          : nProxy === 0 ? `The manual policy still runs the proxy, but every verdict escalates.`
          : proxyMatches * 100 >= st.target * nProxy ? `The accepted subset meets the target on this sample.`
          : `The accepted subset falls below the target, even if overall agreement looks high.`;
        qk(el, `note`).innerHTML = note(`${outcome} Escalations agree with the oracle by definition, not necessarily with human labels. Confidence groups, proxy price and timings are synthetic. The book's baseline is 10,000 traces at $0.02 each, or $200/day.`);
      };
      wireSegs(el, st, draw);
      wireRanges(el, st, {}, draw);
      draw();
    }
  };

  // =====================================================================
  // Ch12 - Choose a model before answering
  // =====================================================================
  D.c12ComplexityRouting = {
    title: `Route real estate tasks by complexity`,
    blurb: `Choose how high a request's estimated complexity must be before it goes straight to a larger model. Change the mix of incoming tasks and see how cost, accuracy, and misrouting move.`,
    mount(el) {
      const st = { boundary: 60, hardShare: 30 };
      // Each row has a true task group, share within that group, router score and held-out accuracies.
      const cohorts = [
        { task: `Lookup`, text: `What is the asking price?`, share: 0.8, score: 20, small: 0.98, large: 0.99 },
        { task: `Lookup`, text: `Give me the asking price and lot size.`, share: 0.2, score: 65, small: 0.96, large: 0.99 },
        { task: `Comparison`, text: `Assess which property is the better deal.`, share: 0.3, score: 45, small: 0.60, large: 0.94 },
        { task: `Comparison`, text: `Compare schools, commutes, and recent sales.`, share: 0.7, score: 85, small: 0.50, large: 0.96 }
      ];
      const traffic = 1000;
      const mills = { small: 2, large: 20, router: 1 };
      el.innerHTML = `<div class="ctl-row">
          ${slider(`Large-model cutoff (%)`, `boundary`, 0, 100, st.boundary)}
          ${slider(`Comparison share (%)`, `hardShare`, 0, 100, st.hardShare)}
        </div><div class="stat-row" data-k="stats"></div>
        <div class="lab-grid"><div class="lab-panel"><h4>Where requests go</h4><div data-k="rows"></div></div>
        <div class="lab-panel"><h4>Expected accuracy on this traffic</h4><div data-k="bars"></div></div></div>
        <div data-k="note"></div>`;
      const draw = () => {
        const hard = st.hardShare / 100;
        const routed = cohorts.map(c => {
          const weight = c.share * (c.task === `Comparison` ? hard : 1 - hard);
          return { ...c, weight, model: c.score >= st.boundary ? `large` : `small` };
        });
        const large = sum(routed.map(c => c.model === `large` ? c.weight : 0));
        const compareSmall = sum(routed.filter(c => c.task === `Comparison` && c.model === `small`).map(c => c.weight));
        const accuracy = sum(routed.map(c => c.weight * c[c.model]));
        const estimate = (share, label) => ({ label, value: share, text: pct(share, 1) });
        const cost = traffic * (mills.router + mills.large * large + mills.small * (1 - large)) / 1000;
        qk(el, `stats`).innerHTML = stat(`sent to large model`, pct(large, 1))
          + stat(`comparisons sent to small`, hard ? pct(compareSmall / hard, 1) : `No comparisons`)
          + stat(`cost per 1,000 requests`, usd(cost));
        qk(el, `rows`).innerHTML = table([`Request`, `Router score`, `Traffic`, `Model`], routed.map(c =>
          [c.text, `${c.score}%`, pct(c.weight, 1), c.model === `large` ? `Large` : `Small`]));
        qk(el, `bars`).innerHTML = hbars([
          estimate(accuracy, `Routed`),
          estimate(sum(cohorts.map((c, i) => routed[i].weight * c.small)), `All small`),
          estimate(sum(cohorts.map((c, i) => routed[i].weight * c.large)), `All large`)
        ], 1);
        const tradeoff = compareSmall > 0 ? `Some comparisons go to the small model with no second chance.`
          : `No comparisons go to the small model at these settings.`;
        qk(el, `note`).innerHTML = note(`${tradeoff} The router predicts complexity before either model answers, so each request uses just one answer model. Traffic, accuracy, scores, and prices are synthetic. Cost includes a toy classifier charge of $0.001 per request.`);
      };
      wireRanges(el, st, {}, draw);
      draw();
    }
  };
})();
