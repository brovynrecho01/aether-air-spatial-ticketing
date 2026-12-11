"use client";

import { AnimatePresence, motion } from "framer-motion";
import { getSeatMetadata, useBookingStore } from "@/store/useBookingStore";

export function SeatPovHud() {
  const cameraMode = useBookingStore((state) => state.cameraMode);
  const activePovSeatId = useBookingStore((state) => state.activePovSeatId);
  const selectedSeats = useBookingStore((state) => state.selectedSeats);
  const occupiedSeats = useBookingStore((state) => state.occupiedSeats);
  const exitSeatPov = useBookingStore((state) => state.exitSeatPov);
  const toggleLockSeat = useBookingStore((state) => state.toggleLockSeat);

  const isVisible = cameraMode === "SEAT_POV" && Boolean(activePovSeatId);
  const meta = activePovSeatId ? getSeatMetadata(activePovSeatId) : null;
  const isLocked = activePovSeatId
    ? selectedSeats.includes(activePovSeatId)
    : false;
  const isBookedOccupied = activePovSeatId
    ? occupiedSeats.includes(activePovSeatId)
    : false;

  const isExecutive = meta?.cabinClass === "EXECUTIVE";

  const classSwatch =
    meta?.cabinClass === "EXECUTIVE"
      ? "bg-[#F3E5AB]"
      : meta?.cabinClass === "BUSINESS"
        ? "bg-[#F59E0B]"
        : meta?.cabinClass === "SKYPLUS"
          ? "bg-[#818CF8]"
          : "bg-[#38BDF8]";

  const legroomDisplay =
    meta?.cabinClass === "EXECUTIVE"
      ? 'PERSONAL FLAT BED • RELAX LOUNGE • 32" 4K CINEMA'
      : meta?.cabinClass === "BUSINESS"
        ? "78 IN LIE-FLAT • USB-C / AC"
        : meta?.cabinClass === "SKYPLUS"
          ? "36 IN EXTRA • USB-C POWER"
          : "32 IN • USB-C POWER";

  return (
    <AnimatePresence>
      {isVisible && meta && (
        <motion.div
          key="seat-pov-hud"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="pointer-events-none fixed inset-0 z-20"
        >
          {/* Top-Left Architectural Back Button */}
          <div className="fixed top-16 left-4 sm:left-6">
            <motion.button
              type="button"
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              transition={{ duration: 0.18 }}
              onClick={exitSeatPov}
              className="pointer-events-auto cursor-pointer border border-white/15 bg-[#070B14]/90 px-4 py-2.5 font-mono text-[11px] font-medium tracking-[0.16em] text-[#F8FAFC] uppercase transition-colors hover:border-[#F8FAFC] hover:bg-[#F8FAFC] hover:text-[#070B14]"
            >
              ← BACK TO CABIN MAP
            </motion.button>
          </div>

          {/* Top-Right Technical Look-Around Hint Bar */}
          <div className="fixed top-16 right-4 hidden sm:right-6 sm:block">
            <motion.div
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 8 }}
              transition={{ duration: 0.18 }}
              className="flex items-center divide-x divide-white/15 border border-white/15 bg-[#070B14]/90 font-mono text-[10px] tracking-[0.18em] text-neutral-300 uppercase"
            >
              <span className="px-3.5 py-2.5 text-[#F8FAFC]">
                DRAG TO LOOK AROUND 360°
              </span>
              <span className="px-3.5 py-2.5 text-neutral-400">
                WHEEL FOV ZOOM
              </span>
              <span className="px-3.5 py-2.5 text-neutral-400">ESC EXIT</span>
            </motion.div>
          </div>

          {/* Bottom-Left Precision Avionics Seat Specification Card */}
          <div className="fixed right-4 bottom-6 left-4 sm:right-auto sm:left-6">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className={`pointer-events-auto w-full max-w-md border bg-[#070B14]/92 sm:w-[404px] ${
                isExecutive ? "border-[#F3E5AB]/45" : "border-white/15"
              }`}
            >
              {/* Flagship Executive Suite Banner */}
              {isExecutive && (
                <div className="flex items-center justify-between border-b border-[#F3E5AB]/30 bg-[#F3E5AB]/12 px-4 py-2 font-mono text-[10px] font-semibold tracking-[0.2em] text-[#F3E5AB] uppercase">
                  <span>EXECUTIVE SUITE {"//"} PRIVATE RESIDENCE</span>
                  <span>1-1 FLAGSHIP</span>
                </div>
              )}

              {/* Card Header Cell */}
              <div className="flex items-stretch justify-between divide-x divide-white/15 border-b border-white/15">
                <div className="flex-1 px-4 py-3.5">
                  <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.2em] text-neutral-400 uppercase">
                    <span className={`h-2 w-2 ${classSwatch}`} />
                    <span>{meta.className}</span>
                    <span>{"//"}</span>
                    <span>{meta.seatType}</span>
                  </div>
                  <h2 className="mt-1.5 font-mono text-base font-bold tracking-tight text-[#F8FAFC] uppercase tabular-nums sm:text-lg">
                    {isExecutive
                      ? `SUITE ${meta.seatId} • ${meta.seatType}`
                      : `SEAT ${meta.seatId} • ${meta.seatType} • ${meta.className}`}
                  </h2>
                </div>
                <div className="flex flex-col items-end justify-center px-4 py-3.5">
                  <span className="font-mono text-[9px] tracking-[0.18em] text-neutral-400 uppercase">
                    FARE
                  </span>
                  <span
                    className={`mt-0.5 font-mono text-lg font-bold tabular-nums ${
                      isExecutive ? "text-[#F3E5AB]" : "text-[#F8FAFC]"
                    }`}
                  >
                    {meta.formattedPrice}
                  </span>
                </div>
              </div>

              {/* Technical Specs Matrix */}
              <dl className="divide-y divide-white/10 font-mono text-[11px] tabular-nums">
                <div className="flex items-center justify-between gap-4 px-4 py-2.5">
                  <dt className="shrink-0 tracking-[0.14em] text-neutral-400 uppercase">
                    WINDOW ALIGNMENT
                  </dt>
                  <dd className="text-right font-medium text-[#F8FAFC] uppercase">
                    {meta.windowAlignment}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-4 px-4 py-2.5">
                  <dt className="shrink-0 tracking-[0.14em] text-neutral-400 uppercase">
                    WING POSITION
                  </dt>
                  <dd className="text-right font-medium text-[#F8FAFC] uppercase">
                    {meta.wingPosition}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-4 px-4 py-2.5">
                  <dt className="shrink-0 tracking-[0.14em] text-neutral-400 uppercase">
                    {isExecutive ? "SUITE AMENITIES" : "LEGROOM"}
                  </dt>
                  <dd
                    className={`text-right font-medium ${
                      isExecutive ? "text-[#F3E5AB]" : "text-[#F8FAFC]"
                    }`}
                  >
                    {legroomDisplay}
                  </dd>
                </div>
              </dl>

              {/* Primary Monochrome / Champagne Action */}
              <div className="border-t border-white/15">
                {isBookedOccupied ? (
                  <div className="flex w-full items-center justify-center bg-[#10B981]/15 px-5 py-3.5 font-mono text-xs font-semibold tracking-widest text-[#10B981] uppercase">
                    CONFIRMED BOARDING SEAT ✓
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => toggleLockSeat(meta.seatId)}
                    className={`flex w-full cursor-pointer items-center justify-center px-5 py-3.5 font-mono text-xs font-semibold tracking-widest uppercase tabular-nums transition-colors ${
                      isLocked
                        ? "bg-[#10B981] text-[#070B14] hover:bg-[#34D399]"
                        : isExecutive
                          ? "bg-[#F3E5AB] text-[#070B14] hover:bg-[#F7ECC1]"
                          : "bg-[#F8FAFC] text-[#070B14] hover:bg-neutral-200"
                    }`}
                  >
                    {isLocked
                      ? isExecutive
                        ? "SUITE LOCKED ✓"
                        : "SEAT LOCKED ✓"
                      : isExecutive
                        ? `LOCK PRIVATE SUITE — ${meta.formattedPrice}`
                        : `LOCK THIS SEAT — ${meta.formattedPrice}`}
                  </button>
                )}
              </div>

              <div className="border-t border-white/10 px-4 py-2 text-center font-mono text-[10px] tracking-[0.18em] text-neutral-400 uppercase sm:hidden">
                DRAG TO LOOK AROUND 360°
              </div>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
