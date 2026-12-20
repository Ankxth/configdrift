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

// True when only spaces or a comment follow a closing quote
function isCleanEnding(text) {
  const rest = text.trim();
  return rest === '' || rest.startsWith('#');
}

export function parseEnv(text) {
  const keys = new Set();
  const duplicates = new Set();
  const invalidLines = new Set();

  let openQuote = null; // set while inside a quoted value
  let quoteLine = 0; // line where that quote started
  let inBlock = false; // true while inside a private key block
  let blockLine = 0; // line where that block started
  let distrust = false; // set by stray text, cleared by a blank line
  let continued = false; // the line before ended with a backslash

  // \uFEFF is the byte order mark. \r*\n stops \r\r\n from looking like a blank line
  const lines = text.replace(/^\uFEFF/, '').split(/\r*\n|\r/);

  for (const [index, rawLine] of lines.entries()) {
    const lineNumber = index + 1;

    // Block markers count on every line, even inside quotes or comments
    const wasInBlock = inBlock;
    if (rawLine.includes('-----BEGIN') || rawLine.includes('-----END')) {
      inBlock = opensBlock(rawLine);
      blockLine = lineNumber;
    }

    if (openQuote) {
      const end = findClosingQuote(rawLine, openQuote);
      if (end === -1) continue;
      openQuote = null;
      // Text after the closing quote means we cannot tell where the value ends
      if (!isCleanEnding(rawLine.slice(end + 1))) {
        invalidLines.add(lineNumber);
        break;
      }
      continue;
    }

    const line = rawLine.trim();
    if (wasInBlock) {
      continued = line.endsWith('\\');
      continue;
    }
    if (line === '') {
      distrust = false;
      continued = false;
      continue;
    }
    if (line.startsWith('#')) {
      continued = continued && line.endsWith('\\');
      // A commented-out value may continue on lines that are not commented out
      const quoted = line.match(/=\s*(["'`].*)/)?.[1];
      if (quoted && findClosingQuote(quoted.slice(1), quoted[0]) === -1) distrust = true;
      continue;
    }

    const isContinuation = continued;
    continued = line.endsWith('\\');

    const assignment = line.replace(/^export\s+/, '');
    const equals = assignment.indexOf('=');
    // A line that starts with a quote is a value written on its own line
    const isAssignment = equals !== -1 && !QUOTES.includes(assignment[0]);
    const name = isAssignment ? assignment.slice(0, equals).trim() : '';
    // The other forms let us see the quote in  name: "value  and in  $'value
    const afterName = isAssignment
      ? assignment.slice(equals + 1)
      : assignment.replace(/^[\w.-]+:/, '');
    const value = afterName.trim().replace(/^\$(?=['"])/, '');

    // Quotes are tracked even when the line is rejected below
    let stop = false;
    if (QUOTES.includes(value[0])) {
      const end = findClosingQuote(value.slice(1), value[0]);
      if (end === -1) {
        openQuote = value[0];
        quoteLine = lineNumber;
        continued = false;
      } else {
        stop = !isCleanEnding(value.slice(end + 2));
      }
    }

    if (!isAssignment) {
      invalidLines.add(lineNumber);
      // A block is skipped as a whole, so only other stray text starts the distrust
      if (!inBlock) distrust = true;
    } else {
      const nameOk = KEY_PATTERN.test(name) && name.length <= MAX_KEY_LENGTH;
      // "==" and an empty value after a lowercase name look like the tail of an encoded secret
      const valueOk = !value.startsWith('=') && (value !== '' || !/[a-z]/.test(name));

      if (distrust || isContinuation || !nameOk || !valueOk) invalidLines.add(lineNumber);
      else if (keys.has(name)) duplicates.add(name);
      else keys.add(name);
    }

    if (stop) {
      invalidLines.add(lineNumber);
      break;
    }
  }

  // A quote or block that never ended hides the rest of the file
  if (openQuote) invalidLines.add(quoteLine);
  if (inBlock) invalidLines.add(blockLine);

  return {
    keys: [...keys],
    duplicates: [...duplicates],
    invalidLines: [...invalidLines].sort((a, b) => a - b),
  };
}
