import StudentAward from "./studentAward.model";
import { IStudentAward } from "./studentAward.interface";
import {
  PersonalizedRecipient,
  sendPersonalizedBatch,
  SendPersonalizedBatchResult,
} from "../../utils/sendEmail";

export interface StudentAwardEmailFilters {
  search?: string;
  session?: string;
  hscPassingYear?: string;
  university?: string;
  awardType?: string;
}

export interface SendStudentAwardEmailPayload {
  filters?: StudentAwardEmailFilters;
  selectedIds?: string[];
  sortOrder?: "asc" | "desc";
  subject: string;
  message: string;
  campaignKey?: string;
  skipAlreadySent?: boolean;
  sentBy?: string;
}

const formatAwardFormType = (awardType?: string): string => {
  if (awardType === "hsc") return "HSC";
  if (awardType === "ssc") return "SSC";
  return "University Admission";
};

export const buildStudentAwardVariables = (
  item: Partial<IStudentAward>
): Record<string, string> => {
  const institution =
    item.university ||
    item.presentCollege ||
    item.hscCollege ||
    item.instituteName ||
    item.sscSchool ||
    "N/A";

  const yearOrSession =
    item.session ||
    item.hscPassingYear ||
    item.sscPassingYear ||
    item.sscBatch ||
    "";

  return {
    name: item.nameEnglish || item.nameBangla || "Participant",
    nameBangla: item.nameBangla || "",
    formType: formatAwardFormType(item.awardType),
    awardType: item.awardType || "admission",
    institution,
    session: yearOrSession,
    phoneNumber: item.phoneNumber || "",
  };
};

export const sendStudentAwardFilteredEmails = async (
  payload: SendStudentAwardEmailPayload
): Promise<SendPersonalizedBatchResult> => {
  const {
    filters = {},
    selectedIds,
    sortOrder = "asc",
    subject,
    message,
    campaignKey,
    skipAlreadySent = true,
    sentBy,
  } = payload;

  if (!subject?.trim() || !message?.trim()) {
    const err = new Error("Subject and message are required.") as Error & {
      statusCode?: number;
    };
    err.statusCode = 400;
    throw err;
  }

  const andConditions: Record<string, unknown>[] = [];
  const search = typeof filters.search === "string" ? filters.search.trim() : "";

  if (search) {
    const searchRegex = { $regex: search, $options: "i" };
    andConditions.push({
      $or: [
        { nameEnglish: searchRegex },
        { nameBangla: searchRegex },
        { email: searchRegex },
        { phoneNumber: searchRegex },
        { university: searchRegex },
        { instituteName: searchRegex },
        { sscBatch: searchRegex },
        { hscPassingYear: searchRegex },
        { sscPassingYear: searchRegex },
        { sscSchool: searchRegex },
        { hscCollege: searchRegex },
        { presentCollege: searchRegex },
      ],
    });
  }

  if (filters.session?.trim()) {
    andConditions.push({ session: filters.session.trim() });
  }
  if (filters.hscPassingYear?.trim()) {
    andConditions.push({ hscPassingYear: filters.hscPassingYear.trim() });
  }

  const awardType = filters.awardType?.trim();
  if (awardType && awardType !== "all") {
    if (awardType === "admission") {
      andConditions.push({
        $or: [
          { awardType: "admission" },
          { awardType: { $exists: false } },
          { awardType: null },
          { awardType: "" },
        ],
      });
    } else {
      andConditions.push({ awardType });
    }
  }

  if (filters.university?.trim()) {
    andConditions.push({
      university: { $regex: filters.university.trim(), $options: "i" },
    });
  }

  if (Array.isArray(selectedIds) && selectedIds.length > 0) {
    andConditions.push({ _id: { $in: selectedIds } });
  }

  const query = andConditions.length > 0 ? { $and: andConditions } : {};
  const submissions = await StudentAward.find(query)
    .sort({ createdAt: sortOrder === "desc" ? -1 : 1 })
    .lean();

  const recipients: PersonalizedRecipient[] = submissions
    .filter((sub) => Boolean(sub.email && sub.email.trim()))
    .map((sub) => ({
      recipientId: String(sub._id),
      email: sub.email.trim(),
      variables: buildStudentAwardVariables(sub),
    }));

  const resolvedCampaignKey =
    campaignKey?.trim() ||
    `student_award:${subject.trim().toLowerCase().slice(0, 80)}`;

  return sendPersonalizedBatch({
    eventType: "student_award",
    campaignKey: resolvedCampaignKey,
    recipients,
    subjectTemplate: subject.trim(),
    messageTemplate: message,
    headerTitle: "RSWA কৃতি শিক্ষার্থী সংবর্ধনা",
    headerSubtitle: "Rowmari Students Welfare Association (RSWA)",
    skipAlreadySent,
    sentBy,
  });
};
