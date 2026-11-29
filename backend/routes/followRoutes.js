import { Router } from 'express';
import { getAccountList, getFollowRequests, respondToFollowRequest, toggleFavorite, toggleHiddenStory, toggleMuted, toggleRestricted, toggleFollow } from '../controllers/followController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();
router.get('/requests', protect, getFollowRequests);
router.get('/lists/:kind(blocked|restricted|muted|favorites)', protect, getAccountList);
router.post('/requests/:userId/:decision(approve|deny)', protect, respondToFollowRequest);
router.post('/:userId/restricted', protect, toggleRestricted);
router.post('/:userId/muted', protect, toggleMuted);
router.post('/:userId/favorite', protect, toggleFavorite);
router.post('/:userId/hide-story', protect, toggleHiddenStory);
router.post('/:userId', protect, toggleFollow);
export default router;
