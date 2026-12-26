import test from 'node:test';
import assert from 'node:assert/strict';
import { formatCompactNumber } from '../src/format-number.js';

test('formats values below one thousand without compact suffixes', () => {
  assert.equal(formatCompactNumber(0), '0');
  assert.equal(formatCompactNumber(999), '999');
  assert.equal(formatCompactNumber(12.5), '12.5');
  assert.equal(formatCompactNumber(-42), '-42');
});

test('uses short-scale suffixes with up to three significant digits', () => {
  assert.equal(formatCompactNumber(1_000), '1K');
  assert.equal(formatCompactNumber(10_000), '10K');
  assert.equal(formatCompactNumber(1_250), '1.25K');
  assert.equal(formatCompactNumber(123_456), '123K');
  assert.equal(formatCompactNumber(1_000_000), '1M');
  assert.equal(formatCompactNumber(3_000_000), '3M');
  assert.equal(formatCompactNumber(1_000_000_000), '1B');
  assert.equal(formatCompactNumber(7_000_000_000_000), '7T');
});

test('supports larger idle-game suffixes and scientific notation beyond them', () => {
  assert.equal(formatCompactNumber(1e15), '1Qa');
  assert.equal(formatCompactNumber(1e18), '1Qi');
  assert.equal(formatCompactNumber(1e21), '1Sx');
  assert.equal(formatCompactNumber(1e24), '1Sp');
  assert.equal(formatCompactNumber(1e27), '1Oc');
  assert.equal(formatCompactNumber(1e30), '1No');
  assert.equal(formatCompactNumber(1e33), '1Dc');
  assert.equal(formatCompactNumber(1e36), '1e+36');
});

test('rounds across suffix boundaries and handles invalid numeric values', () => {
  assert.equal(formatCompactNumber(999_999), '1M');
  assert.equal(formatCompactNumber(Number.POSITIVE_INFINITY), 'Infinity');
  assert.equal(formatCompactNumber(Number.NaN), 'NaN');
});
