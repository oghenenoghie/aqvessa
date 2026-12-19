"use client";

import { motion, useReducedMotion, useScroll, useSpring } from "motion/react";

/** A solid 3px lime bar at the top of the page that fills as the visitor scrolls. */
export function ScrollProgress() {
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 28, restDelta: 0.001 });
  if (reduce) return null;
  return <motion.div aria-hidden="true" className="scroll-progress" style={{ scaleX }} />;
}
