"use client";

import { useEffect, useRef } from "react";

type NetworkInfo = { saveData?: boolean; effectiveType?: string };

/**
 * A muted, looping clip that is downloaded and played only while it is near the screen. The first frame
 * (the matching .webp) shows until then, and stays for reduced-motion, Save-Data and 2G visitors.
 */
export function InViewVideo({ src, className }: { src: string; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const conn = (navigator as Navigator & { connection?: NetworkInfo }).connection;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || conn?.saveData || conn?.effectiveType?.endsWith("2g")) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return el.pause();
        if (!el.getAttribute("src")) el.src = src;
        void el.play().catch(() => {});
      },
      { rootMargin: "150px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [src]);

  return <video ref={ref} className={className} poster={src.replace(/\.mp4$/, ".webp")} muted loop playsInline preload="none" tabIndex={-1} />;
}
