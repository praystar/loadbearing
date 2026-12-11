import mongoose from 'mongoose';

const sessionSchema = new mongoose.Schema(
  {
    // Only a hash is kept, so a copy of the database cannot be used to sign in.
    tokenHash: { type: String, required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false },
);

// MongoDB removes expired sessions by itself, about once a minute.
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Session = mongoose.model('Session', sessionSchema);
