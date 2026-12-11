import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { User } from '../models/user.model.js';
import { Department } from '../models/department.model.js';
import { USER_ROLES } from '../constants/enums.js';
import { AppError } from '../utils/appError.js';
import { sendLoginNotificationEmail } from '../services/email.service.js';

const GMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@gmail\.com$/i;
const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,30}$/;

const googleClient = new OAuth2Client();

const signTokens = (user) => {
  const payload = { id: user._id, role: user.role, department_id: user.department_id };
  const accessToken = jwt.sign(payload, process.env.JWT_ACCESS_SECRET, { expiresIn: '2h' });
  const refreshToken = jwt.sign({ id: user._id }, process.env.JWT_REFRESH_SECRET, { expiresIn: '7d' });
  return { accessToken, refreshToken };
};

const generateNextEmployeeCode = async () => {
  const users = await User.find({ employee_code: /^EMP-\d+$/i }).select('employee_code').lean();
  let maxNum = 0;
  for (const u of users) {
    const num = Number(u.employee_code.replace(/^EMP-/i, ''));
    if (!Number.isNaN(num) && num > maxNum) maxNum = num;
  }
  return `EMP-${String(maxNum + 1).padStart(3, '0')}`;
};

export const getPublicDepartments = async (req, res, next) => {
  try {
    const depts = await Department.find({ is_active: { $ne: false } })
      .select('_id code name')
      .sort({ code: 1 })
      .lean();
    res.json({ success: true, data: depts });
  } catch (error) {
    next(error);
  }
};

export const registerEmployee = async (req, res, next) => {
  try {
    const { full_name, email, username, password, department_id } = req.body;

    if (!full_name?.trim() || !email?.trim() || !username?.trim() || !password) {
      return next(AppError.badRequest('Vui lòng nhập đầy đủ Họ tên, Gmail cá nhân, Tên đăng nhập và Mật khẩu'));
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = username.trim().toLowerCase();

    if (!GMAIL_REGEX.test(normalizedEmail)) {
      return next(AppError.badRequest('Nhân viên bắt buộc đăng ký bằng địa chỉ Gmail cá nhân hợp lệ (@gmail.com)'));
    }

    if (!USERNAME_REGEX.test(normalizedUsername)) {
      return next(
        AppError.badRequest('Tên đăng nhập dài 3–30 ký tự, chỉ gồm chữ cái, số và các ký tự . _ - (không khoảng trắng)')
      );
    }

    if (password.length < 6) {
      return next(AppError.badRequest('Mật khẩu phải có ít nhất 6 ký tự'));
    }

    const existing = await User.findOne({
      $or: [{ email: normalizedEmail }, { username: normalizedUsername }],
    }).lean();

    if (existing) {
      if (existing.email === normalizedEmail) {
        return next(AppError.conflict('DUPLICATE_EMAIL', 'Địa chỉ Gmail này đã được đăng ký trong hệ thống'));
      }
      return next(AppError.conflict('DUPLICATE_USERNAME', 'Tên đăng nhập này đã tồn tại, vui lòng chọn tên khác'));
    }

    let validDeptId = null;
    if (department_id) {
      const dept = await Department.findOne({ _id: department_id, is_active: { $ne: false } }).lean();
      if (!dept) {
        return next(AppError.badRequest('Phòng ban đã chọn không tồn tại hoặc đang bị vô hiệu hóa'));
      }
      validDeptId = dept._id;
    }

    const employeeCode = await generateNextEmployeeCode();
    const passwordHash = await bcrypt.hash(password, 10);

    const newUser = await User.create({
      employee_code: employeeCode,
      username: normalizedUsername,
      email: normalizedEmail,
      password_hash: passwordHash,
      full_name: full_name.trim(),
      role: USER_ROLES.EMPLOYEE,
      department_id: validDeptId,
      registration_source: 'SELF_REGISTERED',
      is_active: true,
    });

    res.status(201).json({
      success: true,
      message: 'Đăng ký tài khoản nhân viên thành công! Bạn có thể quay lại đăng nhập bằng Tên đăng nhập hoặc Gmail vừa tạo.',
      data: {
        id: newUser._id,
        employee_code: newUser.employee_code,
        username: newUser.username,
        email: newUser.email,
        full_name: newUser.full_name,
        role: newUser.role,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { identifier, email, username, password } = req.body;
    const rawLogin = (identifier || email || username || '').trim().toLowerCase();

    if (!rawLogin || !password) {
      return next(AppError.badRequest('Vui lòng nhập đầy đủ Tên đăng nhập / Gmail và mật khẩu'));
    }

    const user = await User.findOne({
      $or: [{ email: rawLogin }, { username: rawLogin }],
    })
      .select('+password_hash')
      .populate('department_id', 'code name');

    if (!user || !(await user.comparePassword(password))) {
      return next(new AppError(401, 'INVALID_CREDENTIALS', 'Tên đăng nhập/Gmail hoặc mật khẩu không chính xác'));
    }

    if (!user.is_active) {
      return next(AppError.forbidden('Tài khoản của bạn đã bị Admin vô hiệu hóa'));
    }

    const { accessToken, refreshToken } = signTokens(user);

    // Gửi thông báo đăng nhập về Gmail cá nhân (chạy nền)
    void sendLoginNotificationEmail({
      toEmail: user.email,
      fullName: user.full_name,
      employeeCode: user.employee_code,
      role: user.role,
      loginMethod: 'Gmail / Tên đăng nhập & Mật khẩu',
      ipAddress: req.ip || req.headers['x-forwarded-for'] || 'Không xác định',
      userAgent: req.headers['user-agent'] || 'Trình duyệt web',
    });

    res.json({
      success: true,
      message: 'Đăng nhập thành công',
      data: {
        access_token: accessToken,
        refresh_token: refreshToken,
        user: {
          id: user._id,
          employee_code: user.employee_code,
          username: user.username || '',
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

export const loginWithGoogle = async (req, res, next) => {
  try {
    const { credential } = req.body;
    const googleClientId = (process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || '').trim();

    if (!googleClientId) {
      return next(
        AppError.badRequest(
          'Máy chủ chưa cấu hình GOOGLE_CLIENT_ID trong tệp server/.env để xác thực Google OAuth.'
        )
      );
    }

    if (!credential) {
      return next(AppError.badRequest('Thiếu mã xác thực Google (credential)'));
    }

    let payload;
    try {
      const ticket = await googleClient.verifyIdToken({
        idToken: credential,
        audience: googleClientId,
      });
      payload = ticket.getPayload();
    } catch {
      return next(new AppError(401, 'INVALID_GOOGLE_TOKEN', 'Mã xác thực Google không hợp lệ hoặc đã hết hạn'));
    }

    if (!payload?.email || !payload.email_verified) {
      return next(new AppError(401, 'EMAIL_NOT_VERIFIED', 'Tài khoản Google chưa xác minh địa chỉ email'));
    }

    const googleEmail = payload.email.trim().toLowerCase();
    const user = await User.findOne({ email: googleEmail }).populate('department_id', 'code name');

    if (!user) {
      return next(
        new AppError(
          403,
          'EMAIL_NOT_REGISTERED',
          `Tài khoản Gmail ${googleEmail} chưa được đăng ký trong hệ thống. Vui lòng đăng ký nhân viên bằng Gmail này trước khi đăng nhập.`
        )
      );
    }

    if (!user.is_active) {
      return next(AppError.forbidden('Tài khoản của bạn đã bị Quản trị hệ thống vô hiệu hóa'));
    }

    const { accessToken, refreshToken } = signTokens(user);

    // Gửi thông báo đăng nhập về Gmail cá nhân (chạy nền)
    void sendLoginNotificationEmail({
      toEmail: user.email,
      fullName: user.full_name,
      employeeCode: user.employee_code,
      role: user.role,
      loginMethod: 'Đăng nhập bằng Google (OAuth)',
      ipAddress: req.ip || req.headers['x-forwarded-for'] || 'Không xác định',
      userAgent: req.headers['user-agent'] || 'Trình duyệt web',
    });

    res.json({
      success: true,
      message: 'Đăng nhập bằng Google thành công',
      data: {
        access_token: accessToken,
        refresh_token: refreshToken,
        user: {
          id: user._id,
          employee_code: user.employee_code,
          username: user.username || '',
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
