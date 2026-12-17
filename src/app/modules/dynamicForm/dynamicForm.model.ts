import { Schema, model } from "mongoose";
import { IDynamicForm, IFormSubmission } from "./dynamicForm.interface";

const dynamicFormFieldSchema = new Schema(
  {
    key: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: [
        "text",
        "textarea",
        "number",
        "phone",
        "email",
        "date",
        "select",
        "radio",
        "checkbox",
        "image",
      ],
      default: "text",
    },
    placeholder: { type: String, default: "", trim: true },
    hint: { type: String, default: "", trim: true },
    required: { type: Boolean, default: false },
    options: { type: [String], default: [] },
  },
  { _id: false }
);

const dynamicFormSettingsSchema = new Schema(
  {
    requirePayment: { type: Boolean, default: false },
    fee: { type: Number, default: 0, min: 0 },
    paymentNumbers: {
      bKash: { type: String, default: "" },
      Nagad: { type: String, default: "" },
      Rocket: { type: String, default: "" },
    },
    enableBloodBankLookup: { type: Boolean, default: false },
    preventDuplicatePhone: { type: Boolean, default: false },
    slotLimit: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const dynamicFormSchema = new Schema<IDynamicForm>(
  {
    title: {
      type: String,
      required: [true, "Form title is required"],
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    previousSlugs: {
      type: [String],
      default: [],
      index: true,
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },
    status: {
      type: String,
      enum: ["draft", "published"],
      default: "draft",
      index: true,
    },
    isOpen: {
      type: Boolean,
      default: true,
    },
    fields: {
      type: [dynamicFormFieldSchema],
      default: [],
    },
    settings: {
      type: dynamicFormSettingsSchema,
      default: () => ({}),
    },
    createdBy: {
      type: String,
      default: "",
      trim: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

const formSubmissionSchema = new Schema<IFormSubmission>(
  {
    formId: {
      type: Schema.Types.ObjectId,
      ref: "DynamicForm",
      required: true,
      index: true,
    },
    formSlug: {
      type: String,
      required: true,
      trim: true,
    },
    responses: {
      type: Schema.Types.Mixed,
      default: {},
    },
    paymentMethod: {
      type: String,
      enum: ["bKash", "Nagad", "Rocket"],
    },
    senderMobileNumber: {
      type: String,
      trim: true,
    },
    transactionId: {
      type: String,
      trim: true,
      uppercase: true,
    },
    amount: {
      type: Number,
      default: 0,
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "verified", "rejected"],
      default: "pending",
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

formSubmissionSchema.index({ formId: 1, createdAt: -1 });
formSubmissionSchema.index({ formId: 1, paymentStatus: 1 });

export const DynamicFormModel = model<IDynamicForm>(
  "DynamicForm",
  dynamicFormSchema
);

export const FormSubmissionModel = model<IFormSubmission>(
  "FormSubmission",
  formSubmissionSchema
);
