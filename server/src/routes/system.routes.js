import { Router } from 'express';
import {
  getStocktakes,
  getStocktakeById,
  createAndStartStocktake,
  updateStocktakeItem,
  completeStocktake,
} from '../controllers/stocktake.controller.js';
import { getDashboardSummary, getAuditLogs } from '../controllers/report.controller.js';
import {
  getDepartments,
  createDepartment,
  updateDepartment,
  getCategories,
  createCategory,
  updateCategory,
  getUsers,
  createUser,
  updateUser,
} from '../controllers/admin.controller.js';
import { authenticateJWT } from '../middlewares/auth.middleware.js';
import { authorizeRoles } from '../middlewares/rbac.middleware.js';
import { USER_ROLES } from '../constants/enums.js';

const router = Router();
router.use(authenticateJWT);

// Kiểm kê tài sản (FLOW-STK)
router.get('/stocktakes', authorizeRoles(USER_ROLES.DEPT_MANAGER, USER_ROLES.ASSET_MANAGER, USER_ROLES.SYSTEM_ADMIN), getStocktakes);
router.get('/stocktakes/:id', authorizeRoles(USER_ROLES.DEPT_MANAGER, USER_ROLES.ASSET_MANAGER, USER_ROLES.SYSTEM_ADMIN), getStocktakeById);
router.post('/stocktakes', authorizeRoles(USER_ROLES.ASSET_MANAGER), createAndStartStocktake);
router.patch('/stocktakes/:id/items/:assetId', authorizeRoles(USER_ROLES.DEPT_MANAGER, USER_ROLES.ASSET_MANAGER), updateStocktakeItem);
router.post('/stocktakes/:id/complete', authorizeRoles(USER_ROLES.ASSET_MANAGER), completeStocktake);

// Báo cáo & Truy vết Audit Log (FLOW-RPT)
router.get('/reports/summary', authorizeRoles(USER_ROLES.DEPT_MANAGER, USER_ROLES.ASSET_MANAGER, USER_ROLES.SYSTEM_ADMIN), getDashboardSummary);
router.get('/audit-logs', authorizeRoles(USER_ROLES.DEPT_MANAGER, USER_ROLES.ASSET_MANAGER, USER_ROLES.SYSTEM_ADMIN), getAuditLogs);

// Danh mục tra cứu dùng chung (cho dropdown ở FE)
router.get('/admin/departments', getDepartments);
router.get('/admin/categories', getCategories);
router.get('/admin/users', authorizeRoles(USER_ROLES.DEPT_MANAGER, USER_ROLES.ASSET_MANAGER, USER_ROLES.SYSTEM_ADMIN), getUsers);

// Quản trị hệ thống (FLOW-ADM - chỉ SYSTEM_ADMIN)
router.post('/admin/departments', authorizeRoles(USER_ROLES.SYSTEM_ADMIN), createDepartment);
router.patch('/admin/departments/:id', authorizeRoles(USER_ROLES.SYSTEM_ADMIN), updateDepartment);
router.post('/admin/categories', authorizeRoles(USER_ROLES.SYSTEM_ADMIN), createCategory);
router.patch('/admin/categories/:id', authorizeRoles(USER_ROLES.SYSTEM_ADMIN), updateCategory);
router.post('/admin/users', authorizeRoles(USER_ROLES.SYSTEM_ADMIN), createUser);
router.patch('/admin/users/:id', authorizeRoles(USER_ROLES.SYSTEM_ADMIN), updateUser);

export default router;