import { Types } from "mongoose";
import { INotablePersonality } from "./notablePersonality.interface";
import { NotablePersonalityModel } from "./notablePersonality.model";

const buildTitleSlug = (title: string, fallbackName = ""): string => {
  const base = String(title || fallbackName)
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  return base || `personality-${Date.now()}`;
};

const ensureUniqueSlug = async (
  title: string,
  fallbackName = "",
  excludeId?: string
): Promise<string> => {
  const baseSlug = buildTitleSlug(title, fallbackName);
  let candidate = baseSlug;
  let counter = 1;

  // eslint-disable-next-line no-constant-condition
  while (true) {
    const existing = await NotablePersonalityModel.findOne({
      slug: candidate,
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    })
      .select("_id")
      .lean();

    if (!existing) return candidate;
    counter += 1;
    candidate = `${baseSlug}-${counter}`;
  }
};

const getAllFromDB = async (query: Record<string, unknown>) => {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 9));
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};

  if (query.category && query.category !== "all") {
    filter.category = String(query.category);
  }

  if (query.featured === "true") {
    filter.isFeatured = true;
  } else if (query.featured === "false") {
    filter.isFeatured = false;
  }

  const search = typeof query.search === "string" ? query.search.trim() : "";
  if (search) {
    const regex = new RegExp(search, "i");
    filter.$or = [
      { name: regex },
      { title: regex },
      { birthplace: regex },
      { summary: regex },
      { category: regex },
    ];
  }

  let sortOption: Record<string, 1 | -1> = {
    isFeatured: -1,
    displayOrder: 1,
    createdAt: -1,
  };
  if (query.sort === "oldest") {
    sortOption = { createdAt: 1 };
  } else if (query.sort === "newest") {
    sortOption = { createdAt: -1 };
  }

  const [data, total] = await Promise.all([
    NotablePersonalityModel.find(filter)
      .sort(sortOption)
      .skip(skip)
      .limit(limit)
      .lean(),
    NotablePersonalityModel.countDocuments(filter),
  ]);

  return {
    data,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
};

const getHomeFeaturedFromDB = async () => {
  const featured = await NotablePersonalityModel.find({ isFeatured: true })
    .sort({ displayOrder: 1, createdAt: -1 })
    .limit(3)
    .lean();

  if (featured.length >= 3) {
    return featured;
  }

  const featuredIds = featured.map((item) => item._id);
  const remaining = 3 - featured.length;
  const recentFill = await NotablePersonalityModel.find({
    _id: { $nin: featuredIds },
  })
    .sort({ createdAt: -1 })
    .limit(remaining)
    .lean();

  return [...featured, ...recentFill];
};

const getSingleFromDB = async (idOrSlug: string) => {
  const decoded = decodeURIComponent(String(idOrSlug || "")).trim();
  const query = Types.ObjectId.isValid(decoded)
    ? { _id: decoded }
    : { slug: decoded };

  const doc = await NotablePersonalityModel.findOne(query).lean();
  if (!doc) {
    const err = new Error("Notable personality not found") as Error & {
      statusCode?: number;
    };
    err.statusCode = 404;
    throw err;
  }
  return doc;
};

const createInDB = async (payload: Partial<INotablePersonality>) => {
  const slug = await ensureUniqueSlug(
    payload.title || "",
    payload.name || ""
  );

  const created = await NotablePersonalityModel.create({
    ...payload,
    slug,
  });

  return created;
};

const updateInDB = async (
  id: string,
  payload: Partial<INotablePersonality>
) => {
  const existing = await NotablePersonalityModel.findById(id);
  if (!existing) {
    const err = new Error("Notable personality not found") as Error & {
      statusCode?: number;
    };
    err.statusCode = 404;
    throw err;
  }

  if (payload.title && payload.title.trim() !== existing.title) {
    existing.slug = await ensureUniqueSlug(
      payload.title,
      payload.name || existing.name,
      id
    );
  }

  if (payload.name !== undefined) existing.name = payload.name;
  if (payload.title !== undefined) existing.title = payload.title;
  if (payload.category !== undefined) existing.category = payload.category;
  if (payload.lifespan !== undefined) existing.lifespan = payload.lifespan;
  if (payload.birthplace !== undefined)
    existing.birthplace = payload.birthplace;
  if (payload.image !== undefined) existing.image = payload.image;
  if (payload.summary !== undefined) existing.summary = payload.summary;
  if (payload.fullBio !== undefined) existing.fullBio = payload.fullBio;
  if (payload.contributions !== undefined)
    existing.contributions = payload.contributions;
  if (payload.books !== undefined) existing.books = payload.books;
  if (payload.source !== undefined) existing.source = payload.source;
  if (payload.isFeatured !== undefined)
    existing.isFeatured = Boolean(payload.isFeatured);
  if (payload.displayOrder !== undefined)
    existing.displayOrder = Number(payload.displayOrder) || 0;

  await existing.save();
  return existing;
};

const deleteFromDB = async (id: string) => {
  const deleted = await NotablePersonalityModel.findByIdAndDelete(id);
  if (!deleted) {
    const err = new Error("Notable personality not found") as Error & {
      statusCode?: number;
    };
    err.statusCode = 404;
    throw err;
  }
  return deleted;
};

const getCategoriesFromDB = async (): Promise<string[]> => {
  const raw = await NotablePersonalityModel.distinct("category");
  return raw
    .map((c) => String(c || "").trim())
    .filter(Boolean);
};

export const notablePersonalityService = {
  getAllFromDB,
  getHomeFeaturedFromDB,
  getSingleFromDB,
  getCategoriesFromDB,
  createInDB,
  updateInDB,
  deleteFromDB,
};
