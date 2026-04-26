import Event from "../../../models/event.model.js"
import User from "../../../models/user.model.js"
import mongoose from 'mongoose';
import { imagekit } from "../../../config/index.js"

/**
 * @desc    Admin creates a new event.
 * @route   POST /api/admin/events
 * @access  Private (Admin)
 */
export const createEvent = async (req, res) => {
    try {
        const { title, description, eventType, eventUrl } = req.body;
        const adminId = req.admin._id;

        if (!req.file) {
            return res.status(400).json({ message: 'Event picture is a required file upload.' });
        }
        if (!title || !description || !eventType) {
            return res.status(400).json({ message: 'Please provide title, description, and eventType.' });
        }

        // Check if an event with this title already exists to prevent duplicates
        const eventExists = await Event.findOne({ title });
        if (eventExists) {
            return res.status(409).json({ message: 'An event with this title already exists.' });
        }

        // Upload image to ImageKit
        const uploadResult = await imagekit.upload({
            file: req.file.buffer,
            fileName: `event_${Date.now()}_${req.file.originalname}`,
            folder: '/events/'
        });
        const eventPictureUrl = uploadResult.url;

        // Create the new event
        const event = new Event({
            title,
            description,
            eventType,
            eventPicture: eventPictureUrl,
            eventUrl,
            suggestedBy: adminId,
            attendees: [] // Starts with an empty attendee list
        });

        const savedEvent = await event.save();

        res.status(201).json({
            message: 'Event created successfully.',
            data: savedEvent
        });

    } catch (error) {
        if (error.name === 'ValidationError') {
            return res.status(400).json({ message: error.message });
        }
        console.error('Error creating event:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};


/**
 * @desc    Admin assigns an existing event to a user.
 * @route   POST /api/admin/events/:eventId/assign
 * @access  Private (Admin)
 */

export const assignEventToUser = async (req, res) => {
    try {
        const { eventId } = req.params;
        const { userId } = req.body;

        if (!userId) {
            return res.status(400).json({ message: 'User ID is required in the body.' });
        }
        if (!mongoose.Types.ObjectId.isValid(eventId) || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid event or user ID format.' });
        }

        // Fetch both the event and user documents in parallel for efficiency.
        const [event, user] = await Promise.all([
            // FIX: Removed the incorrect .select('profilePic') which doesn't exist on the Event model.
            Event.findById(eventId),
            User.findById(userId)
        ]);

        if (!event) {
            return res.status(404).json({ message: 'Event not found.' });
        }
        if (!user) {
            return res.status(404).json({ message: 'User not found.' });
        }

        // Check if event.attendees exists before calling .some()
        const isAlreadyAssigned = event.attendees && event.attendees.some(att => att.user.toString() === userId);
        if (isAlreadyAssigned) {
            return res.status(409).json({ message: 'User is already an attendee for this event.' });
        }

        // If the attendees array doesn't exist (e.g., for older documents), initialize it.
        if (!event.attendees) {
            event.attendees = [];
        }
        
        event.attendees.push({ user: userId, status: 'suggested' });
        
        // Explicitly tell Mongoose that the 'attendees' array has been modified.
        event.markModified('attendees');
        
        await event.save();

        res.status(200).json({
            message: `Successfully assigned event to ${user.name}.`,
            data: event
        });
    } catch (error) {
        console.error('Error assigning event:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};


export const getEventsOfUser = async (req, res) => {
    try {
        const { id } = req.params;
        
        // CRITICAL: We must populate the user details inside the attendees array
        const event = await Event.findById(id).populate('attendees.user', 'name email profilePic');

        if (!event) {
            return res.status(404).json({ message: 'Event not found' });
        }

        res.status(200).json({
            status: "Success",
            event: event // Note: We are sending it under the key "event"
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};


// export const getAllEvents = async (req, res) => {
//     try {
//         const adminId = req.admin._id
//         if (!mongoose.Types.ObjectId.isValid(adminId)) {
//             return res.status(400).json({ message: 'Invalid admin ID format.' });
//         }

//         const allEvents = (await Event.find({}))

//         if (allEvents.length === 0) {
//             res.status(200).json({ status: `Success`, message: `No Courses created for any users` })
//         }
//         else {
//             res.status(200).json({ status: `Success`, message: `Here are all the courses created`, events: allEvents })
//         }

//     }
//     catch (error) {
//         console.error('Error fetching events for user:', error);
//         res.status(500).json({ message: 'An unexpected server error occurred.' });
//     }
// }

export const getAllEvents = async (req, res) => {
    try {
        // Fetch all events and populate the 'user' field within the 'attendees' array
        const allEvents = await Event.find({})
            .populate('attendees.user', 'name email profilePic')
            .sort({ createdAt: -1 });

        return res.status(200).json({
            status: "Success",
            message: "Here are all the events created",
            events: allEvents // Note: Sending it as 'events' to match your frontend requirement
        });
    } catch (error) {
        console.error("GET ALL EVENTS ERROR:", error);
        return res.status(500).json({
            status: "Error",
            message: "Failed to retrieve events catalog",
            error: error.message
        });
    }
};


export const deleteEvent = async (req, res) => {
    try {
        const { id: eventId } = req.params;

        // 1. Validate the event ID format
        if (!mongoose.Types.ObjectId.isValid(eventId)) {
            return res.status(400).json({ message: 'Invalid event ID format.' });
        }

        // 2. Find the event by its ID and delete it
        const deletedEvent = await Event.findByIdAndDelete(eventId);

        // 3. Handle the case where the event doesn't exist (was already deleted)
        if (!deletedEvent) {
            return res.status(404).json({ message: 'Event not found.' });
        }

        // 4. Send a success response with confirmation
        res.status(200).json({
            message: 'Event deleted successfully.',
            eventId: deletedEvent._id
        });

    } catch (error) {
        console.error('Error deleting event:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};


export const updateEvent = async (req, res) => {
    try {
        const { id: eventId } = req.params;
        const updateData = req.body;

        if (!mongoose.Types.ObjectId.isValid(eventId)) {
            return res.status(400).json({ message: 'Invalid event ID format.' });
        }

        // Sanitize update data to only allow specific fields
        const allowedUpdates = ['title', 'description', 'eventType', 'eventUrl'];
        const sanitizedData = {};
        Object.keys(updateData).forEach(key => {
            if (allowedUpdates.includes(key)) {
                sanitizedData[key] = updateData[key];
            }
        });

        // If a new picture is being uploaded, handle it
        if (req.file) {
            const uploadResult = await imagekit.upload({
                file: req.file.buffer,
                fileName: `event_updated_${Date.now()}_${req.file.originalname}`,
                folder: '/events/'
            });
            sanitizedData.eventPicture = uploadResult.url;
        }

        if (Object.keys(sanitizedData).length === 0) {
            return res.status(400).json({ message: 'No valid fields provided for update.' });
        }

        const updatedEvent = await Event.findByIdAndUpdate(
            eventId,
            sanitizedData,
            { new: true, runValidators: true }
        );

        if (!updatedEvent) {
            return res.status(404).json({ message: 'Event not found.' });
        }

        res.status(200).json({
            message: 'Event updated successfully',
            data: updatedEvent,
        });

    } catch (error) {
        console.error('Error updating event:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};


/**
 * @desc    Admin updates an attendee's status for an event.
 * @route   PUT /api/admin/events/:eventId/attendees
 * @access  Private (Admin)
 */
export const updateAttendeeStatus = async (req, res) => {
    try {
        const { eventId } = req.params;
        const { userId, status } = req.body;

        // Validation
        if (!userId || !status) {
            return res.status(400).json({ message: 'Please provide both userId and status.' });
        }
        if (!mongoose.Types.ObjectId.isValid(eventId) || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid event or user ID format.' });
        }
        const allowedStatus = ['suggested', 'attended', 'verified'];
        if (!allowedStatus.includes(status)) {
            return res.status(400).json({ message: `Invalid status. Must be one of: ${allowedStatus.join(', ')}` });
        }

        const event = await Event.findById(eventId);
        if (!event) {
            return res.status(404).json({ message: 'Event not found.' });
        }

        const attendee = event.attendees.find(
            (att) => att.user.toString() === userId
        );
        if (!attendee) {
            return res.status(404).json({ message: 'User was not found in this event\'s attendee list.' });
        }

        attendee.status = status;
        await event.save();

        res.status(200).json({
            message: `Attendee status for user ${userId} has been successfully updated to '${status}'.`,
            data: event
        });

    } catch (error) {
        console.error('Error updating attendee status:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};


export const removeAttendeeFromEvent = async (req, res) => {
    try {
        const { eventId, userId } = req.params;

        // Validation
        if (!mongoose.Types.ObjectId.isValid(eventId) || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid event or user ID format.' });
        }

        const event = await Event.findById(eventId);
        if (!event) {
            return res.status(404).json({ message: 'Event not found.' });
        }

        const attendeeIndex = event.attendees.findIndex(
            (att) => att.user.toString() === userId
        );

        if (attendeeIndex === -1) {
            return res.status(404).json({ message: 'User was not found in this event\'s attendee list.' });
        }

        // Remove the attendee from the array
        event.attendees.splice(attendeeIndex, 1);
        await event.save();

        res.status(200).json({
            message: `Attendee successfully removed from event.`,
            data: event
        });

    } catch (error) {
        console.error('Error removing attendee:', error);
        res.status(500).json({ message: 'An unexpected server error occurred.' });
    }
};

