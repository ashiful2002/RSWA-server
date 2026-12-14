import {
  IMarathonRegistration,
  IMarathonSettings,
  MarathonCategory,
  PaymentStatus,
} from "./marathon.interface";
import {
  MarathonRegistrationModel,
  MarathonSettingsModel,
} from "./marathon.model";
import User from "../users/user.model";

const SETTINGS_KEY = "victory-day-2026";
const ALL_CATEGORIES: MarathonCategory[] = [
  "Student",
  "Advisor RSWA",
  "General People",
];

const getOrCreateSettings = async (): Promise<IMarathonSettings> => {
  let settings = await MarathonSettingsModel.findOne({ key: SETTINGS_KEY });
  if (!settings) {
    settings = await MarathonSettingsModel.create({ key: SETTINGS_KEY });
  }
  return settings;
};

const getMarathonSummaryFromDB = async () => {
  const [settings, maleCount, femaleCount, verifiedCount, pendingCount] =
    await Promise.all([
      getOrCreateSettings(),
      MarathonRegistrationModel.countDocuments({
        gender: "Male",
        paymentStatus: { $ne: "rejected" },
      }),
      MarathonRegistrationModel.countDocuments({
        gender: "Female",
        paymentStatus: { $ne: "rejected" },
      }),
      MarathonRegistrationModel.countDocuments({ paymentStatus: "verified" }),
      MarathonRegistrationModel.countDocuments({ paymentStatus: "pending" }),
    ]);

  return {
    maleRegistered: maleCount,
    femaleRegistered: femaleCount,
    totalRegistered: maleCount + femaleCount,
    verifiedCount,
    pendingCount,
    maleSlotLimit: settings.maleSlotLimit,
    femaleSlotLimit: settings.femaleSlotLimit,
    maleRemaining: Math.max(0, settings.maleSlotLimit - maleCount),
    femaleRemaining: Math.max(0, settings.femaleSlotLimit - femaleCount),
    registrationFee: settings.registrationFee,
    paymentNumbers: settings.paymentNumbers,
    isOpen: settings.isOpen,
    allowedCategories: settings.allowedCategories?.length
      ? settings.allowedCategories
      : ALL_CATEGORIES,
  };
};

const buildPhoneRegex = (rawPhone: string): RegExp | null => {
  const digits = rawPhone.replace(/\D/g, "");
  if (digits.length < 8) return null;

  let localDigits = digits;
  if (digits.startsWith("880") && digits.length >= 13) {
    localDigits = digits.slice(2);
  } else if (digits.length === 10 && digits.startsWith("1")) {
    localDigits = `0${digits}`;
  }

  const flexiblePattern = localDigits.split("").join("[-\\s]*");
  return new RegExp(`^(\\+?88)?[-\\s]*${flexiblePattern}$`);
};

const createRegistrationInDB = async (
  payload: Partial<IMarathonRegistration>
) => {
  const settings = await getOrCreateSettings();
  if (!settings.isOpen) {
    const error = new Error(
      "Marathon registration is currently closed."
    ) as Error & { statusCode?: number };
    error.statusCode = 400;
    throw error;
  }

  const allowedCategories = settings.allowedCategories?.length
    ? settings.allowedCategories
    : ALL_CATEGORIES;
  if (!payload.category || !allowedCategories.includes(payload.category)) {
    const error = new Error(
      `Registration is currently open only for: ${allowedCategories.join(", ")}.`
    ) as Error & { statusCode?: number };
    error.statusCode = 400;
    throw error;
  }

  const normalizedEmail = payload.email?.toLowerCase().trim() || "";
  const trimmedPhone = payload.mobileNumber?.trim() || "";
  const phoneRegex = trimmedPhone ? buildPhoneRegex(trimmedPhone) : null;

  const duplicateConditions: Record<string, unknown>[] = [];
  if (trimmedPhone) {
    duplicateConditions.push({
      mobileNumber: phoneRegex ? { $regex: phoneRegex } : trimmedPhone,
    });
  }
  if (normalizedEmail) {
    duplicateConditions.push({ email: normalizedEmail });
  }

  if (duplicateConditions.length > 0) {
    const existingRegistration = await MarathonRegistrationModel.findOne({
      paymentStatus: { $ne: "rejected" },
      $or: duplicateConditions,
    });

    if (existingRegistration) {
      const sameEmail =
        normalizedEmail && existingRegistration.email === normalizedEmail;
      const samePhone =
        trimmedPhone &&
        (phoneRegex
          ? phoneRegex.test(existingRegistration.mobileNumber)
          : existingRegistration.mobileNumber === trimmedPhone);

      const error = new Error(
        samePhone && sameEmail
          ? "You have already registered for the marathon with this mobile number and email."
          : samePhone
            ? "This mobile number is already registered for the marathon."
            : "This email is already registered for the marathon."
      ) as Error & { statusCode?: number };
      error.statusCode = 400;
      throw error;
    }
  }

  const fee =
    payload.category === "Advisor RSWA"
      ? 500
      : payload.category === "General People"
        ? 155
        : settings.registrationFee ?? 55;

  const registration = await MarathonRegistrationModel.create({
    ...payload,
    amount: fee,
    paymentStatus: "pending",
  });

  // Create a donor profile for new emails (compatible with future Google Sign-In)
  if (payload.email?.trim()) {
    const normalizedEmail = payload.email.toLowerCase().trim();
    const existingUser = await User.findOne({ email: normalizedEmail });

    if (!existingUser) {
      const now = new Date().toISOString();
      await User.create({
        email: normalizedEmail,
        role: "donor",
        name: payload.name?.trim(),
        displayName: payload.name?.trim(),
        phone: payload.mobileNumber?.trim(),
        bloodGroup: payload.bloodGroup?.trim() || undefined,
        presentAddress: payload.presentAddress?.trim() || undefined,
        occupation: payload.institutionOrOccupation?.trim(),
        profileStatus: "incomplete",
        isDeleted: false,
        created_at: now,
        updated_at: now,
      });
    } else if (!existingUser.isDeleted) {
      const patchFields: Record<string, string> = {};
      if (!existingUser.phone && payload.mobileNumber?.trim()) {
        patchFields.phone = payload.mobileNumber.trim();
      }
      if (!existingUser.bloodGroup && payload.bloodGroup?.trim()) {
        patchFields.bloodGroup = payload.bloodGroup.trim();
      }
      if (Object.keys(patchFields).length > 0) {
        patchFields.updated_at = new Date().toISOString();
        await User.updateOne({ _id: existingUser._id }, { $set: patchFields });
      }
    }
  }

  return registration;
};

const getAllRegistrationsFromDB = async (query: Record<string, unknown>) => {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};
  if (query.gender && query.gender !== "all") {
    filter.gender = query.gender;
  }
  if (query.category && query.category !== "all") {
    filter.category = query.category;
  }
  if (query.paymentStatus && query.paymentStatus !== "all") {
    filter.paymentStatus = query.paymentStatus;
  }

  const search = typeof query.search === "string" ? query.search.trim() : "";
  if (search) {
    const regex = new RegExp(search, "i");
    filter.$or = [
      { name: regex },
      { mobileNumber: regex },
      { email: regex },
      { institutionOrOccupation: regex },
      { presentAddress: regex },
      { transactionId: regex },
      { senderMobileNumber: regex },
    ];
  }

  const sortDirection = query.sortOrder === "asc" ? 1 : -1;

  const [data, total] = await Promise.all([
    MarathonRegistrationModel.find(filter)
      .sort({ createdAt: sortDirection, _id: sortDirection })
      .skip(skip)
      .limit(limit),
    MarathonRegistrationModel.countDocuments(filter),
  ]);

  return {
    data,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
};

const updateRegistrationStatusInDB = async (
  id: string,
  paymentStatus: PaymentStatus,
  bibNumber?: string
) => {
  const updateFields: Record<string, unknown> = { paymentStatus };
  if (bibNumber !== undefined) {
    updateFields.bibNumber = bibNumber;
  }
  const updated = await MarathonRegistrationModel.findByIdAndUpdate(
    id,
    updateFields,
    { new: true }
  );
  if (!updated) {
    const err = new Error("Registration not found") as Error & {
      statusCode?: number;
    };
    err.statusCode = 404;
    throw err;
  }
  return updated;
};

const deleteRegistrationFromDB = async (id: string) => {
  const deleted = await MarathonRegistrationModel.findByIdAndDelete(id);
  if (!deleted) {
    const err = new Error("Registration not found") as Error & {
      statusCode?: number;
    };
    err.statusCode = 404;
    throw err;
  }
  return deleted;
};

const updateSettingsInDB = async (payload: Partial<IMarathonSettings>) => {
  const settings = await getOrCreateSettings();

  if (payload.maleSlotLimit !== undefined) {
    settings.maleSlotLimit = Math.max(1, Number(payload.maleSlotLimit));
  }
  if (payload.femaleSlotLimit !== undefined) {
    settings.femaleSlotLimit = Math.max(1, Number(payload.femaleSlotLimit));
  }
  if (payload.registrationFee !== undefined) {
    settings.registrationFee = Math.max(0, Number(payload.registrationFee));
  }
  if (payload.isOpen !== undefined) {
    settings.isOpen = Boolean(payload.isOpen);
  }
  if (Array.isArray(payload.allowedCategories)) {
    const valid = payload.allowedCategories.filter((c) =>
      ALL_CATEGORIES.includes(c)
    );
    if (valid.length === 0) {
      const error = new Error(
        "At least one allowed category must be selected."
      ) as Error & { statusCode?: number };
      error.statusCode = 400;
      throw error;
    }
    settings.allowedCategories = valid;
  }
  if (payload.paymentNumbers) {
    settings.paymentNumbers = {
      bKash:
        payload.paymentNumbers.bKash?.trim() || settings.paymentNumbers.bKash,
      Nagad:
        payload.paymentNumbers.Nagad?.trim() || settings.paymentNumbers.Nagad,
      Rocket:
        payload.paymentNumbers.Rocket?.trim() ||
        settings.paymentNumbers.Rocket,
    };
  }

  await settings.save();
  return settings;
};

export const marathonService = {
  getMarathonSummaryFromDB,
  createRegistrationInDB,
  getAllRegistrationsFromDB,
  updateRegistrationStatusInDB,
  deleteRegistrationFromDB,
  updateSettingsInDB,
};
