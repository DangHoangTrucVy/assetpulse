import { Router } from 'express';
import {
  getAllocations,
  createAllocation,
  approveAllocation,
  rejectAllocation,
  handoverAllocation,
  confirmAllocationReceipt,
} from '../controllers/allocation.controller.js';
import { authenticateJWT } from '../middlewares/auth.middleware.js';
import { authorizeRoles } from '../middlewares/rbac.middleware.js';
import { USER_ROLES } from '../constants/enums.js';

const router = Router();
router.use(authenticateJWT);

router.get('/', getAllocations);
router.post('/', authorizeRoles(USER_ROLES.EMPLOYEE, USER_ROLES.ASSET_MANAGER), createAllocation);
router.patch('/:id/approve', authorizeRoles(USER_ROLES.DEPT_MANAGER, USER_ROLES.ASSET_MANAGER), approveAllocation);
router.patch('/:id/reject', authorizeRoles(USER_ROLES.DEPT_MANAGER, USER_ROLES.ASSET_MANAGER), rejectAllocation);
router.patch('/:id/handover', authorizeRoles(USER_ROLES.ASSET_MANAGER), handoverAllocation);
router.patch('/:id/confirm-receipt', authorizeRoles(USER_ROLES.EMPLOYEE), confirmAllocationReceipt);

export default router;