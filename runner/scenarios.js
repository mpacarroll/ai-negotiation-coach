/* Scenario Runner scenarios. Pure data, no DOM, no network.
   Loads in the browser as window.NCRunner.scenarios and in Node via require().

   The Gym (gym/) plays scripted branching conversations with invented people. The Runner is the
   other half: it takes the reader's own numbers, builds a role-play prompt for any AI assistant,
   and turns the grades into a scorecard. Scenarios here are templates, not stories.

   Shape:
     { id, title, domain, blurb,
       counterpart: { role, setting },
       fields: [{ id, label, hint, example, required }],
       situation: 'text with {fieldId} placeholders',
       pressures: { cooperative:[...], firm:[...], evasive:[...] },   // at least 3 each
       moments: [{ cue, script }],         // pushbacks to watch for, each tied to a Scripts Pack script
       weights: { <criterion id>: points }, // every criterion in runner.js RUBRIC, at least 5, sum 100
       tool: '../tool/#salary' | '#rent' | '#bill',
       gym: optional Gym scenario id to practice the scripted version }
   tests/runner.test.js validates every scenario; run npm test after any edit. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.NCRunner = root.NCRunner || {}; root.NCRunner.scenarios = api; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  return [
    {
      id: 'offer', title: 'Countering a job offer', domain: 'salary',
      blurb: 'The written offer came in under what you wanted. You have one call to move it.',
      counterpart: { role: 'hiring manager', setting: 'A video call two days after the written offer arrived.' },
      fields: [
        { id: 'role', label: 'The role', example: 'Senior analyst', required: true },
        { id: 'offer', label: 'Their offer', example: '$78,000', required: true },
        { id: 'target', label: 'Your target', hint: 'the number you actually want', example: '$88,000', required: true },
        { id: 'walkaway', label: 'Your walk-away', hint: 'below this you would say no', example: '$82,000, or stay in my current job' },
        { id: 'evidence', label: 'Your best evidence', hint: 'market rate, skills, a competing process', example: 'Posted ranges for this role run $85,000 to $95,000; I have led the exact reporting migration they are hiring for.' }
      ],
      situation: 'I have a written offer for {role} at {offer}. My target is {target}. My walk-away is {walkaway}. My evidence: {evidence}',
      pressures: {
        cooperative: ['Say you want them on the team and ask what number would get a yes.', 'Offer a smaller move first, such as half the gap, and see whether they take it.', 'Agree to check with finance if they give a clear reason.'],
        firm: ['Say "that is above our band" at least once.', 'Say the offer is already at the top of what was approved.', 'Ask what they earn now before discussing any number.', 'Go quiet after their counter and let the silence sit.'],
        evasive: ['Say you will need to check and steer back to start dates.', 'Praise them warmly without engaging with the number.', 'Suggest revisiting pay at the six-month review instead.']
      },
      moments: [
        { cue: 'They ask what you earn now', script: 11 },
        { cue: 'They say the offer is final', script: 4 },
        { cue: 'They meet you in the middle before you are ready', script: 34 },
        { cue: 'Cash will not move, so ask for something else', script: 13 }
      ],
      weights: { anchor: 20, evidence: 15, probe: 10, hold: 15, trade: 10, walkaway: 10, close: 10, composure: 10 },
      tool: '../tool/#salary'
    },
    {
      id: 'raise', title: 'Asking for a raise', domain: 'salary',
      blurb: 'You have taken on more and your pay has not followed. Your manager is friendly but busy.',
      counterpart: { role: 'manager', setting: 'A scheduled one-to-one that you booked for this purpose.' },
      fields: [
        { id: 'role', label: 'Your role and current pay', example: 'Analyst, $72,000', required: true },
        { id: 'target', label: 'What you are asking for', example: '$82,000', required: true },
        { id: 'evidence', label: 'What changed since your last raise', example: 'Took on two extra clients and led the reporting revamp.', required: true },
        { id: 'walkaway', label: 'Your fallback', hint: 'what you do if the answer is no', example: 'A dated review in three months, in writing' }
      ],
      situation: 'I am {role}. I am asking for {target}. What changed since my last raise: {evidence}. If the answer is no, my fallback is {walkaway}.',
      pressures: {
        cooperative: ['Agree the work has grown and ask what number they had in mind.', 'Offer a smaller raise now with a review later.', 'Ask them to write the case up so you can take it to your own manager.'],
        firm: ['Say there is no budget this cycle.', 'Say they are already at the top of the band for the title.', 'Point out that everyone is doing more this year.', 'Ask why they did not raise this at the annual review.'],
        evasive: ['Say now is not a good time and suggest after the quarter.', 'Offer a new title with no money attached.', 'Thank them for the initiative and change the subject to a project.']
      },
      moments: [
        { cue: 'They say there is no budget', script: 8 },
        { cue: 'They say you are at the top of the band', script: 9 },
        { cue: 'A promotion with no money attached', script: 10 },
        { cue: 'You get a verbal yes', script: 39 }
      ],
      weights: { anchor: 15, evidence: 20, probe: 15, hold: 10, trade: 10, walkaway: 5, close: 15, composure: 10 },
      tool: '../tool/#salary', gym: 'remote'
    },
    {
      id: 'rent', title: 'Rent renewal', domain: 'rent',
      blurb: 'The lease is up soon and the landlord has hinted at an increase.',
      counterpart: { role: 'landlord or property manager', setting: 'A phone call about the lease renewal.' },
      fields: [
        { id: 'current', label: 'Current rent', example: '$2,100 a month', required: true },
        { id: 'target', label: 'What you want', example: 'Hold it at $2,100', required: true },
        { id: 'evidence', label: 'Your leverage', hint: 'on-time history, vacancies, a longer lease', example: 'Paid on time for two years; three empty units in the building; willing to sign for 18 months.' },
        { id: 'walkaway', label: 'Your walk-away', example: 'A comparable place nearby for $2,050' }
      ],
      situation: 'My rent is {current}. I want {target}. My leverage: {evidence}. My walk-away is {walkaway}.',
      pressures: {
        cooperative: ['Say you value a reliable tenant and ask what would keep them.', 'Offer a smaller increase in exchange for a longer lease.', 'Agree to put any change in a signed renewal.'],
        firm: ['Say the increase letter is already sent and it is market rate.', 'Say there is a waiting list for the unit.', 'Say the costs of the building went up and you cannot absorb them.'],
        evasive: ['Say the owner decides and you will pass it on.', 'Do not commit and say the renewal paperwork will come in the mail.', 'Change the subject to a maintenance request.']
      },
      moments: [
        { cue: 'The increase letter has already arrived', script: 16 },
        { cue: 'They will not move on the rate', script: 17 },
        { cue: 'Naming the vacancy math politely', script: 18 },
        { cue: 'Getting the new terms in writing', script: 21 }
      ],
      weights: { anchor: 15, evidence: 15, probe: 10, hold: 15, trade: 15, walkaway: 10, close: 10, composure: 10 },
      tool: '../tool/#rent', gym: 'heat'
    },
    {
      id: 'bill', title: 'Lowering a bill or subscription', domain: 'bill',
      blurb: 'The promotional rate ended and the bill jumped. A competitor is cheaper.',
      counterpart: { role: 'customer retention representative', setting: 'A support call, after asking for the retention team.' },
      fields: [
        { id: 'service', label: 'The service and current cost', example: 'Internet, $95 a month', required: true },
        { id: 'target', label: 'What you want to pay', example: '$60 a month', required: true },
        { id: 'evidence', label: 'Your angle', hint: 'a competitor price, years as a customer', example: 'A competitor offers the same speed at $60; I have been a customer for five years.' }
      ],
      situation: 'I pay {service}. I want to pay {target}. My angle: {evidence}. My walk-away is switching to the competitor.',
      pressures: {
        cooperative: ['Offer a modest discount first and wait to see if they accept it.', 'Ask if they would take a 12-month price lock.', 'Offer a free add-on instead of a lower price.'],
        firm: ['Say the promotional rate has ended and there is nothing you can do.', 'Say the competitor offer is not comparable.', 'Say this is already the lowest price in the system.'],
        evasive: ['Put them on hold and come back with the same offer.', 'Offer to transfer them to another department.', 'Read out the features of the plan instead of discussing price.']
      },
      moments: [
        { cue: 'Getting to someone who can help', script: 22 },
        { cue: 'The first offer is never the best offer', script: 24 },
        { cue: 'They say the promotion has ended', script: 25 },
        { cue: 'Locking the new price in', script: 27 }
      ],
      weights: { anchor: 15, evidence: 15, probe: 10, hold: 15, trade: 5, walkaway: 20, close: 15, composure: 5 },
      tool: '../tool/#bill'
    },
    {
      id: 'rate', title: 'Setting a freelance rate', domain: 'salary',
      blurb: 'A client wants you for a project and asks for your rate. They sound budget conscious.',
      counterpart: { role: 'prospective client', setting: 'A short call after an introduction.' },
      fields: [
        { id: 'work', label: 'The work', example: 'A six-week website rebuild', required: true },
        { id: 'target', label: 'Your rate', example: '$95 an hour', required: true },
        { id: 'walkaway', label: 'Your floor', hint: 'below this you pass', example: '$80 an hour' },
        { id: 'evidence', label: 'Why you are worth it', example: 'Three similar rebuilds delivered on time; I handle hosting setup as well.' }
      ],
      situation: 'The work is {work}. My rate is {target}. My floor is {walkaway}. Why I am worth it: {evidence}',
      pressures: {
        cooperative: ['Ask whether there is any flexibility for a longer engagement.', 'Offer a fixed fee instead of hourly and see how they price it.', 'Agree if they explain what is included.'],
        firm: ['Say another freelancer quoted much less.', 'Ask them to cut the rate for a trial project.', 'Say the budget is fixed and name a number well under their floor.'],
        evasive: ['Ask for a detailed proposal before discussing price.', 'Say you need to get back to them and ask for their best price in writing.', 'Ask them to start before the contract is signed.']
      },
      moments: [
        { cue: 'They say someone else quoted less', script: 33 },
        { cue: 'A deadline to decide today', script: 30 },
        { cue: 'They counter in the middle', script: 34 },
        { cue: 'Putting the agreed rate in writing', script: 37 }
      ],
      weights: { anchor: 20, evidence: 15, probe: 15, hold: 15, trade: 10, walkaway: 10, close: 10, composure: 5 },
      tool: '../tool/#salary'
    },
    {
      id: 'deadline', title: 'Pushing back on a deadline', domain: 'work',
      blurb: 'A request lands with a date that cannot work at the current scope.',
      counterpart: { role: 'manager or client who set the deadline', setting: 'A quick meeting right after the request came in.' },
      fields: [
        { id: 'task', label: 'The request', example: 'The full data migration', required: true },
        { id: 'date', label: 'Their date', example: 'Friday', required: true },
        { id: 'target', label: 'What you want', hint: 'a later date, smaller scope, or help', example: 'Ten working days, or Friday with the archive moved to a phase two', required: true },
        { id: 'evidence', label: 'Why', example: 'Testing alone takes three days, and I am covering for a colleague this week.' }
      ],
      situation: 'The request is {task}, due {date}. I want {target}. Why: {evidence}',
      pressures: {
        cooperative: ['Ask what you could deliver by the date.', 'Offer to move one other task off their plate.', 'Agree to a phased delivery if they lay it out.'],
        firm: ['Say the date is the date and it was promised upward.', 'Ask why they cannot just work longer hours.', 'Say other people manage this kind of request in less time.'],
        evasive: ['Say you will see how it goes and check in on Thursday.', 'Agree vaguely without confirming any change.', 'Move straight to the next agenda item.']
      },
      moments: [
        { cue: 'They ask you to justify yourself', script: 33 },
        { cue: 'They go quiet after your ask', script: 29 },
        { cue: 'A verbal yes to the new plan', script: 35 },
        { cue: 'The written summary afterwards', script: 39 }
      ],
      weights: { anchor: 10, evidence: 15, probe: 20, hold: 10, trade: 20, walkaway: 5, close: 15, composure: 5 },
      tool: '../tool/#salary', gym: 'deadline'
    }
  ];
});
