import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareEnvironments, checkPair } from '../src/services/compare.js';

const snapshot = (environment, keys) => ({ environment, keys });

test('compare: no environments gives an empty result', () => {
  assert.deepEqual(compareEnvironments([]), {
    environments: [],
    keys: [],
    summary: { totalKeys: 0, keysWithDrift: 0 },
  });
});

test('compare: one environment has nothing missing', () => {
  assert.deepEqual(compareEnvironments([snapshot('dev', ['PORT'])]), {
    environments: ['dev'],
    keys: [{ name: 'PORT', presentIn: ['dev'], missingIn: [] }],
    summary: { totalKeys: 1, keysWithDrift: 0 },
  });
});

test('compare: same keys everywhere means no drift', () => {
  const result = compareEnvironments([snapshot('dev', ['A', 'B']), snapshot('prod', ['B', 'A'])]);
  assert.deepEqual(result.summary, { totalKeys: 2, keysWithDrift: 0 });
});

test('compare: lists every key and marks the drifted one', () => {
  const result = compareEnvironments([
    snapshot('dev', ['PORT', 'REDIS_URL']),
    snapshot('prod', ['PORT']),
  ]);
  assert.deepEqual(result.keys, [
    { name: 'PORT', presentIn: ['dev', 'prod'], missingIn: [] },
    { name: 'REDIS_URL', presentIn: ['dev'], missingIn: ['prod'] },
  ]);
  assert.deepEqual(result.summary, { totalKeys: 2, keysWithDrift: 1 });
});

test('compare: handles three environments', () => {
  const result = compareEnvironments([
    snapshot('dev', ['A', 'B']),
    snapshot('prod', ['A']),
    snapshot('qa', ['B', 'C']),
  ]);
  assert.deepEqual(result.keys, [
    { name: 'A', presentIn: ['dev', 'prod'], missingIn: ['qa'] },
    { name: 'B', presentIn: ['dev', 'qa'], missingIn: ['prod'] },
    { name: 'C', presentIn: ['qa'], missingIn: ['dev', 'prod'] },
  ]);
  assert.deepEqual(result.summary, { totalKeys: 3, keysWithDrift: 3 });
});

test('compare: sorts environments and keys, capitals first', () => {
  const result = compareEnvironments([
    snapshot('prod', ['b_key', 'Z_KEY']),
    snapshot('dev', ['A_KEY']),
  ]);
  assert.deepEqual(result.environments, ['dev', 'prod']);
  assert.deepEqual(
    result.keys.map((key) => key.name),
    ['A_KEY', 'Z_KEY', 'b_key'],
  );
});

test('compare: key names are case sensitive', () => {
  const result = compareEnvironments([snapshot('dev', ['Port']), snapshot('prod', ['PORT'])]);
  assert.deepEqual(result.summary, { totalKeys: 2, keysWithDrift: 2 });
});

test('compare: keys named like object properties work', () => {
  const result = compareEnvironments([snapshot('dev', ['constructor', '__proto__'])]);
  assert.deepEqual(result.keys, [
    { name: '__proto__', presentIn: ['dev'], missingIn: [] },
    { name: 'constructor', presentIn: ['dev'], missingIn: [] },
  ]);
});

test('compare: does not change its input', () => {
  const input = [snapshot('prod', ['B', 'A']), snapshot('dev', ['A'])];
  const copy = structuredClone(input);
  compareEnvironments(input);
  assert.deepEqual(input, copy);
});

test('check: passes when both have the same keys', () => {
  assert.deepEqual(checkPair(snapshot('dev', ['A']), snapshot('prod', ['A'])), {
    base: 'dev',
    target: 'prod',
    pass: true,
    missingInTarget: [],
    extraInTarget: [],
  });
});

test('check: fails when the target is missing keys, sorted', () => {
  const result = checkPair(snapshot('dev', ['C', 'A', 'B']), snapshot('prod', ['B']));
  assert.equal(result.pass, false);
  assert.deepEqual(result.missingInTarget, ['A', 'C']);
  assert.deepEqual(result.extraInTarget, []);
});

test('check: extra keys in the target still pass', () => {
  const result = checkPair(snapshot('dev', ['A']), snapshot('prod', ['C', 'A', 'B']));
  assert.equal(result.pass, true);
  assert.deepEqual(result.extraInTarget, ['B', 'C']);
});

test('check: reports missing and extra keys together', () => {
  const result = checkPair(snapshot('dev', ['A', 'B']), snapshot('prod', ['B', 'C']));
  assert.equal(result.pass, false);
  assert.deepEqual(result.missingInTarget, ['A']);
  assert.deepEqual(result.extraInTarget, ['C']);
});
