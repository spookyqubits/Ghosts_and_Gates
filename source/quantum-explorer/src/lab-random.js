'use strict';

const LabRandom = (() => {
  function create(seed, stream = 0) {
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
      throw new RangeError('Use a whole-number seed from 0 to 4294967295.');
    }
    let state = (seed ^ Math.imul(stream + 1, 0x9e3779b9)) >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let word = Math.imul(state ^ (state >>> 15), state | 1);
      word ^= word + Math.imul(word ^ (word >>> 7), word | 61);
      return ((word ^ (word >>> 14)) >>> 0) / 4294967296;
    };
  }

  return Object.freeze({ create });
})();

if (typeof module === 'object' && module.exports) module.exports = LabRandom;
