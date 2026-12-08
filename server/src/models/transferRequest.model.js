import mongoose from 'mongoose';
import { TICKET_STATUS } from '../constants/enums.js';

const transferRequestSchema = new mongoose.Schema(
  {
    transfer_code: { type: String, required: true, unique: true, uppercase: true },
    asset_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Asset', required: true },
    created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    from_department_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
    from_assignee_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    to_department_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
    to_assignee_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    effective_date: { type: Date, required: true },
    reason: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: Object.values(TICKET_STATUS),
      default: TICKET_STATUS.PENDING_APPROVAL,
      required: true,
    },
    approvals: {
      from_manager: {
        by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        at: { type: Date, default: null },
      },
      to_manager: {
        by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        at: { type: Date, default: null },
      },
    },
    reject_reason: { type: String, default: '' },
    dispute_note: { type: String, default: '' },
    received_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    received_at: { type: Date, default: null },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

export const TransferRequest = mongoose.model('TransferRequest', transferRequestSchema);