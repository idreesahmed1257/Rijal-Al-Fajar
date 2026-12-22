import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const studentSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    normalizedName: {
      type: String,
      required: true,
      index: true,
      trim: true,
    },
    address: {
      type: String,
      trim: true,
      maxlength: 400,
      default: "",
    },
    isActive: {
      type: Boolean,
      required: true,
      default: true,
      index: true,
    },
    deactivatedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export type StudentDocument = InferSchemaType<typeof studentSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Student: Model<StudentDocument> =
  (mongoose.models.Student as Model<StudentDocument> | undefined) ??
  mongoose.model<StudentDocument>("Student", studentSchema);
