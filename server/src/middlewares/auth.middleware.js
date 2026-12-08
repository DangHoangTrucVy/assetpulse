import jwt from 'jsonwebtoken';
import { User } from '../models/user.model.js';
import { AppError } from '../utils/appError.js';

export const authenticateJWT = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError(401, 'INVALID_TOKEN', 'Vui lòng đăng nhập để tiếp tục'));
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);

    const user = await User.findById(decoded.id).lean();
    if (!user || !user.is_active) {
      return next(new AppError(401, 'INVALID_TOKEN', 'Tài khoản không tồn tại hoặc đã bị khóa'));
    }

    req.user = {
      id: user._id.toString(),
      employee_code: user.employee_code,
      email: user.email,
      full_name: user.full_name,
      role: user.role,
      department_id: user.department_id ? user.department_id.toString() : null,
    };

    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return next(new AppError(401, 'TOKEN_EXPIRED', 'Phiên đăng nhập đã hết hạn'));
    }
    return next(new AppError(401, 'INVALID_TOKEN', 'Token xác thực không hợp lệ'));
  }
};