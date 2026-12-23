import { Router } from 'express';
import { validateRequest } from '../../middlewares/validateRequest';
import { verifyJWT } from '../../middlewares/verifyJWT';
import { AuthController } from './auth.controller';
import {
  googleLoginSchema,
  loginSchema,
  registerSchema,
} from './auth.validation';

const router = Router();

router.post('/register', validateRequest(registerSchema), AuthController.register);
router.post('/login', validateRequest(loginSchema), AuthController.login);
router.post('/google', validateRequest(googleLoginSchema), AuthController.googleLogin);
router.get('/me', verifyJWT, AuthController.getMe);

export const authRoutes = router;
