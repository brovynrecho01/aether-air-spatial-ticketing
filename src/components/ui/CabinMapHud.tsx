"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  CabinFilter,
  getSeatMetadata,
  useBookingStore,
} from "@/store/useBookingStore";

const FILTER_TABS: Array<{
  id: CabinFilter;
  label: string;
  swatch?: string;
}> = [
  { id: "ALL", label: "ALL CABINS" },
  {
    id: "EXECUTIVE",
    label: "EXECUTIVE SUITE (1-1)",
    swatch: "bg-[#F3E5AB]",
  },
  { id: "BUSINESS", label: "AETHER SUITE (1-2-1)", swatch: "bg-[#F59E0B]" },
  { id: "SKYPLUS", label: "SKYPLUS EXTRA LEGROOM", swatch: "bg-[#818CF8]" },
  { id: "ECONOMY", label: "ECONOMY", swatch: "bg-[#38BDF8]" },
];

export function CabinMapHud() {
  const scrollProgress = useBookingStore((state) => state.scrollProgress);
  const cameraMode = useBookingStore((state) => state.cameraMode);
  const activeCabinFilter = useBookingStore((state) => state.activeCabinFilter);
  const setActiveCabinFilter = useBookingStore(
    (state) => state.setActiveCabinFilter
  );
  const hoveredSeatId = useBookingStore((state) => state.hoveredSeatId);

  const isVisible = cameraMode === "SCROLL_FLOW" && scrollProgress >= 0.68;
  const hoveredMeta = hoveredSeatId ? getSeatMetadata(hoveredSeatId) : null;

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          key="cabin-map-hud"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="pointer-events-none fixed inset-0 z-20"
        >
          {/* Top-Center Sharp Architectural Cabin Filter Rail */}
          <div className="flex justify-center px-4 pt-16">
            <motion.nav
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              aria-label="Cabin Class Filter"
              className="pointer-events-auto flex max-w-full items-stretch divide-x divide-white/15 overflow-x-auto border border-white/15 bg-[#070B14]/90"
            >
              {FILTER_TABS.map((tab) => {
                const isActive = activeCabinFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveCabinFilter(tab.id)}
                    className={`flex shrink-0 cursor-pointer items-center gap-2.5 px-4 py-2.5 font-mono text-[11px] font-medium tracking-[0.14em] uppercase transition-colors ${
                      isActive
                        ? "bg-[#F8FAFC] font-semibold text-[#070B14]"
                        : "text-neutral-300 hover:bg-white/[0.06] hover:text-[#F8FAFC]"
                    }`}
                  >
                    {tab.swatch && (
                      <span
                        className={`h-2 w-2 shrink-0 ${tab.swatch} ${
                          isActive ? "ring-1 ring-[#070B14]/30" : ""
                        }`}
                      />
                    )}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </motion.nav>
          </div>

          {/* Bottom-Left Legend Strip & Live Seat Telemetry Hover Readout */}
          <div className="fixed bottom-6 left-4 flex flex-col items-start gap-2 sm:left-6">
            <AnimatePresence>
              {hoveredMeta && (
                <motion.div
                  key={hoveredMeta.seatId}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.12 }}
                  className="flex items-stretch divide-x divide-white/15 border border-white/20 bg-[#070B14]/95"
                >
                  <div className="px-3.5 py-2.5">
                    <p className="font-mono text-[10px] tracking-[0.18em] text-neutral-400 uppercase">
                      {hoveredMeta.className}
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-[#F8FAFC] tabular-nums">
                      SEAT {hoveredMeta.seatId}
                    </p>
                  </div>
                  <div className="px-3.5 py-2.5">
                    <p className="font-mono text-[10px] tracking-[0.18em] text-neutral-400 uppercase">
                      SPECIFICATION
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-neutral-200 uppercase tabular-nums">
                      {hoveredMeta.seatType} • {hoveredMeta.legroomInches} IN
                    </p>
                  </div>
                  <div className="flex flex-col justify-center bg-[#F8FAFC] px-3.5 py-2.5 text-[#070B14]">
                    <p className="font-mono text-sm font-bold tabular-nums">
                      {hoveredMeta.formattedPrice}
                    </p>
                    <p className="font-mono text-[9px] font-semibold tracking-[0.16em] uppercase">
                      CLICK POV ↗
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.2 }}
              className="pointer-events-auto flex flex-wrap items-center divide-x divide-white/15 border border-white/15 bg-[#070B14]/90 font-mono text-[10px] tracking-[0.16em] text-neutral-300 uppercase"
            >
              <span className="flex items-center gap-2 px-3.5 py-2">
                <span className="flex gap-0.5">
                  <span className="h-2 w-2 bg-[#F3E5AB]" />
                  <span className="h-2 w-2 bg-[#F59E0B]" />
                  <span className="h-2 w-2 bg-[#818CF8]" />
                  <span className="h-2 w-2 bg-[#38BDF8]" />
                </span>
                <span>AVAILABLE</span>
              </span>
              <span className="flex items-center gap-2 px-3.5 py-2">
                <span className="h-2 w-2 bg-[#10B981]" />
                <span>SELECTED</span>
              </span>
              <span className="flex items-center gap-2 px-3.5 py-2">
                <span className="h-2 w-2 bg-[#334155]" />
                <span>OCCUPIED</span>
              </span>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
