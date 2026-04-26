import express from 'express';
const adminEventRoutes = express.Router();
import upload from '../../../middlewares/multer.middleware.js';
import {isAdmin,protect} from "../../../middlewares/admin.middleware.js"
import { getAllEvents, getEventsOfUser, assignEventToUser,createEvent, deleteEvent, updateEvent, updateAttendeeStatus, removeAttendeeFromEvent } from '../../controllers/v1/adminEvent.controller.js';

// Admin routes
adminEventRoutes.post('/event',upload.single('eventPicture'), protect,isAdmin,createEvent);
adminEventRoutes.post('/events/:eventId/assign', protect,isAdmin,assignEventToUser);
adminEventRoutes.get('/events/:id',protect,isAdmin,getEventsOfUser)
adminEventRoutes.get('/events',protect,isAdmin,getAllEvents)
adminEventRoutes.put('/event/:id',protect,isAdmin,upload.single('eventPicture'),updateEvent);
adminEventRoutes.put('/events/:eventId/attendees',protect,isAdmin,updateAttendeeStatus)
adminEventRoutes.delete('/events/:eventId/attendees/:userId',removeAttendeeFromEvent)
adminEventRoutes.delete('/event/:id',protect,isAdmin,deleteEvent);

export default adminEventRoutes;