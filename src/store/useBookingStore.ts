import { create } from "zustand";

export type CameraMode = "SCROLL_FLOW" | "SEAT_POV";

export type CabinClass = "EXECUTIVE" | "BUSINESS" | "SKYPLUS" | "ECONOMY";

export type CabinFilter = "ALL" | CabinClass;

export type SeatPositionType =
  | "Private Suite (Port)"
  | "Private Suite (Starboard)"
  | "Window"
  | "Middle"
  | "Aisle";

export type PaymentMethod = "QRIS" | "VIRTUAL_ACCOUNT" | "CREDIT_CARD";

export type WindowAlignment =
  | "Triple Panoramic Window Bay"
  | "Dual Panoramic View"
  | "Full Clear View"
  | "Partial Offset View"
  | "Aisle Access"
  | "Center Seat";

export type WingPosition =
  | "Forward Nose • Cockpit Quiet Zone"
  | "Forward of Wing"
  | "Leading Edge"
  | "Over Wing"
  | "Aft of Wing";

export interface FlightRoute {
  code: string;
  origin: string;
  destination: string;
  originCode: string;
  destinationCode: string;
  date: string;
  gate: string;
  boardingTime: string;
}

export interface BookingConfirmation {
  pnr: string;
  passengerName: string;
  email: string;
  phone: string;
  paymentMethod: PaymentMethod;
  seats: string[];
  baseFare: number;
  taxes: number;
  totalPaid: number;
  route: FlightRoute;
}

export interface SeatMetadata {
  seatId: string;
  row: number;
  column: string;
  cabinClass: CabinClass;
  className: string;
  price: number;
  formattedPrice: string;
  seatType: SeatPositionType;
  windowAlignment: WindowAlignment;
  wingPosition: WingPosition;
  legroom: string;
  legroomInches: number;
  recline: string;
}

export const CABIN_PRICES: Record<CabinClass, number> = {
  EXECUTIVE: 3850,
  BUSINESS: 1250,
  SKYPLUS: 420,
  ECONOMY: 285,
};

export const CABIN_LABELS: Record<CabinClass, string> = {
  EXECUTIVE: "Executive Suite",
  BUSINESS: "Aether Suite",
  SKYPLUS: "SkyPlus",
  ECONOMY: "Economy",
};

export const TAX_RATE = 0.12;

export const FLIGHT_ROUTES: readonly FlightRoute[] = [
  {
    code: "AE-704",
    origin: "CGK (Jakarta)",
    destination: "HND (Tokyo)",
    originCode: "CGK",
    destinationCode: "HND",
    date: "18 Dec 2026",
    gate: "G14",
    boardingTime: "21:45 WIB",
  },
  {
    code: "AE-208",
    origin: "CGK (Jakarta)",
    destination: "DPS (Bali)",
    originCode: "CGK",
    destinationCode: "DPS",
    date: "21 Dec 2026",
    gate: "D07",
    boardingTime: "09:20 WIB",
  },
  {
    code: "AE-901",
    origin: "SIN (Singapore)",
    destination: "LHR (London)",
    originCode: "SIN",
    destinationCode: "LHR",
    date: "24 Dec 2026",
    gate: "B22",
    boardingTime: "23:10 SGT",
  },
];

export const DEFAULT_FLIGHT_ROUTE: FlightRoute = FLIGHT_ROUTES[0];

export const EXECUTIVE_SUITE_IDS = ["EX1", "EX2"] as const;
const BUSINESS_COLUMNS = ["A", "D", "G", "K"] as const;
const STANDARD_COLUMNS = ["A", "B", "C", "D", "E", "F"] as const;

function buildAllSeatIds(): string[] {
  const ids: string[] = [...EXECUTIVE_SUITE_IDS];

  // Business Class (Aether Suite): Rows 01–03 (1-2-1 layout: A, D, G, K) -> 12 seats
  for (let row = 1; row <= 3; row++) {
    const rowStr = String(row).padStart(2, "0");
    for (const col of BUSINESS_COLUMNS) {
      ids.push(`${rowStr}${col}`);
    }
  }

  // SkyPlus: Rows 04–05 (3-3 extra legroom layout: A–F) -> 12 seats
  for (let row = 4; row <= 5; row++) {
    const rowStr = String(row).padStart(2, "0");
    for (const col of STANDARD_COLUMNS) {
      ids.push(`${rowStr}${col}`);
    }
  }

  // Economy: Rows 06–13 (3-3 layout: A–F) -> 48 seats
  for (let row = 6; row <= 13; row++) {
    const rowStr = String(row).padStart(2, "0");
    for (const col of STANDARD_COLUMNS) {
      ids.push(`${rowStr}${col}`);
    }
  }

  return ids;
}

export const ALL_SEAT_IDS: readonly string[] = buildAllSeatIds();

/**
 * Pre-populated ~25% realistic occupied seats across Business, SkyPlus & Economy.
 * Flagship Executive Suites (EX1, EX2) stay available by default for immediate inspection & booking.
 */
export const INITIAL_OCCUPIED_SEATS: readonly string[] = [
  // Business (3 of 12)
  "01A",
  "02G",
  "03D",
  // SkyPlus (3 of 12)
  "04C",
  "04F",
  "05A",
  // Economy (12 of 48)
  "06A",
  "06D",
  "07B",
  "07C",
  "08E",
  "09A",
  "09F",
  "10C",
  "10F",
  "11D",
  "12B",
  "13E",
];

/**
 * Normalizes a seat identifier or GLB anchor node name
 * (e.g. "SEAT_EXEC_EX1", "POV_EX2", "SEAT_BIZ_01A", "7b") into canonical format ("EX1", "EX2", "01A", "07B").
 */
export function normalizeSeatId(rawSeatId: string): string {
  const upper = rawSeatId.trim().toUpperCase();

  const execMatch = upper.match(/(EX[12])$/);
  if (execMatch) {
    return execMatch[1];
  }

  const match = upper.match(/(\d{1,2})([A-K])$/);
  if (!match) {
    return upper;
  }
  const row = match[1].padStart(2, "0");
  const col = match[2];
  return `${row}${col}`;
}

export function isExecutiveSuiteId(seatId: string): boolean {
  const norm = normalizeSeatId(seatId);
  return norm === "EX1" || norm === "EX2";
}

function compareSeatIds(a: string, b: string): number {
  const aExec = isExecutiveSuiteId(a);
  const bExec = isExecutiveSuiteId(b);
  if (aExec && bExec) return a.localeCompare(b);
  if (aExec) return -1;
  if (bExec) return 1;

  const rowA = Number.parseInt(a.slice(0, 2), 10) || 0;
  const rowB = Number.parseInt(b.slice(0, 2), 10) || 0;
  if (rowA !== rowB) return rowA - rowB;
  return a.slice(2).localeCompare(b.slice(2));
}

export function formatUsd(amount: number): string {
  return `$${amount.toLocaleString("en-US")}`;
}

export function calculateOrderTotals(seats: string[]): {
  baseFare: number;
  taxes: number;
  total: number;
} {
  const baseFare = seats.reduce(
    (sum, seatId) => sum + getSeatMetadata(seatId).price,
    0
  );
  const taxes = Math.round(baseFare * TAX_RATE);
  return {
    baseFare,
    taxes,
    total: baseFare + taxes,
  };
}

function generatePnr(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `AE${suffix}`;
}

export function getSeatMetadata(rawSeatId: string): SeatMetadata {
  const seatId = normalizeSeatId(rawSeatId);

  // Flagship 1-1 Private Residence Suites (EX1 Port / EX2 Starboard)
  if (seatId === "EX1" || seatId === "EX2") {
    const price = CABIN_PRICES.EXECUTIVE;
    return {
      seatId,
      row: 0,
      column: seatId === "EX1" ? "PORT" : "STBD",
      cabinClass: "EXECUTIVE",
      className: CABIN_LABELS.EXECUTIVE,
      price,
      formattedPrice: formatUsd(price),
      seatType:
        seatId === "EX1"
          ? "Private Suite (Port)"
          : "Private Suite (Starboard)",
      windowAlignment: "Triple Panoramic Window Bay",
      wingPosition: "Forward Nose • Cockpit Quiet Zone",
      legroom: 'Personal Flat Bed • Relax Lounge • 32" 4K Cinema',
      legroomInches: 84,
      recline: "Full Private Residence",
    };
  }

  const match = seatId.match(/^(\d{2})([A-K])$/);
  const row = match ? Number.parseInt(match[1], 10) : 6;
  const column = match ? match[2] : "A";

  let cabinClass: CabinClass;
  if (row <= 3) {
    cabinClass = "BUSINESS";
  } else if (row <= 5) {
    cabinClass = "SKYPLUS";
  } else {
    cabinClass = "ECONOMY";
  }

  const price = CABIN_PRICES[cabinClass];
  const className = CABIN_LABELS[cabinClass];

  // Seat position type
  let seatType: SeatPositionType;
  if (cabinClass === "BUSINESS") {
    seatType = column === "A" || column === "K" ? "Window" : "Aisle";
  } else if (column === "A" || column === "F") {
    seatType = "Window";
  } else if (column === "C" || column === "D") {
    seatType = "Aisle";
  } else {
    seatType = "Middle";
  }

  // Window alignment realism by cabin and row
  let windowAlignment: WindowAlignment;
  if (seatType === "Window") {
    if (cabinClass === "BUSINESS") {
      windowAlignment = "Dual Panoramic View";
    } else if (row === 11) {
      windowAlignment = "Partial Offset View";
    } else {
      windowAlignment = "Full Clear View";
    }
  } else if (seatType === "Aisle") {
    windowAlignment = "Aisle Access";
  } else {
    windowAlignment = "Center Seat";
  }

  // Wing position along fuselage
  let wingPosition: WingPosition;
  if (row <= 5) {
    wingPosition = "Forward of Wing";
  } else if (row === 6) {
    wingPosition = "Leading Edge";
  } else if (row <= 10) {
    wingPosition = "Over Wing";
  } else {
    wingPosition = "Aft of Wing";
  }

  // Legroom & recline specs
  let legroom: string;
  let legroomInches: number;
  let recline: string;
  if (cabinClass === "BUSINESS") {
    legroom = "78 in Lie-Flat • USB-C & AC";
    legroomInches = 78;
    recline = "180° Full Flat";
  } else if (cabinClass === "SKYPLUS") {
    legroom = "36 in Extra • USB-C Power";
    legroomInches = 36;
    recline = "125° Deep Recline";
  } else {
    legroom = "32 in • USB-C Power";
    legroomInches = 32;
    recline = "115° Ergonomic";
  }

  return {
    seatId,
    row,
    column,
    cabinClass,
    className,
    price,
    formattedPrice: formatUsd(price),
    seatType,
    windowAlignment,
    wingPosition,
    legroom,
    legroomInches,
    recline,
  };
}

export interface ConfirmBookingOptions {
  phone?: string;
  paymentMethod?: PaymentMethod;
}

export interface EnterSeatPovOptions {
  allowOccupied?: boolean;
}

export interface BookingState {
  cameraMode: CameraMode;
  scrollProgress: number;
  activeCabinFilter: CabinFilter;
  hoveredSeatId: string | null;
  activePovSeatId: string | null;
  selectedSeats: string[];
  occupiedSeats: string[];
  flightRoute: FlightRoute;
  isCheckoutOpen: boolean;
  bookingConfirmation: BookingConfirmation | null;
}

export interface BookingActions {
  setCameraMode: (mode: CameraMode) => void;
  setScrollProgress: (progress: number) => void;
  setActiveCabinFilter: (filter: CabinFilter) => void;
  setHoveredSeatId: (seatId: string | null) => void;
  setFlightRoute: (route: FlightRoute) => void;
  setCheckoutOpen: (isOpen: boolean) => void;
  enterSeatPov: (seatId: string, options?: EnterSeatPovOptions) => void;
  exitSeatPov: () => void;
  toggleLockSeat: (seatId: string) => void;
  clearSelectedSeats: () => void;
  confirmBooking: (
    passengerName: string,
    email: string,
    options?: ConfirmBookingOptions
  ) => BookingConfirmation | null;
  resetBooking: () => void;
  getSeatMetadata: (seatId: string) => SeatMetadata;
}

export type BookingStore = BookingState & BookingActions;

export const useBookingStore = create<BookingStore>((set, get) => ({
  cameraMode: "SCROLL_FLOW",
  scrollProgress: 0,
  activeCabinFilter: "ALL",
  hoveredSeatId: null,
  activePovSeatId: null,
  selectedSeats: [],
  occupiedSeats: [...INITIAL_OCCUPIED_SEATS],
  flightRoute: { ...DEFAULT_FLIGHT_ROUTE },
  isCheckoutOpen: false,
  bookingConfirmation: null,

  setCameraMode: (mode) =>
    set((state) => ({
      cameraMode: mode,
      activePovSeatId: mode === "SCROLL_FLOW" ? null : state.activePovSeatId,
    })),

  setScrollProgress: (progress) =>
    set({
      scrollProgress: Math.max(0, Math.min(1, progress)),
    }),

  setActiveCabinFilter: (filter) =>
    set({
      activeCabinFilter: filter,
    }),

  setHoveredSeatId: (seatId) =>
    set({
      hoveredSeatId: seatId ? normalizeSeatId(seatId) : null,
    }),

  setFlightRoute: (route) =>
    set({
      flightRoute: { ...route },
      selectedSeats: [],
      isCheckoutOpen: false,
    }),

  setCheckoutOpen: (isOpen) =>
    set({
      isCheckoutOpen: isOpen,
    }),

  enterSeatPov: (rawSeatId, options) => {
    const seatId = normalizeSeatId(rawSeatId);
    const { occupiedSeats } = get();
    if (!options?.allowOccupied && occupiedSeats.includes(seatId)) {
      return;
    }
    set({
      cameraMode: "SEAT_POV",
      activePovSeatId: seatId,
      hoveredSeatId: null,
    });
  },

  exitSeatPov: () =>
    set({
      cameraMode: "SCROLL_FLOW",
      activePovSeatId: null,
    }),

  toggleLockSeat: (rawSeatId) => {
    const seatId = normalizeSeatId(rawSeatId);
    const { occupiedSeats, selectedSeats } = get();

    if (occupiedSeats.includes(seatId)) {
      return;
    }

    const exists = selectedSeats.includes(seatId);
    const nextSelected = exists
      ? selectedSeats.filter((id) => id !== seatId)
      : [...selectedSeats, seatId].sort(compareSeatIds);

    set({
      selectedSeats: nextSelected,
    });
  },

  clearSelectedSeats: () =>
    set({
      selectedSeats: [],
    }),

  confirmBooking: (passengerName, email, options) => {
    const { selectedSeats, occupiedSeats, flightRoute } = get();
    if (selectedSeats.length === 0) {
      return null;
    }

    const { baseFare, taxes, total } = calculateOrderTotals(selectedSeats);

    const confirmation: BookingConfirmation = {
      pnr: generatePnr(),
      passengerName: passengerName.trim(),
      email: email.trim(),
      phone: options?.phone?.trim() ?? "",
      paymentMethod: options?.paymentMethod ?? "CREDIT_CARD",
      seats: [...selectedSeats],
      baseFare,
      taxes,
      totalPaid: total,
      route: { ...flightRoute },
    };

    const nextOccupied = Array.from(
      new Set([...occupiedSeats, ...selectedSeats])
    ).sort(compareSeatIds);

    set({
      bookingConfirmation: confirmation,
      occupiedSeats: nextOccupied,
      selectedSeats: [],
      cameraMode: "SCROLL_FLOW",
      activePovSeatId: null,
      isCheckoutOpen: false,
    });

    return confirmation;
  },

  resetBooking: () =>
    set({
      bookingConfirmation: null,
      isCheckoutOpen: false,
    }),

  getSeatMetadata: (seatId) => getSeatMetadata(seatId),
}));
