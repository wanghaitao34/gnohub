import type { CourseCategory } from "@/core/catalog/types";

const palette: Record<CourseCategory, { bg: string; ink: string }> = {
  ai: { bg: "#3D5AFE", ink: "#FFFFFF" },
  programming: { bg: "#1A1C20", ink: "#FFFFFF" },
  "design-product": { bg: "#FF6A4D", ink: "#FFFFFF" },
  growth: { bg: "#E9ECF5", ink: "#1A1C20" },
};

/** Stable small integer from a string, so each course keeps the same pattern. */
function hash(input: string) {
  let h = 0;
  for (const ch of input) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

/** Generated cover used until a course has an uploaded image. Decorative. */
export function CourseCover({ slug, category, className = "" }: { slug: string; category: CourseCategory; className?: string }) {
  const { bg, ink } = palette[category];
  const h = hash(slug);
  const variant = h % 3;
  return (
    <svg viewBox="0 0 320 180" aria-hidden="true" className={`block h-auto w-full ${className}`}>
      <rect width="320" height="180" fill={bg} />
      {variant === 0 &&
        [0, 1, 2, 3, 4].map((i) => (
          <circle key={i} cx="236" cy="90" r={90 - i * 17} fill="none" stroke={ink} strokeOpacity={0.12 + i * 0.07} strokeWidth="8" />
        ))}
      {variant === 1 &&
        [0, 1, 2, 3, 4, 5, 6].map((i) => {
          const bar = (((h >>> i) % 5) + 1) * 22;
          return <rect key={i} x={170 + i * 20} y={156 - bar} width="12" height={bar} rx="3" fill={ink} fillOpacity={0.16 + 0.1 * (i % 3)} />;
        })}
      {variant === 2 &&
        Array.from({ length: 35 }, (_, i) => (
          <circle key={i} cx={176 + (i % 7) * 20} cy={30 + Math.floor(i / 7) * 30} r={(i + (h % 4)) % 3 ? 3 : 7} fill={ink} fillOpacity="0.3" />
        ))}
      <path
        transform="translate(24 24) scale(0.62)"
        d="M34.3 0Q32.9 21.7 46.2 35.6Q27.1 36.9 13 53.1Q14.4 31.4 1 17.5Q20.2 16.3 34.3 0Z"
        fill={ink}
      />
    </svg>
  );
}
