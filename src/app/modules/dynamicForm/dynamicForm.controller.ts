import { Request, Response } from "express";
import { dynamicFormService } from "./dynamicForm.service";

const listForms = async (_req: Request, res: Response) => {
  try {
    const data = await dynamicFormService.listFormsFromDB();
    res.status(200).json({
      success: true,
      message: "Forms retrieved successfully",
      data,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Failed to retrieve forms",
    });
  }
};

const createForm = async (req: Request, res: Response) => {
  try {
    const authUser = (
      req as Request & { user?: { email?: string; _id?: string } }
    ).user;
    const data = await dynamicFormService.createFormInDB({
      ...req.body,
      createdBy: authUser?.email || authUser?._id || "",
    });
    res.status(201).json({
      success: true,
      message: "Form created successfully",
      data,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    res.status(err.statusCode || 400).json({
      success: false,
      message: err.message || "Failed to create form",
    });
  }
};

const updateForm = async (req: Request, res: Response) => {
  try {
    const data = await dynamicFormService.updateFormInDB(
      req.params.id as string,
      req.body
    );
    res.status(200).json({
      success: true,
      message: "Form updated successfully",
      data,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    res.status(err.statusCode || 400).json({
      success: false,
      message: err.message || "Failed to update form",
    });
  }
};

const deleteForm = async (req: Request, res: Response) => {
  try {
    const data = await dynamicFormService.deleteFormFromDB(
      req.params.id as string
    );
    res.status(200).json({
      success: true,
      message: "Form deleted successfully",
      data,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    res.status(err.statusCode || 400).json({
      success: false,
      message: err.message || "Failed to delete form",
    });
  }
};

const getPublicForm = async (req: Request, res: Response) => {
  try {
    const data = await dynamicFormService.getPublicFormBySlugFromDB(
      req.params.slug as string
    );
    res.status(200).json({
      success: true,
      message: "Form retrieved successfully",
      data,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    res.status(err.statusCode || 404).json({
      success: false,
      message: err.message || "Form not found",
    });
  }
};

const submitPublicForm = async (req: Request, res: Response) => {
  try {
    const data = await dynamicFormService.submitPublicFormToDB(
      req.params.slug as string,
      req.body
    );
    res.status(201).json({
      success: true,
      message: "Form submitted successfully",
      data,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    res.status(err.statusCode || 400).json({
      success: false,
      message: err.message || "Failed to submit form",
    });
  }
};

const getSubmissions = async (req: Request, res: Response) => {
  try {
    const result = await dynamicFormService.getFormSubmissionsFromDB(
      req.params.id as string,
      req.query
    );
    res.status(200).json({
      success: true,
      message: "Submissions retrieved successfully",
      form: result.form,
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
      message: err.message || "Failed to retrieve submissions",
    });
  }
};

const updateSubmissionStatus = async (req: Request, res: Response) => {
  try {
    const data = await dynamicFormService.updateSubmissionStatusInDB(
      req.params.id as string,
      req.params.subId as string,
      req.body.paymentStatus
    );
    res.status(200).json({
      success: true,
      message: "Submission status updated successfully",
      data,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    res.status(err.statusCode || 400).json({
      success: false,
      message: err.message || "Failed to update submission status",
    });
  }
};

const deleteSubmission = async (req: Request, res: Response) => {
  try {
    const data = await dynamicFormService.deleteSubmissionFromDB(
      req.params.id as string,
      req.params.subId as string
    );
    res.status(200).json({
      success: true,
      message: "Submission deleted successfully",
      data,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    res.status(err.statusCode || 400).json({
      success: false,
      message: err.message || "Failed to delete submission",
    });
  }
};

const sendEmails = async (req: Request, res: Response) => {
  try {
    const authUser = (
      req as Request & { user?: { email?: string; _id?: string } }
    ).user;
    const data = await dynamicFormService.sendDynamicFormEmails(
      req.params.id as string,
      {
        ...req.body,
        sentBy: authUser?.email || authUser?._id,
      }
    );
    res.status(200).json({
      success: true,
      message: `Emails processed: ${data.sentCount} sent, ${data.skippedCount} skipped, ${data.failedCount} failed.`,
      data,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Failed to send form emails",
    });
  }
};

export const dynamicFormController = {
  listForms,
  createForm,
  updateForm,
  deleteForm,
  getPublicForm,
  submitPublicForm,
  getSubmissions,
  updateSubmissionStatus,
  deleteSubmission,
  sendEmails,
};
