import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const attendanceSchema = new Schema(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: "Student",
      required: true,
    },
    dateKey: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    status: {
      type: String,
      enum: ["present", "absent"],
      required: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "Admin",
      required: true,
    },
    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: "Admin",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

attendanceSchema.index({ studentId: 1, dateKey: 1 }, { unique: true });
attendanceSchema.index({ dateKey: 1 });

export type AttendanceDocument = InferSchemaType<typeof attendanceSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const Attendance: Model<AttendanceDocument> =
  (mongoose.models.Attendance as Model<AttendanceDocument> | undefined) ??
  mongoose.model<AttendanceDocument>("Attendance", attendanceSchema);
