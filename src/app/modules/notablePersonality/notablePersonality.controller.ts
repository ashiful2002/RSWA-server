import { Request, Response } from "express";
import { notablePersonalityService } from "./notablePersonality.service";

const getAll = async (req: Request, res: Response) => {
  try {
    const result = await notablePersonalityService.getAllFromDB(req.query);
    res.status(200).json({
      success: true,
      message: "Notable personalities retrieved successfully",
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
      message: err.message || "Failed to retrieve notable personalities",
    });
  }
};

const getHomeFeatured = async (_req: Request, res: Response) => {
  try {
    const data = await notablePersonalityService.getHomeFeaturedFromDB();
    res.status(200).json({
      success: true,
      message: "Featured notable personalities retrieved successfully",
      data,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Failed to retrieve featured personalities",
    });
  }
};

const getCategories = async (_req: Request, res: Response) => {
  try {
    const data = await notablePersonalityService.getCategoriesFromDB();
    res.status(200).json({
      success: true,
      message: "Categories retrieved successfully",
      data,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Failed to retrieve categories",
    });
  }
};

const getSingle = async (req: Request, res: Response) => {
  try {
    const { idOrSlug } = req.params;
    const data = await notablePersonalityService.getSingleFromDB(
      idOrSlug as string
    );
    res.status(200).json({
      success: true,
      message: "Notable personality retrieved successfully",
      data,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || "Failed to retrieve notable personality",
    });
  }
};

const create = async (req: Request, res: Response) => {
  try {
    const authUser = (
      req as Request & { user?: { email?: string; _id?: string } }
    ).user;
    const data = await notablePersonalityService.createInDB({
      ...req.body,
      createdBy: authUser?.email || authUser?._id || "",
    });
    res.status(201).json({
      success: true,
      message: "Notable personality created successfully",
      data,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    res.status(err.statusCode || 400).json({
      success: false,
      message: err.message || "Failed to create notable personality",
    });
  }
};

const update = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const data = await notablePersonalityService.updateInDB(
      id as string,
      req.body
    );
    res.status(200).json({
      success: true,
      message: "Notable personality updated successfully",
      data,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    res.status(err.statusCode || 400).json({
      success: false,
      message: err.message || "Failed to update notable personality",
    });
  }
};

const remove = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const data = await notablePersonalityService.deleteFromDB(id as string);
    res.status(200).json({
      success: true,
      message: "Notable personality deleted successfully",
      data,
    });
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    res.status(err.statusCode || 400).json({
      success: false,
      message: err.message || "Failed to delete notable personality",
    });
  }
};

export const notablePersonalityController = {
  getAll,
  getHomeFeatured,
  getCategories,
  getSingle,
  create,
  update,
  remove,
};
