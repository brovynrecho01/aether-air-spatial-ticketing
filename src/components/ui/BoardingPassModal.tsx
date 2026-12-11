"use client";

import { useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download } from "lucide-react";
import {
  formatUsd,
  getSeatMetadata,
  isExecutiveSuiteId,
  useBookingStore,
} from "@/store/useBookingStore";
import { downloadBoardingPassPdf } from "@/utils/generateBoardingPassPdf";

const QR_GRID_SIZE = 21;

function isFinderCell(row: number, col: number): boolean {
  const inTopLeft = row < 7 && col < 7;
  const inTopRight = row < 7 && col >= QR_GRID_SIZE - 7;
  const inBottomLeft = row >= QR_GRID_SIZE - 7 && col < 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

function isFinderFilled(row: number, col: number): boolean {
  const r = row >= QR_GRID_SIZE - 7 ? row - (QR_GRID_SIZE - 7) : row;
  const c = col >= QR_GRID_SIZE - 7 ? col - (QR_GRID_SIZE - 7) : col;
  if (r === 0 || r === 6 || c === 0 || c === 6) return true;
  if (r >= 2 && r <= 4 && c >= 2 && c <= 4) return true;
  return false;
}

function generateQrCells(payload: string): Array<{ x: number; y: number }> {
  let seed = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    seed ^= payload.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }

  const filled: Array<{ x: number; y: number }> = [];
  for (let r = 0; r < QR_GRID_SIZE; r++) {
    for (let c = 0; c < QR_GRID_SIZE; c++) {
      if (isFinderCell(r, c)) {
        if (isFinderFilled(r, c)) {
          filled.push({ x: c, y: r });
        }
        continue;
      }
      const nearTopLeft = r <= 7 && c <= 7;
      const nearTopRight = r <= 7 && c >= QR_GRID_SIZE - 8;
      const nearBottomLeft = r >= QR_GRID_SIZE - 8 && c <= 7;
      if (nearTopLeft || nearTopRight || nearBottomLeft) continue;

      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      if ((seed >>> 0) % 100 < 52) {
        filled.push({ x: c, y: r });
      }
    }
  }
  return filled;
}

function BoardingPassQrSvg({ payload }: { payload: string }) {
  const cells = useMemo(() => generateQrCells(payload), [payload]);

  return (
    <svg
      viewBox={`-1 -1 ${QR_GRID_SIZE + 2} ${QR_GRID_SIZE + 2}`}
      className="h-28 w-28 shrink-0 border border-white/20 bg-[#F8FAFC] p-1"
      role="img"
      aria-label={`Boarding pass QR code for ${payload}`}
    >
      <rect
        x={-1}
        y={-1}
        width={QR_GRID_SIZE + 2}
        height={QR_GRID_SIZE + 2}
        fill="#F8FAFC"
      />
      {cells.map((cell) => (
        <rect
          key={`${cell.x}-${cell.y}`}
          x={cell.x}
          y={cell.y}
          width={0.96}
          height={0.96}
          fill="#070B14"
        />
      ))}
    </svg>
  );
}

export function BoardingPassModal() {
  const confirmation = useBookingStore((state) => state.bookingConfirmation);
  const resetBooking = useBookingStore((state) => state.resetBooking);
  const enterSeatPov = useBookingStore((state) => state.enterSeatPov);

  const primarySeat = confirmation?.seats[0] ?? null;
  const hasExecutiveSuite = confirmation
    ? confirmation.seats.some((s) => isExecutiveSuiteId(s))
    : false;
  const primaryCabin = hasExecutiveSuite
    ? "EXECUTIVE SUITE — PRIORITY COCKPIT ZONE"
    : primarySeat
      ? getSeatMetadata(primarySeat).className
      : "CABIN";

  const handleDownloadAgain = () => {
    if (!confirmation) return;
    downloadBoardingPassPdf(confirmation);
  };

  const handleBookAnother = () => {
    resetBooking();
  };

  const handleInspectIn3d = () => {
    if (!primarySeat) return;
    resetBooking();
    enterSeatPov(primarySeat, { allowOccupied: true });
  };

  return (
    <AnimatePresence>
      {confirmation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            key="boarding-pass-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 bg-[#050B18]/80"
          />

          <motion.div
            key="boarding-pass-card"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label="Digital Boarding Pass"
            className="relative z-10 w-full max-w-md border border-white/20 bg-[#070B14] shadow-[0_32px_96px_rgba(0,0,0,0.85)]"
          >
            {/* Architectural Header Strip */}
            <div
              className={`flex items-center justify-between gap-2 border-b border-white/15 px-5 py-3 text-[#070B14] ${
                hasExecutiveSuite ? "bg-[#F3E5AB]" : "bg-[#F8FAFC]"
              }`}
            >
              <span className="shrink-0 font-mono text-[11px] font-bold tracking-[0.2em] uppercase">
                AETHER AIR {"//"} PDF E-TICKET
              </span>
              <span className="truncate font-mono text-[10px] font-semibold tracking-[0.14em] uppercase">
                {primaryCabin}
              </span>
            </div>

            {/* Monumental IATA Route Block */}
            <div className="border-b border-white/15 px-6 py-5">
              <div className="flex items-baseline justify-between">
                <div>
                  <p className="font-mono text-3xl font-bold tracking-tight text-[#F8FAFC] tabular-nums">
                    {confirmation.route.originCode}
                  </p>
                  <p className="mt-1 font-mono text-[10px] tracking-[0.12em] text-neutral-400 uppercase">
                    {confirmation.route.origin}
                  </p>
                </div>

                <div className="flex flex-1 flex-col items-center px-4">
                  <span className="font-mono text-[11px] font-semibold tracking-[0.16em] text-neutral-200 tabular-nums">
                    FLT {confirmation.route.code}
                  </span>
                  <div className="mt-2 flex w-full items-center">
                    <span className="h-px flex-1 bg-white/25" />
                    <span className="px-2 font-mono text-xs text-[#F8FAFC]">
                      →
                    </span>
                    <span className="h-px flex-1 bg-white/25" />
                  </div>
                  <span className="mt-1.5 font-mono text-[10px] tracking-[0.14em] text-neutral-400 uppercase tabular-nums">
                    {confirmation.route.date}
                  </span>
                </div>

                <div className="text-right">
                  <p className="font-mono text-3xl font-bold tracking-tight text-[#F8FAFC] tabular-nums">
                    {confirmation.route.destinationCode}
                  </p>
                  <p className="mt-1 font-mono text-[10px] tracking-[0.12em] text-neutral-400 uppercase">
                    {confirmation.route.destination}
                  </p>
                </div>
              </div>
            </div>

            {/* Strict 1px Hairline Data Matrix */}
            <div className="grid grid-cols-2 divide-x divide-y divide-white/15 border-b border-white/15 font-mono tabular-nums">
              <div className="col-span-2 px-6 py-3">
                <p className="text-[9px] tracking-[0.2em] text-neutral-400 uppercase">
                  PASSENGER NAME
                </p>
                <p className="mt-1 font-sans text-sm font-semibold text-[#F8FAFC] uppercase">
                  {confirmation.passengerName}
                </p>
              </div>

              <div className="px-6 py-3">
                <p className="text-[9px] tracking-[0.2em] text-neutral-400 uppercase">
                  PNR REFERENCE
                </p>
                <p className="mt-1 text-base font-bold tracking-[0.18em] text-[#F8FAFC]">
                  {confirmation.pnr}
                </p>
              </div>

              <div className="px-6 py-3">
                <p className="text-[9px] tracking-[0.2em] text-neutral-400 uppercase">
                  GATE / BOARDING
                </p>
                <p className="mt-1 text-sm font-semibold text-[#F8FAFC]">
                  {confirmation.route.gate} • {confirmation.route.boardingTime}
                </p>
              </div>

              <div className="px-6 py-3">
                <p className="text-[9px] tracking-[0.2em] text-neutral-400 uppercase">
                  SEAT ASSIGNMENT
                </p>
                <p className="mt-1 text-base font-bold text-[#10B981]">
                  {confirmation.seats.join(", ")}
                </p>
              </div>

              <div className="px-6 py-3">
                <p className="text-[9px] tracking-[0.2em] text-neutral-400 uppercase">
                  TOTAL SETTLED
                </p>
                <p className="mt-1 text-base font-bold text-[#F8FAFC]">
                  {formatUsd(confirmation.totalPaid)}
                </p>
              </div>
            </div>

            {/* QR Verification Block & Download Notice */}
            <div className="flex items-center justify-between gap-5 border-b border-white/15 px-6 py-5">
              <div className="space-y-1.5">
                <p className="font-mono text-[10px] font-semibold tracking-[0.18em] text-[#10B981] uppercase">
                  DOWNLOADED // AetherAir-BoardingPass-{confirmation.pnr}.pdf
                </p>
                <p className="text-xs leading-relaxed text-neutral-300">
                  Your PDF boarding pass has been saved automatically. Present
                  at Gate{" "}
                  <span className="font-mono font-semibold text-[#F8FAFC]">
                    {confirmation.route.gate}
                  </span>{" "}
                  or inspect your booked seat in 3D.
                </p>
                <button
                  type="button"
                  onClick={handleInspectIn3d}
                  className="cursor-pointer pt-1 font-mono text-[10px] tracking-[0.16em] text-neutral-200 underline underline-offset-4 uppercase transition-colors hover:text-white"
                >
                  INSPECT SEAT {primarySeat} IN 3D ↗
                </button>
              </div>
              <BoardingPassQrSvg
                payload={`${confirmation.pnr}|${confirmation.route.code}|${confirmation.seats.join("-")}`}
              />
            </div>

            {/* Two-Column Sharp Action Bar */}
            <div className="grid grid-cols-1 divide-y divide-white/15 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
              <button
                type="button"
                onClick={handleDownloadAgain}
                className="flex cursor-pointer items-center justify-center gap-2 bg-[#F8FAFC] px-4 py-3.5 font-mono text-[11px] font-semibold tracking-widest text-[#070B14] uppercase transition-colors hover:bg-neutral-200"
              >
                <Download className="h-3.5 w-3.5" />
                <span>DOWNLOAD PDF TICKET AGAIN</span>
              </button>
              <button
                type="button"
                onClick={handleBookAnother}
                className="cursor-pointer bg-[#070B14] px-4 py-3.5 font-mono text-[11px] font-medium tracking-widest text-[#F8FAFC] uppercase transition-colors hover:bg-white/[0.08]"
              >
                BOOK ANOTHER SEAT
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
