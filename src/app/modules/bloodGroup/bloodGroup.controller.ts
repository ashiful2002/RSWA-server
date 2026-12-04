import { Request, Response } from "express";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { bloodGroupService } from "./bloodGroup.service";

const getBloodGroups = catchAsync(async (req: Request, res: Response) => {
  const result = await bloodGroupService.getBloodGroupsFromDB(req.query);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Blood groups retrieved successfully",
    meta: {
      page: result.page,
      limit: result.limit,
      total: result.total,
      totalPages: result.totalPages,
    },
    data: result.data,
  });
});

const updateBloodGroup = catchAsync(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const result = await bloodGroupService.updateBloodGroupInDB(id, req.body);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Donor updated successfully",
    data: result,
  });
});

const deleteBloodGroup = catchAsync(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const result = await bloodGroupService.deleteBloodGroupFromDB(id);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Donor deleted successfully",
    data: result,
  });
});

const createBloodGroup = catchAsync(async (req: Request, res: Response) => {
  const result = await bloodGroupService.createBloodGroupInDB(req.body);

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Data saved successfully",
    data: result,
  });
});

const lookupDonorByPhone = catchAsync(async (req: Request, res: Response) => {
  const phone = typeof req.query.phone === "string" ? req.query.phone : "";
  const result = await bloodGroupService.findBloodDonorByPhoneFromDB(phone);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: result
      ? "Existing blood donor found"
      : "No existing blood donor found",
    data: result,
  });
});

const publicLookupDonorByPhone = catchAsync(
  async (req: Request, res: Response) => {
    const phone = typeof req.query.phone === "string" ? req.query.phone : "";
    const result = await bloodGroupService.findBloodDonorByPhoneFromDB(phone);

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: result
        ? "Existing blood donor found"
        : "No existing blood donor found",
      data: result
        ? {
            Name: result.Name,
            Blood_Group: result.Blood_Group,
            email: result.email || "",
            Present_Address:
              result.Present_Address || result.present_address || "",
          }
        : null,
    });
  }
);

export const bloodGroupController = {
  getBloodGroups,
  updateBloodGroup,
  deleteBloodGroup,
  createBloodGroup,
  lookupDonorByPhone,
  publicLookupDonorByPhone,
};
