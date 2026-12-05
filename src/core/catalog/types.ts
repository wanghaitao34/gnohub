import type { Currency } from "@/config/regions/types";

export type CourseCategory = "ai" | "programming" | "design-product" | "growth";
export type CourseLevel = "beginner" | "intermediate" | "advanced";
export const courseCategories: readonly CourseCategory[] = ["ai", "programming", "design-product", "growth"];

export interface Price {
  amountMinor: number;
  compareAtMinor: number | null;
  currency: Currency;
}

export interface CourseSummary {
  id: string;
  slug: string;
  category: CourseCategory;
  level: CourseLevel;
  courseLanguage: string;
  instructorName: string;
  featured: boolean;
  title: string;
  subtitle: string;
  lessonCount: number;
  durationSeconds: number;
  /** The active price in the requested market. Courses without one are not listed. */
  price: Price;
}

export interface LessonOutline {
  id: string;
  title: string;
  durationSeconds: number;
  isPreview: boolean;
}

export interface ChapterOutline {
  id: string;
  title: string;
  lessons: LessonOutline[];
}

export interface CourseDetail extends CourseSummary {
  description: string;
  instructorTitle: string;
  outcomes: string[];
  chapters: ChapterOutline[];
}

export interface CatalogQuery {
  /** Interface locale used to pick translations. */
  locale: string;
  /** Market whose prices apply; also decides which courses are listed. */
  market: string;
  search?: string;
  category?: CourseCategory;
  featuredOnly?: boolean;
  limit?: number;
}
