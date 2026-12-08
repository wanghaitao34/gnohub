"use client";

import dynamic from "next/dynamic";

/** The player needs the browser's media APIs, so it renders on the client only. */
export const LessonPlayer = dynamic(() => import("./lesson-player-client"), { ssr: false });
