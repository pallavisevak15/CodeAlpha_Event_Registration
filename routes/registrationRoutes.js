const express = require('express');
const mongoose = require('mongoose');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const { protect } = require('../middleware/auth');

const router = express.Router();

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

// POST /api/registrations — Register the logged-in user for an event
router.post('/', protect, async (req, res, next) => {
  let seatReserved = false;
  const eventId = req.body.eventId;
  const notes = req.body.notes ? String(req.body.notes).trim() : '';

  try {
    if (!eventId || !isValidObjectId(eventId)) {
      return res.status(400).json({ error: 'Please provide a valid eventId.' });
    }

    const eventExists = await Event.findById(eventId);
    if (!eventExists) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    // Check whether this user already has a registration record for this event
    const existingReg = await Registration.findOne({
      user: req.user._id,
      event: eventId
    });

    if (existingReg && existingReg.status === 'confirmed') {
      return res.status(409).json({ error: 'You are already registered for this event.' });
    }

    // Atomically reserve a seat ONLY if registeredCount < capacity
    // This prevents overbooking even if two users click Register at the exact same moment
    const updatedEvent = await Event.findOneAndUpdate(
      {
        _id: eventId,
        $expr: { $lt: ['$registeredCount', '$capacity'] }
      },
      { $inc: { registeredCount: 1 } },
      { new: true }
    );

    if (!updatedEvent) {
      return res.status(400).json({ error: 'Sorry, this event is already full.' });
    }
    seatReserved = true;

    let registration;
    if (existingReg) {
      // User previously cancelled — reactivate the same document cleanly
      existingReg.status = 'confirmed';
      existingReg.notes = notes;
      existingReg.registeredAt = new Date();
      existingReg.cancelledAt = null;
      await existingReg.save();
      registration = existingReg;
    } else {
      registration = await Registration.create({
        user: req.user._id,
        event: eventId,
        status: 'confirmed',
        notes
      });
    }

    await registration.populate('event', 'title date location category capacity registeredCount');

    return res.status(201).json({
      message: 'Registration confirmed!',
      registration
    });
  } catch (error) {
    // Roll back seat count if creating/updating the registration failed
    if (seatReserved) {
      await Event.findOneAndUpdate(
        { _id: eventId, registeredCount: { $gt: 0 } },
        { $inc: { registeredCount: -1 } }
      );
    }
    return next(error);
  }
});

// GET /api/registrations/my — Get all registrations for the logged-in user
router.get('/my', protect, async (req, res, next) => {
  try {
    const registrations = await Registration.find({ user: req.user._id })
      .populate('event', 'title description date location category capacity registeredCount')
      .sort({ createdAt: -1 });

    return res.json({ count: registrations.length, registrations });
  } catch (error) {
    return next(error);
  }
});

// GET /api/registrations/:id — View a single registration (owner or admin)
router.get('/:id', protect, async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid registration ID format.' });
    }

    const registration = await Registration.findById(req.params.id)
      .populate('user', 'name email')
      .populate('event', 'title description date location category capacity registeredCount');

    if (!registration) {
      return res.status(404).json({ error: 'Registration not found.' });
    }

    const isOwner = registration.user._id.toString() === req.user._id.toString();
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'You are not allowed to view this registration.' });
    }

    return res.json({ registration });
  } catch (error) {
    return next(error);
  }
});

// PATCH /api/registrations/:id/cancel — Cancel a registration and free up the seat
router.patch('/:id/cancel', protect, async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid registration ID format.' });
    }

    const existing = await Registration.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Registration not found.' });
    }

    const isOwner = existing.user.toString() === req.user._id.toString();
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'You are not allowed to cancel this registration.' });
    }

    if (existing.status === 'cancelled') {
      return res.status(400).json({ error: 'This registration is already cancelled.' });
    }

    // Atomically change status from "confirmed" -> "cancelled" to prevent double-decrementing
    const cancelled = await Registration.findOneAndUpdate(
      { _id: existing._id, status: 'confirmed' },
      { status: 'cancelled', cancelledAt: new Date() },
      { new: true }
    ).populate('event', 'title date location category capacity registeredCount');

    if (!cancelled) {
      return res.status(400).json({ error: 'This registration is already cancelled.' });
    }

    await Event.findOneAndUpdate(
      { _id: cancelled.event._id, registeredCount: { $gt: 0 } },
      { $inc: { registeredCount: -1 } }
    );

    return res.json({
      message: 'Registration cancelled successfully.',
      registration: cancelled
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
