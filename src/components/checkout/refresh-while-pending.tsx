"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Re-render the page every two seconds, for up to a minute, until the payment is confirmed. */
export function RefreshWhilePending() {
  const router = useRouter();
  useEffect(() => {
    let tries = 0;
    const id = setInterval(() => {
      if (++tries > 30) clearInterval(id);
      else router.refresh();
    }, 2000);
    return () => clearInterval(id);
  }, [router]);
  return null;
}
