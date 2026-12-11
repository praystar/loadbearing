import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    // Never read unless asked for by name, so it cannot slip into a response.
    passwordHash: { type: String, required: true, select: false },
    // A person is in one team at a time. Null until they start or join one.
    team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', default: null, index: true },
  },
  { timestamps: true, versionKey: false },
);

export const User = mongoose.model('User', userSchema);
