/* Scenario Runner logic. Pure, no DOM, no network.
   Loads in the browser as window.NCRunner.runner and in Node via require().

   buildPrompt      the role-play prompt the reader pastes into any AI assistant
   buildGraderPrompt the same rubric, for grading a real conversation afterwards
   parseGrades      reads the "id: n/3" lines an assistant sends back into ratings
   scoreCard        ratings (0 to 3 per criterion) times the scenario's weights, out of 100
   recommend        the weakest criteria, each with a Gym drill, a tool tab and a Scripts Pack line
   validateScenario the data checks tests/runner.test.js runs on every scenario */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.NCRunner = root.NCRunner || {}; root.NCRunner.runner = api; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const STYLES = {
    cooperative: { label: 'Cooperative', blurb: 'Wants a deal and will trade if you give a reason.',
      play: 'You want a deal and will move when I give a real reason, but you do not volunteer anything.' },
    firm: { label: 'Firm', blurb: 'Holds the line and moves only for leverage.',
      play: 'You hold the line, test my resolve, and move only for real leverage. Use silence.' },
    evasive: { label: 'Evasive', blurb: 'Stalls and changes the subject, hoping you drop it.',
      play: 'You stall, change the subject and avoid committing, hoping I drop it. Concede only if I pin you down politely.' }
  };

  const PUSHBACKS = [2, 3, 5];

  const RATINGS = ['Missed it', 'Tried it', 'Mostly', 'Nailed it'];

  // Each criterion is rated 0 to 3. drill is a Gym drill id; pack names a Scripts Pack rule or script.
  const RUBRIC = [
    { id: 'anchor', label: 'Opened with a specific ask', look: 'Named a number or a concrete ask early, then stopped talking.', drill: 'anchor', pack: { rule: 1 } },
    { id: 'evidence', label: 'Backed it with evidence', look: 'Gave a reason they could repeat to someone else: results, market rates, a fact.', drill: 'evidence', pack: { script: 7 } },
    { id: 'probe', label: 'Asked what is behind their no', look: 'Asked at least one open question about their constraints before answering them.', drill: 'probe', pack: { rule: 3 } },
    { id: 'hold', label: 'Did not negotiate against yourself', look: 'Kept the number until they countered with a number. Held silence.', drill: 'silence', pack: { rule: 2 } },
    { id: 'trade', label: 'Traded, did not give', look: 'Every concession came with something back: "I can do X if you can do Y."', drill: 'trade', pack: { script: 13 } },
    { id: 'walkaway', label: 'Protected the walk-away', look: 'Knew the floor, named the alternative calmly if needed, and did not accept below it.', drill: 'batna', pack: { script: 31 } },
    { id: 'close', label: 'Locked it in', look: 'Ended with a clear yes, a date, or a promise to confirm in writing.', drill: 'lock', pack: { script: 39 } },
    { id: 'composure', label: 'Warm tone, firm number', look: 'Stayed calm and friendly under pushback and kept it about the problem.', drill: 'cool', pack: { rule: 4 } }
  ];
  const RUBRIC_IDS = RUBRIC.map(c => c.id);

  // Scripts Pack names, cited by number. tests/runner.test.js checks each against pack/src.
  const PACK = {
    rules: {
      1: 'Say the number, then stop talking',
      2: 'Never negotiate against yourself',
      3: 'Put the problem on their side',
      4: 'Be easy to say yes to and hard to move'
    },
    scripts: {
      4: 'They say the offer is final',
      7: 'The opening',
      8: 'They say there is no budget',
      9: 'They say you are already at the top of the band',
      10: 'A promotion arrives with no money attached',
      11: 'They ask what you currently earn',
      13: 'Sweeteners worth asking for when cash is stuck',
      16: 'The increase letter has already arrived',
      17: 'They will not move on the rate',
      18: 'Naming the vacancy math without being rude',
      21: 'Getting it in writing',
      22: 'Getting to the people who can actually help',
      24: 'The first offer is never the best offer',
      25: 'They say the promotional rate has ended',
      27: 'Locking it in',
      29: 'They go silent for a week',
      30: 'The exploding offer',
      31: 'You have no walk-away and you know it',
      33: 'You are asked to justify yourself',
      34: 'They counter in the middle and you were not ready',
      35: 'You get an emotional yes and want to lock it in',
      37: 'The counter, by email',
      39: 'The written summary after a verbal yes'
    }
  };

  function packRef(ref) {
    if (!ref) return '';
    if (ref.rule) return `Scripts Pack: rule ${ref.rule}, "${PACK.rules[ref.rule]}"`;
    return `Scripts Pack: script ${ref.script}, "${PACK.scripts[ref.script]}"`;
  }

  const MAX_FIELD = 300;
  function clean(v) {
    return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, MAX_FIELD);
  }

  function missingFields(scenario, inputs) {
    return scenario.fields.filter(f => f.required && !clean((inputs || {})[f.id])).map(f => f.id);
  }

  function fillSituation(scenario, inputs) {
    return scenario.situation.replace(/\{(\w+)\}/g, (m, id) => clean((inputs || {})[id]) || '(not stated)');
  }

  function rubricLines(scenario) {
    return RUBRIC.map(c => `- ${c.id} (${scenario.weights[c.id]} points): ${c.label}. ${c.look}`).join('\n');
  }

  const GRADE_FORMAT = 'one line per criterion, exactly in this format: "id: score/3 | one short reason", where score is 0, 1, 2 or 3';

  function buildPrompt(scenario, inputs, opts) {
    const o = opts || {};
    const style = STYLES[o.style] ? o.style : 'firm';
    const pushbacks = PUSHBACKS.includes(Number(o.pushbacks)) ? Number(o.pushbacks) : 3;
    const pressures = scenario.pressures[style].map(p => `- ${p}`).join('\n');
    return [
      `You are the ${scenario.counterpart.role} in a practice negotiation. I am rehearsing before the real conversation, so play your side realistically.`,
      '',
      `Setting: ${scenario.counterpart.setting}`,
      `My situation: ${fillSituation(scenario, inputs)}`,
      '',
      `How to play it (${STYLES[style].label}): ${STYLES[style].play}`,
      'Use these pressures in your own words, one at a time (in them, "they" and "them" mean me):',
      pressures,
      '',
      'Rules:',
      `- Push back at least ${pushbacks} times before agreeing to anything.`,
      '- Stay in character until I type STOP. Keep each reply under 80 words.',
      '- Do not coach me or break character during the role-play.',
      '- Do not invent facts about me beyond what is written here.',
      '',
      `When I type STOP, step out of character and grade only my side, ${GRADE_FORMAT}:`,
      rubricLines(scenario),
      'After the grades, give me the one sentence I should practice saying before the real thing.',
      '',
      'Start now with your first line, in character.'
    ].join('\n');
  }

  function buildGraderPrompt(scenario) {
    return [
      `Below is what happened in my ${scenario.title.toLowerCase()} conversation: what I said, what they said, and what we agreed.`,
      '',
      '[Paste or describe the conversation here]',
      '',
      `Grade only my side, ${GRADE_FORMAT}:`,
      rubricLines(scenario),
      'Then tell me the one thing to say differently next time. Be blunt.'
    ].join('\n');
  }

  // Reads lines such as "anchor: 2/3 | reason", "- **probe**: 1 - reason" or "Hold = 3".
  // Unknown ids and scores outside 0 to 3 are ignored; the last line for an id wins.
  function parseGrades(text) {
    const ratings = {};
    const notes = {};
    const lineRe = /^[\s>*_`#\-\d.)]*([a-z]+)[*_`\s]*(?:\([^)]*\))?\s*[:=]\s*[*_`]*\s*(\d+)\s*(?:\/\s*3)?[*_`]*\s*[|:\-]?\s*(.*)$/i;
    for (const raw of String(text || '').split(/\r?\n/)) {
      const m = raw.match(lineRe);
      if (!m) continue;
      const id = m[1].toLowerCase();
      const n = Number(m[2]);
      if (!RUBRIC_IDS.includes(id) || !(n >= 0 && n <= 3)) continue;
      ratings[id] = n;
      notes[id] = clean(m[3] || '');
    }
    return { ratings, notes, found: Object.keys(ratings).length };
  }

  function grade(total) {
    if (total >= 85) return 'Ready';
    if (total >= 65) return 'Close';
    if (total >= 40) return 'Getting there';
    return 'Rehearse again';
  }

  function scoreCard(scenario, ratings) {
    const r = ratings || {};
    const missing = RUBRIC_IDS.filter(id => !(Number.isInteger(r[id]) && r[id] >= 0 && r[id] <= 3));
    const criteria = RUBRIC.map(c => {
      const rating = missing.includes(c.id) ? null : r[c.id];
      const max = scenario.weights[c.id];
      const points = rating == null ? 0 : Math.round((max * rating / 3) * 10) / 10;
      return { id: c.id, label: c.label, rating, ratingLabel: rating == null ? 'Not rated' : RATINGS[rating], max, points, lost: max - points };
    });
    const total = Math.round(criteria.reduce((a, c) => a + c.points, 0));
    return { scenarioId: scenario.id, complete: missing.length === 0, missing, criteria, total, grade: grade(total) };
  }

  // Weakest criteria first: most points lost, then heavier weight. Criteria rated 3 are skipped.
  function recommend(scenario, card, limit) {
    const n = limit || 2;
    return card.criteria
      .filter(c => c.rating !== 3)
      .sort((a, b) => (b.lost - a.lost) || (b.max - a.max))
      .slice(0, n)
      .map(c => {
        const def = RUBRIC.find(x => x.id === c.id);
        return { id: c.id, label: c.label, look: def.look, lost: c.lost,
          drill: def.drill, drillHref: `../gym/#/drill/${def.drill}`, pack: packRef(def.pack), tool: scenario.tool };
      });
  }

  function cardText(scenario, card, recs) {
    const lines = [`Scenario Runner scorecard: ${scenario.title}`, `Total: ${card.total}/100 (${card.grade})`, ''];
    for (const c of card.criteria) lines.push(`${c.label}: ${c.ratingLabel}, ${c.points}/${c.max}`);
    if (recs && recs.length) {
      lines.push('', 'Work on next:');
      for (const r of recs) lines.push(`- ${r.label}. ${r.look} (${r.pack})`);
    }
    return lines.join('\n');
  }

  function validateScenario(s, gymIds) {
    const errs = [];
    const where = `scenario ${s && s.id}`;
    if (!s || !s.id || !s.title || !s.blurb) return [`${where}: missing id, title or blurb`];
    if (!s.counterpart || !s.counterpart.role || !s.counterpart.setting) errs.push(`${where}: counterpart needs role and setting`);
    if (!Array.isArray(s.fields) || s.fields.length < 2) errs.push(`${where}: needs at least two fields`);
    const fieldIds = (s.fields || []).map(f => f.id);
    if (new Set(fieldIds).size !== fieldIds.length) errs.push(`${where}: duplicate field ids`);
    for (const f of s.fields || []) {
      if (!f.id || !f.label || !f.example) errs.push(`${where}: field ${f.id} needs id, label and example`);
    }
    if (!(s.fields || []).some(f => f.required)) errs.push(`${where}: at least one field must be required`);
    const used = [...String(s.situation || '').matchAll(/\{(\w+)\}/g)].map(m => m[1]);
    for (const id of used) if (!fieldIds.includes(id)) errs.push(`${where}: situation uses unknown field {${id}}`);
    for (const id of fieldIds) if (!used.includes(id)) errs.push(`${where}: field ${id} never reaches the prompt`);
    for (const st of Object.keys(STYLES)) {
      const p = (s.pressures || {})[st];
      if (!Array.isArray(p) || p.length < 3) errs.push(`${where}: ${st} needs at least three pressures`);
    }
    if (!Array.isArray(s.moments) || s.moments.length < 3) errs.push(`${where}: needs at least three moments`);
    for (const m of s.moments || []) if (!PACK.scripts[m.script]) errs.push(`${where}: moment "${m.cue}" cites unknown script ${m.script}`);
    const w = s.weights || {};
    for (const id of RUBRIC_IDS) if (!(Number.isInteger(w[id]) && w[id] >= 5)) errs.push(`${where}: weight for ${id} must be a whole number of at least 5`);
    for (const id of Object.keys(w)) if (!RUBRIC_IDS.includes(id)) errs.push(`${where}: unknown weight ${id}`);
    const sum = RUBRIC_IDS.reduce((a, id) => a + (w[id] || 0), 0);
    if (sum !== 100) errs.push(`${where}: weights sum to ${sum}, not 100`);
    if (!/^\.\.\/tool\/#(salary|rent|bill)$/.test(s.tool || '')) errs.push(`${where}: tool must be a tool tab link`);
    if (s.gym && gymIds && !gymIds.includes(s.gym)) errs.push(`${where}: unknown Gym scenario ${s.gym}`);
    return errs;
  }

  // Saved scorecards, this browser only.
  const STORE_KEY = 'nc-runner-v1';
  const MAX_CARDS = 20;
  function emptyStore() { return { v: 1, cards: [] }; }
  function loadStore(storage) {
    try {
      const d = JSON.parse(storage.getItem(STORE_KEY));
      if (!d || d.v !== 1 || !Array.isArray(d.cards)) return emptyStore();
      return { v: 1, cards: d.cards.filter(c => c && typeof c.scenarioId === 'string' && Number.isFinite(c.total)) };
    } catch (e) { return emptyStore(); }
  }
  function saveStore(storage, data) {
    try { storage.setItem(STORE_KEY, JSON.stringify(data)); return true; } catch (e) { return false; }
  }
  function addCard(data, entry) {
    const cards = [entry].concat(data.cards).slice(0, MAX_CARDS);
    return { v: 1, cards };
  }
  function previousTotal(data, scenarioId) {
    const c = data.cards.find(x => x.scenarioId === scenarioId);
    return c ? c.total : null;
  }

  return { STYLES, PUSHBACKS, RATINGS, RUBRIC, PACK, packRef, clean, missingFields, fillSituation,
    buildPrompt, buildGraderPrompt, parseGrades, scoreCard, grade, recommend, cardText, validateScenario,
    STORE_KEY, MAX_CARDS, emptyStore, loadStore, saveStore, addCard, previousTotal };
});
