import { Schema, model } from "mongoose";
import { INotablePersonality } from "./notablePersonality.interface";

const contributionSchema = new Schema(
  {
    label: { type: String, required: true, trim: true },
    detail: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const notablePersonalitySchema = new Schema<INotablePersonality>(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
    },
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    category: {
      type: String,
      default: "Other",
      trim: true,
    },
    lifespan: {
      type: String,
      default: "",
      trim: true,
    },
    birthplace: {
      type: String,
      default: "রৌমারী, কুড়িগ্রাম",
      trim: true,
    },
    image: {
      type: String,
      default: "",
      trim: true,
    },
    summary: {
      type: String,
      required: [true, "Summary is required"],
      trim: true,
    },
    fullBio: {
      type: [String],
      default: [],
    },
    contributions: {
      type: [contributionSchema],
      default: [],
    },
    books: {
      type: [String],
      default: [],
    },
    source: {
      type: String,
      default: "",
      trim: true,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    displayOrder: {
      type: Number,
      default: 0,
    },
    createdBy: {
      type: String,
      default: "",
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

notablePersonalitySchema.index({ slug: 1 }, { unique: true });
notablePersonalitySchema.index({ isFeatured: 1, displayOrder: 1, createdAt: -1 });
notablePersonalitySchema.index({ category: 1 });

export const NotablePersonalityModel = model<INotablePersonality>(
  "NotablePersonality",
  notablePersonalitySchema
);
