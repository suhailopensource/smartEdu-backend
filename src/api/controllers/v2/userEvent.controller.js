import Event from "../../../models/event.model.js";
import mongoose from "mongoose";
import {imagekit} from "../../../config/index.js"

export const getMyEvents = async (req, res) => {
    try {
        // The user's ID is attached to the request by the 'protect' middleware.
        const userId = req.user._id;

        // Find all events where the 'attendees' array contains an object
        // with a 'user' field that matches the logged-in user's ID.
        // We use dot notation to query the nested field.
        const events = await Event.find({ 'attendees.user': userId })
            .sort({ createdAt: -1 }).lean(); // Show the most recently suggested events first

        const filteredEvents = events.map(event => {
            const myAttendance = event.attendees.find(a => a.user.toString() === userId.toString());

            event.attendees = myAttendance
            return event
        }
        )

        res.status(200).json({
            message: 'Your suggested events have been retrieved successfully.',
            count: filteredEvents.length,
            data: filteredEvents,
        });

    } catch (error) {
        console.error('Error fetching user events:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};



export const getMyEventById = async (req, res) => {
    try {
        const { id: eventId } = req.params;
        const userId = req.user._id;

        // 1. --- Validation ---
        if (!mongoose.Types.ObjectId.isValid(eventId)) {
            return res.status(400).json({ message: 'Invalid event ID format.' });
        }

        // 2. --- Secure Database Query ---
        // Find an event that matches BOTH the eventId from the URL
        // AND has the logged-in user's ID in its attendees list.
        const event = await Event.findOne({
            _id: eventId,
            'attendees.user': userId
        });


        // 3. --- Handle "Not Found" or "Forbidden" ---
        if (!event) {
            return res.status(404).json({ message: 'Event not found or you are not an attendee.' });
        }

        const myDetail = event.attendees &&  event.attendees.find(ev=>
        {
            return ev.user.toString() === userId.toString()
        })

        event.attendees = myDetail

        // 4. --- Success Response ---
        res.status(200).json({
            message: 'Event details retrieved successfully.',
            data: event,
        });

    } catch (error) {
        console.error('Error fetching single event:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};




export const submitEventProof = async (req, res) => {
    try {
        const { id: eventId } = req.params;
        const userId = req.user._id;

        // 1. --- Validation ---
        if (!req.file) {
            return res.status(400).json({ message: 'Proof of attendance file is required.' });
        }
        if (!mongoose.Types.ObjectId.isValid(eventId)) {
            return res.status(400).json({ message: 'Invalid event ID format.' });
        }

        // 2. --- Find the event and the user's specific attendee record ---
        const event = await Event.findById(eventId);
        if (!event) {
            return res.status(404).json({ message: 'Event not found.' });
        }

        const attendee = event.attendees.find(
            (att) => att.user.toString() === userId.toString()
        );

        if (!attendee) {
            return res.status(403).json({ message: 'You are not listed as an attendee for this event.' });
        }
        if (attendee.status === 'attended' || attendee.status === 'verified') {
            return res.status(400).json({ message: 'Proof has already been submitted for this event.' });
        }

        // 3. --- Upload Proof to ImageKit ---
        const uploadResult = await imagekit.upload({
            file: req.file.buffer,
            fileName: `proof_${userId}_${eventId}_${Date.now()}`,
            folder: '/event-proofs/'
        });

        // 4. --- Update the Attendee Record ---
        attendee.attendanceProofUrl = uploadResult.url;
        attendee.status = 'attended'; // Update status to 'attended'

        // 5. --- Save and Respond ---
        await event.save();

        res.status(200).json({
            message: 'Proof of attendance submitted successfully. Your status is now "attended".',
            data: event
        });

    } catch (error) {
        console.error('Error submitting event proof:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};

