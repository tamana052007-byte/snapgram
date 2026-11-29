import { Router } from 'express';
import { deleteMusic, listMusic, saveMusic } from '../controllers/musicController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();
router.use(protect);
router.get('/', listMusic);
router.post('/', saveMusic);
router.delete('/:trackId', deleteMusic);
export default router;
