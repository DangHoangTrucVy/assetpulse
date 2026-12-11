import { Router } from 'express';
import {
  getReturns,
  createReturn,
  inspectReturn,
  getMaintenances,
  reportIncident,
  acceptMaintenance,
  completeMaintenance,
} from '../controllers/maintenance.controller.js';
import { authenticateJWT } from '../middlewares/auth.middleware.js';
import { authorizeRoles } from '../middlewares/rbac.middleware.js';
import { USER_ROLES } from '../constants/enums.js';

const router = Router();
router.use(authenticateJWT);

// Thu hồi (FLOW-MNT 4A)
router.get('/returns', getReturns);
router.post('/returns', authorizeRoles(USER_ROLES.EMPLOYEE, USER_ROLES.ASSET_MANAGER), createReturn);
router.patch('/returns/:id/inspect', authorizeRoles(USER_ROLES.ASSET_MANAGER), inspectReturn);

// Báo hỏng & Bảo trì (FLOW-MNT 4B)
router.get('/', getMaintenances);
router.post('/report', authorizeRoles(USER_ROLES.EMPLOYEE, USER_ROLES.DEPT_MANAGER, USER_ROLES.ASSET_MANAGER), reportIncident);
router.patch('/:id/accept', authorizeRoles(USER_ROLES.ASSET_MANAGER), acceptMaintenance);
router.patch('/:id/complete', authorizeRoles(USER_ROLES.ASSET_MANAGER), completeMaintenance);

export default router;