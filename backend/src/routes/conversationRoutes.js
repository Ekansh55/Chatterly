import { Router } from 'express';
import { conversationController } from '../controllers/conversationController.js';
import { messageController } from '../controllers/messageController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { uploadAttachments } from '../middleware/uploadMiddleware.js';
import { uploadController } from '../controllers/uploadController.js';
import { conversationRepository } from '../repositories/conversationRepository.js';

const router = Router();

router.use(requireAuth);

router.get('/', conversationController.listConversations);
router.post('/direct', conversationController.createDirect);
router.post('/group', conversationController.createGroup);
router.get('/:id', conversationController.getConversation);
router.put('/:id', conversationController.updateGroup);
router.post('/:id/members', conversationController.addMember);
router.delete('/:id/members/:userId', conversationController.removeMember);
router.post('/:id/read', conversationController.markAsRead);

// Messages nested under conversation
router.get('/:conversationId/messages', messageController.getMessages);
router.post('/:conversationId/messages', messageController.sendMessage);
router.post('/:conversationId/messages/upload', async (req, res, next) => {
  if (!(await conversationRepository.isMember(req.params.conversationId, req.user.id))) {
    return res.status(403).json({ message: 'Not a conversation member.' });
  }
  uploadAttachments(req, res, (error) => {
    if (error) return res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ message: error.message });
    next();
  });
}, uploadController.uploadMessage);

export default router;
