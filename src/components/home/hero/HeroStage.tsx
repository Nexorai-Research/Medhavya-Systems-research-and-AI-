"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { Container, Eyebrow } from "@/components/ui/Section";
import { HeroVideoLayer, TextSide } from "@/components/visuals/HeroVideoBackground";
import type { HeroVideoSource } from "@/lib/hero-videos";
import type { CategoryIcon as IconKey, LifecycleStatus } from "@/content/types";
import { Ecosystem3D } from "./Ecosystem3D";
import { ProductVignette } from "./ProductVignette";
import { vignetteBySlug } from "./vignette-map";
import "./hero.css";

export interface HeroNode {
  slug: string;
  name: string;
  category: string;
  icon: IconKey;
  lifecycle: LifecycleStatus;
  summary: string;
}

/** What each product moves forward — the headline word is synced with the 3D scene. */
const audienceWord: Record<string, string> = {
  "medhavya-agro": "agro shops",
  mediai: "hospitals",
  "medhavya-crm": "sales teams",
  "medhavya-edusphere": "schools",
  "medhavya-erp": "enterprises",
  "medhavya-logitrack": "supply chains",
};

const CYCLE_MS = 3600;
const BASE = { rx: 8, ry: -12 };

function subscribeReduced(cb: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
const getReduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * `videos` (by product slug) puts a full-strength background clip behind the hero that crossfades with the product
 * the story is currently on; text switches to white (see hero.css `[data-on-video]`). Clips mount only once their
 * product has been shown, so the first paint pulls a single file, not all six.
 */
export function HeroStage({ nodes, eyebrow, videos, children }: { nodes: HeroNode[]; eyebrow: string; videos?: Record<string, HeroVideoSource>; children: ReactNode }) {
  const reduced = useSyncExternalStore(subscribeReduced, getReduced, () => false);
  const [cycle, setCycle] = useState<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [inView, setInView] = useState(true);
  const sectionRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const active = hovered ?? cycle;
  const word = active !== null ? (audienceWord[nodes[active].slug] ?? "businesses") : "businesses";
  const onVideo = Boolean(videos);
  const shown = active ?? 0;
  const [seen, setSeen] = useState<ReadonlySet<number>>(() => new Set([0]));
  if (!seen.has(shown)) setSeen(new Set(seen).add(shown));
  // Once the current clip plays, mount the next one so it is downloaded before its turn.
  const preloadNext = () => {
    const next = (shown + 1) % nodes.length;
    setSeen((s) => (s.has(next) ? s : new Set(s).add(next)));
  };

  // Story cycle: walks through the products while the visitor is not interacting.
  useEffect(() => {
    if (reduced || hovered !== null || !inView) return;
    const id = window.setTimeout(() => setCycle((c) => (c === null ? 0 : (c + 1) % nodes.length)), cycle === null ? 1900 : CYCLE_MS);
    return () => window.clearTimeout(id);
  }, [cycle, hovered, inView, reduced, nodes.length]);

  // Pause everything when the hero is off-screen.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Camera: eases toward the pointer; sways gently on its own when idle.
  useEffect(() => {
    const section = sectionRef.current;
    const scene = sceneRef.current;
    if (!section || !scene || reduced || !inView) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    let target: { x: number; y: number } | null = null;
    let cur = { rx: BASE.rx, ry: BASE.ry };
    let raf = 0;
    const t0 = performance.now();

    const onMove = (e: PointerEvent) => {
      const r = section.getBoundingClientRect();
      target = { x: ((e.clientX - r.left) / r.width - 0.5) * 2, y: ((e.clientY - r.top) / r.height - 0.5) * 2 };
      section.style.setProperty("--hx", `${e.clientX - r.left}px`);
      section.style.setProperty("--hy", `${e.clientY - r.top}px`);
    };
    const onLeave = () => (target = null);

    const tick = (now: number) => {
      const t = (now - t0) / 1000;
      const goal = target
        ? { rx: BASE.rx - target.y * 9, ry: BASE.ry + target.x * 16 }
        : { rx: BASE.rx + Math.sin(t * 0.45) * 2.5, ry: BASE.ry + Math.sin(t * 0.3) * 5 };
      cur = { rx: cur.rx + (goal.rx - cur.rx) * 0.06, ry: cur.ry + (goal.ry - cur.ry) * 0.06 };
      // Direct transform write: custom-property updates would restyle the whole 3D subtree each frame.
      scene.style.transform = `rotateX(${cur.rx.toFixed(2)}deg) rotateY(${cur.ry.toFixed(2)}deg)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    if (fine) {
      section.addEventListener("pointermove", onMove);
      section.addEventListener("pointerleave", onLeave);
    }
    return () => {
      cancelAnimationFrame(raf);
      section.removeEventListener("pointermove", onMove);
      section.removeEventListener("pointerleave", onLeave);
    };
  }, [reduced, inView]);

  const spotlight = nodes[active ?? 0];
  const spotlightKind = vignetteBySlug[spotlight.slug];

  return (
    <div ref={sectionRef} className={`hero-stage relative ${onVideo ? "hero-video-space" : ""}`} data-on-video={onVideo ? "" : undefined}>
      {videos ? (
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden bg-midnight">
          {nodes.map((n, i) => {
            const video = videos[n.slug];
            return video && seen.has(i) ? <HeroVideoLayer key={n.slug} video={video} active={i === shown} onPlaying={i === shown ? preloadNext : undefined} /> : null;
          })}
          <TextSide />
        </div>
      ) : (
        /* Pointer-following ambient light */
        <div aria-hidden className="hero-glow pointer-events-none absolute inset-0" />
      )}
      <Container className="relative grid gap-12 pt-12 pb-16 sm:pt-16 lg:grid-cols-[1fr_1.08fr] lg:items-center lg:gap-6 lg:pt-20 lg:pb-24">
        <div className="min-w-0">
          <Eyebrow tone={onVideo ? "dark" : "light"} className={onVideo ? "hero-on-video-text" : undefined}>
            {eyebrow}
          </Eyebrow>
          <h1 className="mt-6 text-[2.55rem] leading-[1.1] font-semibold tracking-[-0.035em] text-midnight sm:text-6xl lg:text-[3.3rem] xl:text-[3.55rem]">
            <span className="sr-only">Software that moves businesses forward.</span>
            <span aria-hidden>
              {["Software", "that", "moves"].map((w, i) => (
                <Fragment key={w}>
                  <span className="hero-word" style={{ "--i": i } as CSSProperties}>
                    {w}
                  </span>{" "}
                </Fragment>
              ))}
              <br />
              <span className="hero-word hero-flip-wrap" style={{ "--i": 3 } as CSSProperties}>
                <span key={word} className="hero-flip">
                  {word}
                  <span className="hero-flip-bar" />
                </span>
              </span>
              <br />
              <span className="hero-word" style={{ "--i": 4 } as CSSProperties}>
                forward.
              </span>
            </span>
          </h1>
          {children}

          {/* Mobile: synced product spotlight */}
          <div className="mt-10 sm:hidden">
            {/* Only the product row (with its arrow) opens the product; the bars below switch which one is shown. */}
            <div
              className="dark-section relative block overflow-hidden rounded-[var(--radius-lg)] bg-midnight p-4 text-white shadow-[var(--shadow-lift)]"
            >
              <div aria-hidden className="bg-grid-dark absolute inset-0 opacity-60" />
              <div aria-hidden className="absolute -top-16 -right-16 size-48 rounded-full bg-electric/30 blur-3xl" />
              <div key={spotlight.slug} className="eco3d-status relative">
                <Link href={`/products/${spotlight.slug}`} className="flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-cyan">
                    <CategoryIcon icon={spotlight.icon} className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{spotlight.name}</span>
                    <span className="grid text-xs leading-snug text-white/65">
                      {/* every summary shares one cell, so the card keeps the tallest height while rotating */}
                      {nodes.map((n) => (
                        <span key={n.slug} className={`col-start-1 row-start-1 ${n.slug === spotlight.slug ? "" : "invisible"}`}>
                          {n.summary}
                        </span>
                      ))}
                    </span>
                  </span>
                  <ArrowRight aria-hidden className="size-4 shrink-0 text-white/60" />
                </Link>
                {spotlightKind && (
                  <div className="mt-3">
                    <ProductVignette kind={spotlightKind} reduced={reduced} />
                  </div>
                )}
              </div>
              <div role="group" aria-label="Choose a product to preview" className="relative -mb-4 flex gap-1.5">
                {nodes.map((n, i) => (
                  <button
                    key={n.slug}
                    type="button"
                    aria-label={`Show ${n.name}`}
                    aria-current={i === shown ? "true" : undefined}
                    onClick={() => setCycle(i)}
                    className="flex h-11 flex-1 cursor-pointer items-center"
                  >
                    <span className={`h-1 w-full rounded-full transition-colors duration-500 ${i === shown ? "bg-cyan" : "bg-white/15"}`} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <figure aria-label="Illustration of the Medhavya product ecosystem" className="hidden sm:block">
          <Ecosystem3D nodes={nodes} active={active} onHover={setHovered} sceneRef={sceneRef} reduced={reduced} />
          <figcaption className={`mt-10 text-center font-mono text-[0.75rem] tracking-wide ${onVideo ? "hero-on-video-text text-white" : "text-muted"}`}>Illustrative ecosystem · demo product listings · hover a product</figcaption>
        </figure>
      </Container>
    </div>
  );
}
