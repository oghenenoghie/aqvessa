"use client";

import { animate, useInView, useReducedMotion } from "motion/react";
import { useLayoutEffect, useRef } from "react";

/**
 * Counts up to `value` once, when scrolled into view. The server renders the final figure, so
 * the number is correct without JavaScript and with reduced motion.
 */
export function CountUp({ value, pad = 0, className }: { value: number; pad?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -10% 0px" });
  const reduce = useReducedMotion();
  const format = (n: number) => String(Math.round(n)).padStart(pad, "0");

  useLayoutEffect(() => {
    if (!reduce && ref.current) ref.current.textContent = format(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce]);

  useLayoutEffect(() => {
    if (reduce || !inView || !ref.current) return;
    const el = ref.current;
    const controls = animate(0, value, {
      duration: 1.1,
      ease: [0.2, 0.7, 0.2, 1],
      onUpdate: (n) => { el.textContent = format(n); },
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, reduce, value]);

  return <span ref={ref} className={className} suppressHydrationWarning>{format(value)}</span>;
}
