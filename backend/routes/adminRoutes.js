import { Router } from 'express';
import { listPosts, listReports, listUsers, moderatePost, removeUser, updateReportStatus } from '../controllers/adminController.js';
import { adminOnly, protect } from '../middleware/authMiddleware.js';

const router = Router();
router.use(protect, adminOnly);
router.get('/users', listUsers);
router.delete('/users/:userId', removeUser);
router.get('/posts', listPosts);
router.delete('/posts/:postId', moderatePost);
router.get('/reports', listReports);
router.patch('/reports/:reportId', updateReportStatus);
export default router;
