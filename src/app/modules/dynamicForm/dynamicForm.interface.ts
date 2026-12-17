import { Document, Types } from "mongoose";

export type DynamicFieldType =
  | "text"
  | "textarea"
  | "number"
  | "phone"
  | "email"
  | "date"
  | "select"
  | "radio"
  | "checkbox"
  | "image";

export interface IDynamicFormField {
  key: string;
  label: string;
  type: DynamicFieldType;
  placeholder?: string;
  hint?: string;
  required: boolean;
  options?: string[];
}

export interface IDynamicFormSettings {
  requirePayment: boolean;
  fee: number;
  paymentNumbers: {
    bKash?: string;
    Nagad?: string;
    Rocket?: string;
  };
  enableBloodBankLookup: boolean;
  preventDuplicatePhone: boolean;
  slotLimit?: number;
}

export interface IDynamicForm extends Document {
  title: string;
  slug: string;
  previousSlugs: string[];
  description?: string;
  status: "draft" | "published";
  isOpen: boolean;
  fields: IDynamicFormField[];
  settings: IDynamicFormSettings;
  createdBy?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IFormSubmission extends Document {
  formId: Types.ObjectId;
  formSlug: string;
  responses: Record<string, unknown>;
  paymentMethod?: "bKash" | "Nagad" | "Rocket";
  senderMobileNumber?: string;
  transactionId?: string;
  amount: number;
  paymentStatus: "pending" | "verified" | "rejected";
  createdAt?: Date;
  updatedAt?: Date;
}
