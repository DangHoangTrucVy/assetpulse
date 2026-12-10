import { Router } from 'express';
import {
  getDepreciationPeriods,
  getDepreciationPeriodDetail,
  generateDepreciationDraft,
  postDepreciationPeriod,
} from '../controllers/depreciation.controller.js';
import {
  getAdjustments,
  createAdjustment,
  approveAdjustment,
  rejectAdjustment,
  getDisposals,
  createDisposal,
  approveDisposal,
  rejectDisposal,
  getLostReports,
  createLostReport,
  resolveLostReport,
} from '../controllers/lifecycle.controller.js';
import { authenticateJWT } from '../middlewares/auth.middleware.js';
import { authorizeRoles } from '../middlewares/rbac.middleware.js';
import { USER_ROLES } from '../constants/enums.js';

const router = Router();
router.use(authenticateJWT);

// Khấu hao theo kỳ (FLOW-DEP)
router.get('/depreciations/periods', authorizeRoles(USER_ROLES.ASSET_MANAGER, USER_ROLES.SYSTEM_ADMIN), getDepreciationPeriods);
router.get('/depreciations/periods/:periodKey', authorizeRoles(USER_ROLES.ASSET_MANAGER, USER_ROLES.SYSTEM_ADMIN), getDepreciationPeriodDetail);
router.post('/depreciations/periods/:periodKey/generate', authorizeRoles(USER_ROLES.ASSET_MANAGER), generateDepreciationDraft);
router.post('/depreciations/periods/:periodKey/post', authorizeRoles(USER_ROLES.ASSET_MANAGER), postDepreciationPeriod);

// Điều chỉnh nguyên giá / thông số (FLOW-ADJ)
router.get('/adjustments', authorizeRoles(USER_ROLES.ASSET_MANAGER, USER_ROLES.SYSTEM_ADMIN), getAdjustments);
router.post('/adjustments', authorizeRoles(USER_ROLES.ASSET_MANAGER), createAdjustment);
router.patch('/adjustments/:id/approve', authorizeRoles(USER_ROLES.SYSTEM_ADMIN), approveAdjustment);
router.patch('/adjustments/:id/reject', authorizeRoles(USER_ROLES.SYSTEM_ADMIN), rejectAdjustment);

// Thanh lý tài sản (FLOW-DSP)
router.get('/disposals', authorizeRoles(USER_ROLES.DEPT_MANAGER, USER_ROLES.ASSET_MANAGER, USER_ROLES.SYSTEM_ADMIN), getDisposals);
router.post('/disposals', authorizeRoles(USER_ROLES.DEPT_MANAGER, USER_ROLES.ASSET_MANAGER), createDisposal);
router.patch('/disposals/:id/approve', authorizeRoles(USER_ROLES.SYSTEM_ADMIN), approveDisposal);
router.patch('/disposals/:id/reject', authorizeRoles(USER_ROLES.SYSTEM_ADMIN), rejectDisposal);

// Báo mất tài sản (FLOW-LST)
router.get('/lost-reports', getLostReports);
router.post('/lost-reports', createLostReport);
router.patch('/lost-reports/:id/resolve', authorizeRoles(USER_ROLES.ASSET_MANAGER, USER_ROLES.SYSTEM_ADMIN), resolveLostReport);

export default router;