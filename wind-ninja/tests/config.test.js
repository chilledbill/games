import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BALANCE,
  SCENE,
  TUNING_GROUPS,
  tuning,
  applyTuningDefaults,
} from '../src/config/Balance.js';

test('every tuning slider has a unique key and a default inside its range', () => {
  const seen = new Set();
  for (const group of TUNING_GROUPS) {
    for (const slider of group.sliders) {
      assert.ok(!seen.has(slider.key), `duplicate slider key ${slider.key}`);
      seen.add(slider.key);
      assert.ok(slider.default >= slider.min && slider.default <= slider.max, slider.key);
    }
  }
});

test('the live tuning object holds one value per slider', () => {
  applyTuningDefaults();
  const keys = TUNING_GROUPS.flatMap((group) => group.sliders.map((slider) => slider.key));
  assert.deepEqual(Object.keys(tuning).sort(), keys.sort());
});

test('balance values that define the feel are what the design says', () => {
  assert.equal(BALANCE.player.maxHealth, 8);
  assert.equal(BALANCE.gust.cooldown, 0.45);
  assert.equal(BALANCE.updraft.cooldown, 0.9);
  assert.equal(BALANCE.pull.cooldown, 0.9);
  assert.equal(BALANCE.dodge.cooldown, 0.8);
  assert.equal(BALANCE.gust.range, 90);
  assert.equal(BALANCE.updraft.range, 44);
  assert.equal(BALANCE.pull.range, 115);
  assert.deepEqual(BALANCE.enemies.health, { thug: 5, brute: 10, monk: 8, archer: 4 });
  assert.equal(tuning.gustClose, 40);
  assert.equal(tuning.gustMid, 65);
});

test('the playable area sits inside the scene', () => {
  assert.ok(SCENE.left > 0 && SCENE.right < SCENE.width);
  assert.ok(SCENE.top > 0 && SCENE.bottom < SCENE.height);
});
