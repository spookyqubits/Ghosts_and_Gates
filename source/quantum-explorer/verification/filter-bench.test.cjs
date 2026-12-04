'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { model, sample } = require('../src/filter-bench-engine.js');

test('A middle polarizer can transmit through crossed endpoints', () => {
  assert.deepEqual(model([0, 90]).after, [1, 0]);
  const middle = model([0, 45, 90]);
  assert.deepEqual(middle.conditional, [1, 0.5, 0.5]);
  assert.deepEqual(middle.after, [1, 0.5, 0.25]);
  assert.equal(middle.transmission, 0.25);
  assert.ok(Math.abs(model([0, 30, 60, 90]).transmission - (3 / 4) ** 3) < 1e-14);
  assert.ok(Math.abs(model([0, 22.5, 45, 67.5, 90]).transmission - Math.cos(Math.PI / 8) ** 8) < 1e-14);
});

test('Each survivor is prepared along the last filter and every absorbed photon stays lost', () => {
  assert.deepEqual(model([45, 45, 135, 45]).after, [0.5, 0.5, 0, 0]);
  assert.deepEqual(model([90, 90]).after, [0, 0]);
  assert.deepEqual(model([180, 0, 180]).after, [1, 1, 1]);
  const parallel = sample([180, 0], 50, 21);
  assert.equal(parallel.reached, 50);
  assert.equal(parallel.firstStop, null);
  assert.deepEqual(sample([0, 90, 45], 50, 21).absorbed, [0, 50, 0]);
  assert.equal(sample([0, 90, 45], 1, 21).firstStop, 1);
});

test('Every launch has one outcome and the first animation agrees with its sampled count', () => {
  const angles = [0, 45, 90];
  const batch = sample(angles, 10000, 451);
  assert.deepEqual(sample(angles, batch.shots, batch.seed), batch);
  assert.equal(batch.reached + batch.absorbed.reduce((a, b) => a + b, 0), batch.shots);
  assert.equal(batch.absorbed[0], 0);
  assert.ok(Math.abs(batch.reached / batch.shots - 0.25) < 0.02);
  assert.ok(Math.abs(batch.absorbed[1] / batch.shots - 0.5) < 0.02);
  assert.ok(Math.abs(batch.absorbed[2] / batch.shots - 0.25) < 0.02);
  const single = sample(angles, 1, batch.seed);
  assert.equal(single.firstStop, batch.firstStop);
  if (single.firstStop === null) assert.equal(single.reached, 1);
  else assert.equal(single.absorbed[single.firstStop], 1);
});

test('Filter settings are snapshotted and inputs are bounded', () => {
  const angles = [0, 45, 90];
  const view = model(angles);
  angles[1] = 20;
  assert.deepEqual(view.angles, [0, 45, 90]);
  for (const setup of [[0], [0, 45, 45, 45, 45, 90], [0, NaN], [181, 0], [0, -10]]) {
    assert.throws(() => model(setup), RangeError);
  }
  assert.throws(() => sample(angles, 0, 10), RangeError);
  assert.throws(() => sample(angles, 10001, 10), RangeError);
  assert.throws(() => sample(angles, 1, -1), RangeError);
});
