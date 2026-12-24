"use client";

import { useEffect, useRef, type CSSProperties } from "react";

const FADE_MS = 500;
const FADE_OUT_LEAD = 0.55;

/**
 * Looping background video with a requestAnimationFrame crossfade.
 * The native loop attribute is off: the loop is driven by `ended`, so the
 * clip fades out before the end and fades back in on restart.
 */
export function FadingVideo({ src, className, style }: { src: string; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;

    let raf = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let fadingOut = false;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const fadeTo = (target: number, duration: number) => {
      cancelAnimationFrame(raf);
      const from = parseFloat(video.style.opacity || "0");
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min((now - start) / duration, 1);
        video.style.opacity = String(from + (target - from) * t);
        if (t < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };

    const onLoaded = () => {
      video.style.opacity = "0";
      if (reduced) {
        video.style.opacity = "1";
        return;
      }
      void video.play().catch(() => undefined);
      fadeTo(1, FADE_MS);
    };

    const onTime = () => {
      if (reduced || fadingOut) return;
      const left = video.duration - video.currentTime;
      if (left <= FADE_OUT_LEAD && left > 0) {
        fadingOut = true;
        fadeTo(0, FADE_MS);
      }
    };

    const onEnded = () => {
      video.style.opacity = "0";
      timer = setTimeout(() => {
        video.currentTime = 0;
        void video.play().catch(() => undefined);
        fadingOut = false;
        fadeTo(1, FADE_MS);
      }, 100);
    };

    video.addEventListener("loadeddata", onLoaded);
    video.addEventListener("timeupdate", onTime);
    video.addEventListener("ended", onEnded);
    if (video.readyState >= 2) onLoaded();

    return () => {
      cancelAnimationFrame(raf);
      if (timer) clearTimeout(timer);
      video.removeEventListener("loadeddata", onLoaded);
      video.removeEventListener("timeupdate", onTime);
      video.removeEventListener("ended", onEnded);
    };
  }, [src]);

  return (
    <video
      ref={ref}
      className={className}
      style={{ ...style, opacity: 0 }}
      src={src}
      autoPlay
      muted
      playsInline
      preload="auto"
      aria-hidden="true"
      tabIndex={-1}
    />
  );
}
