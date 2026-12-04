import { Request, Response } from "express";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { userService } from "./user.service";
import { CustomRequest } from "../../middlewares/auth";
import config from "../../config";

const getAllUsers = catchAsync(async (req: Request, res: Response) => {
  const result = await userService.getAllUsersFromDB();

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Users retrieved successfully",
    data: result,
  });
});

const getUserByEmail = catchAsync(async (req: Request, res: Response) => {
  const email = req.params.email as string;
  const result = await userService.getUserByEmailFromDB(email);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "User retrieved successfully",
    data: result,
  });
});

const getUserRole = catchAsync(async (req: Request, res: Response) => {
  const userEmail = req.params.email as string;
  const result = await userService.getUserRoleFromDB(userEmail);

  if (!result) {
    return sendResponse(res, {
      statusCode: 404,
      success: false,
      message: "User not found",
    });
  }

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "User role retrieved successfully",
    data: result,
  });
});

const updateUserRole = catchAsync(async (req: Request, res: Response) => {
  const email = req.params.email as string;
  const { role } = req.body;
  const result = await userService.updateUserRoleInDB(email, role);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "User role updated successfully",
    data: result,
  });
});

const markUserAsFraud = catchAsync(async (req: Request, res: Response) => {
  const email = req.params.email as string;
  const result = await userService.markUserAsFraudInDB(email);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Marked as fraud and properties removed",
    data: result,
  });
});

const updateUser = catchAsync(async (req: Request, res: Response) => {
  const email = req.params.email as string;
  const updateData = req.body;
  const result = await userService.updateUserInDB(email, updateData);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "User updated successfully",
    data: result,
  });
});

const createUser = catchAsync(async (req: Request, res: Response) => {
  const userData = req.body || {};
  const decodedEmail = (req as CustomRequest).decoded?.email;

  if (decodedEmail && (!userData.email || userData.email !== decodedEmail)) {
    userData.email = decodedEmail;
  }

  const result = await userService.saveUserToDB(userData);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: result.message || "User operation successful",
    data: result.result || result,
  });
});

const updateProfileStatus = catchAsync(async (req: Request, res: Response) => {
  const email = req.params.email as string;
  const { profileStatus } = req.body;
  const result = await userService.updateProfileStatusInDB(
    email,
    profileStatus
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Profile status updated successfully",
    data: result,
  });
});

const deleteUser = catchAsync(async (req: Request, res: Response) => {
  const email = req.params.email as string;
  const result = await userService.deleteUserFromDB(email);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "User deleted successfully",
    data: result,
  });
});

const updateDonationInfo = catchAsync(async (req: Request, res: Response) => {
  const email = req.params.email as string;
  const decodedEmail = (req as CustomRequest).decoded?.email?.toLowerCase();
  const decodedRole = (req as CustomRequest).decoded?.role;

  if (
    decodedEmail !== email.toLowerCase().trim() &&
    decodedRole !== "admin" &&
    decodedRole !== "super_admin"
  ) {
    return sendResponse(res, {
      statusCode: 403,
      success: false,
      message: "You can only update your own donation record",
    });
  }

  const result = await userService.updateDonationInfoInDB(email, req.body);

  if (!result) {
    return sendResponse(res, {
      statusCode: 404,
      success: false,
      message: "User not found",
    });
  }

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Donation record updated successfully",
    data: result,
  });
});

const triggerDonationReminders = catchAsync(
  async (req: Request, res: Response) => {
    if (config.cron_secret) {
      const authHeader = req.headers.authorization;
      const querySecret =
        typeof req.query.secret === "string" ? req.query.secret : "";
      const isAuthorized =
        authHeader === `Bearer ${config.cron_secret}` ||
        querySecret === config.cron_secret;

      if (!isAuthorized) {
        return sendResponse(res, {
          statusCode: 401,
          success: false,
          message: "Unauthorized cron trigger",
        });
      }
    }

    const result = await userService.sendFourMonthDonationReminders();

    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: "Donation eligibility reminders processed",
      data: result,
    });
  }
);

export const userController = {
  getAllUsers,
  getUserByEmail,
  getUserRole,
  updateUserRole,
  markUserAsFraud,
  updateUser,
  updateProfileStatus,
  updateDonationInfo,
  triggerDonationReminders,
  createUser,
  deleteUser,
};
