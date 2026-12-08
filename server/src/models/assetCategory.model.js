import mongoose from 'mongoose';

const assetCategorySchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    default_useful_life_months: { type: Number, required: true, default: 36, min: 1 },
    default_depreciation_method: { type: String, enum: ['STRAIGHT_LINE'], default: 'STRAIGHT_LINE' },
    description: { type: String, default: '' },
    is_active: { type: Boolean, default: true },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

export const AssetCategory = mongoose.model('AssetCategory', assetCategorySchema);