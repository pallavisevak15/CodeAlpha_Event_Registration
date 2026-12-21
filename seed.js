const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const Event = require('./models/Event');

function daysFromNow(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(10, 0, 0, 0);
  return date;
}

async function seed() {
  await connectDB(process.env.MONGO_URI);

  // Create demo organizer (admin) if not already present
  let admin = await User.findOne({ email: 'admin@codealpha.tech' });
  if (!admin) {
    admin = await User.create({
      name: 'CodeAlpha Organizer',
      email: 'admin@codealpha.tech',
      password: 'Password123!',
      role: 'admin'
    });
    console.log('Created organizer account: admin@codealpha.tech / Password123!');
  } else {
    console.log('Organizer account already exists.');
  }

  // Create demo attendee (user) if not already present
  let student = await User.findOne({ email: 'student@codealpha.tech' });
  if (!student) {
    student = await User.create({
      name: 'Demo Student',
      email: 'student@codealpha.tech',
      password: 'Password123!',
      role: 'user'
    });
    console.log('Created attendee account: student@codealpha.tech / Password123!');
  } else {
    console.log('Attendee account already exists.');
  }

  const sampleEvents = [
    {
      title: 'Node.js & MongoDB Backend Bootcamp',
      description: 'Hands-on workshop covering Express REST APIs, Mongoose schemas, JWT authentication, and clean error handling.',
      date: daysFromNow(7),
      location: 'Online (Zoom)',
      category: 'Workshop',
      capacity: 50
    },
    {
      title: 'Full-Stack Web Hackathon 2026',
      description: 'Build a real-world web app in 24 hours with mentors, code reviews, and prizes for the best backend architecture.',
      date: daysFromNow(14),
      location: 'Innovation Hub, Auditorium A',
      category: 'Hackathon',
      capacity: 80
    },
    {
      title: 'Database Design & Indexing Seminar',
      description: 'Learn MongoDB schema modeling, embedding vs referencing, compound indexes, and aggregation pipelines.',
      date: daysFromNow(21),
      location: 'Room 204, Tech Center',
      category: 'Seminar',
      capacity: 40
    },
    {
      title: 'Backend Engineers Community Meetup',
      description: 'Network with backend developers, share internship project demos, and discuss API security best practices.',
      date: daysFromNow(30),
      location: 'CoWork Space, Downtown',
      category: 'Meetup',
      capacity: 25
    }
  ];

  for (const item of sampleEvents) {
    const exists = await Event.findOne({ title: item.title });
    if (!exists) {
      await Event.create({ ...item, createdBy: admin._id });
      console.log(`Seeded event: ${item.title}`);
    }
  }

  console.log('Seeding complete.');
  await mongoose.disconnect();
}

seed().catch(async (error) => {
  console.error('Seed failed:', error.message);
  await mongoose.disconnect();
  process.exitCode = 1;
});
