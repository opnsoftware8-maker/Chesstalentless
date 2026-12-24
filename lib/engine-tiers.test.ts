import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TIER_ID,
  ENGINE_TIERS,
  buildTierUciOptions,
  getEngineTier,
} from './engine-tiers';

test('engine tiers are ranked strictly from strongest down and have valid Elo bounds', () => {
  assert.ok(ENGINE_TIERS.length >= 6);
  assert.equal(ENGINE_TIERS[0].id, DEFAULT_TIER_ID);
  assert.equal(ENGINE_TIERS[0].flavor, 'full');
  assert.equal(ENGINE_TIERS[0].limitStrength, false);

  let prevElo = 4000;
  for (const tier of ENGINE_TIERS) {
    if (tier.limitStrength && tier.elo !== undefined) {
      assert.ok(tier.elo >= 1320 && tier.elo <= 3190, `Elo out of range: ${tier.elo}`);
      assert.ok(tier.elo < prevElo, `Tier ${tier.id} Elo should descend`);
      prevElo = tier.elo;
    }
    assert.ok(tier.depths.fast < tier.depths.medium);
    assert.ok(tier.depths.medium < tier.depths.deep);
  }
});

test('buildTierUciOptions generates exact UCI commands for unlimited and Elo-capped tiers', () => {
  const god = getEngineTier('god');
  const godCmds = buildTierUciOptions(god);
  assert.ok(godCmds.includes('setoption name Hash value 64'));
  assert.ok(godCmds.includes('setoption name Skill Level value 20'));
  assert.ok(godCmds.includes('setoption name UCI_LimitStrength value false'));

  const gm = getEngineTier('gm');
  const gmCmds = buildTierUciOptions(gm);
  assert.ok(gmCmds.includes('setoption name UCI_LimitStrength value true'));
  assert.ok(gmCmds.includes('setoption name UCI_Elo value 2850'));
});
