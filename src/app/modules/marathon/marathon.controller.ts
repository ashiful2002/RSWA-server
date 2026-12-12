import { Request, Response } from "express";
import { marathonService } from "./marathon.service";
import { sendMarathonFilteredEmails } from "./marathon.email";

const getMarathonSummary = async (_req: Request, res: Response) => {
  try {
    const data = await marathonService.getMarathonSummaryFromDB();
    res.status(200).json({
      success: true,
      message: "Marathon summary retrieved successfully",
      data,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Failed to load marathon summary",
    });
  }
};

const createRegistration = async (req: Request, res: Response) => {
  try {
    const data = await marathonService.createRegistrationInDB(req.body);
    res.status(201).json({
      success: true,
      message: "Marathon registration submitted successfully",
      data,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    res.status(err.statusCode || 400).json({
      success: false,
      message: err.message || "Failed to submit marathon registration",
    });
  }
};

const getAllRegistrations = async (req: Request, res: Response) => {
  try {
    const result = await marathonService.getAllRegistrationsFromDB(req.query);
    res.status(200).json({
      success: true,
      message: "Marathon registrations retrieved successfully",
      meta: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        totalPages: result.totalPages,
      },
      data: result.data,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Failed to retrieve marathon registrations",
    });
  }
};

const updateRegistrationStatus = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { paymentStatus, bibNumber } = req.body;
    const data = await marathonService.updateRegistrationStatusInDB(
      id as string,
      paymentStatus,
      bibNumber
    );
    res.status(200).json({
      success: true,
      message: "Registration status updated successfully",
      data,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Failed to update registration status",
    });
  }
};

const deleteRegistration = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const data = await marathonService.deleteRegistrationFromDB(id as string);
    res.status(200).json({
      success: true,
      message: "Registration deleted successfully",
      data,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Failed to delete registration",
    });
  }
};

const updateSettings = async (req: Request, res: Response) => {
  try {
    const data = await marathonService.updateSettingsInDB(req.body);
    res.status(200).json({
      success: true,
      message: "Marathon settings updated successfully",
      data,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Failed to update marathon settings",
    });
  }
};

const sendEmails = async (req: Request, res: Response) => {
  try {
    const authUser = (
      req as Request & { user?: { email?: string; _id?: string } }
    ).user;
    const data = await sendMarathonFilteredEmails({
      ...req.body,
      sentBy: authUser?.email || authUser?._id,
    });
    res.status(200).json({
      success: true,
      message: `Emails processed: ${data.sentCount} sent, ${data.skippedCount} skipped, ${data.failedCount} failed.`,
      data,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Failed to send marathon emails",
    });
  }
};

export const marathonController = {
  getMarathonSummary,
  createRegistration,
  getAllRegistrations,
  updateRegistrationStatus,
  deleteRegistration,
  updateSettings,
  sendEmails,
};
