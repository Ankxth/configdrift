// Takes the text of a .env file and returns key names only, never values.

const KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;
const MAX_KEY_LENGTH = 100;
const QUOTES = ['"', "'", '`'];

// A backslash means the next character does not close the quote
function findClosingQuote(text, quote) {
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === '\\') i += 1;
    else if (text[i] === quote) return i;
  }
  return -1;
}

// True when a private key block starts in this text and does not end in it
function opensBlock(text) {
  const start = text.lastIndexOf('-----BEGIN');
  return start !== -1 && !text.includes('-----END', start);
}

export function parseEnv(text) {
  const keys = new Set();
  const duplicates = new Set();
  const invalidLines = new Set();

  let openQuote = null; // set while inside a quoted value
  let inBlock = false; // true while inside a private key block
  let openedOn = 0; // line where that quote or block started
  let distrust = false; // set by a line with no "=", cleared by a blank line
  let continued = false; // the line before ended with a backslash

  // \uFEFF is the byte order mark
  const lines = text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/);

  for (const [index, rawLine] of lines.entries()) {
    const lineNumber = index + 1;

    if (openQuote) {
      const end = findClosingQuote(rawLine, openQuote);
      if (end === -1) continue;
      openQuote = null;
      const rest = rawLine.slice(end + 1).trim();
      // Text after the closing quote means we cannot tell where the value ends
      if (rest !== '' && !rest.startsWith('#')) {
        invalidLines.add(lineNumber);
        break;
      }
      inBlock = opensBlock(rest);
      openedOn = lineNumber;
      continue;
    }

    if (inBlock) {
      if (rawLine.includes('-----END')) {
        inBlock = opensBlock(rawLine);
        openedOn = lineNumber;
      }
      continue;
    }

    const line = rawLine.trim();
    if (line === '') {
      distrust = false;
      continued = false;
      continue;
    }
    if (line.startsWith('#')) {
      continued = continued && line.endsWith('\\');
      inBlock = opensBlock(line);
      openedOn = lineNumber;
      continue;
    }

    const isContinuation = continued;
    continued = line.endsWith('\\');

    const assignment = line.replace(/^export\s+/, '');
    const equals = assignment.indexOf('=');
    if (equals === -1) {
      invalidLines.add(lineNumber);
      inBlock = opensBlock(assignment);
      openedOn = lineNumber;
      // A block is skipped as a whole, so only other stray text starts the distrust
      if (!inBlock) distrust = true;
      continue;
    }

    const name = assignment.slice(0, equals).trim();
    const value = assignment.slice(equals + 1).trim();

    // Quotes and blocks are tracked even when the name is rejected below
    let stop = false;
    if (QUOTES.includes(value[0])) {
      const end = findClosingQuote(value.slice(1), value[0]);
      if (end === -1) {
        openQuote = value[0];
        continued = false;
      } else {
        const rest = value.slice(end + 2).trim();
        stop = rest !== '' && !rest.startsWith('#');
        inBlock = opensBlock(rest);
      }
    } else {
      inBlock = opensBlock(assignment);
    }
    openedOn = lineNumber;

    const nameOk = KEY_PATTERN.test(name) && name.length <= MAX_KEY_LENGTH;
    // "==" and an empty value after a lowercase name look like the tail of an encoded secret
    const valueOk = !value.startsWith('=') && (value !== '' || !/[a-z]/.test(name));

    if (distrust || isContinuation || !nameOk || !valueOk) invalidLines.add(lineNumber);
    else if (keys.has(name)) duplicates.add(name);
    else keys.add(name);

    if (stop) {
      invalidLines.add(lineNumber);
      break;
    }
  }

  // A quote or block that never ended hides the rest of the file
  if (openQuote || inBlock) invalidLines.add(openedOn);

  return { keys: [...keys], duplicates: [...duplicates], invalidLines: [...invalidLines] };
}
