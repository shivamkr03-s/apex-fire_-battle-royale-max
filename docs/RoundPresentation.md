# Local round and party flow

The local CS buy-phase HUD formerly used the 95-second active-round clock during the 10-second preparation period. The engine now exposes a read-only optional `phaseRemaining` snapshot value for preparation and intermission. The original timers, event rules, purchases, match outcomes and local rank calculations are unchanged.

The score panel shows wins toward the existing local match target (4 in CS, 5 in the duel mode), phase label, and live phase clock. The responsive preparation panel shows actual remaining time in addition to existing in-game credits and ready action. Between rounds, an original compact briefing shows actual updated scores, next-round number, timer and the existing reported outcome; if the banner has expired it says only "Round complete" rather than inventing a victor. Reduced mobile allied-status feedback displays actual ready and downed bot counts.

Local party management now distinguishes route capacity, selected bots actually assigned, automatic bot slots, and selected bots held in reserve. The roster is non-destructive when changing solo/duo/squad formats. Adding a named bot promotes a BR route only as far as necessary to accommodate selected bots; CS remains a four-slot local side, training and duel remain solo. No online players or public rank are inferred from these local data.

Verification: three targeted tests include the render-free actual CS engine's initial countdown, 90-frame countdown, ready transition, existing timeout/intermission and next preparation, plus server-rendered score/outcome and roster allocation. TypeScript and portable/split build checks. Real device browser/fps and touch-layout screenshots have not been verified by this isolated task.
