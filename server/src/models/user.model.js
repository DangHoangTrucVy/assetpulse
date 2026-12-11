import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { USER_ROLES } from '../constants/enums.js';

const userSchema = new mongoose.Schema(
  {
    employee_code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    username: { type: String, trim: true, lowercase: true, unique: true, sparse: true },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    password_hash: { type: String, required: true, select: false },
    full_name: { type: String, required: true, trim: true },
    role: {
      type: String,
      enum: Object.values(USER_ROLES),
      default: USER_ROLES.EMPLOYEE,
      required: true,
    },
    department_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', default: null },
    registration_source: {
      type: String,
      enum: ['ADMIN_CREATED', 'SELF_REGISTERED'],
      default: 'ADMIN_CREATED',
    },
    is_active: { type: Boolean, default: true },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

userSchema.methods.comparePassword = async function (plainPassword) {
  return bcrypt.compare(plainPassword, this.password_hash);
};

export const User = mongoose.model('User', userSchema);