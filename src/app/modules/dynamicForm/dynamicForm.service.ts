import { Types } from "mongoose";
import { IDynamicForm, IFormSubmission } from "./dynamicForm.interface";
import { DynamicFormModel, FormSubmissionModel } from "./dynamicForm.model";
import {
  PersonalizedRecipient,
  sendPersonalizedBatch,
} from "../../utils/sendEmail";

const slugifyTitle = (title: string): string => {
  const base = String(title || "")
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{M}\p{N}-]+/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || `form-${Date.now()}`;
};

const ensureUniqueSlug = async (
  title: string,
  excludeId?: string
): Promise<string> => {
  const base = slugifyTitle(title);
  let candidate = base;
  let counter = 1;

  // eslint-disable-next-line no-constant-condition
  while (true) {
    const existing = await DynamicFormModel.findOne({
      slug: candidate,
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    })
      .select("_id")
      .lean();
    if (!existing) return candidate;
    counter += 1;
    candidate = `${base}-${counter}`;
  }
};

const listFormsFromDB = async () => {
  const forms = await DynamicFormModel.find({})
    .sort({ createdAt: -1 })
    .lean();

  const counts = await FormSubmissionModel.aggregate([
    {
      $match: {
        paymentStatus: { $ne: "rejected" },
      },
    },
    {
      $group: {
        _id: "$formId",
        count: { $sum: 1 },
      },
    },
  ]);

  const countMap = new Map<string, number>();
  for (const row of counts) {
    countMap.set(String(row._id), row.count);
  }

  return forms.map((form) => ({
    ...form,
    submissionCount: countMap.get(String(form._id)) || 0,
  }));
};

const getFormByIdFromDB = async (id: string) => {
  if (!Types.ObjectId.isValid(id)) {
    const err = new Error("Invalid form ID") as Error & { statusCode?: number };
    err.statusCode = 400;
    throw err;
  }
  const form = await DynamicFormModel.findById(id).lean();
  if (!form) {
    const err = new Error("Form not found") as Error & { statusCode?: number };
    err.statusCode = 404;
    throw err;
  }
  return form;
};

const createFormInDB = async (payload: Partial<IDynamicForm>) => {
  const title = payload.title?.trim();
  if (!title) {
    const err = new Error("Form title is required") as Error & {
      statusCode?: number;
    };
    err.statusCode = 400;
    throw err;
  }

  const slug = await ensureUniqueSlug(title);
  const created = await DynamicFormModel.create({
    ...payload,
    title,
    slug,
    status: payload.status === "published" ? "published" : "draft",
  });
  return created;
};

const updateFormInDB = async (id: string, payload: Partial<IDynamicForm>) => {
  const existing = await DynamicFormModel.findById(id);
  if (!existing) {
    const err = new Error("Form not found") as Error & { statusCode?: number };
    err.statusCode = 404;
    throw err;
  }

  const nextTitle =
    payload.title !== undefined ? payload.title.trim() : existing.title;
  const becomingPublished =
    payload.status === "published" && existing.status !== "published";
  const titleChanged = nextTitle && nextTitle !== existing.title;

  if (becomingPublished || titleChanged) {
    const nextSlug = await ensureUniqueSlug(nextTitle, String(existing._id));
    if (
      existing.status === "published" &&
      existing.slug &&
      nextSlug !== existing.slug &&
      !existing.previousSlugs.includes(existing.slug)
    ) {
      existing.previousSlugs.push(existing.slug);
    }
    existing.slug = nextSlug;
  }

  if (payload.title !== undefined) existing.title = nextTitle;
  if (payload.description !== undefined)
    existing.description = payload.description;
  if (payload.status !== undefined) existing.status = payload.status;
  if (payload.isOpen !== undefined) existing.isOpen = Boolean(payload.isOpen);
  if (Array.isArray(payload.fields)) existing.fields = payload.fields;
  if (payload.settings !== undefined) {
    existing.settings = {
      ...existing.settings,
      ...payload.settings,
      paymentNumbers: {
        ...existing.settings?.paymentNumbers,
        ...payload.settings?.paymentNumbers,
      },
    };
  }

  await existing.save();
  return existing;
};

const deleteFormFromDB = async (id: string) => {
  const deleted = await DynamicFormModel.findByIdAndDelete(id);
  if (!deleted) {
    const err = new Error("Form not found") as Error & { statusCode?: number };
    err.statusCode = 404;
    throw err;
  }
  await FormSubmissionModel.deleteMany({ formId: deleted._id });
  return deleted;
};

const getPublicFormBySlugFromDB = async (slug: string) => {
  const decoded = decodeURIComponent(String(slug || "")).trim();
  const form = await DynamicFormModel.findOne({
    $or: [{ slug: decoded }, { previousSlugs: decoded }],
  }).lean();

  if (!form || form.status !== "published") {
    const err = new Error("Form not found") as Error & { statusCode?: number };
    err.statusCode = 404;
    throw err;
  }

  const submissionCount = await FormSubmissionModel.countDocuments({
    formId: form._id,
    paymentStatus: { $ne: "rejected" },
  });

  return {
    ...form,
    submissionCount,
  };
};

const submitPublicFormToDB = async (
  slug: string,
  body: {
    responses?: Record<string, unknown>;
    paymentMethod?: "bKash" | "Nagad" | "Rocket";
    senderMobileNumber?: string;
    transactionId?: string;
  }
) => {
  const decoded = decodeURIComponent(String(slug || "")).trim();
  const form = await DynamicFormModel.findOne({
    $or: [{ slug: decoded }, { previousSlugs: decoded }],
  }).lean();

  if (!form || form.status !== "published") {
    const err = new Error("Form not found") as Error & { statusCode?: number };
    err.statusCode = 404;
    throw err;
  }

  if (!form.isOpen) {
    const err = new Error("This form is currently closed.") as Error & {
      statusCode?: number;
    };
    err.statusCode = 400;
    throw err;
  }

  const currentCount = await FormSubmissionModel.countDocuments({
    formId: form._id,
    paymentStatus: { $ne: "rejected" },
  });

  if (form.settings?.slotLimit && form.settings.slotLimit > 0) {
    if (currentCount >= form.settings.slotLimit) {
      const err = new Error("All slots for this form are full.") as Error & {
        statusCode?: number;
      };
      err.statusCode = 400;
      throw err;
    }
  }

  const responses = body.responses || {};

  // Validate fields against schema
  for (const field of form.fields || []) {
    const val = responses[field.key];
    const isEmpty =
      val === undefined ||
      val === null ||
      (typeof val === "string" && val.trim() === "") ||
      (Array.isArray(val) && val.length === 0);

    if (field.required && isEmpty) {
      const err = new Error(`"${field.label}" is required.`) as Error & {
        statusCode?: number;
      };
      err.statusCode = 400;
      throw err;
    }

    if (
      !isEmpty &&
      (field.type === "radio" || field.type === "select") &&
      Array.isArray(field.options) &&
      field.options.length > 0 &&
      !field.options.includes(String(val))
    ) {
      const err = new Error(
        `Invalid selection for "${field.label}".`
      ) as Error & { statusCode?: number };
      err.statusCode = 400;
      throw err;
    }
  }

  // Optional duplicate phone check
  if (form.settings?.preventDuplicatePhone) {
    const phoneField = (form.fields || []).find((f) => f.type === "phone");
    if (phoneField) {
      const rawPhone = String(responses[phoneField.key] || "").trim();
      if (rawPhone) {
        const duplicate = await FormSubmissionModel.findOne({
          formId: form._id,
          [`responses.${phoneField.key}`]: rawPhone,
          paymentStatus: { $ne: "rejected" },
        }).lean();
        if (duplicate) {
          const err = new Error(
            "A submission with this phone number already exists."
          ) as Error & { statusCode?: number };
          err.statusCode = 409;
          throw err;
        }
      }
    }
  }

  const requirePayment = Boolean(form.settings?.requirePayment);
  if (requirePayment) {
    if (
      !body.paymentMethod ||
      !body.senderMobileNumber?.trim() ||
      !body.transactionId?.trim()
    ) {
      const err = new Error(
        "Payment method, sender number, and TrxID are required."
      ) as Error & { statusCode?: number };
      err.statusCode = 400;
      throw err;
    }
  }

  const created = await FormSubmissionModel.create({
    formId: form._id,
    formSlug: form.slug,
    responses,
    paymentMethod: requirePayment ? body.paymentMethod : undefined,
    senderMobileNumber: requirePayment
      ? body.senderMobileNumber?.trim()
      : undefined,
    transactionId: requirePayment
      ? body.transactionId?.trim().toUpperCase()
      : undefined,
    amount: requirePayment ? Number(form.settings?.fee) || 0 : 0,
    paymentStatus: requirePayment ? "pending" : "verified",
  });

  return created;
};

const buildSubmissionQuery = (
  form: IDynamicForm | Record<string, unknown>,
  query: Record<string, unknown>
) => {
  const filter: Record<string, unknown> = { formId: form._id };

  if (query.paymentStatus && query.paymentStatus !== "all") {
    filter.paymentStatus = String(query.paymentStatus);
  }
  if (query.status && query.status !== "all") {
    filter.paymentStatus = String(query.status);
  }

  const search = typeof query.search === "string" ? query.search.trim() : "";
  if (search) {
    const regex = new RegExp(search, "i");
    const orConditions: Record<string, unknown>[] = [
      { transactionId: regex },
      { senderMobileNumber: regex },
    ];
    const fields = Array.isArray((form as IDynamicForm).fields)
      ? (form as IDynamicForm).fields
      : [];
    for (const f of fields) {
      orConditions.push({ [`responses.${f.key}`]: regex });
    }
    filter.$or = orConditions;
  }

  return filter;
};

const getFormSubmissionsFromDB = async (
  formId: string,
  query: Record<string, unknown>
) => {
  const form = await getFormByIdFromDB(formId);
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(500, Math.max(1, Number(query.limit) || 20));
  const skip = (page - 1) * limit;

  const filter = buildSubmissionQuery(form, query);
  const sortDirection = query.sortOrder === "asc" ? 1 : -1;

  const [data, total] = await Promise.all([
    FormSubmissionModel.find(filter)
      .sort({ createdAt: sortDirection, _id: sortDirection })
      .skip(skip)
      .limit(limit)
      .lean(),
    FormSubmissionModel.countDocuments(filter),
  ]);

  return {
    form,
    data,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
};

const updateSubmissionStatusInDB = async (
  formId: string,
  subId: string,
  paymentStatus: "pending" | "verified" | "rejected"
) => {
  const updated = await FormSubmissionModel.findOneAndUpdate(
    { _id: subId, formId },
    { paymentStatus },
    { returnDocument: "after", runValidators: true }
  );
  if (!updated) {
    const err = new Error("Submission not found") as Error & {
      statusCode?: number;
    };
    err.statusCode = 404;
    throw err;
  }
  return updated;
};

const deleteSubmissionFromDB = async (formId: string, subId: string) => {
  const deleted = await FormSubmissionModel.findOneAndDelete({
    _id: subId,
    formId,
  });
  if (!deleted) {
    const err = new Error("Submission not found") as Error & {
      statusCode?: number;
    };
    err.statusCode = 404;
    throw err;
  }
  return deleted;
};

const sendDynamicFormEmails = async (
  formId: string,
  payload: {
    filters?: Record<string, unknown>;
    selectedIds?: string[];
    sortOrder?: "asc" | "desc";
    subject: string;
    message: string;
    campaignKey?: string;
    skipAlreadySent?: boolean;
    sentBy?: string;
  }
) => {
  const form = await getFormByIdFromDB(formId);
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

  const filter = buildSubmissionQuery(form, filters);
  if (Array.isArray(selectedIds) && selectedIds.length > 0) {
    filter._id = { $in: selectedIds };
  }

  const submissions = await FormSubmissionModel.find(filter)
    .sort({ createdAt: sortOrder === "desc" ? -1 : 1 })
    .lean();

  const emailField = (form.fields || []).find(
    (f) => f.type === "email" || /email/i.test(f.key) || /email/i.test(f.label)
  );

  const recipients: PersonalizedRecipient[] = [];
  for (const sub of submissions as IFormSubmission[]) {
    const responses = sub.responses || {};
    let email = emailField ? String(responses[emailField.key] || "").trim() : "";
    if (!email) {
      const anyEmailVal = Object.values(responses).find(
        (v) => typeof v === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())
      );
      if (typeof anyEmailVal === "string") email = anyEmailVal.trim();
    }
    if (!email) continue;

    const variables: Record<string, string> = {
      formTitle: form.title,
      paymentStatus: sub.paymentStatus || "pending",
      amount: String(sub.amount ?? 0),
    };
    for (const [k, v] of Object.entries(responses)) {
      variables[k] = Array.isArray(v) ? v.join(", ") : String(v ?? "");
    }

    recipients.push({
      recipientId: String(sub._id),
      email,
      variables,
    });
  }

  return sendPersonalizedBatch({
    eventType: "dynamic_form",
    recipients,
    subjectTemplate: subject,
    messageTemplate: message,
    campaignKey:
      campaignKey?.trim() ||
      `form_${form.slug}_${new Date().toISOString().slice(0, 10)}`,
    skipAlreadySent,
    sentBy,
  });
};

export const dynamicFormService = {
  listFormsFromDB,
  getFormByIdFromDB,
  createFormInDB,
  updateFormInDB,
  deleteFormFromDB,
  getPublicFormBySlugFromDB,
  submitPublicFormToDB,
  getFormSubmissionsFromDB,
  updateSubmissionStatusInDB,
  deleteSubmissionFromDB,
  sendDynamicFormEmails,
};
