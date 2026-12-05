import { Router } from 'express';

import { signIn, signOut } from '../controllers/auth.controller.js';
import { asyncHandler } from '../middlewares/async.handler.js';

const authRouter = Router();


// Path: /api/v1/auth/...(POST)
authRouter.post('/sign-in', asyncHandler(signIn));
authRouter.post('/sign-out', asyncHandler(signOut));

export default authRouter;