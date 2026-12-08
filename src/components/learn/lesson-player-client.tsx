"use client";

import type HlsVideoElement from "hls-video-element";
import HlsVideo from "hls-video-element/react";
import "media-chrome/lang/zh-CN";
import {
  MediaCaptionsButton,
  MediaControlBar,
  MediaController,
  MediaFullscreenButton,
  MediaLoadingIndicator,
  MediaMuteButton,
  MediaPlayButton,
  MediaPlaybackRateButton,
  MediaTimeDisplay,
  MediaTimeRange,
  MediaVolumeRange,
} from "media-chrome/react";
import { useLocale } from "next-intl";
import { useLayoutEffect, useRef } from "react";

/**
 * Our own player around the provider's HLS stream, so its controls look and
 * behave like the rest of the site (a pointer over the progress bar, our
 * colours, the interface language).
 *
 * With Cache Components, Next.js keeps the previous lesson mounted but hidden
 * after a navigation, so the video is paused whenever its lesson is hidden.
 */
export default function LessonPlayerClient({ src, title }: { src: string; title: string }) {
  const locale = useLocale();
  const video = useRef<HlsVideoElement>(null);

  useLayoutEffect(() => {
    const media = video.current;
    return () => media?.pause();
  }, []);

  return (
    <MediaController
      lang={locale}
      defaultSubtitles
      className="absolute inset-0 h-full w-full"
      style={{ "--media-cursor": "pointer", "--media-accent-color": "#3D5AFE" } as React.CSSProperties}
    >
      <HlsVideo ref={video} slot="media" src={src} crossOrigin="" playsInline aria-label={title} className="h-full w-full" />
      <MediaLoadingIndicator slot="centered-chrome" noAutohide />
      <MediaControlBar>
        <MediaPlayButton />
        <MediaMuteButton />
        <MediaVolumeRange />
        <MediaTimeRange />
        <MediaTimeDisplay showDuration />
        <MediaCaptionsButton />
        <MediaPlaybackRateButton />
        <MediaFullscreenButton />
      </MediaControlBar>
    </MediaController>
  );
}
