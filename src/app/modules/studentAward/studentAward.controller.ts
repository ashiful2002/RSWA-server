import { Request, Response } from "express";
import { studentAwardService } from "./studentAward.service";
import { sendStudentAwardFilteredEmails } from "./studentAward.email";

const createStudentAwardSubmission = async (req: Request, res: Response) => {
  try {
    const result = await studentAwardService.createStudentAwardSubmissionInDB(
      req.body
    );

    res.status(201).json({
      success: true,
      message: "Student award submission recorded successfully",
      data: result,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Failed to record student award submission",
      error: err,
    });
  }
};

const getAllStudentAwardSubmissions = async (req: Request, res: Response) => {
  try {
    const result =
      await studentAwardService.getAllStudentAwardSubmissionsFromDB(req.query);

    res.status(200).json({
      success: true,
      message: "Student award submissions retrieved successfully",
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
      message: err.message || "Failed to retrieve student award submissions",
      error: err,
    });
  }
};

const getSingleStudentAwardSubmission = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const result =
      await studentAwardService.getSingleStudentAwardSubmissionFromDB(
        id as string
      );

    res.status(200).json({
      success: true,
      message: "Student award submission retrieved successfully",
      data: result,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    res.status(err.statusCode || 404).json({
      success: false,
      message: err.message || "Submission not found",
      error: err,
    });
  }
};

const deleteStudentAwardSubmission = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const result = await studentAwardService.deleteStudentAwardSubmissionFromDB(
      id as string
    );

    res.status(200).json({
      success: true,
      message: "Student award submission deleted successfully",
      data: result,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    res.status(err.statusCode || 404).json({
      success: false,
      message: err.message || "Failed to delete submission",
      error: err,
    });
  }
};

const sendEmails = async (req: Request, res: Response) => {
  try {
    const authUser = (
      req as Request & { user?: { email?: string; _id?: string } }
    ).user;
    const data = await sendStudentAwardFilteredEmails({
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
      message: err.message || "Failed to send student award emails",
    });
  }
};

export const studentAwardController = {
  createStudentAwardSubmission,
  getAllStudentAwardSubmissions,
  getSingleStudentAwardSubmission,
  deleteStudentAwardSubmission,
  sendEmails,
};
