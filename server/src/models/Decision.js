import mongoose from 'mongoose';

export const DECISION_STATUSES = ['active', 'superseded'];

const { ObjectId } = mongoose.Schema.Types;

const decisionSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    choice: { type: String, required: true, trim: true, maxlength: 1000 },
    team: { type: ObjectId, ref: 'Team', required: true, index: true },
    ownerId: { type: ObjectId, ref: 'User', required: true },
    assumptions: [{ type: ObjectId, ref: 'Assumption' }],
    dependsOn: [{ type: ObjectId, ref: 'Decision' }],
    status: { type: String, enum: DECISION_STATUSES, default: 'active' },
  },
  { timestamps: true, versionKey: false },
);

// Both links are searched before a delete.
decisionSchema.index({ assumptions: 1 });
decisionSchema.index({ dependsOn: 1 });

export const Decision = mongoose.model('Decision', decisionSchema);
