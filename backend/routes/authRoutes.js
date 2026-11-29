import { Router } from 'express';
import { checkUsernameAvailability, deactivateAccount, login, logout, me, refresh, register, requestPasswordReset, resetPassword } from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();
router.post('/register', register);
router.get('/username-available', checkUsernameAvailability);
router.post('/login', login);
router.post('/forgot-password', requestPasswordReset);
router.post('/reset-password', resetPassword);
router.post('/refresh', refresh);
router.post('/logout', logout);
router.get('/me', protect, me);
router.post('/account/status', protect, deactivateAccount);
export default router;
