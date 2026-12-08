import { Suspense } from "react";
import { viewerHasAllCourses } from "@/server/access";

/**
 * The "preview" mark on a lesson, shown only to visitors who can't watch every
 * lesson yet: a member or an all-access account already can.
 * Nothing shows while the session is read, so members never see it flash.
 */
export function PreviewBadge({ label, className }: { label: string; className: string }) {
  return (
    <Suspense fallback={null}>
      <Badge label={label} className={className} />
    </Suspense>
  );
}

async function Badge({ label, className }: { label: string; className: string }) {
  if (await viewerHasAllCourses()) return null;
  return <span className={className}>{label}</span>;
}
