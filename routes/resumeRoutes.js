import { Router } from 'express';
import {
  createResume,
  deleteResume,
  emailResume,
  getResumeById,
  getResumes,
  updateResume,
} from '../controllers/resumeController.js';
import { protect } from '../middleware/authMiddleware.js';
import { uploadProfilePhoto } from '../middleware/uploadMiddleware.js';

const router = Router();

// All resume routes require a verified JWT session
router.use(protect);

router.get('/', getResumes);
router.post('/', uploadProfilePhoto.single('profileImage'), createResume);
router.get('/:id', getResumeById);
router.put('/:id', uploadProfilePhoto.single('profileImage'), updateResume);
router.delete('/:id', deleteResume);
router.post('/:id/email', emailResume);

export default router;
