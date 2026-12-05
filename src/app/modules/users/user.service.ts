import User from "./user.model";
import Property from "../properties/property.model";
import {
  IDonationHistoryEntry,
  IUser,
  TProfileStatus,
  TUserRole,
} from "./user.interface";
import { bloodGroupService } from "../bloodGroup/bloodGroup.service";
import { sendDonationEligibilityEmail } from "../../utils/sendEmail";

const getAllUsersFromDB = async () => {
  return await User.find({ isDeleted: { $ne: true } }).sort({ createdAt: -1 });
};

const getUserByEmailFromDB = async (email: string) => {
  const normalizedEmail = email.toLowerCase().trim();
  const user = await User.findOne({
    email: normalizedEmail,
    isDeleted: { $ne: true },
  });

  if (!user) return null;

  const userObj = user.toObject() as Record<string, any>;

  // Fallback from BloodGroupCollection if profile fields are missing on User doc
  if (
    !userObj.presentAddress ||
    !userObj.permanentAddress ||
    !userObj.name ||
    !userObj.bloodGroup ||
    !userObj.sscBatch
  ) {
    let donor = null;
    if (userObj.phone) {
      donor = await bloodGroupService.findBloodDonorByPhoneFromDB(userObj.phone);
    }
    if (donor) {
      const donorObj = donor.toObject() as Record<string, any>;
      if (!userObj.name && !userObj.displayName && donorObj.Name) {
        userObj.name = donorObj.Name;
      }
      if (!userObj.bloodGroup && donorObj.Blood_Group) {
        userObj.bloodGroup = donorObj.Blood_Group;
      }
      if (!userObj.sscBatch && donorObj.SSC_Batch) {
        userObj.sscBatch = donorObj.SSC_Batch;
      }
      if (!userObj.presentAddress) {
        userObj.presentAddress =
          donorObj.Present_Address || donorObj.present_address || "";
      }
      if (!userObj.permanentAddress) {
        userObj.permanentAddress =
          donorObj.Permanent_Address || donorObj.permanent_address || "";
      }
    }
  }

  return userObj;
};

const getUserRoleFromDB = async (email: string) => {
  const normalizedEmail = email.toLowerCase().trim();
  const user = await User.findOne({
    email: normalizedEmail,
    isDeleted: { $ne: true },
  });

  if (!user) {
    return { role: "donor" as TUserRole };
  }
  return { role: user.role || "donor" };
};

const updateUserRoleInDB = async (email: string, role: TUserRole) => {
  const normalizedEmail = email.toLowerCase().trim();
  return await User.updateOne(
    { email: normalizedEmail, isDeleted: { $ne: true } },
    { $set: { role } }
  );
};

const markUserAsFraudInDB = async (email: string) => {
  const normalizedEmail = email.toLowerCase().trim();
  await User.updateOne(
    { email: normalizedEmail, isDeleted: { $ne: true } },
    { $set: { status: "fraud" } }
  );
  await Property.deleteMany({ agent_email: normalizedEmail });
  return { message: "Marked as fraud and properties removed" };
};

const updateUserInDB = async (email: string, updateData: Partial<IUser>) => {
  const normalizedEmail = email.toLowerCase().trim();
  const safeFields: Partial<IUser> = {
    displayName: updateData.displayName,
    name: updateData.name || updateData.displayName,
    phone: updateData.phone,
    bloodGroup: updateData.bloodGroup,
    sscBatch: updateData.sscBatch,
    presentAddress: updateData.presentAddress,
    permanentAddress: updateData.permanentAddress,
    occupation: updateData.occupation,
    showInBloodBank: updateData.showInBloodBank,
    profileStatus: "pending",
    profileSubmittedAt: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  Object.keys(safeFields).forEach((key) => {
    if (safeFields[key as keyof IUser] === undefined) {
      delete safeFields[key as keyof IUser];
    }
  });

  return await User.findOneAndUpdate(
    { email: normalizedEmail, isDeleted: { $ne: true } },
    { $set: safeFields },
    { returnDocument: "after" }
  );
};

const updateProfileStatusInDB = async (
  email: string,
  profileStatus: TProfileStatus
) => {
  const normalizedEmail = email.toLowerCase().trim();
  const updatedUser = await User.findOneAndUpdate(
    { email: normalizedEmail, isDeleted: { $ne: true } },
    { $set: { profileStatus, updated_at: new Date().toISOString() } },
    { returnDocument: "after" }
  );

  if (!updatedUser) {
    return null;
  }

  if (profileStatus === "approved") {
    await bloodGroupService.syncUserProfileToBloodGroup(updatedUser);
  } else if (profileStatus === "rejected") {
    await bloodGroupService.removeSyncedBloodDonorByEmail(normalizedEmail);
  }

  return updatedUser;
};

const saveUserToDB = async (userData: IUser) => {
  if (!userData.email) {
    throw new Error("User email is required to save user");
  }

  const normalizedEmail = userData.email.toLowerCase().trim();
  userData.email = normalizedEmail;

  const existingUser = await User.findOne({ email: normalizedEmail });

  if (existingUser) {
    const updatePayload: Record<string, any> = {
      last_log_in: new Date().toISOString(),
      isDeleted: false,
    };

    if (userData.displayName) updatePayload.displayName = userData.displayName;
    if (userData.name) updatePayload.name = userData.name;
    if (userData.photoURL) updatePayload.photoURL = userData.photoURL;
    if (!existingUser.phone && userData.phone) {
      updatePayload.phone = userData.phone;
    }

    const result = await User.findOneAndUpdate(
      { email: normalizedEmail },
      { $set: updatePayload },
      { returnDocument: "after" }
    );
    return { message: "User log in updated", result };
  } else {
    userData.created_at = new Date().toISOString();
    userData.last_log_in = new Date().toISOString();
    userData.isDeleted = false;
    if (!userData.role) {
      userData.role = "donor";
    }

    const result = await User.create(userData);
    return { message: "New User created", result };
  }
};

const deleteUserFromDB = async (email: string) => {
  const normalizedEmail = email.toLowerCase().trim();
  return await User.updateOne(
    { email: normalizedEmail },
    { $set: { isDeleted: true } }
  );
};

interface DonationUpdatePayload {
  donationCount?: number;
  lastDonationDate?: string | null;
  donationReminderOptIn?: boolean;
  donationHistory?: IDonationHistoryEntry[];
  newDonation?: IDonationHistoryEntry;
  incrementCount?: boolean;
}

const updateDonationInfoInDB = async (
  email: string,
  payload: DonationUpdatePayload
) => {
  const normalizedEmail = email.toLowerCase().trim();
  const existing = await User.findOne({
    email: normalizedEmail,
    isDeleted: { $ne: true },
  });

  if (!existing) {
    return null;
  }

  let nextCount =
    typeof payload.donationCount === "number" && payload.donationCount >= 0
      ? payload.donationCount
      : existing.donationCount ?? 0;

  let nextLastDate =
    payload.lastDonationDate !== undefined
      ? payload.lastDonationDate || undefined
      : existing.lastDonationDate;

  const sortHistory = (items: IDonationHistoryEntry[]) =>
    [...items].sort((a, b) => {
      const aSerial =
        typeof a.serialNumber === "number" ? a.serialNumber : -Infinity;
      const bSerial =
        typeof b.serialNumber === "number" ? b.serialNumber : -Infinity;
      if (bSerial !== aSerial) {
        return bSerial - aSerial;
      }
      return b.date.localeCompare(a.date);
    });

  let nextHistory: IDonationHistoryEntry[] = Array.isArray(
    payload.donationHistory
  )
    ? sortHistory(
        payload.donationHistory.map((entry) => ({
          serialNumber:
            typeof entry.serialNumber === "number" && entry.serialNumber > 0
              ? entry.serialNumber
              : undefined,
          date: String(entry.date).trim(),
          note: entry.note?.trim() || undefined,
          photoUrl: entry.photoUrl?.trim() || undefined,
        }))
      )
    : [...(existing.donationHistory || [])];

  if (Array.isArray(payload.donationHistory) && typeof payload.donationCount !== "number") {
    const maxSerial = nextHistory.reduce(
      (max, item) =>
        typeof item.serialNumber === "number" && item.serialNumber > max
          ? item.serialNumber
          : max,
      0
    );
    nextCount = Math.max(nextCount, maxSerial, nextHistory.length);
  }

  if (payload.newDonation?.date) {
    const donatedDate = payload.newDonation.date.trim();
    const parsedSerial =
      typeof payload.newDonation.serialNumber === "number" &&
      payload.newDonation.serialNumber > 0
        ? payload.newDonation.serialNumber
        : undefined;

    nextHistory = sortHistory([
      {
        serialNumber: parsedSerial,
        date: donatedDate,
        note: payload.newDonation.note?.trim() || undefined,
        photoUrl: payload.newDonation.photoUrl?.trim() || undefined,
      },
      ...nextHistory,
    ]);

    if (typeof payload.donationCount !== "number") {
      if (payload.incrementCount === false) {
        nextCount = Math.max(
          existing.donationCount ?? 0,
          parsedSerial ?? 0,
          nextHistory.length
        );
      } else {
        nextCount = Math.max(
          (existing.donationCount ?? 0) + 1,
          parsedSerial ?? 0
        );
      }
    }

    if (!nextLastDate || donatedDate >= nextLastDate) {
      nextLastDate = donatedDate;
    }
  }

  const updateFields: Record<string, unknown> = {
    donationCount: nextCount,
    lastDonationDate: nextLastDate || null,
    donationHistory: nextHistory,
    updated_at: new Date().toISOString(),
  };

  if (typeof payload.donationReminderOptIn === "boolean") {
    updateFields.donationReminderOptIn = payload.donationReminderOptIn;
  }

  if (nextLastDate !== existing.lastDonationDate) {
    updateFields.eligibilityEmailSentForDate = null;
  }

  return await User.findOneAndUpdate(
    { email: normalizedEmail, isDeleted: { $ne: true } },
    { $set: updateFields },
    { returnDocument: "after" }
  );
};

const sendFourMonthDonationReminders = async () => {
  const fourMonthsAgo = new Date();
  fourMonthsAgo.setMonth(fourMonthsAgo.getMonth() - 4);

  const candidates = await User.find({
    isDeleted: { $ne: true },
    lastDonationDate: { $nin: [null, ""] },
    donationReminderOptIn: { $ne: false },
  });

  let sent = 0;
  let failed = 0;
  const dueUsers = candidates.filter((u) => {
    if (!u.lastDonationDate) return false;
    if (u.eligibilityEmailSentForDate === u.lastDonationDate) return false;
    const lastDate = new Date(u.lastDonationDate);
    if (Number.isNaN(lastDate.getTime())) return false;
    return lastDate <= fourMonthsAgo;
  });

  for (const donor of dueUsers) {
    try {
      await sendDonationEligibilityEmail({
        to: donor.email,
        name:
          donor.name || donor.displayName || donor.email.split("@")[0],
        lastDonationDate: donor.lastDonationDate as string,
        bloodGroup: donor.bloodGroup,
      });

      await User.updateOne(
        { _id: donor._id },
        {
          $set: {
            eligibilityEmailSentForDate: donor.lastDonationDate,
            updated_at: new Date().toISOString(),
          },
        }
      );
      sent += 1;
    } catch (err) {
      console.error(`Failed to send reminder to ${donor.email}:`, err);
      failed += 1;
    }
  }

  return {
    checked: candidates.length,
    due: dueUsers.length,
    sent,
    failed,
  };
};

export const userService = {
  getAllUsersFromDB,
  getUserByEmailFromDB,
  getUserRoleFromDB,
  updateUserRoleInDB,
  markUserAsFraudInDB,
  updateUserInDB,
  updateProfileStatusInDB,
  updateDonationInfoInDB,
  sendFourMonthDonationReminders,
  saveUserToDB,
  deleteUserFromDB,
};
