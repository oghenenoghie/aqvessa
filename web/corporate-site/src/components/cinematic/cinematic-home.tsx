"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { BlurText } from "./blur-text";
import { FadingVideo } from "./fading-video";
import { ArrowUpRight, ClockIcon, GlobeIcon, MATERIAL_PATHS, Play } from "./icons";

/** Served from /public/video. Drop the two MP4 files in place; a solid black ground shows until then. */
export const VIDEO_HERO = "/video/hero.mp4";
export const VIDEO_CAPABILITIES = "/video/capabilities.mp4";

function Rise({ delay, className, children }: { delay: number; className?: string; children: ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduced ? false : { filter: "blur(10px)", opacity: 0, y: 20 }}
      animate={{ filter: "blur(0px)", opacity: 1, y: 0 }}
      transition={{ duration: 0.8, delay, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

const STATS = [
  { icon: <ClockIcon width={28} height={28} />, value: "34.5 Min", label: "Average Videos Watch Time" },
  { icon: <GlobeIcon width={28} height={28} />, value: "2.8B+", label: "Users Across the Globe" },
];

const PARTNERS = ["Aeon", "Vela", "Apex", "Orbit", "Zeno"];

function Hero() {
  return (
    <section aria-labelledby="cine-title" className="cine-hero">
      <FadingVideo src={VIDEO_HERO} className="cine-video-hero" style={{ width: "120%", height: "120%" }} />
      <div className="cine-layer">
        <div className="cine-hero-content">
          <Rise delay={0.4}>
            <div className="liquid-glass cine-badge">
              <span className="cine-chip-white">New</span>
              <span className="cine-badge-text">Maiden Crewed Voyage to Mars Arrives 2026</span>
            </div>
          </Rise>
          <BlurText id="cine-title" text="Venture Past Our Sky Across the Universe" className="cine-headline" />
          <Rise delay={0.8}>
            <p className="cine-sub">
              Discover the universe in ways once unimaginable. Our pioneering vessels and breakthrough engineering bring deep-space exploration within reach—secure and extraordinary.
            </p>
          </Rise>
          <Rise delay={1.1} className="cine-ctas">
            <a href="/contact" className="liquid-glass-strong cine-cta-primary">
              Start Your Voyage <ArrowUpRight width={20} height={20} />
            </a>
            <a href="/projects" className="cine-cta-link">
              View Liftoff <Play width={16} height={16} />
            </a>
          </Rise>
          <Rise delay={1.3} className="cine-stats">
            {STATS.map((s) => (
              <div key={s.value} className="liquid-glass cine-stat">
                <div className="cine-stat-icon">{s.icon}</div>
                <div>
                  <p className="cine-stat-value">{s.value}</p>
                  <p className="cine-stat-label">{s.label}</p>
                </div>
              </div>
            ))}
          </Rise>
        </div>
        <Rise delay={1.4} className="cine-partners">
          <span className="liquid-glass cine-partners-chip">Collaborating with top aerospace pioneers globally</span>
          <ul className="cine-partners-row">
            {PARTNERS.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </Rise>
      </div>
    </section>
  );
}

const CARDS = [
  {
    icon: MATERIAL_PATHS.image,
    title: "AI Scenery",
    tags: ["Natural Context", "Photo Realism", "Infinite Settings", "Eco-Vibe"],
    body: "AI analyzes your product to create indistinguishable natural environments — from Icelandic cliffs to misty forests.",
  },
  {
    icon: MATERIAL_PATHS.movie,
    title: "Batch Production",
    tags: ["Scale Fast", "Visual Consistency", "Time Saver", "Ready to Post"],
    body: "Style your entire product line in minutes. Create a unified visual identity for catalogues and social media without weeks of retouching.",
  },
  {
    icon: MATERIAL_PATHS.lightbulb,
    title: "Smart Lighting",
    tags: ["Ray Tracing", "Physical Shadows", "Studio Quality", "Sunlight Sync"],
    body: "Automatic lighting and material adjustment. Achieve flawless integration with realistic shadows and sunlight.",
  },
];

function Capabilities() {
  return (
    <section aria-labelledby="cine-cap-title" className="cine-cap">
      <FadingVideo src={VIDEO_CAPABILITIES} className="cine-video-cap" />
      <div className="cine-cap-content">
        <header className="cine-cap-header">
          <p className="cine-kicker">{"// Capabilities"}</p>
          <h2 id="cine-cap-title" className="cine-cap-title">
            Production
            <br />
            evolved
          </h2>
          <div className="cine-cards">
            {CARDS.map((c) => (
              <article key={c.title} className="liquid-glass cine-card">
                <div className="cine-card-top">
                  <div className="liquid-glass cine-card-icon">
                    <svg viewBox="0 0 24 24" fill="currentColor" width={24} height={24} aria-hidden="true">
                      <path d={c.icon} />
                    </svg>
                  </div>
                  <ul className="cine-tags">
                    {c.tags.map((t) => (
                      <li key={t} className="liquid-glass cine-tag">
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="cine-card-bottom">
                  <h3 className="cine-card-title">{c.title}</h3>
                  <p className="cine-card-body">{c.body}</p>
                </div>
              </article>
            ))}
          </div>
        </header>
      </div>
    </section>
  );
}

export function CinematicHome() {
  return (
    <>
      <Hero />
      <Capabilities />
    </>
  );
}
