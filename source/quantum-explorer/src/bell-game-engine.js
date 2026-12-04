'use strict';

const BellGame = ((random) => {
  function initial() {
    return { mode: 'classical', bits: [0, 0, 0, 0], angles: [0, 45, 0, 0], visibility: 1 };
  }

  function checked(setup) {
    if (!setup || !['classical', 'entangled'].includes(setup.mode) ||
        !Array.isArray(setup.bits) || setup.bits.length !== 4 ||
        !Array.from(setup.bits).every(bit => bit === 0 || bit === 1) ||
        !Array.isArray(setup.angles) || setup.angles.length !== 4 ||
        !Array.from(setup.angles).every(angle => Number.isFinite(angle) && Math.abs(angle) <= 90) ||
        !Number.isFinite(setup.visibility) || setup.visibility < 0 || setup.visibility > 1) {
      throw new RangeError('Choose four answer bits, four angles between −90° and 90°, and a visibility from 0 to 1.');
    }
    return setup;
  }

  function matchChance(alpha, beta, visibility) {
    // |Φ+⟩ with linear analyzers. White noise has independent, fair answers.
    const difference = Math.abs(alpha - beta) % 180;
    if (difference === 45 || difference === 135) return 0.5;
    return (1 + visibility * Math.cos(difference * Math.PI / 90)) / 2;
  }

  function model(setup) {
    const { mode, bits, angles, visibility } = checked(setup);
    const cases = Array.from({ length: 4 }, (_, i) => {
      const x = i >> 1;
      const y = i % 2;
      const same = mode === 'classical'
        ? Number(bits[x] === bits[2 + y])
        : matchChance(angles[x], angles[2 + y], visibility);
      const win = x && y ? 1 - same : same;
      return { x, y, same, win };
    });
    return { cases, win: cases.reduce((sum, pair) => sum + pair.win, 0) / 4 };
  }

  function sample(setup, rounds, seed) {
    if (!Number.isInteger(rounds) || rounds < 1 || rounds > 100000) {
      throw new RangeError('Play between 1 and 100,000 rounds per batch.');
    }
    const { cases } = model(setup);
    const switchA = random.create(seed, 0);
    const switchB = random.create(seed, 1);
    const fairAnswer = random.create(seed, 2);
    const pairOutcome = random.create(seed, 3);
    const counts = cases.map(() => ({ played: 0, won: 0 }));
    let won = 0;
    let last;
    for (let i = 0; i < rounds; i++) {
      const x = Number(switchA() >= 0.5);
      const y = Number(switchB() >= 0.5);
      const index = x * 2 + y;
      let a, b;
      if (setup.mode === 'classical') {
        a = setup.bits[x];
        b = setup.bits[2 + y];
      } else {
        // Sample a joint distribution. Both local marginals are unbiased.
        a = Number(fairAnswer() >= 0.5);
        b = pairOutcome() < cases[index].same ? a : 1 - a;
      }
      const win = (a ^ b) === (x & y);
      counts[index].played++;
      counts[index].won += Number(win);
      won += Number(win);
      last = { x, y, a, b, win };
    }
    return { rounds, won, counts, last };
  }

  function encode(setup) {
    const { mode, bits, angles, visibility } = checked(setup);
    return ['1', mode === 'classical' ? 'c' : 'e', bits.join(''), ...angles, visibility].join(',');
  }

  function decode(token) {
    if (typeof token !== 'string' || token.length > 160) return null;
    const parts = token.split(',');
    if (parts.length !== 8 || parts[0] !== '1' || !['c', 'e'].includes(parts[1]) ||
        !/^[01]{4}$/.test(parts[2]) || !parts.slice(3).every(s => /^-?\d+(\.\d+)?(e[+-]?\d+)?$/.test(s))) return null;
    try {
      return checked({
        mode: parts[1] === 'e' ? 'entangled' : 'classical',
        bits: Array.from(parts[2], Number), angles: parts.slice(3, 7).map(Number),
        visibility: Number(parts[7]),
      });
    } catch { return null; }
  }

  return Object.freeze({ initial, model, sample, encode, decode, matchChance });
})(typeof module === 'object' && module.exports ? require('./lab-random.js') : LabRandom);

if (typeof module === 'object' && module.exports) module.exports = BellGame;
