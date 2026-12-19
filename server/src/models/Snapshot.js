import mongoose from 'mongoose';

const snapshotSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    environment: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      minlength: 1,
      maxlength: 30,
    },
    // Key names only, never values
    keys: [String],
  },
  { timestamps: true },
);

snapshotSchema.index({ project: 1, environment: 1, createdAt: -1 });

export const Snapshot = mongoose.model('Snapshot', snapshotSchema);
