import mongoose from "mongoose";
import BloodGroup from "./bloodGroup.model";
import { IBloodGroup, IBloodGroupQueryParams } from "./bloodGroup.interface";

const cleanData = (obj: Record<string, unknown>) => {
  return Object.fromEntries(
    Object.entries(obj).filter(([key]) => key && key.trim() !== "")
  );
};

const getBloodGroupsFromDB = async (queryParams: IBloodGroupQueryParams) => {
  const {
    search = "",
    bloodGroup = "",
    Blood_Group = "",
    sscBatch = "",
    SSC_Batch = "",
    sortField = "createdAt",
    sortOrder = "desc",
    page = 1,
    limit = 20,
    startDate,
    endDate,
  } = queryParams;

  const pageNumber = Number(page);
  const limitNumber = Number(limit);

  const targetBloodGroup = (bloodGroup || Blood_Group || "").trim();
  let bloodGroupCondition: Record<string, unknown> | null = null;

  if (targetBloodGroup) {
    const escaped = targetBloodGroup.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const flexiblePattern = escaped
      .replace(/\\\+/g, "[+\\s]")
      .replace(/ /g, "[+\\s]");
    bloodGroupCondition = {
      Blood_Group: { $regex: `^${flexiblePattern}$`, $options: "i" },
    };
  }

  const targetSSCBatch = (sscBatch || SSC_Batch || "").trim();
  let sscBatchCondition: Record<string, unknown> | null = null;

  if (targetSSCBatch) {
    const escapedBatch = targetSSCBatch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    sscBatchCondition = {
      SSC_Batch: { $regex: escapedBatch, $options: "i" },
    };
  }

  // Date filtering logic that works for BOTH new and old data (using MongoDB ObjectId timestamp)
  const dateFilter: Record<string, unknown>[] = [];
  if (startDate || endDate) {
    const idCondition: Record<string, unknown> = {};
    const createdAtCondition: Record<string, unknown> = {};

    if (startDate) {
      const start = new Date(startDate);
      const startObjectId = mongoose.Types.ObjectId.createFromTime(
        Math.floor(start.getTime() / 1000)
      );
      idCondition["$gte"] = startObjectId;
      createdAtCondition["$gte"] = start;
    }

    if (endDate) {
      const end = new Date(endDate);
      const endObjectId = mongoose.Types.ObjectId.createFromTime(
        Math.floor(end.getTime() / 1000)
      );
      idCondition["$lte"] = endObjectId;
      createdAtCondition["$lte"] = end;
    }

    dateFilter.push({
      $or: [{ _id: idCondition }, { createdAt: createdAtCondition }],
    });
  }

  const query = {
    $and: [
      {
        $or: [
          { Name: { $regex: search, $options: "i" } },
          { Blood_Group: { $regex: search, $options: "i" } },
          { Phone_Number: { $regex: search, $options: "i" } },
          // { Permanent_Address: { $regex: search, $options: "i" } },
          // { Present_Address: { $regex: search, $options: "i" } },
          { SSC_Batch: { $regex: search, $options: "i" } },
        ],
      },
      ...(bloodGroupCondition ? [bloodGroupCondition] : []),
      ...(sscBatchCondition ? [sscBatchCondition] : []),
      ...dateFilter,
    ],
  };

  const total = await BloodGroup.countDocuments(query);

  const sortOptions: Record<string, 1 | -1> = {};
  const sortDirection = sortOrder === "asc" ? 1 : -1;

  if (
    sortField === "createdAt" ||
    sortField === "created_at" ||
    sortField === "_id"
  ) {
    sortOptions["_id"] = sortDirection;
  } else {
    sortOptions[sortField] = sortDirection;
    sortOptions["_id"] = sortDirection;
  }

  const donors = await BloodGroup.find(query)
    .sort(sortOptions)
    .skip((pageNumber - 1) * limitNumber)
    .limit(limitNumber);

  return {
    total,
    page: pageNumber,
    limit: limitNumber,
    totalPages: Math.ceil(total / limitNumber),
    data: donors,
  };
};

const updateBloodGroupInDB = async (
  id: string,
  updatedData: Partial<IBloodGroup>
) => {
  // console.log("id and data is coming", id, updatedData);

  updatedData = cleanData(updatedData);

  if (!updatedData || Object.keys(updatedData).length === 0) {
    const error = new Error("No data provided for update") as Error & {
      statusCode?: number;
    };
    error.statusCode = 400;
    throw error;
  }

  if (updatedData.Phone_Number) {
    const existingPhone = await BloodGroup.findOne({
      Phone_Number: updatedData.Phone_Number.trim(),
      _id: { $ne: id },
    });
    if (existingPhone) {
      const error = new Error("This phone number is already registered as a blood donor.") as Error & {
        statusCode?: number;
      };
      error.statusCode = 400;
      throw error;
    }
  }

  const result = await BloodGroup.findByIdAndUpdate(
    id,
    { $set: updatedData },
    { returnDocument: "after" }
  );

  if (!result) {
    const error = new Error("Donor not found") as Error & {
      statusCode?: number;
    };
    error.statusCode = 404;
    throw error;
  }

  return result;
};

const deleteBloodGroupFromDB = async (id: string) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    const error = new Error("Invalid donor ID") as Error & {
      statusCode?: number;
    };
    error.statusCode = 400;
    throw error;
  }

  const result = await BloodGroup.findByIdAndDelete(id);

  if (!result) {
    const error = new Error("Donor not found") as Error & {
      statusCode?: number;
    };
    error.statusCode = 404;
    throw error;
  }

  return result;
};

const createBloodGroupInDB = async (data: IBloodGroup) => {
  if (data.Phone_Number) {
    const existingPhone = await BloodGroup.findOne({
      Phone_Number: data.Phone_Number.trim(),
    });
    if (existingPhone) {
      const error = new Error("This phone number is already registered as a blood donor.") as Error & {
        statusCode?: number;
      };
      error.statusCode = 400;
      throw error;
    }
  }

  if (!data.Timestamp) {
    const now = new Date();
    const month = now.getMonth() + 1;
    const day = now.getDate();
    const year = now.getFullYear();
    const hours = now.getHours();
    const minutes =
      now.getMinutes() < 10 ? `0${now.getMinutes()}` : now.getMinutes();
    data.Timestamp = `${month}/${day}/${year} ${hours}:${minutes}`;
  }

  const result = await BloodGroup.create(data);
  return result;
};

const buildPhoneLookupRegex = (rawPhone: string): RegExp | null => {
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

const findBloodDonorByPhoneFromDB = async (phone: string) => {
  const trimmed = phone.trim();
  if (!trimmed) return null;

  const exactMatch = await BloodGroup.findOne({ Phone_Number: trimmed });
  if (exactMatch) return exactMatch;

  const regex = buildPhoneLookupRegex(trimmed);
  if (!regex) return null;

  return await BloodGroup.findOne({ Phone_Number: { $regex: regex } });
};

const formatBloodTimestamp = () => {
  const now = new Date();
  const month = now.getMonth() + 1;
  const day = now.getDate();
  const year = now.getFullYear();
  const hours = now.getHours();
  const minutes =
    now.getMinutes() < 10 ? `0${now.getMinutes()}` : now.getMinutes();
  return `${month}/${day}/${year} ${hours}:${minutes}`;
};

const removeSyncedBloodDonorByEmail = async (email: string) => {
  const normalizedEmail = email.toLowerCase().trim();
  if (!normalizedEmail) return;
  await BloodGroup.deleteOne({ email: normalizedEmail });
};

const syncUserProfileToBloodGroup = async (user: {
  email: string;
  name?: string;
  displayName?: string;
  phone?: string;
  bloodGroup?: string;
  sscBatch?: string;
  presentAddress?: string;
  permanentAddress?: string;
  showInBloodBank?: boolean;
}) => {
  const normalizedEmail = user.email.toLowerCase().trim();

  if (user.showInBloodBank === false) {
    await removeSyncedBloodDonorByEmail(normalizedEmail);
    return null;
  }

  if (!user.bloodGroup?.trim() || !user.phone?.trim()) {
    return null;
  }

  const donorPayload: Partial<IBloodGroup> = {
    email: normalizedEmail,
    Name: (
      user.name ||
      user.displayName ||
      normalizedEmail.split("@")[0]
    ).trim(),
    Blood_Group: user.bloodGroup.trim(),
    Phone_Number: user.phone.trim(),
    SSC_Batch: user.sscBatch?.trim() || "",
    Present_Address: user.presentAddress?.trim() || "",
    Permanent_Address: user.permanentAddress?.trim() || "",
    agree: true,
  };

  const existingByEmail = await BloodGroup.findOne({ email: normalizedEmail });
  const existingByPhone = await findBloodDonorByPhoneFromDB(user.phone);

  if (existingByPhone) {
    if (
      existingByEmail &&
      existingByEmail._id.toString() !== existingByPhone._id.toString()
    ) {
      await BloodGroup.findByIdAndDelete(existingByEmail._id);
    }
    return await BloodGroup.findByIdAndUpdate(
      existingByPhone._id,
      { $set: donorPayload },
      { returnDocument: "after" }
    );
  }

  if (existingByEmail) {
    return await BloodGroup.findByIdAndUpdate(
      existingByEmail._id,
      { $set: donorPayload },
      { returnDocument: "after" }
    );
  }

  return await BloodGroup.create({
    ...donorPayload,
    Timestamp: formatBloodTimestamp(),
  });
};

export const bloodGroupService = {
  getBloodGroupsFromDB,
  updateBloodGroupInDB,
  deleteBloodGroupFromDB,
  createBloodGroupInDB,
  findBloodDonorByPhoneFromDB,
  syncUserProfileToBloodGroup,
  removeSyncedBloodDonorByEmail,
};
