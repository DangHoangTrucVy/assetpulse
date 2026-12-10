import mongoose from 'mongoose';
import { TICKET_STATUS } from '../constants/enums.js';

// 1. Phiếu điều chỉnh nguyên giá / thông số khấu hao (FLOW-ADJ)
const adjustmentRequestSchema = new mongoose.Schema(
  {
    adjustment_code: { type: String, required: true, unique: true, uppercase: true },
    asset_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Asset', required: true },
    created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    adjustment_type: { type: String, enum: ['CAPITAL_UPGRADE', 'PARAM_REVISION'], required: true },
    old_financials: { type: mongoose.Schema.Types.Mixed, required: true },
    new_financials: {
      original_cost: { type: Number, required: true },
      salvage_value: { type: Number, required: true },
      useful_life_months: { type: Number, required: true },
    },
    reason: { type: String, required: true, trim: true },
    status: { type: String, enum: Object.values(TICKET_STATUS), default: TICKET_STATUS.PENDING_APPROVAL },
    approved_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approved_at: { type: Date, default: null },
    reject_reason: { type: String, default: '' },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

// 2. Phiếu thanh lý tài sản (FLOW-DSP)
const disposalRequestSchema = new mongoose.Schema(
  {
    disposal_code: { type: String, required: true, unique: true, uppercase: true },
    asset_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Asset', required: true },
    created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    disposal_reason: {
      type: String,
      enum: ['END_OF_LIFE', 'BEYOND_REPAIR', 'LOST_VERIFIED', 'OBSOLETE'],
      required: true,
    },
    disposal_proceeds: { type: Number, default: 0, min: 0 },
    nbv_at_disposal: { type: Number, default: 0 },
    disposal_date: { type: Date, required: true },
    notes: { type: String, default: '' },
    status: { type: String, enum: Object.values(TICKET_STATUS), default: TICKET_STATUS.PENDING_APPROVAL },
    approved_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approved_at: { type: Date, default: null },
    reject_reason: { type: String, default: '' },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

// 3. Biên bản báo mất tài sản (FLOW-LST)
const lostReportSchema = new mongoose.Schema(
  {
    lost_code: { type: String, required: true, unique: true, uppercase: true },
    asset_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Asset', required: true },
    reported_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    incident_date: { type: Date, required: true },
    incident_location: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    status: { type: String, enum: Object.values(TICKET_STATUS), default: TICKET_STATUS.INVESTIGATING },
    resolved_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    resolved_at: { type: Date, default: null },
    compensation_note: { type: String, default: '' },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

export const AdjustmentRequest = mongoose.model('AdjustmentRequest', adjustmentRequestSchema);
export const DisposalRequest = mongoose.model('DisposalRequest', disposalRequestSchema);
export const LostReport = mongoose.model('LostReport', lostReportSchema);