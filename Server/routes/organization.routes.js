import { Router } from 'express';
import { requireSuperUser } from '../middlewares/auth.middleware.js';
import { getAllOrganizations , createOrganization ,deleteOrganization, updateOrganization} from '../controllers/organization.controller.js';
import { asyncHandler } from '../middlewares/async.handler.js';
const organizationRouter = Router();

organizationRouter.get('/organizations', requireSuperUser, asyncHandler(getAllOrganizations));

organizationRouter.post('/organization/:name', requireSuperUser, asyncHandler(createOrganization));

organizationRouter.delete('/organization/:organizationID', requireSuperUser, asyncHandler(deleteOrganization));

organizationRouter.patch('/organization/:organizationID', requireSuperUser, asyncHandler(updateOrganization));

export default organizationRouter;