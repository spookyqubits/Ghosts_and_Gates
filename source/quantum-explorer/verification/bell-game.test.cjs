'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { initial, model, sample, encode, decode } = require('../src/bell-game-engine.js');

function close(actual, expected, tolerance = 1e-12) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `Expected ${actual} within ${tolerance} of ${expected}`);
}

test('Every pre-agreed four-answer strategy loses either one or three switch pairs', () => {
  const setup = initial();
  assert.deepEqual(model(setup).cases.map(c => c.win), [1, 1, 1, 0]);
  for (let mask = 0; mask < 16; mask++) {
    setup.bits = Array.from({ length: 4 }, (_, i) => (mask >> i) & 1);
    const result = model(setup);
    assert.ok(result.win === 0.75 || result.win === 0.25);
    for (const pair of result.cases) {
      const same = setup.bits[pair.x] === setup.bits[2 + pair.y];
      assert.equal(pair.win, Number(pair.x && pair.y ? !same : same));
    }
  }
});

test('The polarization Bell strategy reaches the CHSH bound and crosses 75% at visibility 1/√2', () => {
  const setup = { ...initial(), mode: 'entangled', angles: [0, 45, 22.5, -22.5] };
  const optimum = (2 + Math.SQRT2) / 4;
  for (const pair of model(setup).cases) close(pair.win, optimum);
  close(model(setup).win, optimum);
  close(model({ ...setup, angles: [15, 60, 37.5, -7.5] }).win, optimum);
  close(model({ ...setup, visibility: 1 / Math.SQRT2 }).win, 0.75);
  assert.ok(model({ ...setup, visibility: 0.70 }).win < 0.75);
  assert.ok(model({ ...setup, visibility: 0.71 }).win > 0.75);
  for (const pair of model({ ...setup, visibility: 0 }).cases) assert.equal(pair.win, 0.5);
  assert.deepEqual(model({ ...setup, angles: [0, 90, 0, -90] }).cases.map(c => c.same), [1, 0, 0, 1]);
});

test('Independent switch streams reproduce each batch and trials resolve to a case and real answers', () => {
  const classical = initial();
  const quantum = { ...classical, mode: 'entangled', angles: [0, 45, 22.5, -22.5] };
  const draws = sample(quantum, 40000, 23);
  assert.deepEqual(sample(quantum, 40000, 23), draws);
  assert.deepEqual(sample(classical, 40000, 23).counts.map(c => c.played), draws.counts.map(c => c.played));
  assert.equal(draws.counts.reduce((n, c) => n + c.played, 0), draws.rounds);
  assert.equal(draws.counts.reduce((n, c) => n + c.won, 0), draws.won);
  for (const bin of draws.counts) {
    close(bin.played / draws.rounds, 0.25, 0.012);
    close(bin.won / bin.played, model(quantum).win, 0.02);
  }
  const counts = Array.from({ length: 4 }, () => ({ n: 0, a1: 0, b1: 0 }));
  for (let seed = 0; seed < 8000; seed++) {
    const round = sample(quantum, 1, seed);
    const { x, y, a, b, win } = round.last;
    const i = x * 2 + y;
    assert.equal(win, (a ^ b) === (x & y));
    assert.deepEqual(round.counts[i], { played: 1, won: +win });
    counts[i].n++;
    counts[i].a1 += a;
    counts[i].b1 += b;
  }
  for (const bin of counts) {
    close(bin.a1 / bin.n, 0.5, 0.05);
    close(bin.b1 / bin.n, 0.5, 0.05);
  }
});

test('Shared settings preserve both strategies, including signed half-degree angles and noise', () => {
  const setup = { mode: 'entangled', bits: [0, 1, 0, 1], angles: [-90, 45.5, 22.5, -22.5], visibility: 0.62 };
  assert.deepEqual(decode(encode(setup)), setup);
  assert.deepEqual(decode(encode(initial())), initial());
  for (const invalid of ['', '1,e,1111,0,45,,0,1', '1,e,0000,0,45,90,0,1.1', '1,c,0112,0,45,90,0,1', '1,x,0000,0,0,0,0,1']) {
    assert.equal(decode(invalid), null);
  }
  assert.throws(() => model({ ...setup, angles: [0, NaN, 10, 0] }), RangeError);
  assert.throws(() => sample(setup, 0, 0), RangeError);
  assert.throws(() => sample(setup, 1, -1), RangeError);
});
