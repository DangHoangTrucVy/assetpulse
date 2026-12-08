import mongoose from 'mongoose';
import { LOCK_REFERENCE_TYPE } from '../constants/enums.js';

const auditLogSchema = new mongoose.Schema(
  {
    asset_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Asset', required: true, index: true },
    actor_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    action: { type: String, required: true },
    reference_type: { type: String, enum: [...Object.values(LOCK_REFERENCE_TYPE), null], default: null },
    reference_id: { type: mongoose.Schema.Types.ObjectId, default: null },
    old_value: { type: mongoose.Schema.Types.Mixed, default: null },
    new_value: { type: mongoose.Schema.Types.Mixed, default: null },
    reason: { type: String, default: '' },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: false } }
);

// Chốt chặn NFR-03: Cấm mọi thao tác UPDATE hoặc DELETE trên Audit Log
const preventModify = function () {
  throw new Error('AUDIT_LOG is immutable and cannot be modified or deleted.');
};

auditLogSchema.pre(['updateOne', 'updateMany', 'findOneAndUpdate', 'deleteOne', 'deleteMany', 'findOneAndDelete'], preventModify);

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);