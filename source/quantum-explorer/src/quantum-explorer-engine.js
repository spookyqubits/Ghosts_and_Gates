'use strict';

const QuantumExplorer = ((random) => {
  const maxRecords = 256;
  const maxClaimLength = 280;
  const maxPredictionLength = 160;
  const maxShots = 1000;

  function defaultRecipes() {
    return [{ angles: [45] }, { angles: [0, 90] }];
  }

  function angleDegrees(angle) {
    if (!Number.isFinite(angle) || angle < 0 || angle > 180) {
      throw new RangeError('The optical angle must be between 0° and 180°.');
    }
    return angle;
  }

  function recipeAngles(recipe) {
    if (!Array.isArray(recipe?.angles) || recipe.angles.length < 1 || recipe.angles.length > 2) {
      throw new RangeError('Choose one preparation angle or a fair mixture of two.');
    }
    return Array.from(recipe.angles, angleDegrees);
  }

  function copyRecipes(recipes) {
    if (!Array.isArray(recipes) || recipes.length !== 2) throw new RangeError('Choose two sources.');
    return Array.from(recipes, recipe => ({ angles: recipeAngles(recipe) }));
  }

  function fixedChance(preparation, analyzer) {
    // Linear polarization is periodic in 180 physical degrees. Handle the
    // exact aligned/orthogonal cases before floating-point trigonometry.
    const difference = Math.abs(preparation - analyzer) % 180;
    if (difference === 0) return 1;
    if (difference === 90) return 0;
    if (difference === 45 || difference === 135) return 0.5;
    return Math.cos(difference * Math.PI / 180) ** 2;
  }

  function probability(recipe, angle) {
    const analyzer = angleDegrees(angle);
    const angles = recipeAngles(recipe);
    if (angles.length === 2 && Math.abs(angles[0] - angles[1]) === 90) return 0.5;
    return angles.reduce((sum, source) => sum + fixedChance(source, analyzer), 0) / angles.length;
  }

  function checkBatch(shots, seed) {
    if (!Number.isInteger(shots) || shots < 1 || shots > maxShots) {
      throw new RangeError(`Send between 1 and ${maxShots} photons per source.`);
    }
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
      throw new RangeError('A batch needs an unsigned 32-bit seed.');
    }
  }

  function sample(recipes, angle, shots, seed) {
    const snapshot = copyRecipes(recipes);
    const analyzer = angleDegrees(angle);
    checkBatch(shots, seed);
    const hits = snapshot.map((recipe, source) => {
      const preparationDraw = random.create(seed, source * 2);
      const detectorDraw = random.create(seed, source * 2 + 1);
      const chances = recipe.angles.map(setting => fixedChance(setting, analyzer));
      let detectorOne = 0;
      for (let photon = 0; photon < shots; photon++) {
        // Each photon from a mixture gets a fresh, independent preparation.
        const branch = chances.length === 2 && preparationDraw() >= 0.5 ? 1 : 0;
        if (detectorDraw() < chances[branch]) detectorOne++;
      }
      return detectorOne;
    });
    return { recipes: snapshot, angle: analyzer, shots, seed, hits };
  }

  function limitedText(value, limit) {
    if (typeof value !== 'string' || value.length > limit) throw new RangeError('Invalid notebook text.');
    return value;
  }

  function markedAngle(value) {
    return value === null ? null : angleDegrees(value);
  }

  function encodeShare({ recipes, angle, claim, marks, records }) {
    if (!Array.isArray(records) || records.length > maxRecords) {
      throw new RangeError(`A notebook holds up to ${maxRecords} batches.`);
    }
    // Store each pair of recipes once. The seeds regenerate the evidence, so
    // a link never has to carry individual clicks or trust imported counts.
    const pairTable = [];
    const pairIds = new Map();
    function pairId(pair) {
      const packed = copyRecipes(pair).map(recipe => recipe.angles);
      const key = JSON.stringify(packed);
      if (!pairIds.has(key)) {
        pairIds.set(key, pairTable.length);
        pairTable.push(packed);
      }
      return pairIds.get(key);
    }
    pairId(recipes);
    const batches = records.map(record => {
      checkBatch(record.shots, record.seed);
      const row = [pairId(record.recipes), angleDegrees(record.angle), record.shots, record.seed];
      if (record.prediction !== undefined) row.push(limitedText(record.prediction, maxPredictionLength));
      return row;
    });
    const packed = [
      1, pairTable, angleDegrees(angle), limitedText(claim, maxClaimLength),
      markedAngle(marks.agree), markedAngle(marks.differ), batches,
    ];
    const bytes = new TextEncoder().encode(JSON.stringify(packed));
    const binary = Array.from(bytes, byte => String.fromCharCode(byte)).join('');
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decodeShare(token) {
    // Bound input before decoding. A full notebook can contain non-ASCII text.
    if (typeof token !== 'string' || token.length > 512000 || !/^[A-Za-z0-9_-]+$/.test(token)) return null;
    try {
      const binary = atob(token.replace(/-/g, '+').replace(/_/g, '/'));
      const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
      const packed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
      if (!Array.isArray(packed) || packed.length !== 7 || packed[0] !== 1) return null;
      const [, pairs, angle, claim, agree, differ, batches] = packed;
      if (!Array.isArray(batches) || batches.length > maxRecords) return null;
      if (!Array.isArray(pairs) || pairs.length < 1 || pairs.length > batches.length + 1) return null;
      angleDegrees(angle);
      limitedText(claim, maxClaimLength);
      const marks = { agree: markedAngle(agree), differ: markedAngle(differ) };
      const table = pairs.map(pair => {
        if (!Array.isArray(pair) || pair.length !== 2) throw new RangeError('Invalid source pair.');
        return copyRecipes(pair.map(angles => ({ angles })));
      });
      const records = batches.map(row => {
        if (!Array.isArray(row) || (row.length !== 4 && row.length !== 5)) throw new RangeError('Invalid batch.');
        const [id, setting, shots, seed, prediction] = row;
        if (!Number.isInteger(id) || id < 0 || id >= table.length) throw new RangeError('Invalid source index.');
        const record = sample(table[id], setting, shots, seed);
        if (row.length === 5) record.prediction = limitedText(prediction, maxPredictionLength);
        return record;
      });
      return { recipes: table[0], angle, claim, marks, records };
    } catch {
      return null;
    }
  }

  return Object.freeze({
    defaultRecipes, probability, sample, encodeShare, decodeShare,
    maxRecords, maxClaimLength, maxPredictionLength,
  });
})(typeof module === 'object' && module.exports ? require('./lab-random.js') : LabRandom);

if (typeof module === 'object' && module.exports) module.exports = QuantumExplorer;
