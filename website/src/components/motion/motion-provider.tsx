"use client";

import { LazyMotion, MotionConfig, domAnimation } from "motion/react";

/**
 * Motion with the small lazy feature bundle (domAnimation) instead of the full library.
 * reducedMotion="user": animations collapse to instant transitions when the OS asks for reduced motion.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}
