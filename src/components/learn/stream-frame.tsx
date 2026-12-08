"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * The provider's player in an <iframe>. With Cache Components, Next.js keeps the
 * previous lesson mounted but hidden after a navigation, and a hidden iframe goes
 * on playing its sound. So the player is unloaded when the lesson is hidden and
 * loaded again if the learner comes back to it.
 */
export function StreamFrame({ src, title }: { src: string; title: string }) {
  const ref = useRef<HTMLIFrameElement>(null);

  useLayoutEffect(() => {
    const frame = ref.current;
    if (!frame) return;
    if (frame.src !== src) frame.src = src;
    return () => {
      frame.src = "about:blank";
    };
  }, [src]);

  return (
    <iframe
      ref={ref}
      src={src}
      title={title}
      className="absolute inset-0 h-full w-full border-0"
      allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
    />
  );
}
