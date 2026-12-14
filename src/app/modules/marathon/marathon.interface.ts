import { Document } from "mongoose";

export type MarathonCategory = "Student" | "Advisor RSWA" | "General People";
export type MarathonGender = "Male" | "Female";
export type TShirtSize = "S" | "M" | "L" | "XL" | "XXL";
export type PaymentMethod = "bKash" | "Nagad" | "Rocket";
export type PaymentStatus = "pending" | "verified" | "rejected";

export interface IMarathonRegistration extends Document {
  category: MarathonCategory;
  name: string;
  gender: MarathonGender;
  tShirtSize?: TShirtSize;
  mobileNumber: string;
  email: string;
  bloodGroup?: string;
  institutionOrOccupation: string;
  presentAddress: string;
  paymentMethod: PaymentMethod;
  senderMobileNumber: string;
  transactionId: string;
  amount: number;
  paymentStatus: PaymentStatus;
  bibNumber?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IMarathonSettings extends Document {
  key: string;
  maleSlotLimit: number;
  femaleSlotLimit: number;
  registrationFee: number;
  paymentNumbers: {
    bKash: string;
    Nagad: string;
    Rocket: string;
  };
  isOpen: boolean;
  allowedCategories?: MarathonCategory[];
  updatedAt?: Date;
}
