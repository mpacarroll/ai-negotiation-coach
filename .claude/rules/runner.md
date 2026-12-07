---
paths: ["runner/**", "tests/runner.test.js", "tests/e2e/runner.e2e.js"]
---
# Scenario Runner (hq#1731)

- Behind `FLAGS.scenarioRunner` in `runner/config.js`, false in production. `?preview=runner` turns it on for a visit. While off: noindex, not in `sitemap.xml`, no link from home, tool or Gym (a test checks each). Turning it on is the owner's call; do all four in one change.
- `KIT.packUrl` is empty because Scripts Pack storefront publication is on hold. The pack is cited by script name only; `tests/runner.test.js` checks every cited name against `pack/src` headings.
- Scenarios are templates filled with the reader's own numbers, not Gym stories. Weights cover all eight rubric criteria, at least 5 each, sum 100. Every field must appear in `situation`.
- Ratings are 0 to 3 per criterion. `parseGrades` reads `id: n/3 | reason` lines and tolerates bullets, bold and "(20 points)"; unknown ids and out-of-range scores are dropped.
- Inputs are whitespace-flattened and capped at 300 characters so a paste cannot add lines to the prompt. No fetch anywhere in `runner/` (a test greps for it).
- Storage key `nc-runner-v1`, last 20 cards, newest first.
