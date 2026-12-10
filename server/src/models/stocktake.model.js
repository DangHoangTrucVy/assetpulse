import mongoose from 'mongoose';
import { OPERATIONAL_STATUS } from '../constants/enums.js';

const stocktakeItemSchema = new mongoose.Schema(
  {
    asset_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Asset', required: true },
    expected_department_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
    expected_assignee_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    expected_status: { type: String, enum: Object.values(OPERATIONAL_STATUS), required: true },
    is_locked_by_other_flow: { type: Boolean, default: false },
    other_flow_code: { type: String, default: null },
    result: {
      type: String,
      enum: ['PENDING', 'MATCHED', 'MISPLACED', 'DAMAGED', 'MISSING'],
      default: 'PENDING',
      required: true,
    },
    note: { type: String, default: '' },
    checked_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    checked_at: { type: Date, default: null },
  },
  { _id: false }
);

const stocktakeSessionSchema = new mongoose.Schema(
  {
    stocktake_code: { type: String, required: true, unique: true, uppercase: true },
    title: { type: String, required: true, trim: true },
    scope_type: { type: String, enum: ['ALL', 'DEPARTMENT', 'LOCATION'], required: true },
    department_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', default: null },
    location_code: { type: String, default: null },
    start_date: { type: Date, required: true },
    end_date: { type: Date, required: true },
    status: { type: String, enum: ['IN_PROGRESS', 'COMPLETED'], default: 'IN_PROGRESS', required: true },
    created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    completed_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    completed_at: { type: Date, default: null },
    items: { type: [stocktakeItemSchema], default: [] },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

export const StocktakeSession = mongoose.model('StocktakeSession', stocktakeSessionSchema);