import { Router } from 'express';
import mongoose from 'mongoose';
import { httpError } from '../middleware/errorHandler.js';
import {
  createProject,
  listProjects,
  getProject,
  deleteProject,
} from '../controllers/projectController.js';
import { createSnapshot, listSnapshots } from '../controllers/snapshotController.js';
import { compareProject, checkProject } from '../controllers/compareController.js';

const router = Router();

// Runs before any route that has :id
router.param('id', (req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id)) return next(httpError(400, 'Invalid project id'));
  next();
});

router.route('/').post(createProject).get(listProjects);
router.route('/:id').get(getProject).delete(deleteProject);
router.route('/:id/snapshots').post(createSnapshot).get(listSnapshots);
router.get('/:id/compare', compareProject);
router.get('/:id/check', checkProject);

export default router;
