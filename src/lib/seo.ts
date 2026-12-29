import type { Metadata } from "next";
import { site } from "@/content/site";

/** Builds consistent page metadata with a canonical path (Module 03 §8). */
export function pageMetadata({ title, description: summary, path }: { title: string; description: string; path: string }): Metadata {
  // Very short summaries make poor search snippets: name the company after them.
  const description = summary.length < 50 ? `${summary} From ${site.name}.` : summary;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: `${title} | ${site.name}`,
      description,
      url: path,
      siteName: site.name,
      type: "website",
      // Setting openGraph replaces the parent's, so the site card is named here. Product pages are left out:
      // they have their own opengraph-image file, which an explicit image would override.
      ...(path.startsWith("/products/") ? {} : { images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: `${site.name}: ${site.tagline}` }] }),
    },
  };
}
