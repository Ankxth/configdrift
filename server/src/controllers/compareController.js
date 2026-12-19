import mongoose from 'mongoose';
import { Snapshot } from '../models/Snapshot.js';
import { httpError } from '../middleware/errorHandler.js';
import { requireProject, cleanEnvironment } from './snapshotController.js';
import { compareEnvironments, checkPair } from '../services/compare.js';

// One result per environment, holding the keys of its newest snapshot
async function newestPerEnvironment(projectId) {
  const groups = await Snapshot.aggregate([
    // aggregate does not turn a text id into an ObjectId by itself
    { $match: { project: new mongoose.Types.ObjectId(projectId) } },
    { $sort: { environment: 1, createdAt: -1 } },
    { $group: { _id: '$environment', keys: { $first: '$keys' } } },
  ]);
  return groups.map((group) => ({ environment: group._id, keys: group.keys }));
}

async function newestSnapshot(projectId, environment, field) {
  const snapshot = await Snapshot.findOne({ project: projectId, environment }).sort({
    createdAt: -1,
  });
  if (!snapshot) throw httpError(404, `No snapshot found for the ${field} environment`);
  return snapshot;
}

export async function compareProject(req, res) {
  await requireProject(req.params.id);
  const snapshots = await newestPerEnvironment(req.params.id);
  res.json(compareEnvironments(snapshots));
}

export async function checkProject(req, res) {
  await requireProject(req.params.id);
  const { base, target } = req.query;
  if (!base || !target) throw httpError(400, 'base and target are required');

  const baseName = cleanEnvironment(base, 'base');
  const targetName = cleanEnvironment(target, 'target');
  if (baseName === targetName) throw httpError(400, 'base and target must be different');

  const [baseSnapshot, targetSnapshot] = await Promise.all([
    newestSnapshot(req.params.id, baseName, 'base'),
    newestSnapshot(req.params.id, targetName, 'target'),
  ]);
  res.json(checkPair(baseSnapshot, targetSnapshot));
}
