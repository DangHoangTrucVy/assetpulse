import mongoose from 'mongoose';

const depreciationPeriodSchema = new mongoose.Schema(
  {
    period_key: { type: String, required: true, unique: true, match: /^\d{4}-\d{2}$/ }, // VD: "2026-11"
    status: { type: String, enum: ['DRAFT', 'POSTED'], default: 'DRAFT', required: true },
    total_assets: { type: Number, default: 0 },
    total_depreciation_amount: { type: Number, default: 0 },
    generated_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    posted_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    posted_at: { type: Date, default: null },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

const depreciationEntrySchema = new mongoose.Schema(
  {
    period_key: { type: String, required: true, index: true },
    asset_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Asset', required: true },
    original_cost_snapshot: { type: Number, required: true },
    salvage_value_snapshot: { type: Number, required: true },
    nbv_before: { type: Number, required: true },
    depreciation_amount: { type: Number, required: true, min: 0 },
    accumulated_after: { type: Number, required: true },
    nbv_after: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['DRAFT', 'POSTED'], default: 'DRAFT' },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

// Chống tính trùng 2 lần cho 1 tài sản trong cùng 1 kỳ
depreciationEntrySchema.index({ asset_id: 1, period_key: 1 }, { unique: true });

export const DepreciationPeriod = mongoose.model('DepreciationPeriod', depreciationPeriodSchema);
export const DepreciationEntry = mongoose.model('DepreciationEntry', depreciationEntrySchema);