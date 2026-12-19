"use client";

import { useEffect } from "react";

/**
 * Adds one-time, viewport-triggered reveals without wrapping semantic sections
 * or changing the server-rendered page structure.
 */
export function MotionEffects() {
  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) return;

    const sections = Array.from(
      document.querySelectorAll<HTMLElement>("main > section, main > div"),
    );
    const cards = Array.from(
      document.querySelectorAll<HTMLElement>(".frontier-card, .frontier-tile"),
    );

    sections.forEach((element) => element.setAttribute("data-motion-reveal", ""));
    // Cards stagger by their position among siblings, capped so a long grid never feels slow.
    cards.forEach((element) => {
      const index = element.parentElement ? Array.from(element.parentElement.children).indexOf(element) : 0;
      element.style.setProperty("--motion-i", String(Math.min(index, 5)));
      element.setAttribute("data-motion-card", "");
    });
    document.documentElement.classList.add("motion-enabled");

    if (!("IntersectionObserver" in window)) {
      [...sections, ...cards].forEach((element) => element.classList.add("motion-visible"));
      return () => document.documentElement.classList.remove("motion-enabled");
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const target = entry.target as HTMLElement;
          target.classList.add("motion-visible");
          // After the entrance, drop the stagger delay so hover feels instant.
          window.setTimeout(() => target.classList.add("motion-settled"), 1200);
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -48px 0px" },
    );

    [...sections, ...cards].forEach((element) => observer.observe(element));

    return () => {
      observer.disconnect();
      document.documentElement.classList.remove("motion-enabled");
    };
  }, []);

  return null;
}
