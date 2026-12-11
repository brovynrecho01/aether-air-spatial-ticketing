"use client";

import dynamic from "next/dynamic";
import { TopFlightBar } from "@/components/ui/TopFlightBar";
import { HeroOverlay } from "@/components/ui/HeroOverlay";
import { CabinMapHud } from "@/components/ui/CabinMapHud";
import { SeatPovHud } from "@/components/ui/SeatPovHud";
import { CheckoutDrawer } from "@/components/ui/CheckoutDrawer";
import { BoardingPassModal } from "@/components/ui/BoardingPassModal";

const SceneCanvas = dynamic(
  () =>
    import("@/components/canvas/SceneCanvas").then((mod) => mod.SceneCanvas),
  { ssr: false }
);

export default function HomePage() {
  return (
    <main className="relative w-full bg-[#050B18]">
      {/* Fixed Full-Viewport 3D WebGL Canvas */}
      <SceneCanvas />

      {/* 400vh Invisible Scroll Track driving SCROLL_FLOW choreography */}
      <div
        aria-hidden="true"
        className="pointer-events-none relative z-10 h-[400vh] w-full"
      />

      {/* Precision Avionics / Swiss Editorial 2D HUD */}
      <TopFlightBar />
      <HeroOverlay />
      <CabinMapHud />
      <SeatPovHud />
      <CheckoutDrawer />
      <BoardingPassModal />
    </main>
  );
}
