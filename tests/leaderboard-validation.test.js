import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createFixedWindowRateLimiter,
  isUuid,
  validatePlayerName,
  validateScore,
} from '../src/leaderboard-validation.js';

test('validates UUIDs without accepting malformed identifiers', () => {
  assert.equal(isUuid('550e8400-e29b-41d4-a716-446655440000'), true);
  assert.equal(isUuid('550e8400-e29b-41d4-a716-44665544000z'), false);
  assert.equal(isUuid(null), false);
});

test('validates player names by trimmed Unicode character count', () => {
  assert.equal(validatePlayerName('  Player  '), 'Player');
  assert.equal(validatePlayerName('クリスタル工場'), 'クリスタル工場');
  assert.equal(validatePlayerName(''), null);
  assert.equal(validatePlayerName('a'.repeat(21)), null);
  assert.equal(validatePlayerName('bad\\nname'), null);
  assert.equal(validatePlayerName(123), null);
});

test('accepts only non-negative safe integer scores', () => {
  assert.equal(validateScore(0), true);
  assert.equal(validateScore(Number.MAX_SAFE_INTEGER), true);
  assert.equal(validateScore(-1), false);
  assert.equal(validateScore(1.5), false);
  assert.equal(validateScore(Number.MAX_SAFE_INTEGER + 1), false);
  assert.equal(validateScore('100'), false);
});

test('enforces a fixed-window limit and resets after the window', () => {
  let currentTime = 1_000;
  const consume = createFixedWindowRateLimiter({
    limit: 2,
    windowMs: 10_000,
    now: () => currentTime,
  });

  assert.equal(consume('guest-a').allowed, true);
  assert.equal(consume('guest-a').remaining, 0);
  const blocked = consume('guest-a');
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfterSeconds, 10);

  currentTime = 11_000;
  assert.equal(consume('guest-a').allowed, true);
});

test('keeps rate-limit buckets independent by key', () => {
  const consume = createFixedWindowRateLimiter({ limit: 1, windowMs: 1_000, now: () => 5_000 });
  assert.equal(consume('guest-a').allowed, true);
  assert.equal(consume('guest-b').allowed, true);
  assert.equal(consume('guest-a').allowed, false);
});
