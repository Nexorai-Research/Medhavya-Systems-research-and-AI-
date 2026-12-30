import Link from "next/link";
import type { CSSProperties } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { InViewVideo } from "@/components/visuals/InViewVideo";
import type { Product } from "@/content/types";
import { cn } from "@/lib/cn";
import { heroVideos } from "@/lib/hero-videos";

const accents = ["#22c55e", "#3b82f6", "#0ea5e9", "#8b5cf6", "#d97706", "#6366f1", "#db2777", "#0d9488", "#ea580c"];

/** One large row per product: copy on one side, its clip on the other, alternating down the page. */
export function HomeProducts({ products, categoryNames }: { products: Product[]; categoryNames: Record<string, string> }) {
  return (
    <section id="products" aria-label="Products" className="scroll-mt-[72px] bg-canvas">
      {products.map((p, i) => {
        const video = heroVideos[p.slug];
        const flipped = i % 2 === 1;
        return (
          <article key={p.slug} data-demo-product={p.slug} style={{ "--accent": accents[i % accents.length] } as CSSProperties} className="border-b border-line">
            <div className={cn("mx-auto grid max-w-[1440px] items-center gap-6 px-4 py-10 sm:px-6 lg:min-h-[calc(100svh-72px)] lg:gap-[5vw] lg:px-[5vw] lg:py-12", flipped ? "lg:grid-cols-[1.25fr_0.75fr]" : "lg:grid-cols-[0.75fr_1.25fr]")}>
              <div data-reveal className={cn("order-2", flipped ? "lg:order-2" : "lg:order-1")}>
                <p className="border-l-4 border-(--accent) pl-3 text-xs font-bold tracking-[0.16em] text-midnight uppercase">
                  {categoryNames[p.categorySlug]} · {p.lifecycle}
                </p>
                <h2 className="mt-4 text-4xl font-semibold tracking-tight text-balance text-midnight sm:text-5xl xl:text-6xl">
                  <Link href={`/products/${p.slug}`} className="hover:text-primary">
                    {p.name}
                  </Link>
                </h2>
                <p className="mt-4 max-w-md text-lg leading-relaxed text-muted">{p.summary}</p>
                <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                  <ButtonLink href={`/products/${p.slug}`} arrow>
                    See features
                  </ButtonLink>
                  <ButtonLink href={`/request-demo?product=${p.slug}`} variant="secondary">
                    Request a demo
                  </ButtonLink>
                </div>
              </div>
              {video && (
                <Link href={`/products/${p.slug}`} aria-hidden tabIndex={-1} className={cn("order-1 block aspect-video w-full overflow-hidden rounded-[28px] bg-midnight shadow-[0_40px_80px_-40px_var(--accent)]", flipped ? "lg:order-1" : "lg:order-2")}>
                  <InViewVideo src={video.hd} className="size-full object-cover" />
                </Link>
              )}
            </div>
          </article>
        );
      })}
    </section>
  );
}
