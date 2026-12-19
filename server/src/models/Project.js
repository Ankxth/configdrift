import mongoose from 'mongoose';

const projectSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    description: { type: String, maxlength: 300 },
  },
  { timestamps: true },
);

export const Project = mongoose.model('Project', projectSchema);
