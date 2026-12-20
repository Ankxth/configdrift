import { describe, expect, test } from 'vitest';
import { parseEnv } from './parseEnv.js';

// Joins lines into one file, so each test reads like a .env file
const env = (...lines) => lines.join('\n');
const result = (keys, invalidLines = [], duplicates = []) => ({ keys, duplicates, invalidLines });

describe('basic lines', () => {
  test('reads names and drops values', () => {
    expect(parseEnv(env('PORT=4000', 'URL=http://x?a=b'))).toEqual(result(['PORT', 'URL']));
  });

  test('empty file', () => {
    expect(parseEnv('')).toEqual(result([]));
  });

  test('skips blank lines and comments', () => {
    expect(parseEnv(env('', '# A=1', '   ', '  # note', 'B=2'))).toEqual(result(['B']));
  });

  test('removes export and spaces around "="', () => {
    expect(parseEnv(env('export A=1', '  B = 2  '))).toEqual(result(['A', 'B']));
  });

  test('handles CRLF, CR and a byte order mark', () => {
    expect(parseEnv('\uFEFFA=1\r\nB=2\rC=3\r\n')).toEqual(result(['A', 'B', 'C']));
  });

  test('keeps an empty value after an uppercase name', () => {
    expect(parseEnv('API_KEY=')).toEqual(result(['API_KEY']));
  });

  test('lists duplicates once, keys in first seen order', () => {
    expect(parseEnv(env('B=1', 'A=1', 'B=2', 'B=3', 'b=4'))).toEqual(
      result(['B', 'A', 'b'], [], ['B']),
    );
  });
});

describe('rejected lines', () => {
  test('reports a line with no "="', () => {
    expect(parseEnv(env('A=1', 'hello'))).toEqual(result(['A'], [2]));
  });

  test('reports names that fail the pattern', () => {
    expect(parseEnv(env('1A=x', 'my-key=x', 'a.b=x', '=x', 'A B=x', 'OK=x'))).toEqual(
      result(['OK'], [1, 2, 3, 4, 5]),
    );
  });

  test('accepts 100 characters and rejects 101', () => {
    const long = 'A'.repeat(100);
    expect(parseEnv(env(`${long}=1`, `${long}B=1`))).toEqual(result([long], [2]));
  });
});

describe('quoted multi-line values', () => {
  test.each(['"', "'", '`'])('ignores every line inside %s quotes', (q) => {
    const text = env(`KEY=${q}first`, 'abc123==', '', '# x=1', 'inner=1', `last${q}`, 'PORT=1');
    expect(parseEnv(text)).toEqual(result(['KEY', 'PORT']));
  });

  test('an escaped quote does not close the value', () => {
    const text = env('A="one \\"', 'hidden=1', 'two"', 'B=1');
    expect(parseEnv(text)).toEqual(result(['A', 'B']));
  });

  test('allows a comment after the closing quote', () => {
    expect(parseEnv(env('A="x" # note', 'B="y', 'z" # note', 'C=1'))).toEqual(
      result(['A', 'B', 'C']),
    );
  });

  test('a quote that never closes hides the rest', () => {
    expect(parseEnv(env('A=1', 'B="x', 'hidden=1', 'C=1'))).toEqual(result(['A', 'B'], [2]));
  });

  test('stops at text after a closing quote', () => {
    const text = env('JSON="{"type":"x",', 'hidden=1', 'B=1');
    expect(parseEnv(text)).toEqual(result(['JSON'], [1]));
  });

  test('stops at text after the closing quote of a later line', () => {
    expect(parseEnv(env('A="x', 'y"z', 'hidden=1'))).toEqual(result(['A'], [2]));
  });

  test('a quote on a rejected line still hides what follows', () => {
    expect(parseEnv(env('my-key="x', 'hidden=1', '"', 'B=1'))).toEqual(result(['B'], [1]));
  });
});

describe('private key blocks', () => {
  const begin = '-----BEGIN PRIVATE KEY-----';
  const end = '-----END PRIVATE KEY-----';

  test('ignores an unquoted block', () => {
    const text = env(`KEY=${begin}`, 'MIIEvQ', 'dGhpcw==', 'ABC=def', end, 'PORT=1');
    expect(parseEnv(text)).toEqual(result(['KEY', 'PORT']));
  });

  test('ignores a block that starts in a comment', () => {
    expect(parseEnv(env(`# ${begin}`, 'ABC=def', end, 'PORT=1'))).toEqual(result(['PORT']));
  });

  test('ignores a block with no name', () => {
    expect(parseEnv(env(begin, 'ABC=def', end, 'PORT=1'))).toEqual(result(['PORT'], [1]));
  });

  test('a block on one line does not hide the next line', () => {
    expect(parseEnv(env(`KEY="${begin}\\nabc\\n${end}"`, 'PORT=1'))).toEqual(
      result(['KEY', 'PORT']),
    );
  });

  test('a block that never ends hides the rest', () => {
    expect(parseEnv(env(`KEY=${begin}`, 'ABC=def'))).toEqual(result(['KEY'], [1]));
  });
});

describe('other unquoted multi-line text', () => {
  test('distrusts lines after a line with no "=" until a blank line', () => {
    const text = env('A=abc', 'MIIEvQ', 'XYZ=rest', 'more=1', '', 'B=1');
    expect(parseEnv(text)).toEqual(result(['A', 'B'], [2, 3, 4]));
  });

  test('a comment does not end the distrust', () => {
    expect(parseEnv(env('oops', '# note', 'XYZ=1'))).toEqual(result([], [1, 3]));
  });

  test('distrusts lines after a trailing backslash', () => {
    const text = env('A=one \\', 'two=2 \\', 'three=3', 'B=1');
    expect(parseEnv(text)).toEqual(result(['A', 'B'], [2, 3]));
  });

  test('rejects "==" and an empty value after a lowercase name', () => {
    expect(parseEnv(env('dGhpcw==', 'c2VjcmV0=', 'B=1'))).toEqual(result(['B'], [1, 2]));
  });
});

describe('cases found in security review', () => {
  const begin = '-----BEGIN KEY-----';
  const end = '-----END KEY-----';

  test.each([
    ['block marker in a one-line quote', env(`A="${begin}"`, 'Leak=abc', end), ['A'], []],
    ['block marker ending a quote', env('A="x', `${begin}"`, 'Leak=abc', end), ['A'], []],
    ['quote on the line after "="', env('KEY=', '"first', '', 'Leak=def', '"'), ['KEY'], [2]],
    ['quote after "name:"', env('KEY: "first', '', 'Leak=def', '"'), [], [1]],
    ['commented-out first line', env('# OLD="line1', 'Leak=def', '"'), [], [2, 3]],
    ["shell $' quoting", env("A=$'x", 'Leak=def', "'"), ['A'], []],
    ['doubled carriage return', 'oops\r\r\nLeak=def', [], [1, 2]],
    ['block that ends and restarts', env(begin, `${end} ${begin}`, 'Leak=1', end), [], [1]],
    ['comment inside a continuation', env('A=1 \\', '# c \\', 'Leak=2', 'B=1'), ['A', 'B'], [3]],
    ['backslash before a block', env(`K=${begin}\\`, 'abc\\', end, 'PORT=1'), ['K', 'PORT'], []],
  ])('%s', (_, text, keys, invalidLines) => {
    expect(parseEnv(text)).toEqual(result(keys, invalidLines));
  });
});

test('no part of a secret appears in the result', () => {
  const text = env(
    'A=LEAK1',
    'B="LEAK2',
    'LEAK3=x',
    '"',
    'C=-----BEGIN KEY-----',
    'LEAK4=x',
    '-----END KEY-----',
    'D=x \\',
    'LEAK5=x',
    '',
    'LEAK6',
    'LEAK7=x',
    '',
    'LEAK8==',
    'leak9=',
    'LEAK-10=x',
    'E="x" LEAK11',
    'LEAK12=x',
  );
  const output = parseEnv(text);
  expect(output.keys).toEqual(['A', 'B', 'C', 'D', 'E']);
  expect(JSON.stringify(output).toUpperCase()).not.toContain('LEAK');
});
