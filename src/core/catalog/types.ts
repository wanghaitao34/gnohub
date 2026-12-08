export type CourseCategory = "ai" | "programming" | "design-product" | "growth";
export type CourseLevel = "beginner" | "intermediate" | "advanced";
export const courseCategories: readonly CourseCategory[] = ["ai", "programming", "design-product", "growth"];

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
  search?: string;
  category?: CourseCategory;
  featuredOnly?: boolean;
  limit?: number;
}
