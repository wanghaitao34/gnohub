"use client";

import type HlsVideoElement from "hls-video-element";
import HlsVideo from "hls-video-element/react";
import type { MediaControlBar as MediaControlBarElement, MediaController as MediaControllerElement } from "media-chrome";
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
import { useEffect, useLayoutEffect, useRef } from "react";

/**
 * Our own player around the provider's HLS stream, so its controls look and
 * behave like the rest of the site (a pointer over the progress bar, our
 * colours, the interface language).
 *
 * Captions sit low while the controls are hidden and move up above the
 * progress bar whenever the controls show, also in full screen.
 *
 * With Cache Components, Next.js keeps the previous lesson mounted but hidden
 * after a navigation, so the video is paused whenever its lesson is hidden.
 */
export default function LessonPlayerClient({ src, title }: { src: string; title: string }) {
  const locale = useLocale();
  const video = useRef<HlsVideoElement>(null);
  const controller = useRef<MediaControllerElement>(null);
  const bar = useRef<MediaControlBarElement>(null);

  useLayoutEffect(() => {
    const media = video.current;
    return () => media?.pause();
  }, []);

  useEffect(() => {
    const root = controller.current;
    const media = video.current;
    if (!root || !media) return;
    const tracks = media.textTracks;

    const place = () => {
      const controlsShown = !root.hasAttribute("userinactive") || root.hasAttribute("mediapaused");
      // Browsers size a caption line at about 5% of the video's height.
      const lineHeight = Math.max(root.clientHeight * 0.05, 1);
      const lift = controlsShown ? Math.ceil((bar.current?.offsetHeight ?? 0) / lineHeight) + 1 : 0;
      for (const track of Array.from(tracks)) {
        for (const cue of Array.from(track.cues ?? [])) {
          if (!(cue instanceof VTTCue)) continue;
          cue.snapToLines = true;
          cue.line = lift ? -(lift + 1) : "auto";
        }
      }
    };

    const watched = new Set<TextTrack>();
    const watch = () => {
      for (const track of Array.from(tracks)) {
        if (watched.has(track)) continue;
        watched.add(track);
        track.addEventListener("cuechange", place);
      }
      place();
    };

    const observer = new MutationObserver(place);
    observer.observe(root, { attributes: true, attributeFilter: ["userinactive", "mediapaused"] });
    tracks.addEventListener("addtrack", watch);
    window.addEventListener("resize", place);
    watch();
    return () => {
      observer.disconnect();
      tracks.removeEventListener("addtrack", watch);
      window.removeEventListener("resize", place);
      for (const track of watched) track.removeEventListener("cuechange", place);
    };
  }, [src]);

  return (
    <MediaController
      ref={controller}
      lang={locale}
      defaultSubtitles
      className="absolute inset-0 h-full w-full"
      style={{ "--media-cursor": "pointer", "--media-accent-color": "#3D5AFE" } as React.CSSProperties}
    >
      <HlsVideo ref={video} slot="media" src={src} crossOrigin="" playsInline aria-label={title} className="h-full w-full" />
      <MediaLoadingIndicator slot="centered-chrome" noAutohide />
      <MediaControlBar ref={bar}>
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
