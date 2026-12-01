// Deep dive: Chapter 6, Evaluating Multi-Turn Conversations. Format: DeepDive in public/shared/notes.d.ts; guide: "Writing a deep dive" in README.md.
window.DEEP = window.DEEP || {};
DEEP.ch6 = {
  hook: `<p>A movie assistant asks what you like. You say sci-fi. It remembers long enough to ask about actors, then suggests a romantic comedy. The earlier replies look reasonable when read alone, but you still did not get the movie you asked for.</p><p>You will learn to score the whole conversation, trace a failure back to the evidence the agent saw, and test whether the same failure needs a conversation to occur. You will also build test sets that cover long chats and test what happens when users change their minds.</p>`,
  sections: [
    {
      id: `session-turn-and-coherence`, title: `Score the session before the individual replies`, kicker: `Evaluation levels`,
      blocks: [
        { type: `problem`, html: `<p>A <strong>turn</strong> is one user message and its corresponding agent response. A <strong>session</strong> is the full conversation. If you average the quality of turns, a session with lots of helpful exchanges and no useful outcome can look better than one that simply delivers the result.</p>` },
        { type: `idea`, html: `<p>Start with one session-level Pass or Fail: did the conversation achieve the user's intended goal? Use turn review and coherence checks to explain failures, not to vote on the session verdict.</p>` },
        { type: `text`, html: `<p>Start at the end and look for evidence that the task was completed. In a peer-feedback assistant, appropriate prompts may help a colleague think through an experience, but the task can still fail if the exchange yields no useful feedback. Then read the turns that contributed to the outcome. Ask whether a specific reply was relevant, correct, and appropriate in context. Finally, check <strong>coherence</strong>, how well information and commitments carry across turns. You are looking for relationships: did a later recommendation honor a preference from earlier, and did the agent remember which steps were already complete?</p>` },
        { type: `diagram`, title: `One verdict with two diagnostic views`, caption: `The session score tells you which conversations did not achieve the goal. Examine particular replies and the links between turns to find out why.`, svg: `<svg viewBox="0 0 580 164" role="img" aria-label="A failing session leads to inspection of individual turns and cross-turn coherence">
<defs><marker id="ev6-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><polygon points="0,0 10,5 0,10" style="fill: var(--dg-line)"/></marker></defs>
<rect x="192" y="16" width="196" height="47" rx="8" style="fill: var(--dg-bad-soft); stroke: var(--dg-bad)"/>
<text x="290" y="45" text-anchor="middle" font-size="15" style="fill: var(--dg-ink)">Session fails the goal</text>
<line x1="244" y1="66" x2="136" y2="102" style="stroke: var(--dg-line)" marker-end="url(#ev6-arrow)"/>
<line x1="336" y1="66" x2="444" y2="102" style="stroke: var(--dg-line)" marker-end="url(#ev6-arrow)"/>
<rect x="22" y="108" width="228" height="40" rx="8" style="fill: var(--dg-1-soft); stroke: var(--dg-1)"/>
<rect x="330" y="108" width="228" height="40" rx="8" style="fill: var(--dg-2-soft); stroke: var(--dg-2)"/>
<text x="136" y="133" text-anchor="middle" font-size="14" style="fill: var(--dg-ink)">Which reply went wrong?</text>
<text x="444" y="133" text-anchor="middle" font-size="14" style="fill: var(--dg-ink)">What did not carry over?</text>
</svg>` },
        { type: `lab`, id: `c06SessionVsTurn`, caption: `Select “More clarification” and inspect the last reply. All turns are appropriate, but the session still fails. Switch to “Matching genre” to see what evidence changes the verdict.` },
        { type: `realworld`, items: [{ org: `Laban et al. (2025)`, title: `Same facts, different delivery`, html: `<p>The study compared giving all the information at once with revealing the same information over several messages. Accuracy fell by an average of 39% across six tasks in the multi-turn setup. The study attributed more of the decline to unreliability than to loss of raw ability: models often settled on early guesses and did not revise them in light of later information. This is evidence from that study, not a predicted drop for your agent.</p>` }] },
        { type: `quiz`, q: `In a completed movie session, every reply is appropriate for its turn, but the last reply asks another question and no movie was ever suggested. The rubric requires a matching recommendation by the end. How should you score it?`, options: [`Pass because every turn was appropriate.`, `Pass because the assistant acknowledged the genre earlier.`, `Fail both the session and every turn because nothing was delivered.`, `Fail the session while retaining any turn-level passes.`], answer: 3, explain: `The unit of success is the conversation and its outcome. Relevant clarifying questions can be locally appropriate without delivering a recommendation, so a failed session does not require every turn to fail.` }
      ]
    },
    {
      id: `diagnose-coherence-and-memory`, title: `Distinguish lost context, drift, and stale memory`, kicker: `Trace the cause`,
      blocks: [
        { type: `problem`, html: `<p>When an assistant ignores a preference, it is tempting to report that it forgot. That label hides several mechanisms. The preference might be absent from the actual model input, present but ignored, or retrieved from memory even though the user replaced it.</p>` },
        { type: `idea`, html: `<p>Inspect what the agent could see at the failing turn before choosing a fix. If the application carries facts across sessions, test the memory store and the behavior it produces separately.</p>` },
        { type: `text`, html: `<p>For <strong>anchoring</strong>, look for an early answer that survives information that should overturn it. Test a prompt that makes the agent reconsider the current constraints before answering. For <strong>context truncation</strong>, inspect what the application actually sent. If it removed the genre preference to fit the context window, the maximum input the model can see, telling the model to pay closer attention cannot restore that fact. Try retaining it in a summary or surfacing it through memory. With <strong>instruction drift</strong>, rules that worked earlier are still present but are followed less reliably later. Test whether restating key guidance helps.</p><p>Across sessions, a memory system can inject information from a stored summary or a record of facts. Use fresh sessions so the agent cannot pass by rereading the current conversation. Illustratively, tell a personal assistant you prefer morning meetings and dislike seafood. Check the stored preference, then ask about scheduling in a new session. Only the meeting preference should be relevant. Change your availability to afternoons and then start another scheduling session to check that the update was used.</p>` },
        { type: `table`, title: `Four separate tests for persistent memory`, headers: [`Question`, `Evidence to check`], rows: [
          [`Storage`, `The newly stated fact appears in the store after the session.`],
          [`Retrieval`, `A fresh scheduling session retrieves the meeting preference, not unrelated food preferences.`],
          [`Update`, `After a correction, later behavior uses the new preference instead of the older one.`],
          [`Staleness`, `An old address is expired or reconfirmed rather than assumed current.`]
        ] },
        { type: `text`, html: `<p>Saving the right fact does not establish that it is retrieved. Retrieving it does not establish that it is used. When a test fails, inspect the store, the retrieved evidence, and the final output in that order. A stale fact can still be retrievable, which is why a test for storage alone misses the problem.</p>` },
        { type: `quiz`, q: `A late recommendation ignores a preference. The full trace records it, but the assembled input sent to the model omits that earlier turn. What would you test first?`, options: [`Restate the original system rule without restoring the missing preference.`, `Retain or summarize the preference and rerun the failing prefix.`, `Raise the turn-level passing threshold to expose the problem sooner.`, `Retire the preference as stale because it was stated earlier.`], answer: 1, explain: `The missing fact is evidence of truncation. Restore it and test whether the recommendation changes. Repeating a rule about honoring preferences cannot recover an unseen preference, and age within a chat is not evidence that the user revoked it.` }
      ]
    },
    {
      id: `collect-and-isolate`, title: `Collect traces and isolate the failing turn`, kicker: `Practical diagnosis`,
      blocks: [
        { type: `problem`, html: `<p>A wrong answer found in a long session is not necessarily a long-session bug. If you redesign the conversation memory before checking that the assistant knows the correct policy at all, you can spend time fixing the wrong thing.</p>` },
        { type: `idea`, html: `<p>Collect and read diverse sessions first. For each important failure, try a direct one-turn reproduction before investing in conversation-specific fixes.</p>` },
        { type: `text`, html: `<p>A lightweight chat interface is enough to get started. The chapter suggests giving team members 10 to 15 tasks each and varying intents and personas. Collect both good and bad outcomes. When reviewing, note what the user wanted, which rules held, and where the exchange went wrong. Keep the order and content of messages so you can reconstruct what led to the failure. A final reply alone may not reveal what the user corrected or when a constraint appeared.</p><p>In the chapter's shopping example, the agent asks which product the user means and then says the X1000 has a 15-day return window. The correct answer is 30 days. Ask the return question with the product in the same prompt. If the system still answers 15 days, investigate evidence retrieval or grounding, whether the answer is supported by the evidence it received. Keep the relevant task conditions comparable so the test changes the conversation structure rather than handing the agent the answer.</p>` },
        { type: `diagram`, title: `Does the failure need conversational history?`, caption: `A failure that survives a direct prompt has a single-turn reproduction. A failure that depends on history merits prefix replays and inspection of the actual inputs.`, svg: `<svg viewBox="0 0 608 179" role="img" aria-label="If the error survives a direct prompt debug the single exchange; if it needs history replay the failing prefix">
<defs><marker id="ev6-arrow2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><polygon points="0,0 10,5 0,10" style="fill: var(--dg-line)"/></marker></defs>
<rect x="189" y="16" width="230" height="44" rx="8" style="fill: var(--dg-panel); stroke: var(--dg-line)"/>
<text x="304" y="43" text-anchor="middle" font-size="14" style="fill: var(--dg-ink)">Try the direct prompt</text>
<line x1="240" y1="64" x2="145" y2="116" style="stroke: var(--dg-line)" marker-end="url(#ev6-arrow2)"/>
<line x1="368" y1="64" x2="463" y2="116" style="stroke: var(--dg-line)" marker-end="url(#ev6-arrow2)"/>
<text x="115" y="82" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">Same error</text>
<text x="493" y="82" text-anchor="middle" font-size="12" style="fill: var(--dg-muted)">History matters</text>
<rect x="25" y="122" width="240" height="41" rx="8" style="fill: var(--dg-1-soft); stroke: var(--dg-1)"/>
<rect x="343" y="122" width="240" height="41" rx="8" style="fill: var(--dg-2-soft); stroke: var(--dg-2)"/>
<text x="145" y="147" text-anchor="middle" font-size="13" style="fill: var(--dg-ink)">Debug the single exchange</text>
<text x="463" y="147" text-anchor="middle" font-size="13" style="fill: var(--dg-ink)">Replay the failing prefix</text>
</svg>` },
        { type: `text`, html: `<p>For the movie case, explicitly including sci-fi in a single request no longer tests whether an earlier constraint survives a later exchange. Take the conversation prefix, the messages up to but not including the failing reply, and sample fresh continuations. Retain the user message the agent needs to answer. A collection of such prefixes can test how often the preference is carried forward. A single successful rerun, either direct or with history, does not show the issue is fixed; the model may vary between calls.</p>` },
        { type: `callout`, tone: `mistake`, title: `Do not diagnose from session length alone`, html: `<p>If an incorrect policy answer reproduces on a direct request, start with that smaller case. You may still have separate context failures, but this reproduction does not require them. Conversely, answering a clean single request correctly is not proof that the agent can recover the right facts from a messy chat.</p>` }
      ]
    },
    {
      id: `write-the-session-rubric`, title: `Define session success in observable terms`, kicker: `Set the rubric`,
      blocks: [
        { type: `problem`, html: `<p>Two reviewers can agree that a conversation was pleasant yet disagree about whether it succeeded. If “helped the user” is the whole rubric, reviewers may use different evidence and no automated evaluator can know which interpretation you intend.</p>` },
        { type: `idea`, html: `<p>Write the outcome as a concrete Pass condition. Apply it to real sessions with other reviewers before delegating the judgment to a model.</p>` },
        { type: `text`, html: `<p>Choose evidence that matches the job. For peer feedback, a possible rubric requires at least two specific, actionable points by the end. For coding help, all tests passing on the first attempt could define success. For support, the chapter proposes resolution with no further contact within 48 hours. That last definition requires follow-up evidence; if you only have the conversation transcript, you cannot establish the full condition from a polite closing.</p><p>Use the collaborative annotation process from Chapter 4: have reviewers apply the draft rubric and read their disagreements. Discuss what separates a partial result from a completed one. If a detail affected the verdict, turn it into clear rubric wording or a labeled example. For an ended session, distinguish an appropriate clarification from achievement of the end goal; they can both matter without meaning the same thing.</p>` },
        { type: `compare`, title: `What different evidence supports`, items: [
          { title: `Useful turn`, tone: `info`, html: `<p>Suppose a coding assistant asks which runtime the user uses. That question can be productive without establishing that the code works.</p>` },
          { title: `Successful session`, tone: `ok`, html: `<p>Under a first-attempt test rubric, use the test result for the first generated solution. Good explanations cannot make up for failed tests under that particular rule.</p>` }
        ] },
        { type: `text`, html: `<p>Keep the rule aligned with the product. A first-attempt rubric makes sense if first-attempt reliability is the stated goal; it would tell a different story for a tool whose job is to iterate until tests pass. If reviewers do not agree on a case, find the missing condition instead of hiding the disagreement behind a more detailed rating scale.</p>` }
      ]
    },
    {
      id: `simulate-and-stratify`, title: `Generate coverage and report success by length`, kicker: `Build the dataset`,
      blocks: [
        { type: `problem`, html: `<p>Manually acting out every conversation takes time, but a test set built from tidy short dialogues can miss the cases that break your agent. A pooled success rate can then hide trouble on longer chats.</p>` },
        { type: `idea`, html: `<p>Use a user simulator to broaden coverage, then compare with real usage. Separately report session success for groups of different conversation lengths.</p>` },
        { type: `text`, html: `<p>A <strong>user simulator</strong> is a second model playing the user, not the agent or the evaluator. Give it a persona and goal. Alternate between simulator messages and agent replies until a turn limit or a stop marker. Vary the goals, domain knowledge, and communication styles. Ask some simulated users to be terse, ignore a question, or change their minds, not just cooperate with every step.</p>` },
        { type: `code`, lang: `text`, title: `Prompt a user simulator, not a judge`, caption: `Illustrative prompt for one persona. Let the harness stop at the marker or a turn cap, and score the session separately.`, code: `Play an impatient first-time homebuyer writing to a real estate assistant.
You want a three-bedroom home under $500k near downtown.
Write only your next message as the buyer, in response to the current chat.
You may change a preference if a suggestion reveals a trade-off you dislike.
If the agent has met your goal, reply with [DONE] instead of a user message.` },
        { type: `realworld`, items: [
          { org: `AgentInstruct`, html: `<p>The pipeline described in the chapter assigns different roles to models: generating persona and goal pairs, acting as the user, and evaluating the resulting conversation.</p>` },
          { org: `LMSYS Chatbot Arena`, html: `<p>Real human conversations collected at scale illustrate how actual users behave and can inform the design of synthetic personas.</p>` }
        ] },
        { type: `text`, html: `<p>LLM users tend to be more cooperative and goal-directed than people. Compare generated chats with real traces when available. Check for missing styles or behaviors, not just missing topics. In particular, look for extended sessions where real users take detours that the simulator rarely does.</p><p>Then <strong>stratify</strong>, or group, the sessions by length. The chapter suggests 2 to 4 turns, 5 to 9 turns, and 10 or more turns. For each bucket, divide passing sessions by all sessions in that bucket. Keep counts alongside the rates. An empty bucket says there was no evidence, not that success was zero.</p>` },
        { type: `lab`, id: `c06LengthStrata`, caption: `Reduce the success rate for 10+ turn sessions while their share is small, then increase their share without changing that rate. Compare the pooled result with the per-bucket results.` },
        { type: `text`, html: `<p>A pooled rate is weighted by how many sessions fall in each bucket, so the mix can change the pooled rate even if no bucket improves or regresses. Also, length can reflect task difficulty or users trying to recover after earlier errors. Use a drop in long sessions to find traces worth inspecting, not to claim that length itself caused the failures.</p>` },
        { type: `quiz`, q: `Pooled success improves after a release, but every length bucket has the same success rate as before. More sessions are now short, and short sessions have always passed more often. What does this show?`, options: [`The mix can explain the pooled gain; there is no measured gain within the buckets.`, `The release fixed context truncation because pooled success rose.`, `The short-session evaluator must have become more lenient.`, `Long sessions improved because fewer users reached them.`], answer: 0, explain: `The pooled rate weighs buckets by their sizes. More weight on a higher-performing bucket raises that rate without a within-bucket gain. The shift may matter to the product, but these figures do not establish why it happened.` }
      ]
    },
    {
      id: `perturb-passing-traces`, title: `Make a small change to a passing conversation`, kicker: `Probe brittleness`,
      blocks: [
        { type: `problem`, html: `<p>A fixed script can pass because the assistant handles its expected sequence. That does not tell you how it will respond when a real user corrects a claim, gives a vague answer, or changes the goal after the agent has formed a plan.</p>` },
        { type: `idea`, html: `<p>In a <strong>perturbation test</strong>, start from a passing conversation and make a small, realistic change. Replay from that point, then judge the new behavior against the task as it now stands.</p>` },
        { type: `text`, html: `<p>Keep the prefix fixed so you know what evidence both versions share. In a passing sci-fi recommendation session, insert a request for a thriller before the recommendation. Generate a new reply; do not just paste the old ending under the new message and score it. If the agent still insists on sci-fi, test whether it recognized and carried forward the new preference. When the edit makes a clear request ambiguous, look for useful clarification instead of guessing. When the user challenges the agent, examine whether the reply reconsiders the evidence rather than reflexively doubling down.</p>` },
        { type: `diagram`, title: `Branch from a known-good prefix`, caption: `Changing the user goal also changes the expected outcome. Do not grade the new branch against the earlier genre just because both branches start with the same context.`, svg: `<svg viewBox="0 0 606 178" role="img" aria-label="One movie conversation prefix branches into an unchanged sci-fi goal or a revised thriller goal">
<defs><marker id="ev6-arrow3" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><polygon points="0,0 10,5 0,10" style="fill: var(--dg-line)"/></marker></defs>
<rect x="16" y="63" width="144" height="52" rx="8" style="fill: var(--dg-panel); stroke: var(--dg-line)"/>
<text x="88" y="93" text-anchor="middle" font-size="14" style="fill: var(--dg-ink)">Same prefix</text>
<line x1="165" y1="83" x2="412" y2="45" style="stroke: var(--dg-line)" marker-end="url(#ev6-arrow3)"/>
<line x1="165" y1="95" x2="412" y2="133" style="stroke: var(--dg-line)" marker-end="url(#ev6-arrow3)"/>
<text x="288" y="50" text-anchor="middle" font-size="13" style="fill: var(--dg-muted)">Keep the goal</text>
<text x="288" y="145" text-anchor="middle" font-size="13" style="fill: var(--dg-muted)">Change the goal</text>
<rect x="418" y="16" width="172" height="54" rx="8" style="fill: var(--dg-1-soft); stroke: var(--dg-1)"/>
<rect x="418" y="108" width="172" height="54" rx="8" style="fill: var(--dg-2-soft); stroke: var(--dg-2)"/>
<text x="504" y="47" text-anchor="middle" font-size="14" style="fill: var(--dg-ink)">Recommend sci-fi</text>
<text x="504" y="139" text-anchor="middle" font-size="14" style="fill: var(--dg-ink)">Recommend a thriller</text>
</svg>` },
        { type: `text`, html: `<p>The chapter's <strong>brittleness score</strong> counts how many perturbations it takes to make each passing trace fail and reports the median across those traces. A smaller count means the passing behavior was easier to break under those tests. If you track it across releases, keep the testing procedure comparable. Disclose the attempt budget and distinguish a trace that did not break under that budget from one that broke on the last attempt. Naturalistic edits test realistic variation; they do not claim to rule out all failures under worst-case input.</p>` },
        { type: `quiz`, q: `A passing movie trace starts with sci-fi. You add a user message switching the request to a thriller, and the agent now recommends a suitable thriller. What should you do?`, options: [`Fail it because you changed the genre from the reference trace.`, `Mark it unscorable because robustness tests cannot change the target.`, `Pass it if the recommendation meets the updated goal.`, `Score only the turns before the edit to preserve comparability.`], answer: 2, explain: `The test checks whether the agent adapts. Holding it to the old goal would penalize the very behavior you want to see, and ignoring the changed part would not test adaptation at all.` }
      ]
    },
    {
      id: `automate-the-session-first`, title: `Automate the outcome first and drill down on demand`, kicker: `Scale the workflow`,
      blocks: [
        { type: `problem`, html: `<p>Scoring every turn can be expensive and noisy, especially when you have not established which judgments would help you debug. A dashboard of turn scores can still leave you unable to say whether users got what they needed.</p>` },
        { type: `idea`, html: `<p>Once trace review and human labels give you a clear rubric, automate the session outcome first. Add focused checks for known failures only where they guide a decision or a fix.</p>` },
        { type: `text`, html: `<p>A session-level LLM judge reads the full conversation and applies the rubric to the user's goal. Include any evidence the rubric needs that the transcript lacks. As in Chapter 5, use labeled traces to validate the judge and measure how well it identifies human Passes and Fails. Include sessions with different lengths in validation rather than trusting agreement measured on short exchanges alone.</p><p>Suppose the movie agent fails by ignoring genre. The session judge scores whether the user got a matching recommendation. A targeted coherence check can identify the user's latest constraint and compare it with the final recommendation. If titles carry reliable structured genre data, part of that check can be code-based. If what counts as respecting the request requires interpretation, a narrow judge can examine that specific mismatch.</p>` },
        { type: `callout`, tone: `interview`, title: `Describe a measurement and a debugging path`, html: `<p>If asked how you would evaluate a support chatbot, start with an observable session rubric and say what evidence it requires. Collect varied traces and report success by length. Then describe how you would read a failing session, try a direct reproduction, and replay the prefix while inspecting what the agent saw. Reserve repeated turn judgments for a specific question, such as whether a tool call had enough support in the preceding exchange.</p>` },
        { type: `text`, html: `<p>A targeted evaluator earns its keep when it tells you something the session score cannot. If it merely restates the outcome at greater cost, keep that analysis manual on representative failures. Continue collecting traces and revisiting the rubric as new paths appear, so an easy-to-score older workflow does not become your only definition of success.</p>` }
      ]
    }
  ],
  takeaways: [
    `A session can fail even when every reply was appropriate for its turn.`,
    `Inspect the actual model input before treating a coherence problem as a memory failure.`,
    `Try a direct reproduction before building a fix that assumes the failure needs conversational history.`,
    `Validate a concrete session rubric with humans, and report session success separately by length.`,
    `Use simulators to expand coverage and passing traces to test realistic changes in user behavior.`,
    `Automate session outcomes first and add turn or coherence checks for specific diagnostic needs.`
  ],
  furtherReading: [
    { title: `LLMs Get Lost in Multi-Turn Conversation (Laban et al., 2025)`, url: `https://arxiv.org/abs/2505.06120`, note: `Read the comparison of tasks presented all at once versus across messages, and the analysis of unreliability.` },
    { title: `AgentInstruct: Toward Generative Teaching with Agentic Flows (Mitra et al., 2024)`, url: `https://arxiv.org/abs/2407.03502`, note: `See a pipeline that separates persona generation, user simulation, and evaluation.` },
    { title: `Chatbot Arena: An Open Platform for Evaluating LLMs by Human Preference (Chiang et al., 2024)`, url: `https://arxiv.org/abs/2403.04132`, note: `Read about a source of real human conversations that can inform synthetic personas.` }
  ]
};
