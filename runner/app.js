/* Scenario Runner page. Builds the role-play prompt and the scorecard in the browser.
   Nothing is sent anywhere: the reader copies the prompt to an assistant themselves, and saved
   scorecards live only in this browser's localStorage (key nc-runner-v1). */
(function () {
  'use strict';
  const { config: C, scenarios: SCENARIOS, runner: R } = window.NCRunner;
  const app = document.getElementById('app');

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  if (!C.runnerEnabled(C.FLAGS, location.search)) {
    app.innerHTML = `<header class="intro"><h1>Scenario Runner</h1>
      <p class="lede" id="closed">This practice tool is not open yet. In the meantime, the Negotiation Gym has scored practice rounds you can play now.</p></header>
      <p><a class="btn" href="../gym/">Open the Gym</a></p>`;
    return;
  }

  let storage = null;
  try { storage = window.localStorage; storage.setItem('nc-runner-probe', '1'); storage.removeItem('nc-runner-probe'); } catch (e) { storage = null; }
  let store = storage ? R.loadStore(storage) : R.emptyStore();

  const fromHash = SCENARIOS.find(s => '#' + s.id === location.hash);
  const state = { scenario: fromHash || SCENARIOS[0], inputs: {}, style: 'firm', pushbacks: 3, built: false };
  for (const s of SCENARIOS) { state.inputs[s.id] = {}; for (const f of s.fields) state.inputs[s.id][f.id] = f.example; }

  app.innerHTML = `
  <header class="intro">
    <h1>Scenario Runner</h1>
    <p class="lede">Practice the real conversation with any AI assistant. Pick a scenario, put in your own numbers, and get a role-play prompt that pushes back. Afterwards, turn the grades into a scorecard that shows what to work on next.</p>
    <p class="small muted">Private: nothing you type leaves this page. You copy the prompt yourself.</p>
  </header>
  ${storage ? '' : '<p class="notice">Your browser is blocking storage, so scorecards will not be saved after you leave. Everything else works.</p>'}
  <form id="runner-form" novalidate>
    <fieldset>
      <legend><h2>1. Pick a scenario</h2></legend>
      <div class="cards">${SCENARIOS.map(s => `
        <label class="choice-b" data-scenario="${s.id}"><input type="radio" name="scenario" value="${s.id}"${s === state.scenario ? ' checked' : ''}>
          <span><b>${esc(s.title)}</b><br><span class="small muted">${esc(s.blurb)}</span></span></label>`).join('')}</div>
    </fieldset>
    <fieldset id="fields-set">
      <legend><h2>2. Your numbers</h2></legend>
      <p class="small muted" id="example-note">Filled with an example. Swap in your own, or <button type="button" class="linkish" id="clear-example">clear the example</button>.</p>
      <div id="fields"></div>
    </fieldset>
    <fieldset>
      <legend><h2>3. How hard should they push</h2></legend>
      <div class="cards">${Object.entries(R.STYLES).map(([k, v]) => `
        <label class="choice-b"><input type="radio" name="style" value="${k}"${k === state.style ? ' checked' : ''}>
          <span><b>${v.label}</b><br><span class="small muted">${esc(v.blurb)}</span></span></label>`).join('')}</div>
      <label for="pushbacks">Push back at least this many times</label>
      <select id="pushbacks" name="pushbacks">${R.PUSHBACKS.map(n => `<option value="${n}"${n === state.pushbacks ? ' selected' : ''}>${n}</option>`).join('')}</select>
    </fieldset>
    <p id="form-error" class="error" role="alert"></p>
    <button class="btn" type="submit">Build my rehearsal prompt</button>
  </form>
  <section id="prompt-out" hidden aria-labelledby="prompt-h"></section>
  <section id="score-form-wrap" hidden aria-labelledby="score-h"></section>
  <section id="card" hidden aria-labelledby="card-h"></section>
  <section id="history-wrap"></section>
  <p id="sr-status" class="visually-hidden" role="status" aria-live="polite"></p>`;

  const form = document.getElementById('runner-form');
  const fieldsBox = document.getElementById('fields');
  const status = msg => { const s = document.getElementById('sr-status'); s.textContent = ''; setTimeout(() => { s.textContent = msg; }, 30); };

  function renderFields() {
    const s = state.scenario;
    const vals = state.inputs[s.id];
    fieldsBox.innerHTML = s.fields.map(f => `
      <label for="f-${f.id}">${esc(f.label)}${f.required ? ' <span class="req">(needed)</span>' : ''}${f.hint ? ` <span class="small muted">(${esc(f.hint)})</span>` : ''}</label>
      <input id="f-${f.id}" name="${f.id}" maxlength="${300}" value="${esc(vals[f.id] || '')}"${f.required ? ' aria-required="true"' : ''} placeholder="${esc(f.example)}">`).join('');
    const isExample = s.fields.every(f => (vals[f.id] || '') === f.example);
    document.getElementById('example-note').hidden = !isExample;
  }

  function readFields() {
    for (const f of state.scenario.fields) state.inputs[state.scenario.id][f.id] = document.getElementById('f-' + f.id).value;
  }

  form.addEventListener('change', e => {
    if (e.target.name === 'scenario') {
      readFields();
      state.scenario = SCENARIOS.find(s => s.id === e.target.value);
      history.replaceState(null, '', location.pathname + location.search + '#' + state.scenario.id);
      renderFields();
    }
    if (e.target.name === 'style') state.style = e.target.value;
    if (e.target.name === 'pushbacks') state.pushbacks = Number(e.target.value);
  });
  document.getElementById('clear-example').addEventListener('click', () => {
    for (const f of state.scenario.fields) state.inputs[state.scenario.id][f.id] = '';
    renderFields();
    document.getElementById('example-note').hidden = true;
    fieldsBox.querySelector('input').focus();
  });

  async function copy(text, preId) {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
      const pre = document.getElementById(preId);
      try {
        const range = document.createRange(); range.selectNodeContents(pre);
        const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
        ok = document.execCommand('copy');
      } catch (e2) { ok = false; }
    }
    status(ok ? 'Copied.' : 'Copy did not work here. The text is selected; copy it by hand.');
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    readFields();
    const s = state.scenario;
    const missing = R.missingFields(s, state.inputs[s.id]);
    const err = document.getElementById('form-error');
    if (missing.length) {
      const names = missing.map(id => s.fields.find(f => f.id === id).label);
      err.textContent = 'Fill in ' + names.join(', ') + ' to build the prompt.';
      for (const f of s.fields) document.getElementById('f-' + f.id).setAttribute('aria-invalid', missing.includes(f.id) ? 'true' : 'false');
      document.getElementById('f-' + missing[0]).focus();
      return;
    }
    err.textContent = '';
    for (const f of s.fields) document.getElementById('f-' + f.id).removeAttribute('aria-invalid');
    renderPrompt();
    renderScoreForm();
    document.getElementById('card').hidden = true;
    const h = document.getElementById('prompt-h');
    h.focus();
    h.scrollIntoView({ block: 'start' });
  });

  function renderPrompt() {
    const s = state.scenario;
    const prompt = R.buildPrompt(s, state.inputs[s.id], { style: state.style, pushbacks: state.pushbacks });
    const grader = R.buildGraderPrompt(s);
    const out = document.getElementById('prompt-out');
    out.hidden = false;
    out.innerHTML = `
      <h2 id="prompt-h" tabindex="-1">Your rehearsal prompt</h2>
      <p>Copy this into any AI assistant and play your side out loud if you can. Type STOP when you are done and it will grade you.</p>
      <pre id="prompt" tabindex="0" aria-label="Rehearsal prompt">${esc(prompt)}</pre>
      <button type="button" class="copy" id="copy-prompt">Copy the rehearsal prompt</button>
      <h3>Watch for these moments</h3>
      <ul class="plain moments">${s.moments.map(m => `<li><b>${esc(m.cue)}.</b> <span class="small muted">${esc(R.packRef({ script: m.script }))}</span></li>`).join('')}</ul>
      <details><summary>Grading a real conversation afterwards</summary>
        <p class="small">After the real thing, paste this with what was said, and bring the grades back here.</p>
        <pre id="grader" tabindex="0" aria-label="Grading prompt">${esc(grader)}</pre>
        <button type="button" class="copy" id="copy-grader">Copy the grading prompt</button>
      </details>`;
    document.getElementById('copy-prompt').onclick = () => copy(prompt, 'prompt');
    document.getElementById('copy-grader').onclick = () => copy(grader, 'grader');
  }

  function renderScoreForm() {
    const wrap = document.getElementById('score-form-wrap');
    wrap.hidden = false;
    wrap.innerHTML = `
      <h2 id="score-h">Score your rehearsal</h2>
      <form id="score-form" novalidate>
        <label for="paste">Paste the assistant's grades <span class="small muted">(optional, fills the ratings below)</span></label>
        <textarea id="paste" rows="5" placeholder="anchor: 2/3 | Named a number but kept talking"></textarea>
        <button type="button" class="btn ghost small" id="fill">Fill from the grades</button>
        <p id="fill-msg" class="small" role="status"></p>
        ${R.RUBRIC.map(c => `
        <fieldset class="crit" id="crit-${c.id}">
          <legend><b>${esc(c.label)}</b> <span class="small muted">(${state.scenario.weights[c.id]} points)</span></legend>
          <p class="small muted">${esc(c.look)}</p>
          <div class="row">${R.RATINGS.map((lab, i) => `<label class="pill"><input type="radio" name="r-${c.id}" value="${i}"> ${lab}</label>`).join('')}</div>
        </fieldset>`).join('')}
        <p id="score-error" class="error" role="alert"></p>
        <button class="btn" type="submit">Show my scorecard</button>
      </form>`;
    document.getElementById('fill').onclick = () => {
      const res = R.parseGrades(document.getElementById('paste').value);
      for (const [id, n] of Object.entries(res.ratings)) {
        const inp = document.querySelector(`input[name="r-${id}"][value="${n}"]`);
        if (inp) inp.checked = true;
      }
      document.getElementById('fill-msg').textContent = res.found
        ? `Filled ${res.found} of ${R.RUBRIC.length} ratings. Check them, and rate any that are left.`
        : 'No grades found. Each line should look like "anchor: 2/3". Rate them by hand below instead.';
    };
    document.getElementById('score-form').addEventListener('submit', e => {
      e.preventDefault();
      const ratings = {};
      for (const c of R.RUBRIC) {
        const sel = document.querySelector(`input[name="r-${c.id}"]:checked`);
        if (sel) ratings[c.id] = Number(sel.value);
      }
      const card = R.scoreCard(state.scenario, ratings);
      const err = document.getElementById('score-error');
      if (!card.complete) {
        err.textContent = 'Rate every line first. Still to rate: ' + card.missing.map(id => R.RUBRIC.find(c => c.id === id).label).join(', ') + '.';
        document.querySelector(`input[name="r-${card.missing[0]}"]`).focus();
        return;
      }
      err.textContent = '';
      const prev = R.previousTotal(store, state.scenario.id);
      store = R.addCard(store, { scenarioId: state.scenario.id, style: state.style, ratings, total: card.total, at: Date.now() });
      if (storage) R.saveStore(storage, store);
      renderCard(card, prev);
      renderHistory();
    });
  }

  function renderCard(card, prev) {
    const s = state.scenario;
    const recs = R.recommend(s, card);
    const el = document.getElementById('card');
    el.hidden = false;
    const delta = prev == null ? '' : `<span class="muted">${card.total > prev ? 'Up' : card.total < prev ? 'Down' : 'Level'} from ${prev} last time.</span>`;
    const packLink = C.KIT.packUrl;
    el.innerHTML = `
      <h2 id="card-h" tabindex="-1">Your scorecard</h2>
      <div class="score"><span class="big" id="total">${card.total}</span><span>out of 100. <b id="grade">${esc(card.grade)}</b>.</span> ${delta}</div>
      <table class="rubric"><caption class="visually-hidden">Points for each part of the rubric</caption>
        <thead><tr><th scope="col">What it checks</th><th scope="col">Your rating</th><th scope="col">Points</th></tr></thead>
        <tbody>${card.criteria.map(c => `<tr><td>${esc(c.label)}</td><td>${esc(c.ratingLabel)}</td>
          <td class="pts">${c.points} of ${c.max}<div class="bar" aria-hidden="true"><i style="width:${Math.round(100 * c.points / c.max)}%"></i></div></td></tr>`).join('')}</tbody>
      </table>
      <h3>Work on these next</h3>
      ${recs.length ? `<ul class="plain" id="recs">${recs.map(r => `<li class="rec"><b>${esc(r.label)}.</b> ${esc(r.look)}<br>
        <a href="${esc(r.drillHref)}">Try the Gym drill</a> &middot; <a href="${esc(r.tool)}">Rebuild your prep sheet</a> &middot; <span class="small muted">${esc(r.pack)}</span></li>`).join('')}</ul>`
        : '<p id="recs">Nothing lost on any line. Run it again on Firm or Evasive, with more pushbacks.</p>'}
      <div class="kit" id="kit">
        <h3>Want the exact words for these moments?</h3>
        <p>The Scripts Pack has 41 word-for-word scripts for salary, rent and bills, including the ones named above.${packLink ? '' : ' It is not on sale yet; the free tools cover the basics in the meantime.'}</p>
        <p class="row">${packLink ? `<a class="btn" id="kit-link" href="${esc(packLink)}">Get the Scripts Pack</a>` : ''}
          <a class="btn ghost" href="${esc(s.tool)}">Open the prep sheet tool</a>
          ${s.gym ? `<a class="btn ghost" href="../gym/#/setup/${esc(s.gym)}">Play a scored round in the Gym</a>` : ''}</p>
      </div>
      <p class="row"><button type="button" class="copy" id="copy-card">Copy the scorecard</button> <button type="button" class="btn ghost small" id="print-card">Print</button></p>
      <pre id="card-text" hidden>${esc(R.cardText(s, card, recs))}</pre>`;
    document.getElementById('copy-card').onclick = () => copy(R.cardText(s, card, recs), 'card-text');
    document.getElementById('print-card').onclick = () => window.print();
    const h = document.getElementById('card-h');
    h.focus();
    h.scrollIntoView({ block: 'start' });
  }

  function renderHistory() {
    const wrap = document.getElementById('history-wrap');
    if (!store.cards.length) { wrap.innerHTML = ''; return; }
    wrap.innerHTML = `<h2 id="history-h">Your last scorecards</h2>
      <p class="small muted">Saved in this browser only.</p>
      <ul class="plain" id="history">${store.cards.slice(0, 8).map(c => {
        const sc = SCENARIOS.find(x => x.id === c.scenarioId);
        return `<li>${esc(sc ? sc.title : c.scenarioId)}, ${esc((R.STYLES[c.style] || {}).label || '')}: <b>${Number(c.total)}</b> of 100</li>`;
      }).join('')}</ul>
      <button type="button" class="btn ghost small" id="clear-history">Clear saved scorecards</button>`;
    document.getElementById('clear-history').onclick = () => {
      store = R.emptyStore();
      if (storage) R.saveStore(storage, store);
      renderHistory();
      status('Saved scorecards cleared.');
    };
  }

  renderFields();
  renderHistory();
})();
