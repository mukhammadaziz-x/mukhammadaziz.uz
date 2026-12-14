// node scripts/merge3.test.js — checks of assets/js/merge3.js block merging.
'use strict';
const assert = require('assert');
const { merge3 } = require('../assets/js/merge3.js');

const blocks = (...b) => ({ blocks: b });
const types = (r) => r.result.blocks.map((b) => b.type + (b.v || ''));

// Code moved `links` down while Studio edited it: it must appear once, in code's place, with the edit.
const base = blocks({ type: 'h2' }, { type: 'links', v: 1 }, { type: 'cards' });
const moved = merge3(base, blocks({ type: 'h2' }, { type: 'cards' }, { type: 'links', v: 2 }), blocks({ type: 'h2' }, { type: 'links', v: 2 }, { type: 'cards' }));
assert.deepStrictEqual(types(moved), ['h2', 'cards', 'links2']);

// Different blocks added by each side are both kept.
const both = merge3(base, blocks({ type: 'h2' }, { type: 'a' }, { type: 'links', v: 1 }, { type: 'cards' }), blocks({ type: 'h2' }, { type: 'links', v: 1 }, { type: 'cards' }, { type: 'b' }));
assert.deepStrictEqual(types(both), ['h2', 'a', 'links1', 'cards', 'b']);

console.log('merge3: ok');
