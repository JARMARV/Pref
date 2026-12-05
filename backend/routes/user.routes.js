import { Router } from 'express';
import { requireAdmin, requireTempUser ,requireUser,requireOwnEvent,requireUserInEvent,requireSlotInEvent,requireModuleInSlot,requireOwnOrganization } from '../middlewares/auth.middleware.js';
import { getAllUsers, getEventUsers , newTempUser ,newUser,deleteUsers,savePref,getAssignedUsers,newUserPassword,getUserPasswordID} from '../controllers/user.controller.js';
import { asyncHandler } from '../middlewares/async.handler.js';
const userRouter = Router();

userRouter.get('/organization/:organizationID',requireAdmin,asyncHandler(requireOwnOrganization),asyncHandler(getAllUsers));

userRouter.get('/event/:eventID',requireAdmin,asyncHandler(requireOwnEvent),asyncHandler(getEventUsers));

userRouter.post('/temp/:ID', requireAdmin, asyncHandler(newTempUser));

userRouter.post('/user', requireTempUser, asyncHandler(newUser));

userRouter.post('/savepref/:eventID', requireUser ,asyncHandler(requireUserInEvent), asyncHandler(savePref));

userRouter.delete('/organization/:organizationID', requireAdmin,asyncHandler(requireOwnOrganization), asyncHandler(deleteUsers)); //needs an array of user ids to delete in the request

userRouter.get('/assigned/:eventID/:slotID/:moduleID', requireAdmin,asyncHandler(requireOwnEvent),asyncHandler(requireSlotInEvent),asyncHandler(requireModuleInSlot),asyncHandler(getAssignedUsers));

userRouter.post('/newPassword/:userID', requireAdmin,asyncHandler(newUserPassword));

userRouter.get('/passwordID/:userID',requireAdmin, asyncHandler(getUserPasswordID));



export default userRouter;