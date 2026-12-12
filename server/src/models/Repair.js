import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

const stepSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, maxlength: 200 },
    doneBy: { type: String, default: null },
    doneAt: { type: Date, default: null },
  },
  { _id: false },
);

/** What happened to each email, so a failed one can be sent again. */
const emailSchema = new mongoose.Schema(
  {
    userId: { type: ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    reason: { type: String, enum: ['assumption', 'decision'], required: true },
    status: { type: String, enum: ['sent', 'failed'], required: true },
    error: { type: String, default: null },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

/**
 * One run of a workflow after an assumption broke. The steps are copied, so changing or
 * deleting the workflow later does not rewrite work already done.
 */
const repairSchema = new mongoose.Schema(
  {
    team: { type: ObjectId, ref: 'Team', required: true },
    assumption: { type: ObjectId, ref: 'Assumption', required: true },
    workflow: { type: String, required: true },
    startedBy: { type: String, required: true },
    steps: [stepSchema],
    status: { type: String, enum: ['open', 'finished'], default: 'open' },
    finishedAt: { type: Date, default: null },
    emails: [emailSchema],
  },
  { timestamps: true, versionKey: false },
);

repairSchema.index({ team: 1, assumption: 1, createdAt: -1 });
// The database refuses a second open repair, even when two people mark it broken at once.
repairSchema.index({ assumption: 1 }, { unique: true, partialFilterExpression: { status: 'open' } });

export const Repair = mongoose.model('Repair', repairSchema);
