import { IMarathonRegistration } from "./marathon.interface";
import { MarathonRegistrationModel } from "./marathon.model";
import {
  PersonalizedRecipient,
  sendPersonalizedBatch,
  SendPersonalizedBatchResult,
} from "../../utils/sendEmail";
import {
  generateMarathonCertificatePdf,
  loadCertificateTemplateBytes,
} from "./marathon.certificate";

const MARATHON_LOCATION = "Bholamor (Shapla Chattar), Tura Road, Rowmari";

export interface MarathonEmailFilters {
  status?: string;
  paymentStatus?: string;
  gender?: string;
  category?: string;
  search?: string;
}

export interface SendMarathonEmailPayload {
  filters?: MarathonEmailFilters;
  selectedIds?: string[];
  sortOrder?: "asc" | "desc";
  attachCertificate?: boolean;
  subject: string;
  message: string;
  campaignKey?: string;
  skipAlreadySent?: boolean;
  sentBy?: string;
}

export const buildMarathonVariables = (
  reg: Pick<
    IMarathonRegistration,
    | "name"
    | "bibNumber"
    | "category"
    | "tShirtSize"
    | "gender"
    | "paymentStatus"
  >
): Record<string, string> => {
  const isFemale = reg.gender === "Female";
  return {
    name: reg.name || "Runner",
    bibNumber: reg.bibNumber?.trim() || "TBA",
    category: reg.category || "",
    tShirtSize: reg.tShirtSize || "N/A",
    gender: reg.gender || "",
    distance: isFemale ? "2 KM" : "5 KM",
    startTime: isFemale ? "6:45 AM" : "6:30 AM",
    location: MARATHON_LOCATION,
    paymentStatus: reg.paymentStatus || "pending",
  };
};

export const sendMarathonFilteredEmails = async (
  payload: SendMarathonEmailPayload
): Promise<SendPersonalizedBatchResult> => {
  const {
    filters = {},
    selectedIds,
    sortOrder = "asc",
    attachCertificate = false,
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

  const query: Record<string, unknown> = {};
  const statusValue = filters.status || filters.paymentStatus;
  if (statusValue && statusValue !== "all") {
    query.paymentStatus = statusValue;
  }
  if (filters.gender && filters.gender !== "all") {
    query.gender = filters.gender;
  }
  if (filters.category && filters.category !== "all") {
    query.category = filters.category;
  }

  const search = typeof filters.search === "string" ? filters.search.trim() : "";
  if (search) {
    const regex = new RegExp(search, "i");
    query.$or = [
      { name: regex },
      { mobileNumber: regex },
      { email: regex },
      { institutionOrOccupation: regex },
      { presentAddress: regex },
      { transactionId: regex },
      { senderMobileNumber: regex },
    ];
  }

  if (Array.isArray(selectedIds) && selectedIds.length > 0) {
    query._id = { $in: selectedIds };
  }

  const registrations = await MarathonRegistrationModel.find(query)
    .sort({ createdAt: sortOrder === "desc" ? -1 : 1 })
    .lean();

  const recipients: PersonalizedRecipient[] = registrations
    .filter((reg) => Boolean(reg.email && reg.email.trim()))
    .map((reg) => ({
      recipientId: String(reg._id),
      email: reg.email.trim(),
      variables: buildMarathonVariables(reg),
    }));

  const resolvedCampaignKey =
    campaignKey?.trim() ||
    `marathon:${subject.trim().toLowerCase().slice(0, 80)}`;

  const templateBytes = attachCertificate
    ? loadCertificateTemplateBytes()
    : undefined;

  return sendPersonalizedBatch({
    eventType: "marathon",
    campaignKey: resolvedCampaignKey,
    recipients,
    subjectTemplate: subject.trim(),
    messageTemplate: message,
    headerTitle: "Victory Day Mini Marathon 2026 | Season 02",
    headerSubtitle: "Rowmari Students Welfare Association (RSWA)",
    skipAlreadySent,
    sentBy,
    ...(attachCertificate && templateBytes
      ? {
          concurrency: 3,
          buildAttachments: async (recipient) => {
            const runnerName = String(recipient.variables.name || "Runner");
            const safeName =
              runnerName
                .replace(/[^a-zA-Z0-9_-]+/g, "_")
                .replace(/^_+|_+$/g, "") || "Runner";
            const pdfBuffer = await generateMarathonCertificatePdf(
              runnerName,
              templateBytes
            );
            return [
              {
                filename: `RSWA_Marathon_Certificate_${safeName}.pdf`,
                content: pdfBuffer,
                contentType: "application/pdf",
              },
            ];
          },
        }
      : {}),
  });
};
