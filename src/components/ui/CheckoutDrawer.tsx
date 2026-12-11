"use client";

import { FormEvent, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, X } from "lucide-react";
import {
  calculateOrderTotals,
  formatUsd,
  getSeatMetadata,
  PaymentMethod,
  useBookingStore,
} from "@/store/useBookingStore";
import { downloadBoardingPassPdf } from "@/utils/generateBoardingPassPdf";

const PAYMENT_OPTIONS: Array<{
  id: PaymentMethod;
  label: string;
  code: string;
}> = [
  { id: "QRIS", label: "QRIS", code: "INSTANT QR" },
  { id: "VIRTUAL_ACCOUNT", label: "VIRTUAL ACCOUNT", code: "BANK WIRE" },
  { id: "CREDIT_CARD", label: "CREDIT CARD", code: "VISA / MC" },
];

export function CheckoutDrawer() {
  const selectedSeats = useBookingStore((state) => state.selectedSeats);
  const flightRoute = useBookingStore((state) => state.flightRoute);
  const isCheckoutOpen = useBookingStore((state) => state.isCheckoutOpen);
  const bookingConfirmation = useBookingStore(
    (state) => state.bookingConfirmation
  );
  const setCheckoutOpen = useBookingStore((state) => state.setCheckoutOpen);
  const toggleLockSeat = useBookingStore((state) => state.toggleLockSeat);
  const confirmBooking = useBookingStore((state) => state.confirmBooking);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("QRIS");
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const totals = calculateOrderTotals(selectedSeats);
  const showDock =
    selectedSeats.length > 0 && !isCheckoutOpen && !bookingConfirmation;

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isProcessing || selectedSeats.length === 0) return;

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedName || !trimmedEmail || !trimmedPhone) {
      setErrorMessage("REQUIRED: COMPLETE ALL PASSENGER FIELDS.");
      return;
    }

    setErrorMessage(null);
    setIsProcessing(true);

    // Process checkout, lock purchased seats as occupied in 3D, and immediately download PDF E-Ticket
    window.setTimeout(() => {
      const confirmation = confirmBooking(trimmedName, trimmedEmail, {
        phone: trimmedPhone,
        paymentMethod,
      });
      if (confirmation) {
        downloadBoardingPassPdf(confirmation);
      }
      setIsProcessing(false);
    }, 900);
  };

  return (
    <>
      {/* Bottom-Right Sharp Floating Checkout Dock */}
      <AnimatePresence>
        {showDock && (
          <motion.div
            key="checkout-floating-dock"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="fixed right-4 bottom-6 z-30 sm:right-6"
          >
            <div className="flex items-stretch divide-x divide-white/15 border border-white/20 bg-[#070B14]/95">
              <div className="flex flex-col justify-center px-4 py-2.5">
                <p className="font-mono text-xs font-semibold text-[#F8FAFC] uppercase tabular-nums">
                  {selectedSeats.length}{" "}
                  {selectedSeats.length === 1 ? "SEAT" : "SEATS"} SELECTED (
                  <span className="text-[#10B981]">
                    {selectedSeats.join(", ")}
                  </span>
                  )
                </p>
                <p className="mt-0.5 font-mono text-[10px] tracking-[0.14em] text-neutral-400 uppercase tabular-nums">
                  TOTAL {formatUsd(totals.total)} INCL. TAXES
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutOpen(true)}
                className="flex cursor-pointer items-center bg-[#F8FAFC] px-5 py-3 font-mono text-xs font-semibold tracking-widest text-[#070B14] uppercase transition-colors hover:bg-neutral-200"
              >
                CONTINUE TO CHECKOUT →
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Right-Side Sharp Architectural Slide-Over Drawer */}
      <AnimatePresence>
        {isCheckoutOpen && (
          <div className="fixed inset-0 z-40 flex justify-end">
            {/* Subtle dimmed scrim keeping 3D aircraft visible behind */}
            <motion.div
              key="checkout-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => {
                if (!isProcessing) setCheckoutOpen(false);
              }}
              className="absolute inset-0 bg-[#050B18]/60"
            />

            <motion.aside
              key="checkout-drawer"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
              aria-label="Flight Checkout"
              className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-white/15 bg-[#070B14]"
            >
              {/* Drawer Header */}
              <div className="flex items-stretch justify-between divide-x divide-white/15 border-b border-white/15">
                <div className="px-6 py-4">
                  <p className="font-mono text-[10px] tracking-[0.22em] text-neutral-400 uppercase">
                    INSTANT PDF E-TICKET
                  </p>
                  <h2 className="mt-1 text-base font-semibold tracking-tight text-[#F8FAFC]">
                    Complete Your Seat Booking
                  </h2>
                </div>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => setCheckoutOpen(false)}
                  aria-label="Close checkout"
                  className="flex w-14 cursor-pointer items-center justify-center text-neutral-300 transition-colors hover:bg-white/[0.08] hover:text-white disabled:opacity-40"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Scrollable Form Body */}
              <form
                onSubmit={handleSubmit}
                className="flex flex-1 flex-col overflow-y-auto"
              >
                {/* Order Summary Grid */}
                <div className="border-b border-white/15 p-6">
                  <div className="flex items-center justify-between font-mono text-xs tabular-nums">
                    <span className="font-semibold text-[#F8FAFC] uppercase">
                      {flightRoute.originCode} → {flightRoute.destinationCode}
                    </span>
                    <span className="text-neutral-300">
                      FLT {flightRoute.code}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[10px] tracking-[0.14em] text-neutral-400 uppercase tabular-nums">
                    {flightRoute.date} | GATE {flightRoute.gate} | BOARDING{" "}
                    {flightRoute.boardingTime}
                  </p>

                  <div className="mt-4 divide-y divide-white/10 border-y border-white/10">
                    {selectedSeats.length === 0 ? (
                      <p className="py-3 font-mono text-xs text-neutral-400">
                        NO SEATS LOCKED. SELECT ON CABIN MAP.
                      </p>
                    ) : (
                      selectedSeats.map((seatId) => {
                        const meta = getSeatMetadata(seatId);
                        return (
                          <div
                            key={seatId}
                            className="flex items-center justify-between py-2.5 font-mono text-xs tabular-nums"
                          >
                            <div className="flex items-center gap-2.5">
                              <span className="border border-[#10B981]/50 bg-[#10B981]/10 px-1.5 py-0.5 font-bold text-[#10B981]">
                                {seatId}
                              </span>
                              <span className="text-neutral-300 uppercase">
                                {meta.className} • {meta.seatType}
                              </span>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="font-semibold text-[#F8FAFC]">
                                {meta.formattedPrice}
                              </span>
                              <button
                                type="button"
                                disabled={isProcessing}
                                onClick={() => toggleLockSeat(seatId)}
                                aria-label={`Remove seat ${seatId}`}
                                className="cursor-pointer text-neutral-500 transition-colors hover:text-[#F8FAFC] disabled:opacity-40"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="mt-3.5 space-y-1.5 font-mono text-xs tabular-nums">
                    <div className="flex justify-between text-neutral-400">
                      <span>BASE FARE</span>
                      <span className="text-neutral-200">
                        {formatUsd(totals.baseFare)}
                      </span>
                    </div>
                    <div className="flex justify-between text-neutral-400">
                      <span>TAXES &amp; AVIATION FEES (12%)</span>
                      <span className="text-neutral-200">
                        {formatUsd(totals.taxes)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-white/15 pt-2.5 text-sm font-bold text-[#F8FAFC]">
                      <span>TOTAL DUE</span>
                      <span>{formatUsd(totals.total)}</span>
                    </div>
                  </div>
                </div>

                {/* Passenger Form Fields */}
                <div className="space-y-4 border-b border-white/15 p-6">
                  <p className="font-mono text-[10px] tracking-[0.2em] text-neutral-400 uppercase">
                    PASSENGER DETAILS
                  </p>

                  <div>
                    <label
                      htmlFor="passenger-name"
                      className="block font-mono text-[10px] tracking-[0.14em] text-neutral-300 uppercase"
                    >
                      FULL NAME (AS ON PASSPORT)
                    </label>
                    <input
                      id="passenger-name"
                      type="text"
                      required
                      disabled={isProcessing}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="ELENA VANCE"
                      className="mt-1.5 w-full rounded-none border border-white/15 bg-[#0C1220] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:font-mono placeholder:text-xs placeholder:text-neutral-600 focus:border-[#F8FAFC] focus:outline-none disabled:opacity-50"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="passenger-email"
                      className="block font-mono text-[10px] tracking-[0.14em] text-neutral-300 uppercase"
                    >
                      EMAIL ADDRESS
                    </label>
                    <input
                      id="passenger-email"
                      type="email"
                      required
                      disabled={isProcessing}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="elena.vance@aether.air"
                      className="mt-1.5 w-full rounded-none border border-white/15 bg-[#0C1220] px-3.5 py-2.5 font-mono text-xs text-[#F8FAFC] placeholder:text-neutral-600 focus:border-[#F8FAFC] focus:outline-none disabled:opacity-50"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="passenger-phone"
                      className="block font-mono text-[10px] tracking-[0.14em] text-neutral-300 uppercase"
                    >
                      WHATSAPP / PHONE
                    </label>
                    <input
                      id="passenger-phone"
                      type="tel"
                      required
                      disabled={isProcessing}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+62 812 3456 7890"
                      className="mt-1.5 w-full rounded-none border border-white/15 bg-[#0C1220] px-3.5 py-2.5 font-mono text-xs text-[#F8FAFC] placeholder:text-neutral-600 focus:border-[#F8FAFC] focus:outline-none disabled:opacity-50"
                    />
                  </div>
                </div>

                {/* Payment Method Grid */}
                <div className="p-6">
                  <p className="font-mono text-[10px] tracking-[0.2em] text-neutral-400 uppercase">
                    PAYMENT METHOD
                  </p>
                  <div className="mt-2.5 grid grid-cols-3 divide-x divide-white/15 border border-white/15">
                    {PAYMENT_OPTIONS.map((option) => {
                      const isSelected = paymentMethod === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          disabled={isProcessing}
                          onClick={() => setPaymentMethod(option.id)}
                          className={`flex cursor-pointer flex-col items-start px-3 py-3 text-left font-mono transition-colors ${
                            isSelected
                              ? "bg-[#F8FAFC] text-[#070B14]"
                              : "bg-[#070B14] text-neutral-300 hover:bg-white/[0.06]"
                          }`}
                        >
                          <span className="text-[11px] font-bold tracking-wider">
                            {option.label}
                          </span>
                          <span
                            className={`mt-1 text-[9px] tracking-[0.12em] ${
                              isSelected
                                ? "text-neutral-700"
                                : "text-neutral-500"
                            }`}
                          >
                            {option.code}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {errorMessage && (
                    <p className="mt-3 font-mono text-[11px] text-rose-400">
                      {errorMessage}
                    </p>
                  )}
                </div>

                {/* Primary Monochrome PDF Ticket CTA */}
                <div className="mt-auto border-t border-white/15 p-6">
                  <button
                    type="submit"
                    disabled={isProcessing || selectedSeats.length === 0}
                    className="flex w-full cursor-pointer items-center justify-center gap-2 bg-[#F8FAFC] px-5 py-3.5 font-mono text-xs font-semibold tracking-widest text-[#070B14] uppercase tabular-nums transition-colors hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>GENERATING PDF E-TICKET...</span>
                      </>
                    ) : (
                      <span>
                        PAY {formatUsd(totals.total)} &amp; ISSUE PDF TICKET
                      </span>
                    )}
                  </button>
                </div>
              </form>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
