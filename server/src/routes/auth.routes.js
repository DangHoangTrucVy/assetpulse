// server/src/routes/auth.routes.js
import { Router } from 'express';
import { login, loginWithGoogle, getMe, registerEmployee, getPublicDepartments } from '../controllers/auth.controller.js';
import { authenticateJWT } from '../middlewares/auth.middleware.js';

const router = Router();
router.get('/departments', getPublicDepartments);
router.post('/register', registerEmployee);
router.post('/login', login);
router.post('/google', loginWithGoogle);
router.get('/me', authenticateJWT, getMe);

export default router;
