import mongoose from 'mongoose';

const invitationSchema = new mongoose.Schema(
  {
    team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
    // Only an account with this address can use the invitation.
    email: { type: String, required: true, trim: true, lowercase: true },
    code: { type: String, required: true, unique: true },
    invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // MongoDB deletes it some time after this; until then it is refused by date.
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: true, versionKey: false },
);
invitationSchema.index({ team: 1, email: 1 }, { unique: true });

export const Invitation = mongoose.model('Invitation', invitationSchema);
