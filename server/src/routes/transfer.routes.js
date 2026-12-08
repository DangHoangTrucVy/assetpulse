import { Router } from 'express';
import {
  getTransfers,
  createTransfer,
  approveSourceTransfer,
  approveTargetTransfer,
  rejectTransfer,
  confirmTransferReceipt,
  disputeTransfer,
} from '../controllers/transfer.controller.js';
import { authenticateJWT } from '../middlewares/auth.middleware.js';
import { authorizeRoles } from '../middlewares/rbac.middleware.js';
import { USER_ROLES } from '../constants/enums.js';

const router = Router();
router.use(authenticateJWT);

router.get('/', getTransfers);
router.post('/', authorizeRoles(USER_ROLES.DEPT_MANAGER, USER_ROLES.ASSET_MANAGER), createTransfer);
router.patch('/:id/approve-source', authorizeRoles(USER_ROLES.DEPT_MANAGER, USER_ROLES.ASSET_MANAGER), approveSourceTransfer);
router.patch('/:id/approve-target', authorizeRoles(USER_ROLES.DEPT_MANAGER, USER_ROLES.ASSET_MANAGER), approveTargetTransfer);
router.patch('/:id/reject', authorizeRoles(USER_ROLES.DEPT_MANAGER, USER_ROLES.ASSET_MANAGER), rejectTransfer);
router.patch('/:id/confirm-receipt', confirmTransferReceipt);
router.patch('/:id/dispute', disputeTransfer);

export default router;