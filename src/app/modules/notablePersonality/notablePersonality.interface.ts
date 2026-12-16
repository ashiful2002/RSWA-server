import { Document } from "mongoose";

export interface INotableContribution {
  label: string;
  detail: string;
}

export interface INotablePersonality extends Document {
  name: string;
  title: string;
  slug: string;
  category: string;
  lifespan: string;
  birthplace: string;
  image?: string;
  summary: string;
  fullBio: string[];
  contributions: INotableContribution[];
  books: string[];
  source?: string;
  isFeatured: boolean;
  displayOrder: number;
  createdBy?: string;
  createdAt?: Date;
  updatedAt?: Date;
}
