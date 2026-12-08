import { USER_ROLES } from '../constants/enums.js';
import { AppError } from '../utils/appError.js';

/**
 * Kiểm tra vai trò (RBAC)
 */
export const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return next(
        AppError.forbidden(
          `Vai trò ${req.user?.role || 'GUEST'} không được phép thực hiện thao tác này.`
        )
      );
    }
    next();
  };
};

/**
 * Gắn bộ lọc phạm vi dữ liệu (Department / Personal Scope) cho truy vấn danh sách tài sản
 */
export const applyAssetScopeFilter = (req, res, next) => {
  const { role, id, department_id } = req.user;

  if (role === USER_ROLES.SYSTEM_ADMIN || role === USER_ROLES.ASSET_MANAGER) {
    req.scopeFilter = {};
  } else if (role === USER_ROLES.DEPT_MANAGER) {
    if (!department_id) {
      return next(AppError.forbidden('Tài khoản Quản lý chưa được gán phòng ban trực thuộc.'));
    }
    req.scopeFilter = { department_id };
  } else {
    // EMPLOYEE chỉ xem tài sản đang cấp cho chính mình
    req.scopeFilter = { assignee_id: id };
  }

  next();
};