import type { CSSProperties } from "react";

/**
 * A photo from public/images that fills its positioned parent, served at the size the screen needs. The WebP
 * variants are built ahead of time (scripts/optimize-images.mjs), so no image optimiser is needed at the edge;
 * the original JPEG stays as the largest candidate and the fallback.
 */
export function ResponsivePhoto({ src, sizes, eager = false, className = "", style }: { src: string; sizes: string; eager?: boolean; className?: string; style?: CSSProperties }) {
  const base = src.replace(/\.jpg$/, "");
  return (
    // eslint-disable-next-line @next/next/no-img-element -- pre-built variants, see above
    <img
      src={src}
      srcSet={`${base}-750.webp 750w, ${base}-1280.webp 1280w, ${src} 1920w`}
      sizes={sizes}
      alt=""
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : "auto"}
      decoding="async"
      className={`absolute inset-0 size-full object-cover ${className}`}
      style={style}
    />
  );
}
