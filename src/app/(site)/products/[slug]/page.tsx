import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition, type CSSProperties } from "react";
import { Cloud, LifeBuoy, Plug, Users } from "lucide-react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { CtaBand } from "@/components/CtaBand";
import { Faq } from "@/components/Faq";
import { Breadcrumbs } from "@/components/PageHero";
import { ProductCard } from "@/components/ProductCard";
import { CardHoverVideo } from "@/components/visuals/CardHoverVideo";
import { HeroVideoBackground } from "@/components/visuals/HeroVideoBackground";
import { ProductHeroVisual } from "@/components/visuals/PageVisuals";
import { DemoBadge, LifecycleBadge } from "@/components/ui/Badges";
import { ButtonLink } from "@/components/ui/Button";
import { Container, Eyebrow, SectionHeading, CardLabel } from "@/components/ui/Section";
import { getCategory, getIndustry, getProduct, getProducts } from "@/lib/content";
import { heroVideos } from "@/lib/hero-videos";
import { pageMetadata } from "@/lib/seo";

// Every valid slug is prerendered at build time and unknown slugs are 404'd by src/proxy.ts,
// so awaiting params here never blocks a real visitor; opt out of instant-shell validation.
export const instant = false;

// One clip per feature card, in the same order as the product's features: still frame at rest, plays on hover.
// Free-licence footage from Pexels (https://www.pexels.com/license/). A card without an entry stays a plain card.
const featureVideos: Record<string, string[]> = {
  "medhavya-agro": [
    "/videos/features/voice-billing.mp4", // Voice billing and search
    "/videos/features/pos-billing.mp4", // POS billing and GST invoices
    "/videos/features/batch-expiry.mp4", // Batch, expiry and licence control
    "/videos/features/purchases-books.mp4", // Purchases to books
    "/videos/features/ai-assistant.mp4", // AI business assistant
    "/videos/features/offline-mobile.mp4", // Offline-ready, 23 languages
  ],
};

export function generateStaticParams() {
  return getProducts().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/products/[slug]">) {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) return {};
  return pageMetadata({ title: product.seo.title, description: product.seo.description, path: `/products/${product.slug}` });
}

export default async function ProductPage({ params }: PageProps<"/products/[slug]">) {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) notFound();
  const category = getCategory(product.categorySlug)!;
  const related = getProducts({ category: product.categorySlug }).filter((p) => p.slug !== product.slug);
  const alsoConsider = related.length > 0 ? related : getProducts().filter((p) => p.slug !== product.slug && p.industries.some((i) => product.industries.includes(i))).slice(0, 3);

  // On a hero with a background video there is no wash over the footage, so the text goes white with a dark glow.
  const onVideo = Boolean(heroVideos[product.slug]);
  const ts = onVideo ? "[text-shadow:0_1px_3px_rgb(0_0_0/0.6),0_0_16px_rgb(0_0_0/0.75),0_0_32px_rgb(0_0_0/0.45)]" : "";

  const facts = [
    { Icon: Users, label: "Built for", value: product.audience.join(", ") },
    { Icon: Cloud, label: "Deployment", value: product.deployment.join(" · ") },
    { Icon: Plug, label: "Integration areas", value: product.integrations.join(" · ") },
    { Icon: LifeBuoy, label: "Support", value: product.support },
  ];

  const sections = [
    ["overview", "Overview"],
    ["features", "Features"],
    ["workflows", "Workflows"],
    ["built-for", "Built for"],
    ...(product.faqs.length > 0 ? [["faqs", "FAQs"]] : []),
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: product.name,
    applicationCategory: "BusinessApplication",
    description: product.summary,
    publisher: { "@type": "Organization", name: "Medhavya Systems" },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <section className={`relative overflow-hidden border-b border-line ${onVideo ? "hero-video-space" : ""}`}>
        {heroVideos[product.slug] && <HeroVideoBackground video={heroVideos[product.slug]} />}
        {!onVideo && <div aria-hidden className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_80%_30%,black,transparent_70%)]" />}
        <Container className="relative flex flex-col justify-between gap-10 pt-5 pb-10 sm:pt-7 lg:min-h-[min(calc(100svh-132px),44rem)] lg:pb-14">
          <div className={onVideo ? `${ts} font-medium [&_ol]:text-white [&_a]:hover:text-white/80` : ""}>
            <Breadcrumbs tone={onVideo ? "dark" : "light"} items={[{ label: "Products", href: "/products" }, { label: category.shortName, href: `/product-categories/${category.slug}` }, { label: product.name }]} />
          </div>
          <div className="max-w-3xl animate-rise">
            <Link href={`/product-categories/${category.slug}`} className={`inline-flex items-center gap-2 py-1.5 pointer-coarse:py-3.5 text-sm font-medium ${onVideo ? `${ts} text-white hover:text-white/80` : "text-primary hover:text-primary-strong"}`}>
              <CategoryIcon icon={category.icon} className="size-4" /> {category.name}
            </Link>
            <h1 className={`mt-3 text-4xl font-semibold tracking-tight text-balance sm:text-6xl xl:text-7xl ${onVideo ? `${ts} text-white` : "text-midnight"}`}>
              <ViewTransition name={`product-title-${product.slug}`} share="morph" default="none">
                <span className="inline-block">{product.name}</span>
              </ViewTransition>
            </h1>
            <p className={`mt-4 max-w-2xl text-lg leading-relaxed text-pretty sm:text-xl ${onVideo ? `${ts} font-medium text-white` : "text-ink"}`}>{product.summary}</p>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <LifecycleBadge status={product.lifecycle} />
              {product.isDemo && <DemoBadge tone={onVideo ? "dark" : "light"} className={onVideo ? `${ts} !text-white` : ""} />}
            </div>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href={`/request-demo?product=${product.slug}`} arrow>
                Request a demo
              </ButtonLink>
              <ButtonLink href="#features" variant="secondary">
                See features
              </ButtonLink>
            </div>
          </div>
        </Container>
      </section>

      <nav aria-label="On this page" className="sticky top-[72px] z-30 border-b border-line bg-white/95 backdrop-blur">
        <Container>
          <ul className="flex gap-1 overflow-x-auto py-1.5 [scrollbar-width:none]">
            {sections.map(([id, label]) => (
              <li key={id}>
                <a href={`#${id}`} className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold whitespace-nowrap text-ink hover:bg-canvas hover:text-primary">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </Container>
      </nav>

      {product.isDemo && (
        <div className="border-b border-line bg-warning-bg/60">
          <Container className="py-3 text-sm text-gold-ink">
            <strong className="font-semibold">Demo listing.</strong> Product details on this page are illustrative and will be confirmed before launch. Ask us for the current scope and availability.
          </Container>
        </div>
      )}

      {/* Problem & outcomes */}
      <section id="overview" className="scroll-mt-32 relative overflow-hidden bg-gradient-to-b from-canvas to-[#f1f6fd] py-20 sm:py-24">
        <div aria-hidden className="pointer-events-none absolute -top-24 -left-32 size-[26rem] rounded-full bg-electric/15 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -right-32 bottom-0 size-[24rem] rounded-full bg-cyan/15 blur-3xl" />
        <Container className="relative grid gap-12 lg:grid-cols-[1fr_1fr]">
          <div>
            <Eyebrow>The problem</Eyebrow>
            <p className="mt-5 text-2xl leading-snug font-medium tracking-tight text-balance text-midnight sm:text-3xl">{product.problem}</p>
            <p className="mt-6 leading-relaxed text-muted">{product.description}</p>
          </div>
          <div data-spotlight="light" className="card-glow rounded-[var(--radius-lg)] p-6 shadow-[var(--shadow-panel)] sm:p-8">
            <CardLabel>Intended outcomes</CardLabel>
            <ol data-reveal-group="110" className="mt-6 space-y-5">
              {product.outcomes.map((o, i) => (
                <li key={o} className="flex gap-4">
                  <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-cyan font-mono text-sm font-semibold text-white tabular-nums shadow-sm">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="text-lg font-medium text-midnight">{o}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="mx-auto w-full max-w-3xl lg:col-span-2">
            <ProductHeroVisual product={product} />
          </div>
        </Container>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-32 border-y border-line bg-white py-20 sm:py-24">
        <Container>
          <SectionHeading eyebrow="Modules & features" title={`What ${product.name} does`} />
          <ul data-reveal-group="70" className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {product.features.map((f, i) => (
              <li key={f.title}>
                <div data-spotlight="light" className={`card-glow group relative isolate h-full overflow-hidden rounded-[var(--radius-lg)] p-6 hover:-translate-y-1 hover:shadow-[var(--shadow-lift)] ${featureVideos[product.slug]?.[i] ? "[text-shadow:0_1px_3px_rgb(0_0_0/0.65),0_0_12px_rgb(0_0_0/0.7)] [&_h3]:text-white [&_p]:font-medium [&_p]:text-white [&_span]:bg-white/20 [&_span]:text-white" : ""}`}>
                  {featureVideos[product.slug]?.[i] && <CardHoverVideo src={featureVideos[product.slug][i]} start={1} />}
                  <span className="flex size-10 items-center justify-center rounded-xl bg-primary/8 font-mono text-sm font-semibold text-primary transition-colors duration-300 group-hover:bg-primary group-hover:text-white">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h3 className="mt-5 font-semibold text-midnight">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{f.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* Workflows */}
      <section id="workflows" className="scroll-mt-32 py-20 sm:py-24">
        <Container>
          <SectionHeading eyebrow="Workflows" title="How teams use it" />
          <div className={`mt-12 grid gap-6 ${product.useCases.length > 1 ? "lg:grid-cols-2" : "lg:grid-cols-[1.2fr_1fr] lg:items-center"}`}>
            {product.useCases.map((u) => (
              <div key={u.title} data-reveal className="dark-section relative overflow-hidden rounded-[var(--radius-lg)] bg-midnight p-6 text-white sm:p-8">
                <div aria-hidden className="bg-grid-dark absolute inset-0 opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
                <h3 className="relative font-semibold">{u.title}</h3>
                {/* Live pipeline: a signal travels through the steps, lighting each in turn */}
                <ol className="pipeline relative mt-6" style={{ "--n": u.steps.length } as CSSProperties}>
                  <span aria-hidden className="pipeline-rail" />
                  <span aria-hidden className="pipeline-dot" />
                  {u.steps.map((s, i) => (
                    <li key={s} className="pipeline-step" style={{ "--i": i } as CSSProperties}>
                      <span className="pipeline-node">{i + 1}</span>
                      <span className="text-sm text-white/85">{s}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
            {product.useCases.length === 1 && (
              <p data-reveal className="max-w-md text-lg leading-relaxed text-muted">
                Every step is designed around the people doing the work — with clear ownership, an audit trail, and nothing changed without the right person’s approval.
              </p>
            )}
          </div>
        </Container>
      </section>

      {/* Facts */}
      <section id="built-for" className="scroll-mt-32 dark-section bg-midnight py-16 text-white">
        <Container>
          <dl className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {facts.map(({ Icon, label, value }) => (
              <div key={label}>
                <CardLabel as="dt" tone="cyan" icon={<Icon aria-hidden className="size-4" />}>
                  {label}
                </CardLabel>
                <dd className="mt-3 text-sm leading-relaxed text-white/80">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-10 text-xs text-white/50">
            Industries:{" "}
            {product.industries
              .map((i) => getIndustry(i))
              .filter((i) => i !== undefined)
              .map((i, idx) => (
                <span key={i.slug}>
                  {idx > 0 && ", "}
                  <Link href={`/industries/${i.slug}`} className="underline underline-offset-2 pointer-coarse:inline-block pointer-coarse:py-3.5 hover:text-white">
                    {i.name}
                  </Link>
                </span>
              ))}
          </p>
        </Container>
      </section>

      {/* FAQs */}
      {product.faqs.length > 0 && (
        <section id="faqs" className="scroll-mt-32 relative overflow-hidden bg-gradient-to-b from-canvas to-[#f1f6fd] py-20 sm:py-24">
          <div aria-hidden className="pointer-events-none absolute -top-24 -right-32 size-[26rem] rounded-full bg-electric/15 blur-3xl" />
          <Container className="relative grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
            <SectionHeading eyebrow="FAQs" title="Questions buyers ask" />
            <Faq items={product.faqs} />
          </Container>
        </section>
      )}

      {alsoConsider.length > 0 && (
        <section className="border-t border-line bg-white py-16 sm:py-20">
          <Container>
            <SectionHeading eyebrow="More products" title="Related products" />
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {alsoConsider.map((p) => {
                const c = getCategory(p.categorySlug)!;
                return (
                  <li key={p.slug}>
                    <ProductCard product={p} categoryName={c.name} icon={c.icon} />
                  </li>
                );
              })}
            </ul>
          </Container>
        </section>
      )}

      <CtaBand
        title={`See ${product.name} with our team.`}
        intro="We will walk through the workflows relevant to you and be clear about what is available today and what is on the roadmap."
        primary={{ href: `/request-demo?product=${product.slug}`, label: "Request a demo" }}
        secondary={{ href: "/contact", label: "Ask a question" }}
      />
    </>
  );
}
