"use client";

import { m, type Variants } from "motion/react";

/*
 * Reduced motion is handled by <MotionConfig reducedMotion="user"> in MotionProvider, which drops the movement.
 * Do not branch on it here: the server cannot know the setting, so it always sends the hidden starting style, and
 * a different element in the browser would never remove it (the content stayed invisible).
 */

const ease = [0.22, 1, 0.36, 1] as const;

/**
 * Fade/slide in when scrolled into view (once). Below-the-fold content only: the hero uses CSS animation so the
 * largest paint never waits for JavaScript.
 */
export function Reveal({ children, className, delay = 0, y = 18, as = "div" }: { children: React.ReactNode; className?: string; delay?: number; y?: number; as?: "div" | "li" | "section" }) {
  const Tag = m[as];
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ duration: 0.6, ease, delay }}
    >
      {children}
    </Tag>
  );
}

const container: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.07 } } };
const item: Variants = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.5, ease } } };

/** Staggered list: children should be <StaggerItem>. */
export function Stagger({ children, className, as = "div" }: { children: React.ReactNode; className?: string; as?: "div" | "ul" | "ol" }) {
  const Tag = m[as];
  return (
    <Tag className={className} variants={container} initial="hidden" whileInView="show" viewport={{ once: true, margin: "0px 0px -10% 0px" }}>
      {children}
    </Tag>
  );
}

export function StaggerItem({ children, className, as = "div" }: { children: React.ReactNode; className?: string; as?: "div" | "li" }) {
  const Tag = m[as];
  return <Tag className={className} variants={item}>{children}</Tag>;
}
