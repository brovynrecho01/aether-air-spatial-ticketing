"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ALL_SEAT_IDS, useBookingStore } from "@/store/useBookingStore";

export function HeroOverlay() {
  const scrollProgress = useBookingStore((state) => state.scrollProgress);
  const cameraMode = useBookingStore((state) => state.cameraMode);

  const isVisible = cameraMode === "SCROLL_FLOW" && scrollProgress < 0.3;

  const handleScrollToCabin = () => {
    const maxScroll = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    window.scrollTo({ top: maxScroll * 0.88, behavior: "smooth" });
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.section
          key="hero-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.32, ease: "easeOut" }}
          className="pointer-events-none fixed inset-0 z-20"
        >
          {/* Subtle Left-Edge Contrast Vignette Only (never obscures the aircraft) */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-y-0 left-0 w-[50vw] max-w-[700px] bg-gradient-to-r from-[#050B18]/85 via-[#050B18]/45 to-transparent"
          />

          <div className="relative flex h-full w-full flex-col justify-between px-6 pt-24 pb-8 sm:px-12 sm:pt-28">
            {/* Commercial Conversion Hero Block */}
            <div className="max-w-xl">
              <motion.div
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.35, ease: "easeOut" }}
                className="flex items-center gap-3 font-mono text-[11px] tracking-[0.2em] text-neutral-300 uppercase"
              >
                <span>DIRECT 3D CABIN BOOKING — ZERO SEAT SURPRISES</span>
                <span className="hidden h-px w-6 bg-white/40 sm:inline-block" />
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.06, duration: 0.38, ease: "easeOut" }}
                className="mt-5 text-4xl leading-[1.02] font-semibold tracking-[-0.03em] text-[#F8FAFC] sm:text-5xl lg:text-[60px]"
              >
                Claim Your Exact View Before Takeoff.
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.12, duration: 0.38, ease: "easeOut" }}
                className="mt-5 max-w-md border-l border-white/25 pl-4 text-sm leading-relaxed text-neutral-200 sm:text-[15px]"
              >
                Verify real window alignment, wing clearance, and actual legroom
                from inside the cabin—then lock your seat in 60 seconds.
              </motion.p>

              {/* Direct Commercial Action Row + Monospace Proof Strip */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.18, duration: 0.38, ease: "easeOut" }}
                className="pointer-events-auto mt-7 flex flex-col items-start gap-4"
              >
                <button
                  type="button"
                  onClick={handleScrollToCabin}
                  className="cursor-pointer rounded-none border border-[#F8FAFC] bg-[#F8FAFC] px-6 py-3.5 font-mono text-xs font-semibold tracking-widest text-[#070B14] uppercase transition-colors hover:bg-neutral-200"
                >
                  SELECT YOUR SEAT IN 3D →
                </button>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] tracking-[0.14em] text-neutral-300/85 uppercase tabular-nums">
                  <span>FROM $285</span>
                  <span className="text-white/30">•</span>
                  <span>{ALL_SEAT_IDS.length} LIVE SEATS</span>
                  <span className="text-white/30">•</span>
                  <span>2 PRIVATE SUITES</span>
                  <span className="text-white/30">•</span>
                  <span>INSTANT PDF E-TICKET</span>
                </div>
              </motion.div>
            </div>

            {/* Bottom-Center Architectural Vertical Hairline Scroll Indicator */}
            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleScrollToCabin}
                className="pointer-events-auto group flex cursor-pointer flex-col items-center gap-3"
              >
                <span className="relative h-10 w-px overflow-hidden bg-white/20">
                  <motion.span
                    aria-hidden="true"
                    animate={{ y: ["-100%", "100%"] }}
                    transition={{
                      repeat: Infinity,
                      duration: 1.6,
                      ease: "easeInOut",
                    }}
                    className="absolute inset-x-0 top-0 h-1/2 bg-[#F8FAFC]"
                  />
                </span>
                <span className="font-mono text-[10px] tracking-[0.26em] text-neutral-200 uppercase transition-colors group-hover:text-white">
                  SCROLL TO CHOOSE SEAT
                </span>
              </button>
            </div>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
