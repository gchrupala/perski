/*
 * Errors reported in the app that are dealt with: phrase id -> the time of
 * the report (notes[id][0] in the progress). The app drops that report and
 * any older one of the phrase; a newer one stands. Add a line with each fix,
 * also when nothing had to change.
 *
 * ADDED: the words asked for in the app (wishes in the progress) that are
 * now in it: id of the wish -> ids of its phrases. They come first for the one
 * who asked. What was asked stays private: only the id goes here.
 */
(function (root) {
  'use strict';
  const FIXED = {
    a1744532379155: Date.parse('2026-12-25T11:24:20.842Z'),
    a1744532379287: Date.parse('2026-12-25T11:24:58.892Z'),
    a1744532379297: Date.parse('2026-12-25T11:25:25.021Z'),
    n177: Date.parse('2026-12-27T17:37:10.579Z'),
    a1747480195374: 1798538820116,
    a1744532379261: 1798619117774,
    a1744532379414: 1798620521686,
    w1744532380043: 1798619470981,
  };
  const ADDED = {
    my37s401aayv: ['n175', 'n176'],
    my3831vi0pns: ['n177', 'n178'],
    my4534w7uidj: ['n179', 'n180'],
    my45453ru1bo: ['n112'],
    my45562qndr0: ['n181', 'n182'],
    my8ijebl3rdn: ['n183', 'n184'],
  };
  if (typeof module === 'object' && module.exports) module.exports = { FIXED, ADDED };
  else root.PERSKI_FIXED = { FIXED, ADDED };
})(typeof globalThis !== 'undefined' ? globalThis : this);
