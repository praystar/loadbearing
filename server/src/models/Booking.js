import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema(
  {
    equipment: { type: mongoose.Schema.Types.ObjectId, ref: 'Equipment', required: true },
    // Calendar day in the lab's timezone, YYYY-MM-DD. Sorts correctly as text.
    date: { type: String, required: true },
    // Starting hour of every slot covered: 09:00 to 11:00 is stored as [9, 10].
    slots: { type: [Number], required: true },
    bookedBy: { type: String, required: true, trim: true, maxlength: 60 },
    purpose: { type: String, required: true, trim: true, maxlength: 200 },
    status: { type: String, enum: ['active', 'cancelled'], default: 'active' },
  },
  { timestamps: true, versionKey: false },
);

// MongoDB indexes each element of `slots`, so two active bookings can never share
// an hour on the same equipment and date, even if both arrive at the same moment.
// Cancelled bookings are left out of the index, which frees their hours.
bookingSchema.index(
  { equipment: 1, date: 1, slots: 1 },
  { unique: true, partialFilterExpression: { status: 'active' } },
);
bookingSchema.index({ date: 1 });

export const Booking = mongoose.model('Booking', bookingSchema);
