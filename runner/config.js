/* Scenario Runner switches. Pure data plus one pure check, no DOM, no network.
   Loads in the browser as window.NCRunner.config and in Node via require().

   scenarioRunner: the whole page. OFF in production until the owner turns it on. While off the
     page says it is not open yet, carries noindex, is left out of sitemap.xml, and nothing on
     the site links to it (tests/runner.test.js holds all four).
   Previews turn it on for one visit with ?preview=runner in the address. That is how the
     browser test and a reviewer reach it before launch.
   packUrl: the Scripts Pack storefront. Empty while storefront publication is on hold, so the
     pack is cited by script name and never linked. Set it only when the owner says the pack is
     on sale. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.NCRunner = root.NCRunner || {}; root.NCRunner.config = api; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FLAGS = Object.freeze({ scenarioRunner: false });
  const KIT = Object.freeze({ packUrl: '' });
  const PREVIEW_PARAM = 'preview';
  const PREVIEW_VALUE = 'runner';

  // search is a location.search string such as "?preview=runner".
  function runnerEnabled(flags, search) {
    if (flags && flags.scenarioRunner === true) return true;
    try {
      return new URLSearchParams(search || '').getAll(PREVIEW_PARAM).includes(PREVIEW_VALUE);
    } catch (e) { return false; }
  }

  return { FLAGS, KIT, PREVIEW_PARAM, PREVIEW_VALUE, runnerEnabled };
});
