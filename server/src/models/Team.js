import mongoose from 'mongoose';

const teamSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Anyone with this code can join, so it is long, random and replaceable.
    inviteCode: { type: String, required: true, unique: true },
  },
  { timestamps: true, versionKey: false },
);

export const Team = mongoose.model('Team', teamSchema);
