/*
 * The version of the app, shown at the end of the settings. One higher with
 * each change that goes into master: node tools/version.js
 */
(function (root) {
  'use strict';
  const VERSION = { number: 95, date: '2026-12-31' };
  if (typeof module === 'object' && module.exports) module.exports = { VERSION };
  else root.PERSKI_VERSION = VERSION;
})(typeof globalThis !== 'undefined' ? globalThis : this);
