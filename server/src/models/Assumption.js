import mongoose from 'mongoose';

export const CONFIDENCE_LEVELS = ['low', 'medium', 'high'];

const { ObjectId } = mongoose.Schema.Types;

const checkSchema = new mongoose.Schema(
  {
    result: { type: String, required: true, enum: ['held', 'broke'] },
    note: { type: String, required: true, trim: true, maxlength: 500 },
    // The name at the time: history should not change when a person does.
    by: { type: String, required: true, trim: true, maxlength: 60 },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

const assumptionSchema = new mongoose.Schema(
  {
    statement: { type: String, required: true, trim: true, maxlength: 200 },
    team: { type: ObjectId, ref: 'Team', required: true, index: true },
    ownerId: { type: ObjectId, ref: 'User', required: true },
    confidence: { type: String, required: true, enum: CONFIDENCE_LEVELS },
    // The observable sign that the assumption is failing.
    signpost: { type: String, required: true, trim: true, maxlength: 300 },
    // A calendar date with no time, so it means the same day in every timezone.
    reviewBy: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    // "Overdue" is worked out from reviewBy when read; storing it would go stale overnight.
    status: { type: String, enum: ['holding', 'broken'], default: 'holding' },
    checks: [checkSchema],
    // The checklist that starts when this breaks. Only its writer can link it.
    workflowId: { type: ObjectId, ref: 'Workflow', default: null },
  },
  { timestamps: true, versionKey: false },
);

export const Assumption = mongoose.model('Assumption', assumptionSchema);
