import bcrypt from 'bcryptjs';
import { Department } from '../models/department.model.js';
import { AssetCategory } from '../models/assetCategory.model.js';
import { User } from '../models/user.model.js';
import { Asset } from '../models/asset.model.js';
import { OPERATIONAL_STATUS, USER_ROLES } from '../constants/enums.js';
import { AppError } from '../utils/appError.js';

// ================= 1. PHÒNG BAN & VỊ TRÍ =================

export const getDepartments = async (req, res, next) => {
  try {
    const depts = await Department.find().populate('manager_id', 'employee_code full_name email').sort({ code: 1 }).lean();
    res.json({ success: true, data: depts });
  } catch (error) {
    next(error);
  }
};

export const createDepartment = async (req, res, next) => {
  try {
    const { code, name, manager_id = null, locations = [] } = req.body;
    if (!code || !name) return next(AppError.badRequest('Vui lòng nhập mã và tên phòng ban'));

    const dept = await Department.create({ code, name, manager_id: manager_id || null, locations });
    res.status(201).json({ success: true, message: 'Tạo phòng ban thành công', data: dept });
  } catch (error) {
    next(error);
  }
};

export const updateDepartment = async (req, res, next) => {
  try {
    const { name, manager_id, locations, is_active } = req.body;
    const dept = await Department.findById(req.params.id);
    if (!dept) return next(AppError.notFound('Không tìm thấy phòng ban'));

    // Chặn vô hiệu hóa phòng ban nếu còn tài sản hoạt động hoặc nhân sự đang active
    if (is_active === false && dept.is_active === true) {
      const [activeAssets, activeUsers] = await Promise.all([
        Asset.countDocuments({ department_id: dept._id, operational_status: { $ne: OPERATIONAL_STATUS.DISPOSED } }),
        User.countDocuments({ department_id: dept._id, is_active: true }),
      ]);
      if (activeAssets > 0 || activeUsers > 0) {
        return next(
          AppError.conflict(
            'DEPT_HAS_ACTIVE_RESOURCES',
            `Không thể vô hiệu hóa phòng ban vì còn ${activeAssets} tài sản và ${activeUsers} nhân sự đang trực thuộc.`
          )
        );
      }
    }

    if (name !== undefined) dept.name = name;
    if (manager_id !== undefined) dept.manager_id = manager_id || null;
    if (locations !== undefined) dept.locations = locations;
    if (is_active !== undefined) dept.is_active = is_active;

    await dept.save();
    res.json({ success: true, message: 'Cập nhật phòng ban thành công', data: dept });
  } catch (error) {
    next(error);
  }
};

// ================= 2. DANH MỤC LOẠI TÀI SẢN =================

export const getCategories = async (req, res, next) => {
  try {
    const categories = await AssetCategory.find().sort({ code: 1 }).lean();
    res.json({ success: true, data: categories });
  } catch (error) {
    next(error);
  }
};

export const createCategory = async (req, res, next) => {
  try {
    const { code, name, default_useful_life_months = 36, description = '' } = req.body;
    if (!code || !name) return next(AppError.badRequest('Vui lòng nhập mã và tên loại tài sản'));

    const category = await AssetCategory.create({ code, name, default_useful_life_months, description });
    res.status(201).json({ success: true, message: 'Tạo danh mục tài sản thành công', data: category });
  } catch (error) {
    next(error);
  }
};

export const updateCategory = async (req, res, next) => {
  try {
    const category = await AssetCategory.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!category) return next(AppError.notFound('Không tìm thấy loại tài sản'));
    res.json({ success: true, message: 'Cập nhật danh mục thành công', data: category });
  } catch (error) {
    next(error);
  }
};

// ================= 3. NGƯỜI DÙNG & PHÂN QUYỀN RBAC =================

export const getUsers = async (req, res, next) => {
  try {
    const users = await User.find().populate('department_id', 'code name').sort({ employee_code: 1 }).lean();
    res.json({ success: true, data: users });
  } catch (error) {
    next(error);
  }
};

export const createUser = async (req, res, next) => {
  try {
    const { employee_code, username, email, password = 'password123', full_name, role, department_id = null } = req.body;
    if (!employee_code || !email || !full_name || !role) {
      return next(AppError.badRequest('Vui lòng điền đầy đủ thông tin tài khoản'));
    }

    if (role === USER_ROLES.EMPLOYEE) {
      return next(
        AppError.badRequest(
          'Tài khoản Nhân viên (EMPLOYEE) phải do nhân viên tự đăng ký bằng Gmail cá nhân tại màn hình Đăng ký; Admin chỉ cấp tài khoản mới cho Manager/Admin và quản lý nhân viên sau khi đăng ký.'
        )
      );
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = (username || normalizedEmail.split('@')[0]).trim().toLowerCase();

    const password_hash = await bcrypt.hash(password, 10);
    const user = await User.create({
      employee_code: employee_code.trim().toUpperCase(),
      username: normalizedUsername,
      email: normalizedEmail,
      password_hash,
      full_name: full_name.trim(),
      role,
      department_id: department_id || null,
      registration_source: 'ADMIN_CREATED',
    });

    const result = user.toObject();
    delete result.password_hash;
    res.status(201).json({ success: true, message: 'Tạo tài khoản Quản lý thành công', data: result });
  } catch (error) {
    next(error);
  }
};

export const updateUser = async (req, res, next) => {
  try {
    const { full_name, username, role, department_id, is_active, password } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) return next(AppError.notFound('Không tìm thấy tài khoản'));

    // Chặn tự khóa hoặc hạ quyền SYSTEM_ADMIN duy nhất đang hoạt động
    const isDeactivatingAdmin = user.role === USER_ROLES.SYSTEM_ADMIN && is_active === false;
    const isDemotingAdmin = user.role === USER_ROLES.SYSTEM_ADMIN && role && role !== USER_ROLES.SYSTEM_ADMIN;

    if (isDeactivatingAdmin || isDemotingAdmin) {
      const activeAdmins = await User.countDocuments({ role: USER_ROLES.SYSTEM_ADMIN, is_active: true });
      if (activeAdmins <= 1) {
        return next(
          AppError.conflict('LAST_SYSTEM_ADMIN', 'Không thể khóa hoặc hạ quyền tài khoản SYSTEM_ADMIN duy nhất đang hoạt động.')
        );
      }
    }

    let warning = null;
    if (is_active === false && user.is_active === true) {
      const holdingAssets = await Asset.countDocuments({ assignee_id: user._id, operational_status: OPERATIONAL_STATUS.IN_USE });
      if (holdingAssets > 0) {
        warning = `Lưu ý: Nhân sự này đang giữ ${holdingAssets} tài sản (IN_USE). Vui lòng lập phiếu thu hồi (FLOW-MNT).`;
      }
    }

    if (full_name !== undefined) user.full_name = full_name;
    if (username !== undefined && username.trim()) user.username = username.trim().toLowerCase();
    if (role !== undefined) user.role = role;
    if (department_id !== undefined) user.department_id = department_id || null;
    if (is_active !== undefined) user.is_active = is_active;
    if (password && password.length >= 6) {
      user.password_hash = await bcrypt.hash(password, 10);
    }

    await user.save();
    res.json({ success: true, message: 'Cập nhật người dùng thành công', warning, data: user });
  } catch (error) {
    next(error);
  }
};