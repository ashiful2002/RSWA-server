import { Document } from "mongoose";

export type EmailEventType = "marathon" | "student_award" | "dynamic_form";
export type EmailDeliveryStatus = "sent" | "failed";

export interface IEmailLog extends Document {
  eventType: EmailEventType;
  recipientId: string;
  recipientEmail: string;
  subject: string;
  campaignKey: string;
  status: EmailDeliveryStatus;
  error?: string;
  sentBy?: string;
  createdAt?: Date;
  updatedAt?: Date;
}
