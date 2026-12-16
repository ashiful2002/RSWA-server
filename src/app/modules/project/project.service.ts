import mongoose from "mongoose";
import Project from "./project.model";
import { IProject, IProjectQueryParams } from "./project.interface";

const slugify = (text: string): string => {
  return text
    .toString()
    .normalize("NFC")
    .toLowerCase()
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{M}\p{N}-]+/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
};

const generateUniqueSlug = async (
  title: string,
  excludeId?: string
): Promise<string> => {
  const baseSlug = slugify(title) || "project";
  let slug = baseSlug;
  let count = 0;

  while (true) {
    const existing = await Project.findOne({
      slug,
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    });

    if (!existing) {
      return slug;
    }

    count += 1;
    slug = `${baseSlug}-${count}`;
  }
};

const createProjectInDB = async (payload: IProject, userRole?: string) => {
  if (userRole !== "super_admin") {
    delete payload.isFeatured;
  }
  if (!payload.slug || payload.slug.trim() === "") {
    payload.slug = await generateUniqueSlug(payload.title);
  } else {
    payload.slug = slugify(payload.slug);
    const existing = await Project.findOne({ slug: payload.slug });
    if (existing) {
      payload.slug = await generateUniqueSlug(payload.slug);
    }
  }

  const result = await Project.create(payload);
  return result;
};

const getAllProjectsFromDB = async (queryParams: IProjectQueryParams) => {
  const {
    search = "",
    category = "",
    status = "",
    featured = "",
    sortField = "endDate",
    sortOrder = "desc",
    page = 1,
    limit = 9,
  } = queryParams;

  const pageNumber = Number(page);
  const limitNumber = Number(limit);

  const andConditions: Record<string, unknown>[] = [];

  if (search.trim()) {
    const searchRegex = { $regex: search.trim(), $options: "i" };
    andConditions.push({
      $or: [
        { title: searchRegex },
        { slug: searchRegex },
        { summary: searchRegex },
        { description: searchRegex },
        { "impactMetrics.location": searchRegex },
      ],
    });
  }

  if (category.trim()) {
    andConditions.push({ category: category.trim() });
  }

  if (status.trim()) {
    andConditions.push({ status: status.trim() });
  }

  if (featured === "true") {
    andConditions.push({ isFeatured: true });
  } else if (featured === "false") {
    andConditions.push({ isFeatured: false });
  }

  const query = andConditions.length > 0 ? { $and: andConditions } : {};

  const total = await Project.countDocuments(query);

  const sortDirection = sortOrder === "asc" ? 1 : -1;
  const sortOptions: Record<string, 1 | -1> = {
    [sortField]: sortDirection,
  };
  if (sortField === "endDate") {
    sortOptions["startDate"] = sortDirection;
    sortOptions["createdAt"] = sortDirection;
  } else if (sortField !== "createdAt") {
    sortOptions["createdAt"] = sortDirection;
  }
  if (sortField !== "_id") {
    sortOptions["_id"] = sortDirection;
  }

  const projects = await Project.find(query)
    .sort(sortOptions)
    .skip((pageNumber - 1) * limitNumber)
    .limit(limitNumber);

  return {
    total,
    page: pageNumber,
    limit: limitNumber,
    totalPages: Math.ceil(total / limitNumber),
    data: projects,
  };
};

const getSingleProjectFromDB = async (idOrSlug: string) => {
  const isObjectId = mongoose.isValidObjectId(idOrSlug);
  const query = isObjectId
    ? {
        $or: [
          { _id: idOrSlug },
          { slug: idOrSlug },
          { previousSlugs: idOrSlug },
        ],
      }
    : { $or: [{ slug: idOrSlug }, { previousSlugs: idOrSlug }] };

  const project = await Project.findOne(query);
  if (!project) {
    const error = new Error("Project not found") as Error & {
      statusCode?: number;
    };
    error.statusCode = 404;
    throw error;
  }

  return project;
};

const updateProjectInDB = async (
  id: string,
  payload: Partial<IProject>,
  userRole?: string
) => {
  if (payload.isFeatured !== undefined && userRole !== "super_admin") {
    const error = new Error(
      "Only super admin can feature or unfeature projects"
    ) as Error & { statusCode?: number };
    error.statusCode = 403;
    throw error;
  }
  const isObjectId = mongoose.isValidObjectId(id);
  const filter = isObjectId
    ? { $or: [{ _id: id }, { slug: id }, { previousSlugs: id }] }
    : { $or: [{ slug: id }, { previousSlugs: id }] };

  const existingProject = await Project.findOne(filter);
  if (!existingProject) {
    const error = new Error("Project not found") as Error & {
      statusCode?: number;
    };
    error.statusCode = 404;
    throw error;
  }

  const projectId = String(existingProject._id);

  if (payload.title && !payload.slug) {
    payload.slug = await generateUniqueSlug(payload.title, projectId);
  } else if (payload.slug) {
    payload.slug = slugify(payload.slug) || "project";
    const existing = await Project.findOne({
      slug: payload.slug,
      _id: { $ne: existingProject._id },
    });
    if (existing) {
      payload.slug = await generateUniqueSlug(payload.slug, projectId);
    }
  }

  const updateQuery: Record<string, unknown> = { $set: payload };
  if (
    payload.slug &&
    existingProject.slug &&
    payload.slug !== existingProject.slug
  ) {
    updateQuery.$addToSet = { previousSlugs: existingProject.slug };
  }

  const result = await Project.findByIdAndUpdate(
    existingProject._id,
    updateQuery,
    { returnDocument: "after", runValidators: true }
  );

  if (!result) {
    const error = new Error("Project not found") as Error & {
      statusCode?: number;
    };
    error.statusCode = 404;
    throw error;
  }

  return result;
};

const deleteProjectFromDB = async (idOrSlug: string) => {
  const isObjectId = mongoose.isValidObjectId(idOrSlug);
  const filter = isObjectId
    ? { $or: [{ _id: idOrSlug }, { slug: idOrSlug }] }
    : { slug: idOrSlug };

  const result = await Project.findOneAndDelete(filter);
  if (!result) {
    const error = new Error("Project not found") as Error & {
      statusCode?: number;
    };
    error.statusCode = 404;
    throw error;
  }

  return result;
};

export const projectService = {
  createProjectInDB,
  getAllProjectsFromDB,
  getSingleProjectFromDB,
  updateProjectInDB,
  deleteProjectFromDB,
};
