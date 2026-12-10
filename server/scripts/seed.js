// Adds sample data. Refuses to touch a database that has data unless given --reset.
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { Booking } from '../src/models/Booking.js';
import { Equipment } from '../src/models/Equipment.js';
import { addDays, labNow } from '../src/utils/labTime.js';

const equipment = [
  ['Digital Oscilloscope', 'Electronics', 'Lab 2, Bench 4', 'Four-channel, 100 MHz. Probes are in the drawer below.'],
  ['Soldering Station', 'Electronics', 'Lab 2, Bench 1', 'Temperature controlled. Turn on the fume extractor first.'],
  ['3D Printer', 'Fabrication', 'Maker Room', 'PLA and PETG only. Bring your sliced file on an SD card.'],
  ['Laser Cutter', 'Fabrication', 'Maker Room', 'Safety training is required before first use.', 'maintenance'],
  ['Compound Microscope', 'Imaging', 'Lab 1, Window side', 'Up to 1000x, with a USB camera attached.'],
  ['Thermal Camera', 'Imaging', 'Equipment Desk', 'Handheld. Collect it from and return it to the desk.'],
  ['GPU Workstation', 'Computing', 'Lab 3, Desk 7', 'Linux machine for model training and rendering.'],
];

// [equipment index, days from today, slots, booked by, purpose]
const bookings = [
  [0, 0, [9, 10], 'Asha', 'Filter circuit measurements'],
  [2, 0, [13, 14, 15], 'Rahul', 'Drone frame prototype'],
  [6, 0, [16, 17, 18, 19], 'Meera', 'Image classifier training'],
  [0, 1, [11], 'Kabir', 'Signal generator check'],
  [4, 1, [10, 11], 'Asha', 'Slide imaging'],
  [6, 1, [8, 9, 10, 11], 'Rahul', 'Render project video'],
  [2, 2, [9, 10], 'Meera', 'Sensor housing'],
];

await connectDatabase(env.mongoUri);
try {
  const hasData = (await Equipment.exists({})) || (await Booking.exists({}));
  if (hasData && !process.argv.includes('--reset')) {
    console.error('The database already has data. Run "npm run seed -- --reset" to replace it.');
    process.exitCode = 1;
  } else {
    await Booking.deleteMany({});
    await Equipment.deleteMany({});
    const saved = await Equipment.insertMany(
      equipment.map(([name, category, location, description, status]) => ({
        name, category, location, description, status,
      })),
    );
    const { date: today } = labNow();
    await Booking.insertMany(
      bookings.map(([index, days, slots, bookedBy, purpose]) => ({
        equipment: saved[index]._id, date: addDays(today, days), slots, bookedBy, purpose,
      })),
    );
    console.log(`Added ${saved.length} equipment items and ${bookings.length} bookings.`);
  }
} finally {
  await disconnectDatabase();
}
