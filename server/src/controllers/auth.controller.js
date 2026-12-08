import jwt from 'jsonwebtoken';
import { User } from '../models/user.model.js';
import { AppError } from '../utils/appError.js';

const signTokens = (user) => {
  const payload = { id: user._id, role: user.role, department_id: user.department_id };
  const accessToken = jwt.sign(payload, process.env.JWT_ACCESS_SECRET, { expiresIn: '2h' });
  const refreshToken = jwt.sign({ id: user._id }, process.env.JWT_REFRESH_SECRET, { expiresIn: '7d' });
  return { accessToken, refreshToken };
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return next(AppError.badRequest('Vui lòng nhập đầy đủ email và mật khẩu'));
    }

    const user = await User.findOne({ email: email.toLowerCase() })
      .select('+password_hash')
      .populate('department_id', 'code name');

    if (!user || !(await user.comparePassword(password))) {
      return next(new AppError(401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không chính xác'));
    }

    if (!user.is_active) {
      return next(AppError.forbidden('Tài khoản của bạn đã bị vô hiệu hóa'));
    }

    const { accessToken, refreshToken } = signTokens(user);

    res.json({
      success: true,
      message: 'Đăng nhập thành công',
      data: {
        access_token: accessToken,
        refresh_token: refreshToken,
        user: {
          id: user._id,
          employee_code: user.employee_code,
          email: user.email,
          full_name: user.full_name,
          role: user.role,
          department: user.department_id,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).populate('department_id', 'code name locations');
    res.json({
      success: true,
      data: user,
    });
  } catch (error) {
    next(error);
  }
};