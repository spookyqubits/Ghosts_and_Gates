'use strict';

const FilterBench = ((explorer, random) => {
  function model(angles) {
    if (!Array.isArray(angles) || angles.length < 2 || angles.length > 5) {
      throw new RangeError('Choose two to five filters.');
    }
    const settings = Array.from(angles);
    // A transmitted photon leaves each ideal polarizer in that filter's state.
    const conditional = settings.map((angle, i) =>
      explorer.probability({ angles: [i === 0 ? 0 : settings[i - 1]] }, angle));
    let transmission = 1;
    const after = conditional.map(chance => {
      transmission *= chance;
      return transmission;
    });
    return { angles: settings, conditional, after, transmission };
  }

  function sample(angles, shots, seed) {
    if (!Number.isInteger(shots) || shots < 1 || shots > 10000) {
      throw new RangeError('Send between 1 and 10,000 photons.');
    }
    const { after } = model(angles);
    const draw = random.create(seed);
    const absorbed = Array(after.length).fill(0);
    let reached = 0;
    let firstStop = null;
    for (let i = 0; i < shots; i++) {
      // The survival thresholds decrease along the bench. Each random number
      // picks one terminal outcome, giving filter j probability after[j-1] − after[j].
      const outcome = draw();
      const stop = after.findIndex(survival => outcome >= survival);
      if (stop === -1) {
        reached++;
      } else {
        absorbed[stop]++;
        if (i === 0) firstStop = stop;
      }
    }
    return { shots, seed, absorbed, reached, firstStop };
  }

  return Object.freeze({ model, sample });
})(
  typeof module === 'object' && module.exports ? require('./quantum-explorer-engine.js') : QuantumExplorer,
  typeof module === 'object' && module.exports ? require('./lab-random.js') : LabRandom,
);

if (typeof module === 'object' && module.exports) module.exports = FilterBench;
