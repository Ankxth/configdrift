import express from 'express';
import cors from 'cors';
import projectRoutes from './routes/projects.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'ConfigDrift server is running' });
});

app.use('/api/projects', projectRoutes);

// These two must stay after all routes
app.use(notFound);
app.use(errorHandler);

export default app;
