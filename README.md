# Negotiation Coach — "The Negotiation Room"

A free, private negotiation coach. Build your prep sheet (anchor / target / walk-away), get the exact phrases, and rehearse the conversation with any AI before you have it for real — for salary/raises, rent, and bills.

**Live:** mpacarroll.github.io/ai-negotiation-coach/tool/ · **Tool:** `tool/index.html` (self-contained, no account, nothing saved or sent).

Part of Mick Cairn's free tools — *the professionals you can't afford, made free and plain.* General coaching, not legal or financial advice. Not affiliated with any employer.

## The Negotiation Gym (`gym/`)

Branching practice negotiations. Pick a scenario, set the counterpart to cooperative, firm or evasive, and play it out. The debrief gives a transparent 100-point score, the turning point (the turn where the best result still possible moved most), a replay with coaching notes and "try this instead" rewinds, the highest-scoring line, and drills targeted at the weak spots. Runs and drill progress are saved only in the browser's localStorage; a reload mid-round resumes it.

**Progress** (`#/progress`) rebuilds everything from your saved rounds: a ladder of every scenario against every counterpart (best score out of the most that counterpart allows; a cell clears at 65, or at its ceiling when that is lower), each rubric criterion over your last five rounds against the five before, the habits costing you points and the moves you use (each linked to its drill), and one next step. **Compare** (`#/compare/<a>/<b>`, linked from every debrief) puts two rounds of the same scenario side by side: where the lines split, both outcomes, and how each rubric line moved.

| File | What it holds |
| --- | --- |
| `gym/engine.js` | Pure logic: runs, scoring rubric, best-reachable analysis, debrief, scenario validation, storage helpers |
| `gym/scenarios.js` | Four invented scenarios (deadline, remote days, broken heat, noisy neighbor) |
| `gym/progress.js` | Pure logic: ladder, criterion trends, habits, next step, and two-round comparison, all by replaying saved rounds |
| `gym/drills.js` | Eight drills, each linked to a tool tab (`tool/#salary`, `#rent`, `#bill`) and a Scripts Pack rule by name |
| `gym/app.js`, `gym/index.html` | The page, hash-routed: `#/`, `#/setup/<id>`, `#/play`, `#/debrief/<n>`, `#/drills`, `#/drill/<id>`, `#/progress`, `#/compare/<a>/<b>` |

Try it locally: `python3 -m http.server 8000`, then open http://localhost:8000/gym/.

Tests (no install needed; Playwright is only for the browser test):

```bash
npm test            # node --test tests/*.test.js, engine, progress and content
npm run test:e2e    # Chromium drives the page end to end
```

Adding a scenario: append to `gym/scenarios.js`. `npm test` fails unless every link resolves, the graph has no cycles, every behavior can reach at least three distinct outcomes, every choice has a coaching note, and best and worst lines differ by at least 40 points.

## The Scenario Runner (`runner/`), behind a flag

Practice with any AI assistant instead of a scripted counterpart. Pick one of six scenarios (job offer, raise, rent renewal, a bill, a freelance rate, a deadline), add your own numbers, choose cooperative, firm or evasive and how many pushbacks, and copy the role-play prompt. It tells the assistant to grade your side at STOP in a fixed `id: n/3` format; paste those lines back (or rate yourself) and the page builds a weighted 100-point scorecard, names the two weakest lines with a Gym drill, a tool tab and a Scripts Pack script by name, and keeps the last scorecards in this browser only. Nothing is sent anywhere.

**Off in production.** `FLAGS.scenarioRunner` in `runner/config.js` is `false`: the page says it is not open yet, carries `noindex`, is out of `sitemap.xml`, and nothing links to it (tests hold all four). Preview it with `?preview=runner`, for example http://localhost:8000/runner/?preview=runner. Going live: set the flag true, remove the `noindex` meta, add the page to `sitemap.xml`, link it from the home page, and update the flag test. `KIT.packUrl` stays empty until the Scripts Pack is on sale; while empty the pack is cited by name and never linked.

| File | What it holds |
| --- | --- |
| `runner/config.js` | The flag, the preview switch and the Scripts Pack storefront link (empty) |
| `runner/scenarios.js` | Six scenario templates: fields, counterpart pressures per style, moments tied to pack scripts, rubric weights |
| `runner/runner.js` | Pure logic: prompt and grading prompt builders, grade parser, scorecard, recommendations, validation, storage (`nc-runner-v1`) |
| `runner/app.js`, `runner/index.html` | The page |

`npm test` validates every scenario (weights sum to 100, every field reaches the prompt, every cited script name matches `pack/src`). `npm run test:e2e` runs both browser tests; the runner one runs axe-core (WCAG 2.1 A and AA plus best practices) in light, dark and phone width, so run `npm install` once for the `axe-core` dev dependency.

## License
MIT, see [LICENSE](LICENSE).
