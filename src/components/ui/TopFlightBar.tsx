"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { FLIGHT_ROUTES, useBookingStore } from "@/store/useBookingStore";
import { AetherHeaderLogo } from "./AetherBrandLogo";

export function TopFlightBar() {
  const flightRoute = useBookingStore((state) => state.flightRoute);
  const setFlightRoute = useBookingStore((state) => state.setFlightRoute);
  const scrollProgress = useBookingStore((state) => state.scrollProgress);
  const cameraMode = useBookingStore((state) => state.cameraMode);

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isMenuOpen) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setIsMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMenuOpen]);

  const handleJumpToCabin = () => {
    const maxScroll = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
    window.scrollTo({ top: maxScroll * 0.88, behavior: "smooth" });
  };

  const handleBackToHero = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <header className="fixed inset-x-0 top-0 z-30 border-b border-white/15 bg-[#070B14]/92">
      <div className="flex h-14 w-full items-stretch justify-between divide-x divide-white/15">
        {/* Cell 1: Official Aether Air Primary Header Logo Lockup */}
        <button
          type="button"
          onClick={handleBackToHero}
          aria-label="Aether Air — Return to Exterior Hero"
          className="flex shrink-0 cursor-pointer items-center px-4 text-left transition-colors hover:bg-white/[0.04] sm:px-6"
        >
          <AetherHeaderLogo />
        </button>

        {/* Cell 2: Technical Flight Telemetry Strip & Route Switcher */}
        <div
          ref={dropdownRef}
          className="relative flex min-w-0 flex-1 items-stretch justify-center"
        >
          <button
            type="button"
            onClick={() => setIsMenuOpen((prev) => !prev)}
            aria-expanded={isMenuOpen}
            aria-haspopup="listbox"
            className="flex h-full w-full cursor-pointer items-center justify-center px-3 transition-colors hover:bg-white/[0.04] sm:px-6"
          >
            <div className="flex items-center divide-x divide-white/15 font-mono text-[11px] tracking-[0.12em] text-neutral-200 uppercase tabular-nums">
              <span className="px-2.5 font-semibold text-[#F8FAFC] sm:px-3.5">
                FLT {flightRoute.code}
              </span>
              <span className="px-2.5 text-[#F8FAFC] sm:px-3.5">
                {flightRoute.originCode} → {flightRoute.destinationCode}
              </span>
              <span className="hidden px-3.5 text-neutral-300 md:inline">
                {flightRoute.date.toUpperCase()}
              </span>
              <span className="hidden px-3.5 text-neutral-400 lg:inline">
                ALT 35,000 FT
              </span>
            </div>
            <ChevronDown
              className={`ml-2.5 h-3.5 w-3.5 shrink-0 text-neutral-400 transition-transform duration-150 ${
                isMenuOpen ? "rotate-180 text-[#F8FAFC]" : ""
              }`}
            />
          </button>

          <AnimatePresence>
            {isMenuOpen && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.14, ease: "easeOut" }}
                role="listbox"
                className="absolute top-full left-1/2 mt-px w-[340px] -translate-x-1/2 border border-white/15 bg-[#070B14] shadow-[0_24px_60px_rgba(0,0,0,0.75)] sm:w-[400px]"
              >
                <div className="border-b border-white/15 px-4 py-2 font-mono text-[10px] tracking-[0.2em] text-neutral-400 uppercase">
                  ACTIVE SCHEDULE // SELECT SECTOR
                </div>
                <div className="divide-y divide-white/10">
                  {FLIGHT_ROUTES.map((route) => {
                    const isActive = route.code === flightRoute.code;
                    return (
                      <button
                        key={route.code}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onClick={() => {
                          setFlightRoute(route);
                          setIsMenuOpen(false);
                        }}
                        className={`flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left transition-colors ${
                          isActive
                            ? "bg-[#F8FAFC] text-[#070B14]"
                            : "text-[#F8FAFC] hover:bg-white/[0.06]"
                        }`}
                      >
                        <div>
                          <p className="font-mono text-xs font-semibold tracking-wider uppercase tabular-nums">
                            {route.originCode} → {route.destinationCode}
                            <span
                              className={`ml-2 font-sans text-[11px] font-normal tracking-normal normal-case ${
                                isActive
                                  ? "text-neutral-700"
                                  : "text-neutral-400"
                              }`}
                            >
                              {route.origin} — {route.destination}
                            </span>
                          </p>
                          <p
                            className={`mt-1 font-mono text-[10px] tracking-[0.14em] uppercase tabular-nums ${
                              isActive ? "text-neutral-700" : "text-neutral-400"
                            }`}
                          >
                            FLT {route.code} | {route.date} | GATE {route.gate}
                          </p>
                        </div>
                        <span className="font-mono text-[10px] font-semibold tracking-widest uppercase">
                          {isActive ? "ACTIVE" : "SELECT"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Cell 3: Right Primary Action */}
        <div className="flex shrink-0 items-stretch">
          {cameraMode === "SCROLL_FLOW" && scrollProgress < 0.68 ? (
            <button
              type="button"
              onClick={handleJumpToCabin}
              className="flex cursor-pointer items-center bg-[#F8FAFC] px-5 py-3 font-mono text-xs font-semibold tracking-widest text-[#070B14] uppercase transition-colors hover:bg-neutral-200 sm:px-6"
            >
              SELECT SEAT IN 3D ↗
            </button>
          ) : cameraMode === "SCROLL_FLOW" ? (
            <button
              type="button"
              onClick={handleBackToHero}
              className="flex cursor-pointer items-center bg-[#070B14] px-5 py-3 font-mono text-xs font-medium tracking-widest text-[#F8FAFC] uppercase transition-colors hover:bg-white/[0.08] sm:px-6"
            >
              EXTERIOR VIEW ↖
            </button>
          ) : (
            <div className="flex items-center px-5 font-mono text-[11px] tracking-[0.18em] text-neutral-300 uppercase tabular-nums sm:px-6">
              POV LOCKED
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
