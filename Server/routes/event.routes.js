import { Router } from 'express';
import { requireAdmin, requireUser, verifyToken,requireOwnEvent,requireSlotInEvent,requireModuleInSlot,requireEventUnlocked } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../middlewares/async.handler.js';

import { 
        newEvent,
        newSlot ,
        newModule,
        getEventJson,
        updateModule,
        updateSlot,
        getOrganizationEvents,
        deleteSlot,
        deleteEvent,
        deleteModule,
        updateEvent,
        getEventsConnectedToUser,
        getEventPref,
        lockEvent,
        deleteAssignments,
        disableUserChoiceInSlot,
        changeSlotAssignments
        } from '../controllers/event.controller.js';

const eventRouter = Router();


// Path: /api/v1/events/...(POST)

//--creation--

eventRouter.post('/create/event', requireAdmin, asyncHandler(newEvent));
eventRouter.post('/create/:eventID/slot', requireAdmin, asyncHandler(requireOwnEvent), asyncHandler(newSlot));
eventRouter.post('/create/:eventID/:slotID/module', requireAdmin,asyncHandler(requireEventUnlocked),asyncHandler(requireOwnEvent),asyncHandler(requireSlotInEvent), asyncHandler(newModule));


//--aquisition--

eventRouter.get('/event/:eventID', verifyToken,asyncHandler(requireOwnEvent), asyncHandler(getEventJson));
eventRouter.get('/', requireAdmin, asyncHandler(getOrganizationEvents));
eventRouter.get('/user', verifyToken, asyncHandler(getEventsConnectedToUser));
eventRouter.get('/pref/:eventID', requireUser,asyncHandler(requireOwnEvent), asyncHandler(getEventPref) );


//--updation--

eventRouter.patch('/update/:eventID', requireAdmin,asyncHandler(requireOwnEvent), asyncHandler(updateEvent));
eventRouter.patch('/update/:eventID/:slotID', requireAdmin, asyncHandler(requireOwnEvent),asyncHandler(requireSlotInEvent), asyncHandler(updateSlot));
eventRouter.patch('/update/:eventID/:slotID/:moduleID', requireAdmin, asyncHandler(requireOwnEvent), asyncHandler(requireSlotInEvent),asyncHandler(requireModuleInSlot), asyncHandler(updateModule));
eventRouter.patch('/lock/:eventID', requireAdmin,asyncHandler(requireOwnEvent), asyncHandler(lockEvent));
eventRouter.patch('/disable-user-choice/:eventID/:slotID', requireAdmin, asyncHandler(requireOwnEvent), asyncHandler(requireSlotInEvent), asyncHandler(disableUserChoiceInSlot));
eventRouter.patch('/assignments/:eventID/:slotID', requireAdmin,asyncHandler(requireOwnEvent), asyncHandler(requireSlotInEvent), asyncHandler(changeSlotAssignments));

//--deletion--

eventRouter.delete('/event/:eventID', requireAdmin,asyncHandler(requireOwnEvent), asyncHandler(deleteEvent));
eventRouter.delete('/event/:eventID/:slotID', requireAdmin,asyncHandler(requireOwnEvent),asyncHandler(requireSlotInEvent), asyncHandler(deleteSlot));
eventRouter.delete('/event/:eventID/:slotID/:moduleID',requireAdmin,asyncHandler(requireEventUnlocked),asyncHandler(requireOwnEvent),asyncHandler(requireSlotInEvent),asyncHandler(requireModuleInSlot), asyncHandler(deleteModule));
eventRouter.delete('/assignments/:eventID', requireAdmin,asyncHandler(requireOwnEvent), asyncHandler(deleteAssignments))


export default eventRouter;