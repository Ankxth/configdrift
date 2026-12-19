import { Project } from '../models/Project.js';
import { Snapshot } from '../models/Snapshot.js';
import { httpError } from '../middleware/errorHandler.js';

export async function createProject(req, res) {
  // req.body is undefined when no JSON was sent
  const { name, description } = req.body ?? {};
  const project = await Project.create({ name, description });
  res.status(201).json(project);
}

export async function listProjects(req, res) {
  const projects = await Project.find().sort({ createdAt: -1 });
  res.json(projects);
}

export async function getProject(req, res) {
  const project = await Project.findById(req.params.id);
  if (!project) throw httpError(404, 'Project not found');
  res.json(project);
}

export async function deleteProject(req, res) {
  // Snapshots go first, so a failure never leaves them without a project
  await Snapshot.deleteMany({ project: req.params.id });
  const project = await Project.findByIdAndDelete(req.params.id);
  if (!project) throw httpError(404, 'Project not found');
  res.status(204).end();
}
