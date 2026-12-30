import { HomeProducts } from "@/components/home/HomeProducts";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Section";
import { HeroVideoBackground } from "@/components/visuals/HeroVideoBackground";
import { site } from "@/content/site";
import { getCategories, getProducts } from "@/lib/content";
import { heroVideos } from "@/lib/hero-videos";
import { pageMetadata } from "@/lib/seo";

const seoTitle = `${site.name} | AI, Software Development & Automation`;
const seoDescription =
  "Medhavya Systems builds software products, custom applications, AI automation and enterprise solutions for growing businesses. Request a demo.";
const baseMetadata = pageMetadata({ title: seoTitle, description: seoDescription, path: "/" });

export const metadata = {
  ...baseMetadata,
  title: { absolute: seoTitle },
  // Set here so the share title does not repeat the company name and the generated share card is kept.
  openGraph: { ...baseMetadata.openGraph, title: seoTitle, images: ["/opengraph-image"] },
};

const shadow = "[text-shadow:0_1px_3px_rgb(0_0_0/0.65),0_0_16px_rgb(0_0_0/0.7)]";

export default function HomePage() {
  const categoryNames = Object.fromEntries(getCategories().map((c) => [c.slug, c.name]));

  return (
    <>
      <section className="hero-video-space relative overflow-hidden bg-midnight text-white">
        <HeroVideoBackground video={heroVideos["medhavya-erp"]} />
        <Container className="relative flex flex-col justify-center py-10 lg:min-h-[calc(100svh-72px)] lg:py-14">
          <p className={`animate-rise font-mono text-xs font-semibold tracking-[0.2em] uppercase ${shadow}`}>{site.descriptor}</p>
          <h1 className={`mt-4 max-w-[14ch] animate-rise text-[clamp(2.25rem,min(5.4vw,10svh),6rem)] leading-[1.05] font-semibold tracking-tight [animation-delay:120ms] ${shadow}`}>
            Software that moves businesses forward.
          </h1>
          <p className={`mt-5 max-w-xl animate-rise text-lg leading-relaxed font-medium text-pretty [animation-delay:240ms] ${shadow}`}>
            Purpose-built products and intelligent enterprise solutions for a changing world — from farms and schools to hospitals, warehouses and boardrooms.
          </p>
          <div className="mt-8 animate-rise [animation-delay:360ms]">
            <ButtonLink href="#products" variant="light" arrow className="max-sm:w-full">
              Explore Products
            </ButtonLink>
          </div>
        </Container>
      </section>

      <HomeProducts products={getProducts()} categoryNames={categoryNames} />
    </>
  );
}
