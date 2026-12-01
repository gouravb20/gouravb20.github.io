// Evals for AI Engineers - interactive labs, part 1 (chapters 1-2). Depends on labkit.js.
(function () {
  "use strict";
  const { esc, seg, setSeg, wireSegs, ctl, stat, note, hbars, pct } = window.LabKit;
  const D = window.DEMOS;
  const chip = (cls, text) => `<span class="chip ${cls}">${esc(text)}</span>`;
  const block = (cls, title, body) => `<div class="pblock ${cls}"><div class="pblock-h">${esc(title)}</div><pre>${esc(body)}</pre></div>`;

  // =====================================================================
  // Ch1 - Diagnose a gulf from a trace and the team's context
  // =====================================================================
  D.c01ThreeGulfs = {
    title: `Three Gulfs: sort the failures`,
    blurb: `Read each trace and pick the primary gulf. Compare the recommended fixes for cases that produce similar-looking wrong answers.`,
    mount(el) {
      const gulfs = [`Comprehension`, `Specification`, `Generalization`];
      const cases = [
        { title: `Quoted reply`, input: `A new reply asking to verify an email address sits above a long, quoted password-reset thread.`,
          output: `The summary mostly talks about the old password reset.`,
          clue: `The team designed the agent using only clean standalone emails. Nobody has sampled real reply chains yet.`,
          gulf: 0, fix: `Review real reply and forward traces first. Compare the new text, quotes, signatures, and what the model copies from each.` },
        { title: `Wrong name`, input: `The header names Alice Johnson. The body refers to a well-known person.`,
          output: `The summary identifies the person named in the body as the sender.`,
          clue: `Messages with several names are already in the test set. The prompt explicitly says to copy the sender from the header only.`,
          gulf: 2, fix: `Measure wrong-sender frequency. If it is unacceptable, extract the sender directly from metadata.` },
        { title: `Wrong field`, input: `The header includes both a display name and an address.`,
          output: `The summary returns the address, but the support team needed the name.`,
          clue: `The team has reviewed both header fields. The prompt asks for the sender without saying which field to use.`,
          gulf: 1, fix: `Specify the display name and define what to do when it is missing.` },
        { title: `Signature copied`, input: `The message ends with a multilingual signature and a confidentiality footer.`,
          output: `The summary includes the footer as a request.`,
          clue: `The team did not know these signatures or footers appeared in its input stream.`,
          gulf: 0, fix: `Sample across languages and formats. Inspect which parts of the inputs the model treats as requests before changing its instructions.` },
        { title: `Implicit request`, input: `The sender mentions that a problem happened last week but asks only to verify the registered address.`,
          output: `The summary adds a request to investigate the older problem.`,
          clue: `The team knows users mix context and requests, but has not said how to treat implicit requests.`,
          gulf: 1, fix: `Write an explicit rule about whether implicit requests belong in the summary, and show an example.` },
        { title: `Boilerplate returns`, input: `A long email contains a footer pattern the team already recognizes.`,
          output: `The summary repeats the confidentiality notice.`,
          clue: `The prompt already explicitly excludes signature boilerplate. The model usually follows the rule, but still fails on some emails.`,
          gulf: 2, fix: `Use a rule to flag known boilerplate phrases, measure the frequency, and check the effect of a targeted intervention.` }
      ];
      const st = { caseId: 0, guess: -1, answers: cases.map(() => -1) };
      el.innerHTML = `
        <div class="ctl-row">${ctl(`Trace`, seg(`caseId`, cases.map((c, i) => [i, esc(c.title)]), st.caseId))}</div>
        <div class="ctl-row">${ctl(`Primary gulf`, seg(`guess`, gulfs.map((g, i) => [i, esc(g)]), st.guess))}
          <button type="button" class="lab-btn ghost" data-act="reset">Clear answers</button></div>
        <div class="stat-row" data-k="stats" aria-live="polite"></div>
        <div class="lab-grid">
          <div class="lab-panel"><h4>Trace evidence</h4><div data-k="trace"></div></div>
          <div class="lab-panel"><h4>Your diagnosis</h4><div data-k="feedback" aria-live="polite"></div></div>
        </div>`;
      const q = k => el.querySelector(`[data-k="${k}"]`);
      const draw = () => {
        const c = cases[st.caseId];
        const answered = st.answers.filter(a => a >= 0).length;
        const correct = st.answers.filter((a, i) => a === cases[i].gulf).length;
        q(`stats`).innerHTML = stat(`traces sorted`, `${answered} / ${cases.length}`) + stat(`correct diagnoses`, correct);
        q(`trace`).innerHTML = block(`user`, `Input`, c.input) + block(`out`, `Output`, c.output) + block(`ctx`, `What the team knows`, c.clue);
        const ok = st.guess === c.gulf;
        q(`feedback`).innerHTML = st.guess < 0
          ? note(`Pick a gulf. The evidence about the input and the prompt matters as much as the bad output.`)
          : chip(ok ? `ok` : `no`, ok ? `Correct` : `Revise your choice`) +
            note(`<strong>${esc(gulfs[c.gulf])}.</strong> ${esc(c.fix)}`, ok ? `good` : `warn`);
      };
      wireSegs(el, st, key => {
        if (key === `guess`) st.answers[st.caseId] = st.guess;
        st.guess = st.answers[st.caseId];
        setSeg(el, `guess`, st.guess);
        draw();
      });
      el.addEventListener(`click`, e => {
        if (!e.target.closest(`[data-act="reset"]`)) return;
        st.answers.fill(-1);
        st.guess = -1;
        setSeg(el, `guess`, st.guess);
        draw();
      });
      draw();
    }
  };

  // =====================================================================
  // Ch1 - Replay a fixed cohort through Analyze, Measure, Improve
  // =====================================================================
  D.c01EvalLoop = {
    title: `Analyze, Measure, Improve on an email replay`,
    blurb: `Find the failure modes in example traces, measure them on a fixed replay set, then try one or both fixes. Watch which rates move and which stay put.`,
    mount(el) {
      const modes = [
        { key: `signature`, label: `Signature copied`, clue: `The model copied a footer even though the prompt already forbids it.` },
        { key: `request`, label: `Request omitted`, clue: `The summary missed the main ask. The prompt did not specify how to cover requests.` },
        { key: `sender`, label: `Wrong sender`, clue: `The model picked a name from the body despite a header-only rule.` }
      ];
      // Fixed synthetic replays. The signature incidence mirrors the chapter's example.
      // A trace can have multiple failures, so modes are counted independently.
      const cohort = Array.from({ length: 100 }, (_, i) => ({
        signature: i % 13 === 0,
        request: i % 7 === 0,
        sender: i % 17 === 0,
        requestAfter: i % 35 === 0
      }));
      const st = { phase: `analyze`, fix: `prompt`, trace: 0 };
      el.innerHTML = `
        <div class="ctl-row">${ctl(`Phase`, seg(`phase`, [[`analyze`, `Analyze`], [`measure`, `Measure`], [`improve`, `Improve`]], st.phase))}</div>
        <div class="ctl-row" data-k="traceCtl">${ctl(`Read a trace`, seg(`trace`, modes.map((m, i) => [i, esc(m.label)]), st.trace))}</div>
        <div class="ctl-row" data-k="fixCtl">${ctl(`Replay with`, seg(`fix`, [[`prompt`, `Clarify requests`], [`metadata`, `Read sender metadata`], [`both`, `Both`]], st.fix))}</div>
        <div class="stat-row" data-k="stats" aria-live="polite"></div>
        <div class="lab-grid">
          <div class="lab-panel"><h4 data-k="plotTitle"></h4><div data-k="plot"></div></div>
          <div class="lab-panel"><h4>Next decision</h4><div data-k="next"></div></div>
        </div>`;
      const q = k => el.querySelector(`[data-k="${k}"]`);
      const counts = fix => modes.map(({ key }) => cohort.filter(row => {
        if (key === `sender` && (fix === `metadata` || fix === `both`)) return false;
        if (key === `request` && (fix === `prompt` || fix === `both`)) return row.requestAfter;
        return row[key];
      }).length);
      const baseline = counts(`baseline`);
      const draw = () => {
        const analyzing = st.phase === `analyze`;
        const improving = st.phase === `improve`;
        q(`traceCtl`).hidden = !analyzing;
        q(`fixCtl`).hidden = !improving;
        // The existing .ctl-row sets display explicitly, so hide its contents as well.
        q(`traceCtl`).style.display = analyzing ? `` : `none`;
        q(`fixCtl`).style.display = improving ? `` : `none`;
        q(`plotTitle`).textContent = analyzing ? `Trace notes` : improving ? `Fixed replay: before and after` : `Baseline per-mode rates`;
        if (analyzing) {
          const trace = modes[st.trace];
          q(`stats`).innerHTML = stat(`candidate failure modes`, modes.length);
          q(`plot`).innerHTML = block(`ctx`, trace.label, trace.clue);
          q(`next`).innerHTML = note(`A few traces help you name the failures, not estimate their frequency. Clarify obvious specification gaps before investing in long-term automated checks.`);
          return;
        }
        const current = improving ? counts(st.fix) : baseline;
        const rate = n => n / cohort.length;
        q(`stats`).innerHTML = stat(`synthetic traces replayed`, cohort.length) +
          stat(`signature flag rate`, pct(rate(current[0])));
        q(`plot`).innerHTML = modes.map((m, i) => `<div class="pblock"><div class="pblock-h">${esc(m.label)}</div>` +
          hbars(improving ? [
            { label: `Before`, value: rate(baseline[i]), text: pct(rate(baseline[i])), cls: `muted` },
            { label: `After`, value: rate(current[i]), text: pct(rate(current[i])), cls: current[i] < baseline[i] ? `good` : `warn` }
          ] : [{ label: `Flag rate`, value: rate(current[i]), text: `${current[i]} / ${cohort.length}` }], 0.2) + `</div>`).join(``);
        q(`next`).innerHTML = note(improving
          ? `The fixes target requests and sender extraction, not signatures. Go back to Analyze and inspect later traces before deciding what to change next.`
          : `Each rate is flagged traces divided by replayed traces for that mode. The chapter reports an 8% signature flag rate across thousands of outputs after clarifying the prompt. This synthetic replay reproduces that rate with a smaller denominator; its other rates and fix effects are invented.`);
      };
      wireSegs(el, st, draw);
      draw();
    }
  };

  // =====================================================================
  // Ch2 - Inject a fault as the agent acquires new components
  // =====================================================================
  D.c02AgentSpectrum = {
    title: `Agent spectrum: find the first break`,
    blurb: `Move from a single call to a model-driven loop. Inject a fault at the selected stage or after it, then compare the trace and the visible outcome.`,
    mount(el) {
      const stages = [
        { label: `Single call`, step: `Instruction and email reach the model.`, use: `The summary reports the login problem.`,
          fault: `The prompt does not say to exclude quoted replies.`, misuse: `The prompt is clear, but the summary copies a quoted reply.`,
          fail: `An old request is presented as current.`, check: `Compare the exact prompt and email with the answer.` },
        { label: `Conversation`, step: `The previous dialogue and original email reach the follow-up call.`, use: `The answer says the sender wants a callback.`,
          fault: `History trimming drops the original email.`, misuse: `The model receives the email but ignores the requested contact method.`,
          fail: `The agent cannot reliably answer how the sender wants to be contacted.`, check: `Check which turns reached the model and which roles they used.` },
        { label: `Retrieval`, step: `Search returns the past password-reset ticket.`, use: `The summary links the new email to the unresolved reset.`,
          fault: `Search returns a ticket about changing the phone number.`, misuse: `The right ticket is in the prompt, but the model treats the reset as completed.`,
          fail: `The summary misstates the history of the login problem.`, check: `Inspect the ranking and the passages passed to the model before judging how the model used them.` },
        { label: `Tools`, step: `The model passes the callback as a string. The runtime returns its standardized form.`, use: `The summary uses the standardized callback.`,
          fault: `The call passes a number instead of a string. Argument validation rejects it.`, misuse: `The tool returns the right number, but the model transcribes it incorrectly.`,
          fail: `The summary lacks a usable standardized callback.`, check: `Inspect the tool choice, arguments, result, and how the final answer uses it.` },
        { label: `Agent loop`, step: `The model retrieves the past ticket, then normalizes the callback.`, use: `The model issues a final summary with context and callback.`,
          fault: `The model keeps requesting the same ticket until it hits the step cap.`, misuse: `The model gets the right ticket and callback, but writes the final summary without the callback.`,
          fail: `The agent does not deliver a complete summary.`, check: `Inspect action choices, intermediate observations, and the stopping decision.` }
      ];
      const st = { stage: 0, fault: `clean` };
      el.innerHTML = `
        <div class="ctl-row">${ctl(`Agent design`, seg(`stage`, stages.map((s, i) => [i, esc(s.label)]), st.stage))}</div>
        <div class="ctl-row">${ctl(`Fault injection`, seg(`fault`, [[`clean`, `None`], [`step`, `Break this step`], [`use`, `Mishandle its result`]], st.fault))}</div>
        <div class="stat-row" data-k="stats" aria-live="polite"></div>
        <div class="lab-grid">
          <div class="lab-panel"><h4>Synthetic trace excerpt</h4><div data-k="trace"></div></div>
          <div class="lab-panel"><h4>Where to evaluate</h4><div data-k="check"></div></div>
        </div>`;
      const q = k => el.querySelector(`[data-k="${k}"]`);
      const draw = () => {
        const s = stages[st.stage];
        const clean = st.fault === `clean`;
        const stepFailed = st.fault === `step`;
        const input = `I still cannot log in. Please call me back at (415) 555-9021.\n\nQuoted earlier reply: Please update my old mailing address.`;
        const cap = 10;
        const actions = [];
        if (st.stage === 4) {
          for (let i = 0; i < cap; i++) {
            if (stepFailed || i === 0) actions.push(`Retrieve ticket: reset still unresolved.`);
            else if (i === 1) actions.push(`Normalize callback: +14155559021.`);
            else {
              actions.push(`Return the summary and stop.`);
              break;
            }
          }
        }
        const stopsAtCap = actions.length === cap;
        q(`stats`).innerHTML = stat(`end-to-end outcome`, clean ? `Pass` : `Fail`, clean ? `good` : `bad`) +
          (actions.length ? stat(`loop steps used (cap: ${cap})`, actions.length, stopsAtCap ? `warn` : ``) : ``);
        q(`trace`).innerHTML = block(`user`, `Email excerpt`, input) +
          block(stepFailed ? `bad` : `ctx`, s.label, stepFailed ? s.fault : s.step) +
          (actions.length ? block(`ctx`, `Action log`, actions.map((a, i) => `${i + 1}. ${a}`).join(`\n`)) : ``) +
          (st.fault === `use` ? block(`bad`, `Incorrect use`, s.misuse) : ``) +
          block(clean ? `out` : `bad`, `Visible outcome`, clean ? s.use : s.fail);
        const reason = clean ? `This run passed. A passing answer does not exercise every possible path.`
          : stepFailed ? `The failure starts at the selected stage, before the final result can be trusted.`
            : `The selected stage succeeded. Its evidence was present, but the model used it incorrectly.`;
        q(`check`).innerHTML = note(`<strong>${esc(reason)}</strong> ${esc(s.check)}`, clean ? `good` : `warn`) +
          note(st.stage === 4
            ? `The cap of 10 is from the chapter's example, not a recommended default. The step counts here are a fixed scenario, not production measurements.`
            : `These are example configurations. Retrieval and tools can be added independently; this is not a required build order.`);
      };
      wireSegs(el, st, draw);
      draw();
    }
  };

  // =====================================================================
  // Ch2 - Keep summaries fixed; change the evaluation question
  // =====================================================================
  D.c02EvalModes = {
    title: `Absolute vs comparative: can the winner ship?`,
    blurb: `Judge the same synthetic summaries against a release rubric or compare them head to head. Change the absolute standard and see why its verdict can disagree with preference.`,
    mount(el) {
      const cases = [
        { title: `Account access`, email: `Alice: Please reset my password, verify my registered address, and call me back.`,
          targets: [`Reset password`, `Verify address`, `Call back`],
          outputs: [
            { text: `Alice asks for a password reset.`, hits: [0], extra: `` },
            { text: `Alice asks for a password reset and wants her registered address verified.`, hits: [0, 1], extra: `` }
          ] },
        { title: `Contact details`, email: `Ravi: Please verify my phone number and confirm my email address.`,
          targets: [`Verify phone`, `Confirm email`],
          outputs: [
            { text: `Ravi wants his phone and email confirmed.`, hits: [0, 1], extra: `` },
            { text: `Ravi wants both contact details confirmed so he can close his account.`, hits: [0, 1], extra: `Close his account` }
          ] },
        { title: `Callback`, email: `Mina: Please call me when the reset is finished.`,
          targets: [`Call after reset`],
          outputs: [
            { text: `Mina asks for a call once the reset is done.`, hits: [0], extra: `` },
            { text: `Mina would like a callback after the reset.`, hits: [0], extra: `` }
          ] }
      ];
      const st = { caseId: 0, mode: `absolute`, bar: `release` };
      el.innerHTML = `
        <div class="ctl-row">${ctl(`Email`, seg(`caseId`, cases.map((c, i) => [i, esc(c.title)]), st.caseId))}</div>
        <div class="ctl-row">${ctl(`Evaluation`, seg(`mode`, [[`absolute`, `Absolute`], [`compare`, `Comparative`]], st.mode))}
          <span data-k="barCtl">${ctl(`Absolute rubric`, seg(`bar`, [[`release`, `All key requests`], [`draft`, `Any key request`]], st.bar))}</span></div>
        <div class="stat-row" data-k="stats" aria-live="polite"></div>
        <div class="lab-grid">
          <div class="lab-panel"><h4>Same source and outputs</h4><div data-k="samples"></div></div>
          <div class="lab-panel"><h4>Scoring evidence</h4><div data-k="score"></div></div>
        </div>
        <div data-k="note"></div>`;
      const q = k => el.querySelector(`[data-k="${k}"]`);
      const draw = () => {
        const c = cases[st.caseId];
        const absolute = st.mode === `absolute`;
        const min = st.bar === `release` ? c.targets.length : 1;
        const [a, b] = c.outputs;
        const pass = o => !o.extra && o.hits.length >= min;
        // Prefer grounded summaries first, then compare coverage. Neither order requires a release threshold.
        const preference = Number(!a.extra) - Number(!b.extra) || a.hits.length - b.hits.length;
        const verdict = preference > 0 ? `A wins` : preference < 0 ? `B wins` : `Tie`;
        q(`barCtl`).hidden = !absolute;
        q(`stats`).innerHTML = absolute
          ? stat(`Prompt A`, pass(a) ? `Pass` : `Fail`, pass(a) ? `good` : `bad`) +
            stat(`Prompt B`, pass(b) ? `Pass` : `Fail`, pass(b) ? `good` : `bad`)
          : stat(`Pairwise verdict`, verdict);
        q(`samples`).innerHTML = block(`user`, `Original email`, c.email) +
          block(`out`, `Prompt A`, a.text) + block(`out`, `Prompt B`, b.text);
        q(`score`).innerHTML = c.outputs.map((o, i) => {
          const missing = c.targets.filter((_, j) => !o.hits.includes(j));
          return block(o.extra ? `bad` : `ctx`, i ? `Prompt B` : `Prompt A`, [
            `Key requests captured: ${o.hits.length} / ${c.targets.length}`,
            `Missing: ${missing.join(`; `) || `None`}`,
            `Unsupported claim: ${o.extra || `None`}`
          ].join(`\n`));
        }).join(``);
        q(`note`).innerHTML = note(absolute
          ? `Both rubrics disallow unsupported claims. This criterion checks the original email, not a canonical summary. The toy evidence labels stand in for a human or automated rubric check.`
          : `This toy pairwise rule prefers a grounded answer over one with an unsupported claim, then prefers greater request coverage. Try Account access: B wins here, but under the all-requests rubric both outputs fail.`);
      };
      wireSegs(el, st, draw);
      draw();
    }
  };
})();
