import { Schema, model } from "mongoose";
import { IEmailLog } from "./emailLog.interface";

const emailLogSchema = new Schema<IEmailLog>(
  {
    eventType: {
      type: String,
      enum: ["marathon", "student_award", "dynamic_form"],
      required: [true, "Event type is required"],
      index: true,
    },
    recipientId: {
      type: String,
      required: [true, "Recipient ID is required"],
      trim: true,
    },
    recipientEmail: {
      type: String,
      required: [true, "Recipient email is required"],
      trim: true,
      lowercase: true,
    },
    subject: {
      type: String,
      required: [true, "Email subject is required"],
      trim: true,
    },
    campaignKey: {
      type: String,
      required: [true, "Campaign key is required"],
      trim: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["sent", "failed"],
      required: [true, "Delivery status is required"],
    },
    error: {
      type: String,
      trim: true,
    },
    sentBy: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

emailLogSchema.index({
  eventType: 1,
  campaignKey: 1,
  recipientEmail: 1,
  status: 1,
});

const EmailLog = model<IEmailLog>("EmailLog", emailLogSchema);

export default EmailLog;
