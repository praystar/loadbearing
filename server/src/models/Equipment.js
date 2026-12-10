import mongoose from 'mongoose';

export const CATEGORIES = ['Electronics', 'Imaging', 'Fabrication', 'Computing', 'Other'];
export const EQUIPMENT_STATUSES = ['available', 'maintenance', 'retired'];

const equipmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    category: { type: String, required: true, enum: CATEGORIES },
    location: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    status: { type: String, enum: EQUIPMENT_STATUSES, default: 'available' },
  },
  { timestamps: true, versionKey: false },
);

// Names are unique regardless of letter case.
equipmentSchema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

export const Equipment = mongoose.model('Equipment', equipmentSchema);
