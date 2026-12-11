# Aether Air — 3D Spatial Flight Ticketing Platform

**Live Demo:** [https://aether-air-spatial-ticketing.vercel.app](https://aether-air-spatial-ticketing.vercel.app)

**Aether Air** is a real-time 60 FPS 3D spatial flight ticketing web application built with Next.js, Three.js, and React Three Fiber. It replaces static 2D airline seat grids with an interactive 3D cabin inspection workflow: passengers cruise alongside an A350-inspired custom yellow-and-navy wide-body aircraft at 35,000 ft, scroll through a smooth fuselage cutaway into a live cabin map, step directly into a 360° First-Person Seat POV to verify window alignment, wing clearance, and legroom, and complete checkout with an instant downloadable PDF boarding pass.

### 4-Tier Cabin Architecture (74 Live Seats)

| Cabin Class | Layout | Highlights | Base Fare |
| :--- | :--- | :--- | ---: |
| **Executive Suite** (`EX1`, `EX2`) | 1-1 Private Residence | Forward cockpit quiet zone, personal flat bed, lounge chair, 32" 4K cinema display, triple panoramic window bay | $3,850 |
| **Aether Suite (Business)** (`01A–03K`) | 1-2-1 | 78 in lie-flat pod, perforated double-stitched leather, privacy shell, USB-C / AC power | $1,250 |
| **SkyPlus Extra Legroom** (`04A–05F`) | 3-3 | 36 in extra pitch, forward-of-wing clearance, contoured ergonomic seating, 11.6" HD IFE | $420 |
| **Economy** (`06A–13F`) | 3-3 | 32 in pitch, waterfall-edge sculpted cushions, flush A350-style seatback IFE & compartments | $285 |

---

## Core Features

- **Scroll-Driven Cruising-to-Cutaway State Machine:** A `400vh` scroll choreography smoothly transitions from a 3/4 aerial cruising hero view through an upper-fuselage cutaway (`scrollProgress: 0.35 → 0.70`) into a locked top-down cabin seat map, set inside a custom GLSL stratosphere sky dome, seamless FBM ocean horizon shader, and asymmetric wind-sheared parallax cloud decks.
- **Real-Time 360° First-Person Seat POV:** Clicking any available seat smoothly flies the camera directly to its Blender `POV_*` anchor inside a hermetically enclosed cabin (contoured A350 overhead stowage bins, PSU strips, window reveal bezels, recessed shades, aisle path strips) with pointer drag/swipe look-around (`±140°` yaw, `±45°` pitch), scroll-wheel FOV inspection (`45°–65°`), and live clouds, ocean, and wings streaming past the cabin windows.
- **60 FPS Instanced Rendering & Procedural PBR Pipeline:** All 74 seats render via shadow-free `<instancedMesh>` draw calls with live status color-coding (Available, Selected, Hovered, Occupied, Cabin Filter dimming) paired with singleton-cached `512x512` HTML5 Canvas PBR maps (diamond-quilted & perforated leather, diagonal twill aviation textiles, flush 11.6" HD IFE flight-tracker screens, seatback USB-C/tray/mesh compartments, brushed aluminum fuselage panel seams, and custom Aether Air livery/wordmark decals).
- **Swiss Editorial / Precision Avionics HUD:** High-contrast matte `#070B14` architectural overlays with `0px` corners, `1px` structural hairlines, tabular `JetBrains Mono` telemetry, and custom vector Aether Air brand identity (zero generic glassmorphism).
- **Zero-Reload 4-Step Booking Flow & Vector PDF Boarding Pass:** Route switcher (`CGK → HND`, `CGK → DPS`, `SIN → LHR`), live seat locking, slide-over passenger checkout drawer (`QRIS`, `Virtual Account`, `Credit Card`), automatic 6-character PNR generation, real-time 3D occupancy sync, and immediate client-side vector **PDF Boarding Pass** export via `jsPDF`.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend Framework** | `Next.js (App Router)`, `React 19`, `TypeScript` |
| **3D & Graphics Engine** | `Three.js`, `React Three Fiber (R3F)`, `@react-three/drei`, `@react-three/postprocessing`, `Custom GLSL Shaders` |
| **State & Motion** | `Zustand`, `Framer Motion` |
| **Styling & Typography** | `Tailwind CSS`, `Lucide React`, `Plus Jakarta Sans`, `JetBrains Mono` |
| **Document Export** | `jsPDF` (Client-side vector PDF Boarding Pass & QR generation) |
| **3D Asset Pipeline** | `Blender` + `BlendRelay MCP` (Draco-compressed `.glb` assets, `3.36 MB` total) |

---

## Development Workflow (Spec-Driven Rapid 3D Pipeline)

1. **Architecture & Specification:** Locked Product Requirements Document (PRD), Swiss Editorial / Precision Avionics Design System, brand identity palette (`#0B132B`, `#F2B705`, `#F8FAFC`, `#D4AF37`), and strict 3D node/anchor naming contracts (`Fuselage_Shell`, `SEAT_*`, `POV_*`).
2. **Decoupled 3D Asset Generation:** Built modular exterior aircraft (`aether_aircraft_exterior.glb`, `2.06 MB`), cabin interior (`aether_cabin_interior.glb`, `0.61 MB`), and master seat (`aether_seats_pack.glb`, `0.68 MB`) assets in Blender via BlendRelay MCP, then exported Draco-compressed `.glb` binaries directly to `public/models/` to eliminate MCP payload bottlenecks and keep total asset weight lightweight.
3. **Phased Prompt-Driven Development (PDD):** Executed modular implementation phases inside Antigravity IDE: Scaffold & State → In-Flight Environment & Scroll Cutaway → Instanced Seats & First-Person Seat POV → Spatial HUD & PDF Checkout → Shader/PBR Realism, Hermetic Cabin Sealing & Locked 60 FPS Optimization.
4. **Procedural Material & Lighting Polishing:** Offloaded high-frequency surface detail (aluminum skin seams, leather quilting, aviation fabric weaves, IFE flight-tracker UIs, PSU strips, acoustic bulkheads) to singleton-cached offscreen `<canvas>` PBR textures and a single-frame baked `<Environment resolution={256} frames={1}>` IBL studio rig.

---

## How to Install & Run Locally

### Prerequisites
- **Node.js 18+** and **npm**

### Setup & Development

```bash
git clone https://github.com/brovynrecho01/aether-air-spatial-ticketing.git
cd aether-air-spatial-ticketing
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Production Build Verification

```bash
npm run build
```

---

## License & Commercial Inquiries

This project is licensed under the **PolyForm Noncommercial License 1.0.0** — see [./LICENSE](./LICENSE) for details.

*Free for personal, educational, and technical evaluation use. Commercial usage, white-labeling, or enterprise aviation/OTA integration requires a separate commercial license. Contact the author (**Ahmad Syafii**) via GitHub or LinkedIn for licensing inquiries.*
