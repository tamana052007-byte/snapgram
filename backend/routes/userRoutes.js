import { Router } from 'express';
import { discoverUsers, getCloseFriends, getConnections, getHiddenStoryUsers, getProfile, search, updateCloseFriends, updateHiddenStoryUsers, updateProfile } from '../controllers/userController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();
router.get('/discover', protect, discoverUsers);
router.get('/search', protect, search);
router.get('/me/close-friends', protect, getCloseFriends);
router.put('/me/close-friends', protect, updateCloseFriends);
router.get('/me/hidden-stories', protect, getHiddenStoryUsers);
router.put('/me/hidden-stories', protect, updateHiddenStoryUsers);
router.patch('/me', protect, updateProfile);
router.get('/:username/:kind(followers|following)', protect, getConnections);
router.get('/:username', protect, getProfile);
export default router;
