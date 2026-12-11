import { jsPDF } from "jspdf";
import {
  BookingConfirmation,
  formatUsd,
  getSeatMetadata,
  isExecutiveSuiteId,
} from "@/store/useBookingStore";

const QR_SIZE = 21;

function isFinderCell(row: number, col: number): boolean {
  const inTopLeft = row < 7 && col < 7;
  const inTopRight = row < 7 && col >= QR_SIZE - 7;
  const inBottomLeft = row >= QR_SIZE - 7 && col < 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

function isFinderFilled(row: number, col: number): boolean {
  const r = row >= QR_SIZE - 7 ? row - (QR_SIZE - 7) : row;
  const c = col >= QR_SIZE - 7 ? col - (QR_SIZE - 7) : col;
  if (r === 0 || r === 6 || c === 0 || c === 6) return true;
  if (r >= 2 && r <= 4 && c >= 2 && c <= 4) return true;
  return false;
}

function drawVectorQrCode(
  doc: jsPDF,
  payload: string,
  originX: number,
  originY: number,
  boxSizeMm: number
) {
  let seed = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    seed ^= payload.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }

  // White quiet-zone background + crisp border
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(180, 192, 208);
  doc.setLineWidth(0.25);
  doc.rect(originX, originY, boxSizeMm, boxSizeMm, "FD");

  const pad = 2.2;
  const cell = (boxSizeMm - pad * 2) / QR_SIZE;

  doc.setFillColor(7, 11, 20);
  for (let r = 0; r < QR_SIZE; r++) {
    for (let c = 0; c < QR_SIZE; c++) {
      let filled = false;
      if (isFinderCell(r, c)) {
        filled = isFinderFilled(r, c);
      } else {
        const nearTopLeft = r <= 7 && c <= 7;
        const nearTopRight = r <= 7 && c >= QR_SIZE - 8;
        const nearBottomLeft = r >= QR_SIZE - 8 && c <= 7;
        if (!nearTopLeft && !nearTopRight && !nearBottomLeft) {
          seed ^= seed << 13;
          seed ^= seed >>> 17;
          seed ^= seed << 5;
          filled = (seed >>> 0) % 100 < 52;
        }
      }

      if (filled) {
        doc.rect(
          originX + pad + c * cell,
          originY + pad + r * cell,
          cell + 0.04,
          cell + 0.04,
          "F"
        );
      }
    }
  }
}

function drawVectorBarcode(
  doc: jsPDF,
  payload: string,
  x: number,
  y: number,
  width: number,
  height: number
) {
  let seed = 0x811c9dc5;
  for (let i = 0; i < payload.length; i++) {
    seed ^= payload.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }

  doc.setFillColor(7, 11, 20);
  let cursor = x;
  const endX = x + width;
  let barIdx = 0;

  while (cursor < endX - 0.6) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    const isGuard = barIdx < 2 || cursor > endX - 2.4;
    const barW = isGuard ? 0.55 : 0.35 + ((seed >>> 0) % 3) * 0.3;
    const gapW = isGuard ? 0.5 : 0.4 + (((seed >>> 8) & 3) % 3) * 0.25;

    if (cursor + barW <= endX) {
      doc.rect(cursor, y, barW, height, "F");
    }
    cursor += barW + gapW;
    barIdx++;
  }
}

function formatPaymentLabel(method: BookingConfirmation["paymentMethod"]): string {
  if (method === "QRIS") return "QRIS INSTANT";
  if (method === "VIRTUAL_ACCOUNT") return "VIRTUAL ACCOUNT";
  return "CREDIT CARD";
}

/**
 * Generates and downloads a crisp Swiss Editorial monochrome + navy
 * Aether Air Electronic Boarding Pass PDF (`AetherAir-BoardingPass-{PNR}.pdf`).
 */
export function downloadBoardingPassPdf(confirmation: BookingConfirmation): void {
  const widthMm = 216;
  const heightMm = 104;

  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: [widthMm, heightMm],
  });

  const hasExecutiveSuite = confirmation.seats.some((s) =>
    isExecutiveSuiteId(s)
  );
  const primarySeat = confirmation.seats[0];
  const headerTierLabel = hasExecutiveSuite
    ? "EXECUTIVE SUITE — PRIORITY COCKPIT ZONE"
    : primarySeat
      ? getSeatMetadata(primarySeat).className.toUpperCase()
      : "ECONOMY";
  const cabinClassLabel = hasExecutiveSuite
    ? "EXECUTIVE SUITE"
    : primarySeat
      ? getSeatMetadata(primarySeat).className.toUpperCase()
      : "ECONOMY";

  const stubSplitX = 154;

  // Clean Swiss paper-white background
  doc.setFillColor(248, 250, 252);
  doc.rect(0, 0, widthMm, heightMm, "F");

  // Outer 1px architectural frame
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.4);
  doc.rect(3, 3, widthMm - 6, heightMm - 6);

  // Top Deep Navy Avionics Header Band
  doc.setFillColor(7, 11, 20);
  doc.rect(3, 3, widthMm - 6, 15, "F");

  // Brand Square Mark + Wordmark
  if (hasExecutiveSuite) {
    doc.setFillColor(243, 229, 171); // Brushed Champagne Platinum accent
  } else {
    doc.setFillColor(248, 250, 252);
  }
  doc.rect(9, 8.8, 3.2, 3.2, "F");
  doc.setTextColor(248, 250, 252);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("AETHER AIR", 15, 11.7);

  doc.setFont("courier", "normal");
  doc.setFontSize(7.2);
  doc.setTextColor(186, 202, 224);
  doc.text(
    hasExecutiveSuite ? "PRIORITY RESIDENCE PASS" : "OFFICIAL ELECTRONIC BOARDING PASS",
    52,
    11.5
  );

  doc.setFont("courier", "bold");
  doc.setFontSize(hasExecutiveSuite ? 7.2 : 8.5);
  if (hasExecutiveSuite) {
    doc.setTextColor(243, 229, 171);
  } else {
    doc.setTextColor(248, 250, 252);
  }
  doc.text(headerTierLabel, stubSplitX - 5, 11.5, { align: "right" });
  doc.setTextColor(248, 250, 252);
  doc.setFontSize(8.5);
  doc.text(`PNR ${confirmation.pnr}`, widthMm - 9, 11.5, { align: "right" });

  // Vertical Perforated Tear Line between Main Pass & Gate Stub
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);
  for (let y = 19.5; y < heightMm - 4.5; y += 2.6) {
    doc.line(stubSplitX, y, stubSplitX, Math.min(y + 1.3, heightMm - 4.5));
  }

  // =========================================================================
  // LEFT MAIN PASS: ROUTE, PASSENGER TELEMETRY & FARE BREAKDOWN
  // =========================================================================
  doc.setTextColor(7, 11, 20);
  doc.setFont("courier", "bold");
  doc.setFontSize(26);
  doc.text(confirmation.route.originCode, 9, 31);
  doc.text(confirmation.route.destinationCode, 72, 31);

  // Route vector arrow
  doc.setDrawColor(7, 11, 20);
  doc.setLineWidth(0.5);
  doc.line(36, 28, 66, 28);
  doc.line(63.5, 26.2, 66, 28);
  doc.line(63.5, 29.8, 66, 28);

  doc.setFont("courier", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(confirmation.route.origin.toUpperCase(), 9, 36);
  doc.text(confirmation.route.destination.toUpperCase(), 72, 36);

  // Flight Status Box on upper right of main pass
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);
  doc.rect(114, 22, 34, 15);
  doc.setFont("courier", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  doc.text("FLIGHT / DATE", 117, 26);
  doc.setFont("courier", "bold");
  doc.setFontSize(9);
  doc.setTextColor(7, 11, 20);
  doc.text(confirmation.route.code, 117, 30.8);
  doc.setFont("courier", "normal");
  doc.setFontSize(7.2);
  doc.text(confirmation.route.date.toUpperCase(), 117, 34.8);

  // Hairline Data Grid (Passenger / PNR / Seat / Gate / Boarding)
  const gridY = 41;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);
  doc.line(9, gridY, stubSplitX - 6, gridY);
  doc.line(9, gridY + 16, stubSplitX - 6, gridY + 16);
  doc.line(9, gridY + 32, stubSplitX - 6, gridY + 32);

  // Row 1: Passenger Name + PNR
  doc.setFont("courier", "normal");
  doc.setFontSize(6.8);
  doc.setTextColor(100, 116, 139);
  doc.text("PASSENGER NAME", 9, gridY + 4.8);
  doc.text("BOOKING REFERENCE (PNR)", 96, gridY + 4.8);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(7, 11, 20);
  doc.text(confirmation.passengerName.toUpperCase(), 9, gridY + 11.8);

  doc.setFont("courier", "bold");
  doc.setFontSize(13);
  doc.text(confirmation.pnr, 96, gridY + 12);

  // Row 2: Cabin Class + Seat(s) + Gate + Boarding
  const row2Y = gridY + 16;
  doc.setFont("courier", "normal");
  doc.setFontSize(6.8);
  doc.setTextColor(100, 116, 139);
  doc.text("CABIN CLASS", 9, row2Y + 4.8);
  doc.text("LOCKED SEAT(S)", 50, row2Y + 4.8);
  doc.text("BOARDING GATE", 96, row2Y + 4.8);
  doc.text("BOARDING", 124, row2Y + 4.8);

  doc.setFont("courier", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(7, 11, 20);
  doc.text(cabinClassLabel, 9, row2Y + 11.8);

  doc.setTextColor(5, 122, 85);
  doc.text(confirmation.seats.join(", "), 50, row2Y + 11.8);

  doc.setTextColor(7, 11, 20);
  doc.text(confirmation.route.gate, 96, row2Y + 11.8);
  doc.text(confirmation.route.boardingTime, 124, row2Y + 11.8);

  // Bottom Row: Fare Summary & Linear Barcode
  const fareY = gridY + 35.5;
  doc.setFont("courier", "normal");
  doc.setFontSize(7.2);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `BASE FARE ${formatUsd(confirmation.baseFare)}   +   TAXES & FEES ${formatUsd(confirmation.taxes)}   •   ${formatPaymentLabel(confirmation.paymentMethod)}`,
    9,
    fareY + 2
  );

  doc.setFont("courier", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(7, 11, 20);
  doc.text(`TOTAL PAID: ${formatUsd(confirmation.totalPaid)}`, 9, fareY + 8.5);

  doc.setFont("courier", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `RECEIPT: ${confirmation.email}   |   VERIFIED 3D SEAT SELECTION`,
    9,
    fareY + 14
  );

  // Compact Vector Barcode at lower right of main pass
  const payload = `AETHER|${confirmation.pnr}|${confirmation.route.code}|${confirmation.seats.join("-")}`;
  drawVectorBarcode(doc, payload, 96, fareY + 1, 52, 13.5);

  // =========================================================================
  // RIGHT STUB: VECTOR QR CODE + GATE SUMMARY
  // =========================================================================
  const stubCenterX = stubSplitX + (widthMm - 3 - stubSplitX) / 2;
  const qrSize = 40;
  drawVectorQrCode(doc, payload, stubCenterX - qrSize / 2, 23, qrSize);

  doc.setFont("courier", "bold");
  doc.setFontSize(11);
  doc.setTextColor(7, 11, 20);
  doc.text(
    `${confirmation.route.originCode} → ${confirmation.route.destinationCode}`,
    stubCenterX,
    70.5,
    { align: "center" }
  );

  doc.setFont("courier", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(5, 122, 85);
  doc.text(`SEAT ${confirmation.seats.join(", ")}`, stubCenterX, 77, {
    align: "center",
  });

  doc.setFont("courier", "normal");
  doc.setFontSize(7.2);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `FLT ${confirmation.route.code}  •  GATE ${confirmation.route.gate}`,
    stubCenterX,
    83,
    { align: "center" }
  );
  doc.text(confirmation.route.date.toUpperCase(), stubCenterX, 88, {
    align: "center",
  });

  doc.setFontSize(6.2);
  doc.setTextColor(100, 116, 139);
  doc.text("SCAN AT PRIORITY SECURITY & GATE", stubCenterX, 95, {
    align: "center",
  });

  doc.save(`AetherAir-BoardingPass-${confirmation.pnr}.pdf`);
}
