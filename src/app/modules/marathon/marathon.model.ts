import { Schema, model } from "mongoose";
import {
  IMarathonRegistration,
  IMarathonSettings,
} from "./marathon.interface";

const marathonRegistrationSchema = new Schema<IMarathonRegistration>(
  {
    category: {
      type: String,
      enum: ["Student", "Advisor RSWA", "General People"],
      required: [true, "Category is required"],
    },
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
    },
    gender: {
      type: String,
      enum: ["Male", "Female"],
      required: [true, "Gender is required"],
    },
    tShirtSize: {
      type: String,
      enum: ["S", "M", "L", "XL", "XXL"],
      trim: true,
    },
    mobileNumber: {
      type: String,
      required: [true, "Mobile number is required"],
      trim: true,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      trim: true,
      lowercase: true,
    },
    bloodGroup: {
      type: String,
      trim: true,
    },
    institutionOrOccupation: {
      type: String,
      required: [true, "School/College or Designation/Occupation is required"],
      trim: true,
    },
    presentAddress: {
      type: String,
      required: [true, "Present address is required"],
      trim: true,
    },
    paymentMethod: {
      type: String,
      enum: ["bKash", "Nagad", "Rocket"],
      required: [true, "Payment method is required"],
    },
    senderMobileNumber: {
      type: String,
      required: [true, "Sender mobile number is required"],
      trim: true,
    },
    transactionId: {
      type: String,
      required: [true, "Transaction ID (TrxID) is required"],
      trim: true,
      uppercase: true,
    },
    amount: {
      type: Number,
      default: 55,
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "verified", "rejected"],
      default: "pending",
    },
    bibNumber: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

marathonRegistrationSchema.index({ gender: 1, category: 1, paymentStatus: 1 });
marathonRegistrationSchema.index({ transactionId: 1 });

const marathonSettingsSchema = new Schema<IMarathonSettings>(
  {
    key: {
      type: String,
      default: "victory-day-2026",
      unique: true,
    },
    maleSlotLimit: {
      type: Number,
      default: 55,
      min: 1,
    },
    femaleSlotLimit: {
      type: Number,
      default: 16,
      min: 1,
    },
    registrationFee: {
      type: Number,
      default: 55,
      min: 0,
    },
    paymentNumbers: {
      bKash: { type: String, default: "01700-000000" },
      Nagad: { type: String, default: "01800-000000" },
      Rocket: { type: String, default: "01900-000000" },
    },
    isOpen: {
      type: Boolean,
      default: true,
    },
    allowedCategories: {
      type: [String],
      enum: ["Student", "Advisor RSWA", "General People"],
      default: ["Student", "Advisor RSWA", "General People"],
    },
  },
  {
    timestamps: true,
  }
);

export const MarathonRegistrationModel = model<IMarathonRegistration>(
  "MarathonRegistration",
  marathonRegistrationSchema
);

export const MarathonSettingsModel = model<IMarathonSettings>(
  "MarathonSettings",
  marathonSettingsSchema
);
