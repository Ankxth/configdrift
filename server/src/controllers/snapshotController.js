import { Project } from '../models/Project.js';
import { Snapshot } from '../models/Snapshot.js';
import { httpError } from '../middleware/errorHandler.js';

const KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;
const MAX_KEY_LENGTH = 100;
const MAX_KEYS = 500;

export async function requireProject(id) {
  const found = await Project.exists({ _id: id });
  if (!found) throw httpError(404, 'Project not found');
}

export function cleanEnvironment(value, field = 'environment') {
  if (typeof value !== 'string') throw httpError(400, `${field} must be a single text value`);
  const environment = value.trim().toLowerCase();
  if (environment.length < 1 || environment.length > 30) {
    throw httpError(400, `${field} must be 1 to 30 characters`);
  }
  return environment;
}

// Errors name the position only, because a bad key could contain a secret
function checkKeys(keys) {
  if (!Array.isArray(keys)) throw httpError(400, 'keys must be an array');
  if (keys.length === 0) throw httpError(400, 'keys must contain at least one key name');
  if (keys.length > MAX_KEYS) throw httpError(400, `keys can have at most ${MAX_KEYS} key names`);

  const seen = new Set();
  keys.forEach((key, i) => {
    if (typeof key !== 'string') throw httpError(400, `keys[${i}] must be a string`);
    if (key.length > MAX_KEY_LENGTH) {
      throw httpError(400, `keys[${i}] is longer than ${MAX_KEY_LENGTH} characters`);
    }
    if (!KEY_PATTERN.test(key)) throw httpError(400, `keys[${i}] is not a valid key name`);
    if (seen.has(key)) throw httpError(400, `keys[${i}] is a duplicate`);
    seen.add(key);
  });
  return keys;
}

export async function createSnapshot(req, res) {
  await requireProject(req.params.id);
  // req.body is undefined when no JSON was sent
  const body = req.body ?? {};
  const environment = cleanEnvironment(body.environment);
  const keys = checkKeys(body.keys);
  const snapshot = await Snapshot.create({ project: req.params.id, environment, keys });
  res.status(201).json(snapshot);
}

export async function listSnapshots(req, res) {
  await requireProject(req.params.id);
  const filter = { project: req.params.id };
  if (req.query.environment !== undefined) {
    filter.environment = cleanEnvironment(req.query.environment);
  }
  const snapshots = await Snapshot.find(filter).sort({ createdAt: -1 });
  res.json(snapshots);
}
