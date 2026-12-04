'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const explorer = require('../src/quantum-explorer-engine.js');

function notebook() {
  return {
    recipes: explorer.defaultRecipes(),
    angle: 22.5,
    claim: 'Try 45° to distinguish the sources 🔭',
    marks: { agree: 0, differ: 45 },
    records: [],
  };
}

test('The analyzer uses physical optical angles and respects indistinguishable mixtures', () => {
  const [diagonal, mixed] = explorer.defaultRecipes();
  assert.deepEqual([0, 45, 90, 135, 180].map(a => explorer.probability(diagonal, a)), [0.5, 1, 0.5, 0, 0.5]);
  assert.ok(Math.abs(explorer.probability(diagonal, 22.5) - 0.8535533905932737) < 1e-14);
  for (let a = 0; a <= 180; a += 0.5) {
    assert.equal(explorer.probability(mixed, a), 0.5);
    assert.equal(explorer.probability({ angles: [45, 135] }, a), 0.5);
  }
  const unequalMixture = explorer.probability({ angles: [0, 45] }, 0);
  assert.equal(unequalMixture, 0.75);
});

test('A batch captures the source recipes, uses independent streams, and can be repeated', () => {
  const recipes = explorer.defaultRecipes();
  const original = explorer.sample(recipes, 45, 1000, 42);
  assert.equal(original.hits[0], 1000);
  assert.ok(original.hits[1] > 400 && original.hits[1] < 600);
  assert.deepEqual(explorer.sample(recipes, 45, 1000, 42), original);
  assert.notDeepEqual(explorer.sample(recipes, 45, 1000, 77).hits, original.hits);
  recipes[0].angles[0] = 135;
  assert.equal(explorer.sample(recipes, 45, 1000, 42).hits[0], 0);
  assert.deepEqual(original.recipes, explorer.defaultRecipes());
  const counts = explorer.sample([{ angles: [45] }, { angles: [45] }], 0, 1000, 42).hits;
  assert.notEqual(counts[0], counts[1]);
});

test('A link replays observations, predictions and their original recipes after edits', () => {
  const state = notebook();
  const measurement = explorer.sample(state.recipes, 0, 50, 0);
  measurement.prediction = 'A ≈ B here';
  state.records.push(measurement);
  state.recipes[1].angles = [22.5, 112.5];
  state.records.push(explorer.sample(state.recipes, 22.5, 1, 0xffffffff));
  const link = explorer.encodeShare(state);
  assert.match(link, /^[A-Za-z0-9_-]+$/);
  const restored = explorer.decodeShare(link);
  assert.deepEqual(restored, state);
  assert.equal(explorer.encodeShare(restored), link);
  assert.deepEqual(explorer.decodeShare(explorer.encodeShare(notebook())), notebook());
});

test('A full notebook round-trips without silently discarding observations', () => {
  const state = notebook();
  state.records = Array.from({ length: explorer.maxRecords }, (_, seed) => explorer.sample(state.recipes, 45, 1, seed));
  assert.deepEqual(explorer.decodeShare(explorer.encodeShare(state)), state);
  state.records.push(state.records[0]);
  assert.throws(() => explorer.encodeShare(state), RangeError);
});

test('Malformed or unsupported links are ignored and invalid trials cannot enter the notebook', () => {
  const state = notebook();
  const token = explorer.encodeShare(state);
  const packed = JSON.parse(Buffer.from(token, 'base64url'));
  function encode(value) { return Buffer.from(JSON.stringify(value)).toString('base64url'); }
  assert.equal(explorer.decodeShare(''), null);
  assert.equal(explorer.decodeShare('not an experiment'), null);
  assert.equal(explorer.decodeShare(encode({})), null);
  assert.equal(explorer.decodeShare(encode([2, ...packed.slice(1)])), null);
  for (const invalid of [
    { index: 1, value: [[[0], [181]]] },
    { index: 2, value: '0' },
    { index: 3, value: 'a'.repeat(explorer.maxClaimLength + 1) },
    { index: 4, value: -1 },
    { index: 6, value: [[5, 0, 50, 0]] },
    { index: 6, value: [[0, 0, 500000, 0]] },
  ]) {
    const bad = [...packed];
    bad[invalid.index] = invalid.value;
    assert.equal(explorer.decodeShare(encode(bad)), null);
  }
  assert.throws(() => explorer.sample(state.recipes, 45, 0, 0), RangeError);
  assert.throws(() => explorer.sample(state.recipes, 45, 50, 1.2), RangeError);
  assert.throws(() => explorer.probability({ angles: [NaN] }, 45), RangeError);
});
