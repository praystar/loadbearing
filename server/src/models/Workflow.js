import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

/** A checklist someone writes once and links to the assumptions it repairs. */
const workflowSchema = new mongoose.Schema(
  {
    team: { type: ObjectId, ref: 'Team', required: true, index: true },
    ownerId: { type: ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    steps: {
      type: [{ type: String, trim: true, maxlength: 200 }],
      validate: [(steps) => steps.length >= 1 && steps.length <= 20, 'Use 1 to 20 steps'],
    },
  },
  { timestamps: true, versionKey: false },
);

export const Workflow = mongoose.model('Workflow', workflowSchema);
