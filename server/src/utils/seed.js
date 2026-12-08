import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { Department } from '../models/department.model.js';
import { User } from '../models/user.model.js';
import { AssetCategory } from '../models/assetCategory.model.js';
import { Asset } from '../models/asset.model.js';
import { AuditLog } from '../models/auditLog.model.js';
import { USER_ROLES, OPERATIONAL_STATUS, LOCK_STATE } from '../constants/enums.js';

const seedData = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('[Seed] Connected to MongoDB');

    // Xóa dữ liệu cũ để nạp lại sạch sẽ
    await Promise.all([
      Department.deleteMany({}),
      User.deleteMany({}),
      AssetCategory.deleteMany({}),
      Asset.deleteMany({}),
      AuditLog.collection.deleteMany({}),
    ]);

    // 1. Tạo Phòng ban
    const [deptIT, deptHR, deptFIN] = await Department.create([
      {
        code: 'DEPT-IT',
        name: 'Phòng Công nghệ Thông tin',
        locations: [
          { code: 'LOC-IT-01', name: 'Kho thiết bị IT - Tầng 3' },
          { code: 'LOC-IT-02', name: 'Khu làm việc Dev Team' },
        ],
      },
      {
        code: 'DEPT-HR',
        name: 'Phòng Hành chính Nhân sự',
        locations: [{ code: 'LOC-HR-01', name: 'Văn phòng HCNS - Tầng 2' }],
      },
      {
        code: 'DEPT-FIN',
        name: 'Phòng Tài chính Kế toán',
        locations: [{ code: 'LOC-FIN-01', name: 'Phòng Kế toán - Tầng 2' }],
      },
    ]);

    // 2. Tạo 4 User đại diện 4 Role (Mật khẩu chung: 123456)
    const passwordHash = await bcrypt.hash('123456', 10);
    const [admin, assetMgr, deptMgrIT, employeeMinh] = await User.create([
      {
        employee_code: 'EMP-001',
        email: 'admin@assetpulse.vn',
        password_hash: passwordHash,
        full_name: 'Nguyễn Quản Trị (System Admin)',
        role: USER_ROLES.SYSTEM_ADMIN,
        department_id: deptIT._id,
      },
      {
        employee_code: 'EMP-002',
        email: 'manager.asset@assetpulse.vn',
        password_hash: passwordHash,
        full_name: 'Trần Kế Toán Tài Sản (Asset Manager)',
        role: USER_ROLES.ASSET_MANAGER,
        department_id: deptFIN._id,
      },
      {
        employee_code: 'EMP-003',
        email: 'manager.it@assetpulse.vn',
        password_hash: passwordHash,
        full_name: 'Lê Trưởng Phòng IT (Dept Manager)',
        role: USER_ROLES.DEPT_MANAGER,
        department_id: deptIT._id,
      },
      {
        employee_code: 'EMP-004',
        email: 'minh.dev@assetpulse.vn',
        password_hash: passwordHash,
        full_name: 'Phạm Hoàng Minh (Employee)',
        role: USER_ROLES.EMPLOYEE,
        department_id: deptIT._id,
      },
    ]);

    deptIT.manager_id = deptMgrIT._id;
    await deptIT.save();

    // 3. Tạo Danh mục Loại tài sản
    const [catLaptop, catMonitor, catServer] = await AssetCategory.create([
      { code: 'CAT-LAP', name: 'Laptop & Máy tính xách tay', default_useful_life_months: 36 },
      { code: 'CAT-MON', name: 'Màn hình rời (Monitor)', default_useful_life_months: 36 },
      { code: 'CAT-SRV', name: 'Thiết bị Mạng & Server', default_useful_life_months: 60 },
    ]);

    // 4. Tạo Tài sản mẫu
    const assets = await Asset.create([
      {
        asset_code: 'AST-2026-0001',
        name: 'MacBook Pro 14 M3 Pro 18GB/512GB',
        category_id: catLaptop._id,
        serial_number: 'C02M3PRO001',
        department_id: deptIT._id,
        location_code: 'LOC-IT-02',
        assignee_id: employeeMinh._id,
        financials: {
          original_cost: 45000000,
          salvage_value: 0,
          purchase_date: new Date('2026-01-10'),
          depreciation_start_date: new Date('2026-02-01'),
          useful_life_months: 36,
          monthly_depreciation: 1250000,
          accumulated_depreciation: 0,
          current_nbv: 45000000,
        },
        operational_status: OPERATIONAL_STATUS.IN_USE,
        lock_state: LOCK_STATE.UNLOCKED,
      },
      {
        asset_code: 'AST-2026-0002',
        name: 'Dell UltraSharp U2723QE 27" 4K',
        category_id: catMonitor._id,
        serial_number: 'CN0DELL2702',
        department_id: deptIT._id,
        location_code: 'LOC-IT-01',
        assignee_id: null,
        financials: {
          original_cost: 14400000,
          salvage_value: 0,
          purchase_date: new Date('2026-02-15'),
          depreciation_start_date: new Date('2026-03-01'),
          useful_life_months: 36,
          monthly_depreciation: 400000,
          accumulated_depreciation: 0,
          current_nbv: 14400000,
        },
        operational_status: OPERATIONAL_STATUS.AVAILABLE,
        lock_state: LOCK_STATE.UNLOCKED,
      },
      {
        asset_code: 'AST-2026-0003',
        name: 'ThinkPad X1 Carbon Gen 11',
        category_id: catLaptop._id,
        serial_number: 'PF4X1GEN03',
        department_id: deptHR._id,
        location_code: 'LOC-HR-01',
        assignee_id: null,
        financials: {
          original_cost: 36000000,
          salvage_value: 0,
          purchase_date: new Date('2026-03-01'),
          depreciation_start_date: new Date('2026-03-01'),
          useful_life_months: 36,
          monthly_depreciation: 1000000,
          accumulated_depreciation: 0,
          current_nbv: 36000000,
        },
        operational_status: OPERATIONAL_STATUS.AVAILABLE,
        lock_state: LOCK_STATE.UNLOCKED,
      },
    ]);

    // Ghi Audit Log khởi tạo cho các tài sản mẫu
    await AuditLog.insertMany(
      assets.map((a) => ({
        asset_id: a._id,
        actor_id: assetMgr._id,
        action: 'ASSET_CREATED',
        new_value: { asset_code: a.asset_code, operational_status: a.operational_status },
        reason: 'Khởi tạo dữ liệu mẫu hệ thống',
      }))
    );

    console.log('[Seed] Done! Sample accounts (password: 123456):');
    console.log('  - SYSTEM_ADMIN:  admin@assetpulse.vn');
    console.log('  - ASSET_MANAGER: manager.asset@assetpulse.vn');
    console.log('  - DEPT_MANAGER:  manager.it@assetpulse.vn');
    console.log('  - EMPLOYEE:      minh.dev@assetpulse.vn');
    process.exit(0);
  } catch (error) {
    console.error('[Seed] Error:', error);
    process.exit(1);
  }
};

seedData();