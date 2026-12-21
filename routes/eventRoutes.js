const express = require('express');
const mongoose = require('mongoose');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const { protect, requireRole } = require('../middleware/auth');

const router = express.Router();

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

// GET /api/events — List events with optional search, category, and upcoming filters
router.get('/', async (req, res, next) => {
  try {
    const { q, category, upcoming } = req.query;
    const filter = {};

    if (category && category !== 'All') {
      filter.category = String(category).trim();
    }

    if (upcoming === 'true') {
      filter.date = { $gte: new Date() };
    }

    if (q && String(q).trim()) {
      const regex = new RegExp(String(q).trim(), 'i');
      filter.$or = [
        { title: regex },
        { description: regex },
        { location: regex }
      ];
    }

    const events = await Event.find(filter)
      .populate('createdBy', 'name email')
      .sort({ date: 1 });

    return res.json({ count: events.length, events });
  } catch (error) {
    return next(error);
  }
});

// GET /api/events/:id — Get full details for a single event
router.get('/:id', async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid event ID format.' });
    }

    const event = await Event.findById(req.params.id).populate('createdBy', 'name email');
    if (!event) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    return res.json({ event });
  } catch (error) {
    return next(error);
  }
});

// POST /api/events — Create a new event (Organizer/Admin only)
router.post('/', protect, requireRole('admin'), async (req, res, next) => {
  try {
    const { title, description, date, location, category, capacity } = req.body;

    const event = await Event.create({
      title,
      description,
      date,
      location,
      category,
      capacity: Number(capacity),
      createdBy: req.user._id
    });

    return res.status(201).json({
      message: 'Event created successfully.',
      event
    });
  } catch (error) {
    return next(error);
  }
});

// PUT /api/events/:id — Update an existing event (Organizer/Admin only)
router.put('/:id', protect, requireRole('admin'), async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid event ID format.' });
    }

    const existing = await Event.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    const allowedFields = ['title', 'description', 'date', 'location', 'category', 'capacity'];
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        existing[field] = field === 'capacity' ? Number(req.body[field]) : req.body[field];
      }
    }

    if (existing.capacity < existing.registeredCount) {
      return res.status(400).json({
        error: `Capacity cannot be lower than current confirmed registrations (${existing.registeredCount}).`
      });
    }

    await existing.save();

    return res.json({
      message: 'Event updated successfully.',
      event: existing
    });
  } catch (error) {
    return next(error);
  }
});

// DELETE /api/events/:id — Delete an event and its registrations (Organizer/Admin only)
router.delete('/:id', protect, requireRole('admin'), async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid event ID format.' });
    }

    const deletedEvent = await Event.findByIdAndDelete(req.params.id);
    if (!deletedEvent) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    await Registration.deleteMany({ event: deletedEvent._id });

    return res.json({
      message: 'Event and associated registrations deleted successfully.',
      deletedEventId: deletedEvent._id
    });
  } catch (error) {
    return next(error);
  }
});

// GET /api/events/:id/registrations — List all registrations for an event (Organizer/Admin only)
router.get('/:id/registrations', protect, requireRole('admin'), async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid event ID format.' });
    }

    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    const registrations = await Registration.find({ event: event._id })
      .populate('user', 'name email role')
      .sort({ createdAt: -1 });

    return res.json({
      event: {
        id: event._id,
        title: event.title,
        capacity: event.capacity,
        registeredCount: event.registeredCount,
        seatsAvailable: event.seatsAvailable
      },
      count: registrations.length,
      registrations
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
