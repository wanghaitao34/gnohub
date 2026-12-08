"use client";

import type HlsVideoElement from "hls-video-element";
import HlsVideo from "hls-video-element/react";
import type { MediaController as MediaControllerElement } from "media-chrome";
import "media-chrome/lang/zh-CN";
import {
  MediaCaptionsButton,
  MediaControlBar,
  MediaController,
  MediaFullscreenButton,
  MediaLoadingIndicator,
  MediaMuteButton,
  MediaPipButton,
  MediaPlayButton,
  MediaPlaybackRateButton,
  MediaTimeDisplay,
  MediaTimeRange,
  MediaVolumeRange,
} from "media-chrome/react";
import { useLocale } from "next-intl";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

/** Hides the browser's own caption rendering: we draw captions ourselves so they can move. */
const HIDE_NATIVE_CUES = "video::cue { color: transparent; background: transparent; text-shadow: none; }";

/**
 * Our own player around the provider's HLS stream: floating controls over a soft
 * gradient, a thin progress bar that grows on hover, a pointer cursor on every
 * control, and captions drawn by us so they sit low while the controls are
 * hidden and glide up above them when the controls show, in every browser and
 * in full screen.
 *
 * With Cache Components, Next.js keeps the previous lesson mounted but hidden
 * after a navigation, so the video is paused whenever its lesson is hidden.
 */
export default function LessonPlayerClient({ src, title }: { src: string; title: string }) {
  const locale = useLocale();
  const video = useRef<HlsVideoElement>(null);
  const controller = useRef<MediaControllerElement>(null);
  const [controlsShown, setControlsShown] = useState(true);
  const [caption, setCaption] = useState<string[]>([]);

  useLayoutEffect(() => {
    const media = video.current;
    return () => media?.pause();
  }, []);

  // Controls are shown while the viewer is active or the video is paused.
  useEffect(() => {
    const root = controller.current;
    if (!root) return;
    const update = () => setControlsShown(!root.hasAttribute("userinactive") || root.hasAttribute("mediapaused"));
    const observer = new MutationObserver(update);
    observer.observe(root, { attributes: true, attributeFilter: ["userinactive", "mediapaused"] });
    update();
    return () => observer.disconnect();
  }, []);

  // Mirrors the cues of the caption track that is turned on into our own caption layer.
  useEffect(() => {
    const media = video.current;
    if (!media) return;
    const tracks = media.textTracks;
    const native = media.nativeEl as HTMLVideoElement | undefined;
    const style = document.createElement("style");
    style.textContent = HIDE_NATIVE_CUES;
    media.shadowRoot?.append(style);

    const render = () => {
      const showing = Array.from(tracks).find((t) => t.mode === "showing");
      const lines = Array.from(showing?.activeCues ?? []).flatMap((cue) =>
        (cue as VTTCue).text.replace(/<[^>]+>/g, "").split("\n"),
      );
      setCaption(lines.filter(Boolean));
    };
    const watched = new Set<TextTrack>();
    const watch = () => {
      for (const track of Array.from(tracks)) {
        if (watched.has(track)) continue;
        watched.add(track);
        track.addEventListener("cuechange", render);
      }
      render();
    };
    // iPhone plays full screen in the system player: let it draw the captions there.
    const nativeFullscreenOn = () => style.remove();
    const nativeFullscreenOff = () => media.shadowRoot?.append(style);

    tracks.addEventListener("addtrack", watch);
    tracks.addEventListener("change", render);
    native?.addEventListener("webkitbeginfullscreen", nativeFullscreenOn);
    native?.addEventListener("webkitendfullscreen", nativeFullscreenOff);
    watch();
    return () => {
      tracks.removeEventListener("addtrack", watch);
      tracks.removeEventListener("change", render);
      native?.removeEventListener("webkitbeginfullscreen", nativeFullscreenOn);
      native?.removeEventListener("webkitendfullscreen", nativeFullscreenOff);
      for (const track of watched) track.removeEventListener("cuechange", render);
      style.remove();
    };
  }, [src]);

  return (
    <MediaController
      ref={controller}
      lang={locale}
      defaultSubtitles
      className="gh-player absolute inset-0 h-full w-full"
    >
      <HlsVideo ref={video} slot="media" src={src} crossOrigin="" playsInline aria-label={title} className="h-full w-full" />

      {/* Fades in with the controls so white icons read on any frame. */}
      <div aria-hidden="true" className="gh-player-scrim" />

      <MediaLoadingIndicator slot="centered-chrome" noAutohide />
      <MediaPlayButton slot="centered-chrome" className="gh-player-big-play" />

      <div {...{ noautohide: "" }} aria-hidden="true" className="gh-player-captions" data-raised={controlsShown ? "" : undefined}>
        {caption.length ? (
          <p>
            {caption.map((line, i) => (
              <span key={i}>{line}</span>
            ))}
          </p>
        ) : null}
      </div>

      <MediaTimeRange className="gh-player-progress" />
      <MediaControlBar className="gh-player-bar">
        <MediaPlayButton />
        <MediaMuteButton />
        <MediaVolumeRange className="gh-player-volume" />
        <MediaTimeDisplay showDuration className="gh-player-time" />
        <span className="flex-1" />
        <MediaPlaybackRateButton rates={[0.75, 1, 1.25, 1.5, 2]} />
        <MediaCaptionsButton />
        <MediaPipButton />
        <MediaFullscreenButton />
      </MediaControlBar>
    </MediaController>
  );
}
