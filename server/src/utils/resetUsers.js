import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from '../models/user.model.js';
import { Department } from '../models/department.model.js';
import { Asset } from '../models/asset.model.js';
import { USER_ROLES, OPERATIONAL_STATUS } from '../constants/enums.js';

const resetUsers = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('[ResetUsers] Connected to MongoDB');

    const deleted = await User.deleteMany({});
    console.log(`[ResetUsers] Deleted ${deleted.deletedCount} existing user(s)`);

    // Gỡ liên kết trưởng phòng & người giữ tài sản cũ không còn tồn tại
    await Department.updateMany({}, { $set: { manager_id: null } });
    await Asset.updateMany(
      { assignee_id: { $ne: null }, operational_status: OPERATIONAL_STATUS.IN_USE },
      { $set: { assignee_id: null, operational_status: OPERATIONAL_STATUS.AVAILABLE } }
    );
    await Asset.updateMany({ assignee_id: { $ne: null } }, { $set: { assignee_id: null } });

    const deptIT = await Department.findOne({ code: 'DEPT-IT' }).lean();
    const fallbackDept = deptIT || (await Department.findOne().lean());

    const passwordHash = await bcrypt.hash('Admin@123', 10);
    const admin = await User.create({
      employee_code: 'EMP-001',
      username: 'admin',
      email: 'admin@gmail.com',
      password_hash: passwordHash,
      full_name: 'Quản Trị Hệ Thống',
      role: USER_ROLES.SYSTEM_ADMIN,
      department_id: fallbackDept?._id || null,
      registration_source: 'ADMIN_CREATED',
      is_active: true,
    });

    const totalUsers = await User.countDocuments();
    console.log(`[ResetUsers] Done! Total users in DB: ${totalUsers}`);
    console.log(`  - ${admin.employee_code} | ${admin.email} | username: ${admin.username} | role: ${admin.role}`);
    process.exit(0);
  } catch (error) {
    console.error('[ResetUsers] Error:', error);
    process.exit(1);
  }
};

resetUsers();
