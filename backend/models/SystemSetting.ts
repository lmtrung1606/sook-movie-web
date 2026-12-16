import mongoose from 'mongoose';

export interface ISystemSetting {
  key: string;
  value: string;
  updatedBy: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const systemSettingSchema = new mongoose.Schema<ISystemSetting>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    value: {
      type: String,
      required: true,
      trim: true,
    },
    updatedBy: {
      type: String,
      default: 'system',
      trim: true,
    },
  },
  { timestamps: true }
);

const SystemSetting: mongoose.Model<ISystemSetting> =
  (mongoose.models.SystemSetting as mongoose.Model<ISystemSetting>) ||
  mongoose.model<ISystemSetting>('SystemSetting', systemSettingSchema);

export default SystemSetting;
