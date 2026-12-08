import mongoose from 'mongoose';
import { TICKET_STATUS } from '../constants/enums.js';

const allocationRequestSchema = new mongoose.Schema(
  {
    request_code: { type: String, required: true, unique: true, uppercase: true },
    category_id: { type: mongoose.Schema.Types.ObjectId, ref: 'AssetCategory', required: true },
    asset_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Asset', default: null },
    requested_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    assignee_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    target_department_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
    expected_handover_date: { type: Date, default: null },
    reason: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: Object.values(TICKET_STATUS),
      default: TICKET_STATUS.PENDING_APPROVAL,
      required: true,
    },
    approved_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approved_at: { type: Date, default: null },
    reject_reason: { type: String, default: '' },
    handover_condition: { type: String, default: '' },
    received_at: { type: Date, default: null },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

export const AllocationRequest = mongoose.model('AllocationRequest', allocationRequestSchema);