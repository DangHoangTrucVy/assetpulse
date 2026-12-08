import mongoose from 'mongoose';
import { TICKET_STATUS, OPERATIONAL_STATUS } from '../constants/enums.js';

const returnRequestSchema = new mongoose.Schema(
  {
    return_code: { type: String, required: true, unique: true, uppercase: true },
    asset_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Asset', required: true },
    returned_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    processed_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reason: { type: String, required: true, trim: true },
    inspection_outcome: {
      type: String,
      enum: ['GOOD_TO_STOCK', 'NEED_REPAIR', 'BEYOND_REPAIR', null],
      default: null,
    },
    inspection_note: { type: String, default: '' },
    status: {
      type: String,
      enum: Object.values(TICKET_STATUS),
      default: TICKET_STATUS.IN_PROGRESS,
    },
    completed_at: { type: Date, default: null },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

const maintenanceRecordSchema = new mongoose.Schema(
  {
    maintenance_code: { type: String, required: true, unique: true, uppercase: true },
    asset_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Asset', required: true },
    created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['PREVENTIVE', 'CORRECTIVE'], default: 'CORRECTIVE', required: true },
    issue_description: { type: String, required: true, trim: true },
    vendor_or_technician: { type: String, default: '' },
    estimated_cost: { type: Number, default: 0, min: 0 },
    actual_cost: { type: Number, default: 0, min: 0 },
    repair_result: { type: String, default: '' },
    post_status: {
      type: String,
      enum: [OPERATIONAL_STATUS.IN_USE, OPERATIONAL_STATUS.AVAILABLE, null],
      default: null,
    },
    status: {
      type: String,
      enum: Object.values(TICKET_STATUS),
      default: TICKET_STATUS.REPORTED,
    },
    accepted_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    started_at: { type: Date, default: null },
    completed_at: { type: Date, default: null },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

export const ReturnRequest = mongoose.model('ReturnRequest', returnRequestSchema);
export const MaintenanceRecord = mongoose.model('MaintenanceRecord', maintenanceRecordSchema);