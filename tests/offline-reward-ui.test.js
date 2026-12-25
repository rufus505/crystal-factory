import test from 'node:test';
import assert from 'node:assert/strict';
import { formatOfflineDuration } from '../src/game/ui/offline-reward.js';

test('offline duration formatter preserves hour, minute, and second formats', () => {
  assert.equal(formatOfflineDuration(0), '0s');
  assert.equal(formatOfflineDuration(59), '59s');
  assert.equal(formatOfflineDuration(60), '1m 0s');
  assert.equal(formatOfflineDuration(3_661), '1h 1m');
});
