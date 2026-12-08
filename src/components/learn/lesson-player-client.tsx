"use client";

import type HlsVideoElement from "hls-video-element";
import HlsVideo from "hls-video-element/react";
import type { MediaControlBar as MediaControlBarElement, MediaController as MediaControllerElement } from "media-chrome";
import "media-chrome/lang/zh-CN";
import {
  MediaCaptionsButton,
  MediaControlBar,
  MediaController,
  MediaDurationDisplay,
  MediaFullscreenButton,
  MediaLoadingIndicator,
  MediaMuteButton,
  MediaPipButton,
  MediaPlayButton,
  MediaPlaybackRateButton,
  MediaTimeDisplay,
  MediaTimeRange,
} from "media-chrome/react";
import { useLocale } from "next-intl";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

/** Hides the browser's own caption rendering: we draw captions ourselves so they can move. */
const HIDE_NATIVE_CUES = "video::cue { color: transparent; background: transparent; text-shadow: none; }";
/** Where a learner dragged the captions to, as a share of the player's height above the default. */
const CAPTION_OFFSET_KEY = "gh-caption-offset";
/** Gap between the captions and the controls or the bottom edge. */
const CAPTION_GAP_PX = 14;
const CAPTION_REST = 0.07;

function readOffset() {
  try {
    const value = Number(localStorage.getItem(CAPTION_OFFSET_KEY));
    return Number.isFinite(value) ? Math.min(Math.max(value, 0), 0.7) : 0;
  } catch {
    return 0;
  }
}

/**
 * Our own player around the provider's HLS stream: a floating frosted-glass
 * control bar, a pointer cursor on every control, and captions drawn by us so
 * they sit near the bottom while the controls are hidden and glide up to just
 * above the bar when it shows, in every browser and in full screen. Learners
 * can drag the captions up or down; the position is remembered.
 *
 * With Cache Components, Next.js keeps the previous lesson mounted but hidden
 * after a navigation, so the video is paused whenever its lesson is hidden.
 */
export default function LessonPlayerClient({ src, title }: { src: string; title: string }) {
  const locale = useLocale();
  const video = useRef<HlsVideoElement>(null);
  const controller = useRef<MediaControllerElement>(null);
  const bar = useRef<MediaControlBarElement>(null);
  const [controlsShown, setControlsShown] = useState(true);
  const [caption, setCaption] = useState<string[]>([]);
  const [layout, setLayout] = useState({ height: 0, bar: 0 });
  // Rendered on the client only, so the saved position can be read right away.
  const [offset, setOffset] = useState(readOffset);
  const drag = useRef<{ startY: number; startOffset: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  // The player's and the control bar's heights decide where the captions rest.
  useEffect(() => {
    const root = controller.current;
    if (!root) return;
    const measure = () => {
      const rootBox = root.getBoundingClientRect();
      const barBox = bar.current?.getBoundingClientRect();
      setLayout({ height: rootBox.height, bar: barBox ? rootBox.bottom - barBox.top : 0 });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    measure();
    return () => observer.disconnect();
  }, []);

  const onPointerDown = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { startY: event.clientY, startOffset: offset };
      setDragging(true);
    },
    [offset],
  );
  const onPointerMove = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      if (!drag.current || !layout.height) return;
      const moved = (drag.current.startY - event.clientY) / layout.height;
      setOffset(Math.min(Math.max(drag.current.startOffset + moved, 0), 0.7));
    },
    [layout.height],
  );
  const onPointerUp = useCallback(() => {
    if (!drag.current) return;
    drag.current = null;
    setDragging(false);
    try {
      localStorage.setItem(CAPTION_OFFSET_KEY, String(offset));
    } catch {}
  }, [offset]);

  // Rests a little above the bottom, or just above the controls while they show; a drag adds to that.
  const restPx = controlsShown && layout.bar ? layout.bar + CAPTION_GAP_PX : layout.height * CAPTION_REST;
  const captionBottom = Math.max(restPx, layout.height * offset + layout.height * CAPTION_REST);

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

      <MediaLoadingIndicator slot="centered-chrome" noAutohide />
      <MediaPlayButton slot="centered-chrome" className="gh-player-big-play" />

      <div
        {...{ noautohide: "" }}
        aria-hidden="true"
        className="gh-player-captions"
        style={{ bottom: `${captionBottom}px` }}
        data-dragging={dragging ? "" : undefined}
      >
        {caption.length ? (
          <p onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
            {caption.map((line, i) => (
              <span key={i}>{line}</span>
            ))}
          </p>
        ) : null}
      </div>

      <MediaControlBar ref={bar} className="gh-player-bar">
        <MediaPlayButton />
        <MediaMuteButton />
        <MediaTimeDisplay className="gh-player-time" />
        <MediaTimeRange className="gh-player-progress" />
        <MediaDurationDisplay className="gh-player-time" />
        <MediaCaptionsButton />
        <MediaPlaybackRateButton rates={[0.75, 1, 1.25, 1.5, 2]} />
        <MediaPipButton />
        <MediaFullscreenButton />
      </MediaControlBar>
    </MediaController>
  );
}
