import mongoose from 'mongoose';
import { OPERATIONAL_STATUS, LOCK_STATE, LOCK_REFERENCE_TYPE } from '../constants/enums.js';

const assetSchema = new mongoose.Schema(
  {
    asset_code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    category_id: { type: mongoose.Schema.Types.ObjectId, ref: 'AssetCategory', required: true },
    serial_number: { type: String, trim: true, sparse: true, unique: true },
    department_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
    location_code: { type: String, default: null },
    assignee_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    image_url: { type: String, default: '', trim: true },

    financials: {
      original_cost: { type: Number, required: true, min: 1 },
      salvage_value: { type: Number, required: true, default: 0, min: 0 },
      purchase_date: { type: Date, required: true },
      depreciation_start_date: { type: Date, required: true },
      useful_life_months: { type: Number, required: true, min: 1 },
      depreciation_method: { type: String, enum: ['STRAIGHT_LINE'], default: 'STRAIGHT_LINE' },
      monthly_depreciation: { type: Number, required: true },
      accumulated_depreciation: { type: Number, required: true, default: 0 },
      current_nbv: { type: Number, required: true },
    },

    operational_status: {
      type: String,
      enum: Object.values(OPERATIONAL_STATUS),
      default: OPERATIONAL_STATUS.AVAILABLE,
      required: true,
    },
    lock_state: {
      type: String,
      enum: Object.values(LOCK_STATE),
      default: LOCK_STATE.UNLOCKED,
      required: true,
    },
    locked_by: {
      type: { type: String, enum: [...Object.values(LOCK_REFERENCE_TYPE), null], default: null },
      id: { type: mongoose.Schema.Types.ObjectId, default: null },
      code: { type: String, default: null },
    },

    notes: { type: String, default: '' },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

assetSchema.index({ department_id: 1, operational_status: 1 });
assetSchema.index({ lock_state: 1 });
assetSchema.index({ assignee_id: 1 });

export const Asset = mongoose.model('Asset', assetSchema);