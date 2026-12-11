import * as THREE from "three";

export interface ProceduralTextureSet {
  map?: THREE.CanvasTexture | null;
  emissiveMap?: THREE.CanvasTexture | null;
  bumpMap: THREE.CanvasTexture | null;
  roughnessMap: THREE.CanvasTexture | null;
}

// Module-level singleton caches — generated ONCE on load, zero per-frame allocation
let cachedFuselageSet: ProceduralTextureSet | null = null;
let cachedWordmarkTex: THREE.CanvasTexture | null = null;
let cachedTailEmblemTex: THREE.CanvasTexture | null = null;
let cachedWindowFrameTex: THREE.CanvasTexture | null = null;
let cachedCarpetSet: ProceduralTextureSet | null = null;
let cachedCabinWallSet: ProceduralTextureSet | null = null;
let cachedDadoGrilleSet: ProceduralTextureSet | null = null;
let cachedOverheadBinSet: ProceduralTextureSet | null = null;
let cachedPsuStripSet: ProceduralTextureSet | null = null;
let cachedBulkheadSet: ProceduralTextureSet | null = null;
let cachedExecLeatherSet: ProceduralTextureSet | null = null;
let cachedWalnutSet: ProceduralTextureSet | null = null;
let cachedCottonWeaveSet: ProceduralTextureSet | null = null;
let cachedCinemaScreenTex: THREE.CanvasTexture | null = null;
let cachedBizLeatherSet: ProceduralTextureSet | null = null;
let cachedEcoTextileSet: ProceduralTextureSet | null = null;
let cachedEcoIfeScreenTex: THREE.CanvasTexture | null = null;
let cachedEcoSeatbackSet: ProceduralTextureSet | null = null;

/**
 * Ensures any BufferGeometry has valid UV coordinates via crisp triplanar box-projection
 * when TEXCOORD_0 is missing from the GLB.
 */
export function ensureBoxProjectedUVs(
  geometry: THREE.BufferGeometry,
  uvScale = 0.5
): void {
  if (geometry.getAttribute("uv")) return;

  const pos = geometry.getAttribute("position");
  if (!pos) return;

  let norm = geometry.getAttribute("normal");
  if (!norm) {
    geometry.computeVertexNormals();
    norm = geometry.getAttribute("normal");
  }

  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const nx = norm ? Math.abs(norm.getX(i)) : 0;
    const ny = norm ? Math.abs(norm.getY(i)) : 1;
    const nz = norm ? Math.abs(norm.getZ(i)) : 0;

    if (ny >= nx && ny >= nz) {
      uvs[i * 2] = x * uvScale;
      uvs[i * 2 + 1] = z * uvScale;
    } else if (nx >= ny && nx >= nz) {
      uvs[i * 2] = z * uvScale;
      uvs[i * 2 + 1] = y * uvScale;
    } else {
      uvs[i * 2] = x * uvScale;
      uvs[i * 2 + 1] = y * uvScale;
    }
  }

  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor = false
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.repeat.set(repeatX, repeatY);
  if (isColor) {
    texture.colorSpace = THREE.SRGBColorSpace;
  }
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function createCanvas(
  width: number,
  height = width
): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  return { canvas, ctx };
}

/**
 * 1. Exterior Aerospace Aluminum Skin (512x512 singleton, UV repeat [6, 12])
 */
export function getAerospaceFuselageTextureSet(): ProceduralTextureSet {
  if (cachedFuselageSet) return cachedFuselageSet;

  const size = 512;
  const bumpPair = createCanvas(size);
  const roughPair = createCanvas(size);

  if (!bumpPair || !roughPair) {
    return { bumpMap: null, roughnessMap: null };
  }

  const bCtx = bumpPair.ctx;
  const rCtx = roughPair.ctx;

  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = "#484848";
  rCtx.fillRect(0, 0, size, size);

  const cols = 4;
  const rows = 8;
  const cellW = size / cols;
  const cellH = size / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const hash = (r * 7 + c * 13) % 11;
      const bShade = 123 + hash;
      bCtx.fillStyle = `rgb(${bShade},${bShade},${bShade})`;
      bCtx.fillRect(c * cellW, r * cellH, cellW, cellH);

      const rShade = 58 + hash * 4;
      rCtx.fillStyle = `rgb(${rShade},${rShade},${rShade})`;
      rCtx.fillRect(c * cellW, r * cellH, cellW, cellH);
    }
  }

  bCtx.lineWidth = 1.5;
  rCtx.lineWidth = 2.0;

  for (let c = 0; c < cols; c++) {
    const x = Math.round(c * cellW) + 0.5;
    bCtx.strokeStyle = "#3a3a3a";
    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.lineTo(x, size);
    bCtx.stroke();

    bCtx.strokeStyle = "#9a9a9a";
    bCtx.beginPath();
    bCtx.moveTo(x + 1.5, 0);
    bCtx.lineTo(x + 1.5, size);
    bCtx.stroke();

    rCtx.strokeStyle = "#b8b8b8";
    rCtx.beginPath();
    rCtx.moveTo(x, 0);
    rCtx.lineTo(x, size);
    rCtx.stroke();
  }

  for (let r = 0; r < rows; r++) {
    const y = Math.round(r * cellH) + 0.5;
    bCtx.strokeStyle = "#3c3c3c";
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(size, y);
    bCtx.stroke();

    bCtx.strokeStyle = "#969696";
    bCtx.beginPath();
    bCtx.moveTo(0, y + 1.5);
    bCtx.lineTo(size, y + 1.5);
    bCtx.stroke();

    rCtx.strokeStyle = "#b4b4b4";
    rCtx.beginPath();
    rCtx.moveTo(0, y);
    rCtx.lineTo(size, y);
    rCtx.stroke();
  }

  bCtx.fillStyle = "#525252";
  rCtx.fillStyle = "#949494";
  for (let r = 0; r < rows; r++) {
    const yTop = r * cellH + 5;
    const yBot = (r + 1) * cellH - 6;
    for (let x = 6; x < size; x += 12) {
      bCtx.fillRect(x, yTop, 1.5, 1.5);
      bCtx.fillRect(x, yBot, 1.5, 1.5);
      rCtx.fillRect(x, yTop, 1.5, 1.5);
      rCtx.fillRect(x, yBot, 1.5, 1.5);
    }
  }

  cachedFuselageSet = {
    bumpMap: finalizeTexture(bumpPair.canvas, 6, 12),
    roughnessMap: finalizeTexture(roughPair.canvas, 6, 12),
  };
  return cachedFuselageSet;
}

/**
 * Renders the exact canonical Aether Air Brand Monogram ("A" + dual sweeping contrails +
 * ascending jet silhouette) from the Brand Identity System specification onto a 2D canvas.
 * Source coordinate space: 70..450 (width 380) × 72..436 (height 364).
 */
function drawAetherEmblemOnCanvas(
  ctx: CanvasRenderingContext2D,
  destX: number,
  destY: number,
  destSize: number,
  variant: "on-dark" | "on-yellow"
): void {
  if (typeof Path2D === "undefined") return;

  const primaryColor = variant === "on-dark" ? "#F2B705" : "#0B132B";
  const contrailColor = "#F8FAFC";
  const scale = destSize / 380;

  ctx.save();
  ctx.translate(destX, destY);
  ctx.scale(scale, scale);
  ctx.translate(-70, -72);

  // 1. Geometric "A" Monogram (3 crisp sculpted segments)
  ctx.fillStyle = primaryColor;
  ctx.fill(
    new Path2D(
      "M254 88L128 326C146 318 176 306 205 292L254 192L284 252C301 238 318 224 333 209L254 88Z"
    )
  );
  ctx.fill(
    new Path2D(
      "M114 366L92 414C144 410 198 386 248 340C208 358 158 369 114 366Z"
    )
  );
  ctx.fill(
    new Path2D(
      "M342 268C327 286 310 306 294 328L334 402C352 411 372 415 394 414L342 268Z"
    )
  );

  // 2. Dual Sweeping Contrail Ribbons (#F8FAFC Pure White)
  const outerContrail = new Path2D(
    "M158 232C110 264 82 308 98 336C116 367 194 344 268 286C305 257 336 225 360 196C330 220 293 248 252 274C185 316 132 332 121 314C112 299 128 266 158 232Z"
  );
  const innerContrail = new Path2D(
    "M236 414C244 358 274 300 318 250C336 229 354 211 370 198C352 219 332 246 313 276C285 320 267 368 274 414H236Z"
  );

  if (variant === "on-yellow") {
    // Crisp dark-navy micro-halo around white contrails so they slice sharply across Aero Yellow fuselage paint
    ctx.strokeStyle = "#0B132B";
    ctx.lineWidth = 5.5;
    ctx.lineJoin = "round";
    ctx.stroke(outerContrail);
    ctx.stroke(innerContrail);
  }

  ctx.fillStyle = contrailColor;
  ctx.fill(outerContrail);
  ctx.fill(innerContrail);

  // 3. Ascending Commercial Jet Silhouette
  ctx.fillStyle = primaryColor;
  ctx.fill(
    new Path2D(
      "M432 114C422 117 404 127 386 143L334 148L320 160L366 168L348 186L328 186L318 196L342 200L348 224L358 214L358 194L376 176L386 222L398 208L402 158C417 140 428 124 432 114Z"
    )
  );

  ctx.restore();
}

/**
 * 2. Official "AETHER AIR" Exterior Fuselage Side Livery Wordmark (1024x256 transparent singleton).
 *    Follows the Brand Identity System: Emblem + "AETHER" (#0B132B) + "AIR" (#F8FAFC with crisp #0B132B contour).
 *    Strictly omits the "SPATIAL AVIATION PLATFORM" web header tagline on the aircraft exterior.
 */
export function getAetherWordmarkTexture(): THREE.CanvasTexture | null {
  if (cachedWordmarkTex) return cachedWordmarkTex;

  const width = 1024;
  const height = 256;
  const pair = createCanvas(width, height);
  if (!pair) return null;
  const { canvas, ctx } = pair;

  ctx.clearRect(0, 0, width, height);

  // Official Brand Monogram adapted for high contrast on Aero Yellow (#F2B705) fuselage paint
  drawAetherEmblemOnCanvas(ctx, 22, 24, 206, "on-yellow");

  // Clean Geometric Uppercase Wordmark: "AETHER" (Stratosphere Navy) + "AIR" (Pure White w/ Navy keyline)
  // NOTE: Strictly NO "SPATIAL AVIATION PLATFORM" sub-tagline on exterior fuselage livery
  ctx.font =
    '800 94px "Plus Jakarta Sans", "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.textBaseline = "middle";

  const centerY = 132;
  const tracking = 11;
  let cursorX = 256;

  // "AETHER" in Deep Stratosphere Navy (#0B132B)
  ctx.fillStyle = "#0B132B";
  for (const ch of "AETHER") {
    ctx.fillText(ch, cursorX, centerY);
    cursorX += ctx.measureText(ch).width + tracking;
  }

  // Clean word gap between AETHER and AIR
  cursorX += 26;

  // "AIR" in Pure White (#F8FAFC) with crisp Stratosphere Navy (#0B132B) keyline for razor-sharp legibility on yellow
  ctx.lineWidth = 6.5;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#0B132B";
  ctx.fillStyle = "#F8FAFC";
  for (const ch of "AIR") {
    ctx.strokeText(ch, cursorX, centerY);
    ctx.fillText(ch, cursorX, centerY);
    cursorX += ctx.measureText(ch).width + tracking;
  }

  cachedWordmarkTex = finalizeTexture(canvas, 1, 1, true);
  return cachedWordmarkTex;
}

/**
 * 2B. Official Full-Color Brand Emblem for the Deep Stratosphere Navy (#0B132B) Vertical Tail Stabilizer
 *     (512x512 transparent singleton: Aero Yellow #F2B705 "A" + Pure White #F8FAFC contrails + Yellow jet).
 */
export function getAetherTailEmblemTexture(): THREE.CanvasTexture | null {
  if (cachedTailEmblemTex) return cachedTailEmblemTex;

  const size = 512;
  const pair = createCanvas(size, size);
  if (!pair) return null;
  const { canvas, ctx } = pair;

  ctx.clearRect(0, 0, size, size);
  drawAetherEmblemOnCanvas(ctx, 26, 32, 460, "on-dark");

  cachedTailEmblemTex = finalizeTexture(canvas, 1, 1, true);
  return cachedTailEmblemTex;
}

/**
 * 3. Framed Passenger Window Texture (256x256 singleton)
 */
export function getPassengerWindowFrameTexture(): THREE.CanvasTexture | null {
  if (cachedWindowFrameTex) return cachedWindowFrameTex;

  const size = 256;
  const pair = createCanvas(size);
  if (!pair) return null;
  const { canvas, ctx } = pair;

  ctx.fillStyle = "rgba(12, 24, 44, 0.42)";
  ctx.fillRect(0, 0, size, size);

  const drawRoundedRect = (
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };

  ctx.strokeStyle = "#060910";
  ctx.lineWidth = 26;
  drawRoundedRect(16, 16, size - 32, size - 32, 54);
  ctx.stroke();

  ctx.strokeStyle = "#1E293B";
  ctx.lineWidth = 7;
  drawRoundedRect(32, 32, size - 64, size - 64, 42);
  ctx.stroke();

  ctx.strokeStyle = "rgba(180, 198, 220, 0.55)";
  ctx.lineWidth = 2.5;
  drawRoundedRect(38, 38, size - 76, size - 76, 38);
  ctx.stroke();

  cachedWindowFrameTex = finalizeTexture(canvas, 1, 1, true);
  return cachedWindowFrameTex;
}

/**
 * 4. Cabin Aisle & Main Carpet (512x512 singleton, UV repeat [18, 40]):
 *    Sharp woven dark-navy ribbed aerospace carpet with cross-tuft depth.
 */
export function getCarpetTextureSet(): ProceduralTextureSet {
  if (cachedCarpetSet) return cachedCarpetSet;

  const size = 512;
  const bumpPair = createCanvas(size);
  const roughPair = createCanvas(size);

  if (!bumpPair || !roughPair) {
    return { bumpMap: null, roughnessMap: null };
  }

  const bCtx = bumpPair.ctx;
  const rCtx = roughPair.ctx;

  bCtx.fillStyle = "#747474";
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = "#ebebeb";
  rCtx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 4) {
    const ribBright = x % 8 === 0 ? 168 : 102;
    bCtx.fillStyle = `rgb(${ribBright},${ribBright},${ribBright})`;
    bCtx.fillRect(x, 0, 2, size);

    const rVal = x % 8 === 0 ? 224 : 248;
    rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    rCtx.fillRect(x, 0, 2, size);
  }

  for (let y = 0; y < size; y += 6) {
    for (let x = 0; x < size; x += 8) {
      const offset = (y / 6) % 2 === 0 ? 0 : 4;
      const tuft = 128 + (((x * 17 + y * 31) & 31) - 16);
      bCtx.fillStyle = `rgb(${tuft},${tuft},${tuft})`;
      bCtx.fillRect((x + offset) % size, y, 3, 3);

      const rTuft = 220 + ((x * 13 + y * 7) % 30);
      rCtx.fillStyle = `rgb(${rTuft},${rTuft},${rTuft})`;
      rCtx.fillRect((x + offset) % size, y, 3, 3);
    }
  }

  cachedCarpetSet = {
    bumpMap: finalizeTexture(bumpPair.canvas, 18, 40),
    roughnessMap: finalizeTexture(roughPair.canvas, 18, 40),
  };
  return cachedCarpetSet;
}

/**
 * 5. Cabin Sidewalls & Overhead Composite Panels (512x512 singleton):
 *    Matte aerospace composite micro-pebble grain + crisp architectural seam lines.
 */
export function getCabinWallTextureSet(): ProceduralTextureSet {
  if (cachedCabinWallSet) return cachedCabinWallSet;

  const size = 512;
  const bumpPair = createCanvas(size);
  const roughPair = createCanvas(size);

  if (!bumpPair || !roughPair) {
    return { bumpMap: null, roughnessMap: null };
  }

  const bCtx = bumpPair.ctx;
  const rCtx = roughPair.ctx;

  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = "#868686";
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = ((x * 37 + y * 73) ^ (x * 11 - y * 29)) & 15;
      const bShade = 122 + n;
      bCtx.fillStyle = `rgb(${bShade},${bShade},${bShade})`;
      bCtx.fillRect(x, y, 2, 2);

      const rShade = 124 + n * 2;
      rCtx.fillStyle = `rgb(${rShade},${rShade},${rShade})`;
      rCtx.fillRect(x, y, 2, 2);
    }
  }

  bCtx.strokeStyle = "#424242";
  bCtx.lineWidth = 2;
  rCtx.strokeStyle = "#dcdcdc";
  rCtx.lineWidth = 2;

  for (const pos of [1, 128, 256, 384]) {
    bCtx.beginPath();
    bCtx.moveTo(pos, 0);
    bCtx.lineTo(pos, size);
    bCtx.stroke();

    rCtx.beginPath();
    rCtx.moveTo(pos, 0);
    rCtx.lineTo(pos, size);
    rCtx.stroke();
  }

  bCtx.beginPath();
  bCtx.moveTo(0, 256);
  bCtx.lineTo(size, 256);
  bCtx.stroke();

  cachedCabinWallSet = {
    bumpMap: finalizeTexture(bumpPair.canvas, 4, 3),
    roughnessMap: finalizeTexture(roughPair.canvas, 4, 3),
  };
  return cachedCabinWallSet;
}

/**
 * 6. Sidewall Dado Panels & Lower Air-Return Ventilation Grilles (512x512 singleton):
 *    Vertical structural seams + crisp horizontal ventilation louver slats along lower edge.
 */
export function getSidewallDadoGrilleSet(): ProceduralTextureSet {
  if (cachedDadoGrilleSet) return cachedDadoGrilleSet;

  const size = 512;
  const colorPair = createCanvas(size);
  const bumpPair = createCanvas(size);
  const roughPair = createCanvas(size);

  if (!colorPair || !bumpPair || !roughPair) {
    return { map: null, bumpMap: null, roughnessMap: null };
  }

  const cCtx = colorPair.ctx;
  const bCtx = bumpPair.ctx;
  const rCtx = roughPair.ctx;

  // Upper dado matte composite grey-white (#DCE2EA)
  cCtx.fillStyle = "#DCE2EA";
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#848484";
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "#949494";
  rCtx.fillRect(0, 0, size, size);

  // Lower recessed scuff panel & horizontal air-return ventilation grille band (bottom 38%)
  const grilleTop = Math.round(size * 0.62);
  cCtx.fillStyle = "#B8C2CF";
  cCtx.fillRect(0, grilleTop, size, size - grilleTop);

  // Crisp top dado rail groove
  cCtx.fillStyle = "#7D8B9D";
  cCtx.fillRect(0, grilleTop - 4, size, 4);
  bCtx.fillStyle = "#363636";
  bCtx.fillRect(0, grilleTop - 4, size, 4);

  // Horizontal air-return ventilation louver slots
  for (let y = grilleTop + 18; y < size - 22; y += 14) {
    for (let bay = 0; bay < 2; bay++) {
      const bx = bay * 256 + 24;
      const bw = 208;
      cCtx.fillStyle = "#1E293B";
      cCtx.fillRect(bx, y, bw, 5);
      bCtx.fillStyle = "#181818";
      bCtx.fillRect(bx, y, bw, 6);
      rCtx.fillStyle = "#e6e6e6";
      rCtx.fillRect(bx, y, bw, 6);
    }
  }

  // Vertical structural panel seams
  cCtx.strokeStyle = "#8C98A8";
  cCtx.lineWidth = 2;
  bCtx.strokeStyle = "#383838";
  bCtx.lineWidth = 2.5;
  for (const x of [1, 256]) {
    cCtx.beginPath();
    cCtx.moveTo(x, 0);
    cCtx.lineTo(x, size);
    cCtx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.lineTo(x, size);
    bCtx.stroke();
  }

  cachedDadoGrilleSet = {
    map: finalizeTexture(colorPair.canvas, 10, 1, true),
    bumpMap: finalizeTexture(bumpPair.canvas, 10, 1),
    roughnessMap: finalizeTexture(roughPair.canvas, 10, 1),
  };
  return cachedDadoGrilleSet;
}

/**
 * 7. A350 Overhead Stowage Bin Bays & Brushed-Metallic Release Latches (512x512 singleton)
 */
export function getOverheadBinPanelSet(): ProceduralTextureSet {
  if (cachedOverheadBinSet) return cachedOverheadBinSet;

  const size = 512;
  const colorPair = createCanvas(size);
  const bumpPair = createCanvas(size);
  const roughPair = createCanvas(size);

  if (!colorPair || !bumpPair || !roughPair) {
    return { map: null, bumpMap: null, roughnessMap: null };
  }

  const cCtx = colorPair.ctx;
  const bCtx = bumpPair.ctx;
  const rCtx = roughPair.ctx;

  cCtx.fillStyle = "#ECEFF4";
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#828282";
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "#858585"; // ~0.52 matte aerospace composite
  rCtx.fillRect(0, 0, size, size);

  // Subtle composite micro-pebble grain
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = ((x * 29 + y * 59) ^ (x * 7)) & 9;
      const bVal = 126 + n;
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(x, y, 2, 2);
    }
  }

  // Bay divider grooves (2 stowage bin doors per tile)
  cCtx.strokeStyle = "#9BA6B6";
  cCtx.lineWidth = 3;
  bCtx.strokeStyle = "#2E2E2E";
  bCtx.lineWidth = 4;
  for (const x of [2, 256]) {
    cCtx.beginPath();
    cCtx.moveTo(x, 0);
    cCtx.lineTo(x, size);
    cCtx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.lineTo(x, size);
    bCtx.stroke();
  }

  // Recessed brushed-metallic bin release latch handles along lower edge of each bin door
  for (const bayCenter of [128, 384]) {
    // Dark recessed pocket
    cCtx.fillStyle = "#334155";
    cCtx.fillRect(bayCenter - 36, size - 78, 72, 24);
    bCtx.fillStyle = "#202020";
    bCtx.fillRect(bayCenter - 36, size - 78, 72, 24);

    // Brushed satin-aluminum latch paddle
    cCtx.fillStyle = "#CBD5E1";
    cCtx.fillRect(bayCenter - 30, size - 72, 60, 12);
    bCtx.fillStyle = "#C8C8C8";
    bCtx.fillRect(bayCenter - 30, size - 72, 60, 12);
    rCtx.fillStyle = "#363636"; // Metallic sheen on latch
    rCtx.fillRect(bayCenter - 30, size - 72, 60, 12);
  }

  // Continuous horizontal lower handrail shadow crease
  cCtx.fillStyle = "#CBD5E1";
  cCtx.fillRect(0, size - 22, size, 12);
  bCtx.fillStyle = "#484848";
  bCtx.fillRect(0, size - 24, size, 3);

  cachedOverheadBinSet = {
    map: finalizeTexture(colorPair.canvas, 6, 1, true),
    bumpMap: finalizeTexture(bumpPair.canvas, 6, 1),
    roughnessMap: finalizeTexture(roughPair.canvas, 6, 1),
  };
  return cachedOverheadBinSet;
}

/**
 * 8. Passenger Service Unit (PSU) Underside Strip (512x128 singleton):
 *    Circular AC gasper nozzles, LED reading lenses, illuminated seatbelt/no-smoking icons,
 *    and tabular seat row placards (06 ABC, 07 ABC, ...).
 */
export function getPsuStripTextureSet(): ProceduralTextureSet {
  if (cachedPsuStripSet) return cachedPsuStripSet;

  const width = 512;
  const height = 128;
  const colorPair = createCanvas(width, height);
  const emissivePair = createCanvas(width, height);
  const bumpPair = createCanvas(width, height);

  if (!colorPair || !emissivePair || !bumpPair) {
    return { map: null, emissiveMap: null, bumpMap: null, roughnessMap: null };
  }

  const cCtx = colorPair.ctx;
  const eCtx = emissivePair.ctx;
  const bCtx = bumpPair.ctx;

  cCtx.fillStyle = "#DFE5EE";
  cCtx.fillRect(0, 0, width, height);
  eCtx.fillStyle = "#000000";
  eCtx.fillRect(0, 0, width, height);
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, width, height);

  // Two complete PSU row modules per 512px tile
  const rowLabels = ["07 ABC", "08 ABC"];
  for (let m = 0; m < 2; m++) {
    const x0 = m * 256;

    // Module seam
    cCtx.strokeStyle = "#94A3B8";
    cCtx.lineWidth = 2;
    cCtx.strokeRect(x0 + 2, 4, 252, height - 8);
    bCtx.strokeStyle = "#363636";
    bCtx.lineWidth = 3;
    bCtx.strokeRect(x0 + 2, 4, 252, height - 8);

    // 3 Circular AC gasper nozzles
    for (let k = 0; k < 3; k++) {
      const gx = x0 + 38 + k * 34;
      const gy = 44;
      cCtx.fillStyle = "#64748B";
      cCtx.beginPath();
      cCtx.arc(gx, gy, 11, 0, Math.PI * 2);
      cCtx.fill();

      cCtx.fillStyle = "#1E293B";
      cCtx.beginPath();
      cCtx.arc(gx, gy, 6.5, 0, Math.PI * 2);
      cCtx.fill();

      bCtx.fillStyle = "#222222";
      bCtx.beginPath();
      bCtx.arc(gx, gy, 11, 0, Math.PI * 2);
      bCtx.fill();
    }

    // 3 Warm LED reading light lenses
    for (let k = 0; k < 3; k++) {
      const lx = x0 + 38 + k * 34;
      const ly = 86;
      cCtx.fillStyle = "#FFF8E7";
      cCtx.beginPath();
      cCtx.arc(lx, ly, 7.5, 0, Math.PI * 2);
      cCtx.fill();

      eCtx.fillStyle = "#FFF1CC";
      eCtx.beginPath();
      eCtx.arc(lx, ly, 6.5, 0, Math.PI * 2);
      eCtx.fill();
    }

    // Dark indicator window (Fasten Seatbelt + No-Smoking LEDs)
    cCtx.fillStyle = "#0F172A";
    cCtx.fillRect(x0 + 144, 26, 94, 34);

    // Illuminated cyan seatbelt icon + amber no-smoking indicator
    eCtx.fillStyle = "#38BDF8";
    eCtx.fillRect(x0 + 156, 36, 26, 14);
    eCtx.fillStyle = "#F59E0B";
    eCtx.fillRect(x0 + 196, 36, 26, 14);

    cCtx.fillStyle = "#38BDF8";
    cCtx.fillRect(x0 + 156, 36, 26, 14);
    cCtx.fillStyle = "#F59E0B";
    cCtx.fillRect(x0 + 196, 36, 26, 14);

    // Crisp dark placard with row number ("07 ABC")
    cCtx.fillStyle = "#0B132B";
    cCtx.fillRect(x0 + 144, 70, 94, 30);
    cCtx.fillStyle = "#F8FAFC";
    cCtx.font = '700 14px "JetBrains Mono", monospace';
    cCtx.fillText(rowLabels[m], x0 + 162, 90);
  }

  cachedPsuStripSet = {
    map: finalizeTexture(colorPair.canvas, 8, 1, true),
    emissiveMap: finalizeTexture(emissivePair.canvas, 8, 1, true),
    bumpMap: finalizeTexture(bumpPair.canvas, 8, 1),
    roughnessMap: null,
  };
  return cachedPsuStripSet;
}

/**
 * 9. Class Divider Bulkhead Panel (512x512 singleton):
 *    Refined dark-navy & satin walnut acoustic ribbing + brushed gold horizontal trim + backlit AETHER AIR emblem.
 */
export function getBulkheadAcousticPanelSet(): ProceduralTextureSet {
  if (cachedBulkheadSet) return cachedBulkheadSet;

  const size = 512;
  const colorPair = createCanvas(size);
  const emissivePair = createCanvas(size);
  const bumpPair = createCanvas(size);
  const roughPair = createCanvas(size);

  if (!colorPair || !emissivePair || !bumpPair || !roughPair) {
    return { map: null, emissiveMap: null, bumpMap: null, roughnessMap: null };
  }

  const cCtx = colorPair.ctx;
  const eCtx = emissivePair.ctx;
  const bCtx = bumpPair.ctx;
  const rCtx = roughPair.ctx;

  // Deep Stratosphere Navy upper acoustic panel + satin walnut lower dado
  cCtx.fillStyle = "#0E1A33";
  cCtx.fillRect(0, 0, size, size);

  cCtx.fillStyle = "#2E1E14";
  cCtx.fillRect(0, size * 0.62, size, size * 0.38);

  eCtx.fillStyle = "#000000";
  eCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = "#989898";
  rCtx.fillRect(0, 0, size, size);

  // Fine vertical acoustic fluting ribs across upper bulkhead
  for (let x = 0; x < size; x += 8) {
    cCtx.fillStyle = x % 16 === 0 ? "#132242" : "#0A1326";
    cCtx.fillRect(x, 0, 4, size * 0.6);

    bCtx.fillStyle = x % 16 === 0 ? "#A8A8A8" : "#565656";
    bCtx.fillRect(x, 0, 4, size * 0.6);
  }

  // Brushed Champagne-Gold horizontal trim bar separating navy & walnut
  const barY = Math.round(size * 0.6);
  cCtx.fillStyle = "#D4AF37";
  cCtx.fillRect(0, barY, size, 12);
  bCtx.fillStyle = "#C8C8C8";
  bCtx.fillRect(0, barY, size, 12);
  rCtx.fillStyle = "#383838";
  rCtx.fillRect(0, barY, size, 12);

  // Subtle backlit "AETHER AIR" architectural emblem centered on upper bulkhead
  cCtx.fillStyle = "#F3E5AB";
  cCtx.font = '700 32px "Plus Jakarta Sans", system-ui, sans-serif';
  cCtx.textAlign = "center";
  cCtx.fillText("AETHER AIR", size / 2, 168);

  eCtx.fillStyle = "#E8D595";
  eCtx.font = '700 32px "Plus Jakarta Sans", system-ui, sans-serif';
  eCtx.textAlign = "center";
  eCtx.fillText("AETHER AIR", size / 2, 168);

  cCtx.fillStyle = "#94A3B8";
  cCtx.font = '600 13px "JetBrains Mono", monospace';
  cCtx.fillText("A350-900  //  CABIN DIVISION", size / 2, 198);

  cachedBulkheadSet = {
    map: finalizeTexture(colorPair.canvas, 1, 1, true),
    emissiveMap: finalizeTexture(emissivePair.canvas, 1, 1, true),
    bumpMap: finalizeTexture(bumpPair.canvas, 1, 1),
    roughnessMap: finalizeTexture(roughPair.canvas, 1, 1),
  };
  return cachedBulkheadSet;
}

/**
 * 10. Executive Suite Lounge Chair (512x512 singleton): Diamond-quilted full-grain leather
 */
export function getExecutiveDiamondLeatherSet(): ProceduralTextureSet {
  if (cachedExecLeatherSet) return cachedExecLeatherSet;

  const size = 512;
  const bumpPair = createCanvas(size);
  const roughPair = createCanvas(size);

  if (!bumpPair || !roughPair) {
    return { bumpMap: null, roughnessMap: null };
  }

  const bCtx = bumpPair.ctx;
  const rCtx = roughPair.ctx;

  bCtx.fillStyle = "#969696";
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = "#666666";
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const grain = ((x * 31 + y * 57) ^ (x * 13 + y * 7)) & 15;
      const bVal = 142 + grain;
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(x, y, 2, 2);

      const rVal = 92 + grain * 2;
      rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.fillRect(x, y, 2, 2);
    }
  }

  const step = 64;
  bCtx.strokeStyle = "#484848";
  bCtx.lineWidth = 7;
  rCtx.strokeStyle = "#b8b8b8";
  rCtx.lineWidth = 6;

  for (let i = -size; i <= size * 2; i += step) {
    bCtx.beginPath();
    bCtx.moveTo(i, 0);
    bCtx.lineTo(i + size, size);
    bCtx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(i + size, 0);
    bCtx.lineTo(i, size);
    bCtx.stroke();

    rCtx.beginPath();
    rCtx.moveTo(i, 0);
    rCtx.lineTo(i + size, size);
    rCtx.stroke();

    rCtx.beginPath();
    rCtx.moveTo(i + size, 0);
    rCtx.lineTo(i, size);
    rCtx.stroke();
  }

  bCtx.strokeStyle = "#1c1c1c";
  bCtx.lineWidth = 2.2;
  bCtx.setLineDash([5, 3.5]);
  for (let i = -size; i <= size * 2; i += step) {
    bCtx.beginPath();
    bCtx.moveTo(i, 0);
    bCtx.lineTo(i + size, size);
    bCtx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(i + size, 0);
    bCtx.lineTo(i, size);
    bCtx.stroke();
  }
  bCtx.setLineDash([]);

  cachedExecLeatherSet = {
    bumpMap: finalizeTexture(bumpPair.canvas, 4, 4),
    roughnessMap: finalizeTexture(roughPair.canvas, 4, 4),
  };
  return cachedExecLeatherSet;
}

/**
 * 11. Executive Suite Dark Walnut Veneer (512x512 singleton)
 */
export function getDarkWalnutVeneerSet(): ProceduralTextureSet {
  if (cachedWalnutSet) return cachedWalnutSet;

  const size = 512;
  const colorPair = createCanvas(size);
  const bumpPair = createCanvas(size);
  const roughPair = createCanvas(size);

  if (!colorPair || !bumpPair || !roughPair) {
    return { map: null, bumpMap: null, roughnessMap: null };
  }

  const cCtx = colorPair.ctx;
  const bCtx = bumpPair.ctx;
  const rCtx = roughPair.ctx;

  cCtx.fillStyle = "#342216";
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "#6c6c6c";
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const wave =
      Math.sin(y * 0.085) * 0.5 +
      Math.sin(y * 0.24 + 1.3) * 0.32 +
      Math.cos(y * 0.62) * 0.18;
    const fine = ((y * 53) ^ (y * 19)) & 15;

    const rCol = Math.round(46 + wave * 16 + fine * 0.6);
    const gCol = Math.round(30 + wave * 11 + fine * 0.4);
    const bCol = Math.round(19 + wave * 7 + fine * 0.25);
    cCtx.fillStyle = `rgb(${rCol},${gCol},${bCol})`;
    cCtx.fillRect(0, y, size, 1);

    const bVal = Math.round(126 + wave * 14 + (fine - 7) * 1.2);
    bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bCtx.fillRect(0, y, size, 1);

    const rVal = Math.round(104 - wave * 16 + fine);
    rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    rCtx.fillRect(0, y, size, 1);
  }

  cCtx.fillStyle = "rgba(18, 10, 6, 0.35)";
  bCtx.fillStyle = "#5a5a5a";
  for (let i = 0; i < 420; i++) {
    const x = (i * 97) % size;
    const y = (i * 53 + (i % 7) * 11) % size;
    const w = 14 + (i % 28);
    cCtx.fillRect(x, y, w, 1.2);
    bCtx.fillRect(x, y, w, 1.2);
  }

  cachedWalnutSet = {
    map: finalizeTexture(colorPair.canvas, 2, 2, true),
    bumpMap: finalizeTexture(bumpPair.canvas, 2, 2),
    roughnessMap: finalizeTexture(roughPair.canvas, 2, 2),
  };
  return cachedWalnutSet;
}

/**
 * 12. Executive Suite Cotton Bed Weave (512x512 singleton)
 */
export function getCottonBedWeaveSet(): ProceduralTextureSet {
  if (cachedCottonWeaveSet) return cachedCottonWeaveSet;

  const size = 512;
  const bumpPair = createCanvas(size);
  const roughPair = createCanvas(size);

  if (!bumpPair || !roughPair) {
    return { bumpMap: null, roughnessMap: null };
  }

  const bCtx = bumpPair.ctx;
  const rCtx = roughPair.ctx;

  bCtx.fillStyle = "#848484";
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "#e0e0e0";
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 3) {
    bCtx.fillStyle = y % 6 === 0 ? "#969696" : "#767676";
    bCtx.fillRect(0, y, size, 1.5);
  }
  for (let x = 0; x < size; x += 3) {
    bCtx.fillStyle =
      x % 6 === 0 ? "rgba(165,165,165,0.45)" : "rgba(95,95,95,0.45)";
    bCtx.fillRect(x, 0, 1.5, size);
  }

  bCtx.strokeStyle = "#505050";
  bCtx.lineWidth = 3;
  rCtx.strokeStyle = "#f0f0f0";
  rCtx.lineWidth = 3;
  for (let y = 64; y < size; y += 128) {
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(size, y);
    bCtx.stroke();

    rCtx.beginPath();
    rCtx.moveTo(0, y);
    rCtx.lineTo(size, y);
    rCtx.stroke();
  }

  cachedCottonWeaveSet = {
    bumpMap: finalizeTexture(bumpPair.canvas, 4, 6),
    roughnessMap: finalizeTexture(roughPair.canvas, 4, 6),
  };
  return cachedCottonWeaveSet;
}

/**
 * 13. Executive Suite 32" 4K Cinema Emissive Map (512x256 singleton)
 */
export function getExecutiveCinemaScreenMap(): THREE.CanvasTexture | null {
  if (cachedCinemaScreenTex) return cachedCinemaScreenTex;

  const width = 512;
  const height = 256;
  const pair = createCanvas(width, height);
  if (!pair) return null;
  const { canvas, ctx } = pair;

  ctx.fillStyle = "#060C18";
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "rgba(110, 148, 184, 0.16)";
  ctx.lineWidth = 1;
  for (let x = 32; x < width; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 38);
    ctx.lineTo(x, height - 36);
    ctx.stroke();
  }
  for (let y = 52; y < height - 36; y += 36) {
    ctx.beginPath();
    ctx.moveTo(20, y);
    ctx.lineTo(width - 20, y);
    ctx.stroke();
  }

  ctx.fillStyle = "#0B1528";
  ctx.fillRect(0, 0, width, 36);
  ctx.strokeStyle = "rgba(243, 229, 171, 0.4)";
  ctx.beginPath();
  ctx.moveTo(0, 36);
  ctx.lineTo(width, 36);
  ctx.stroke();

  ctx.fillStyle = "#F3E5AB";
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.fillText("AETHER AIR  //  EXECUTIVE SUITE 4K CINEMA", 18, 23);

  ctx.fillStyle = "#93B7D8";
  ctx.font = '600 12px "JetBrains Mono", monospace';
  ctx.fillText("FL350  •  MACH 0.85", width - 166, 23);

  ctx.strokeStyle = "#F2B705";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(86, 178);
  ctx.quadraticCurveTo(256, 58, 426, 118);
  ctx.stroke();

  ctx.fillStyle = "#F8FAFC";
  ctx.beginPath();
  ctx.arc(86, 178, 4.5, 0, Math.PI * 2);
  ctx.arc(426, 118, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#F3E5AB";
  ctx.beginPath();
  ctx.arc(248, 108, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#F8FAFC";
  ctx.font = '700 16px "JetBrains Mono", monospace';
  ctx.fillText("CGK", 66, 202);
  ctx.fillText("HND", 408, 102);

  ctx.fillStyle = "#0B1528";
  ctx.fillRect(0, height - 34, width, 34);
  ctx.fillStyle = "#CBD5E1";
  ctx.font = '600 11px "JetBrains Mono", monospace';
  ctx.fillText(
    'FLT AE-704   |   ETA 06:40 JST   |   32" 4K OLED READY',
    18,
    height - 13
  );

  cachedCinemaScreenTex = finalizeTexture(canvas, 1, 1, true);
  return cachedCinemaScreenTex;
}

/**
 * 14. Business Class Double-Stitched Perforated Leather (512x512 singleton)
 */
export function getBusinessPerforatedLeatherSet(): ProceduralTextureSet {
  if (cachedBizLeatherSet) return cachedBizLeatherSet;

  const size = 512;
  const bumpPair = createCanvas(size);
  const roughPair = createCanvas(size);

  if (!bumpPair || !roughPair) {
    return { bumpMap: null, roughnessMap: null };
  }

  const bCtx = bumpPair.ctx;
  const rCtx = roughPair.ctx;

  bCtx.fillStyle = "#8c8c8c";
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "#6e6e6e";
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const grain = ((x * 29 + y * 53) ^ (x * 7 + y * 13)) & 15;
      const bVal = 132 + grain;
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(x, y, 2, 2);

      const rVal = 100 + grain * 2;
      rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.fillRect(x, y, 2, 2);
    }
  }

  bCtx.fillStyle = "#323232";
  rCtx.fillStyle = "#d8d8d8";
  for (let y = 6; y < size; y += 10) {
    const xOff = (y / 10) % 2 === 0 ? 5 : 10;
    for (let x = xOff; x < size; x += 10) {
      bCtx.beginPath();
      bCtx.arc(x, y, 1.35, 0, Math.PI * 2);
      bCtx.fill();

      rCtx.beginPath();
      rCtx.arc(x, y, 1.4, 0, Math.PI * 2);
      rCtx.fill();
    }
  }

  for (const seamY of [128, 256, 384]) {
    bCtx.strokeStyle = "#303030";
    bCtx.lineWidth = 3;
    bCtx.beginPath();
    bCtx.moveTo(0, seamY);
    bCtx.lineTo(size, seamY);
    bCtx.stroke();

    bCtx.strokeStyle = "#1a1a1a";
    bCtx.lineWidth = 1.6;
    bCtx.setLineDash([5, 3]);
    for (const off of [-6, 6]) {
      bCtx.beginPath();
      bCtx.moveTo(0, seamY + off);
      bCtx.lineTo(size, seamY + off);
      bCtx.stroke();
    }
    bCtx.setLineDash([]);

    rCtx.strokeStyle = "#c8c8c8";
    rCtx.lineWidth = 5;
    rCtx.beginPath();
    rCtx.moveTo(0, seamY);
    rCtx.lineTo(size, seamY);
    rCtx.stroke();
  }

  cachedBizLeatherSet = {
    bumpMap: finalizeTexture(bumpPair.canvas, 4, 4),
    roughnessMap: finalizeTexture(roughPair.canvas, 4, 4),
  };
  return cachedBizLeatherSet;
}

/**
 * 15. Economy & SkyPlus High-Definition Aerospace Textile PBR Set (512x512 singleton):
 *     - Albedo/Micro-AO Map: Neutral #E2E8F0 with subtle crevice darkening along stitch seams & folds
 *     - Bump Map (bumpScale 0.024): Diagonal twill/jacquard weave + double-needle perimeter seams + lumbar quilting
 *     - Roughness Map: Matte fabric center (0.90) contrasted with semi-gloss leatherette piping (0.34)
 */
export function getEconomyHerringboneTextileSet(): ProceduralTextureSet {
  if (cachedEcoTextileSet) return cachedEcoTextileSet;

  const size = 512;
  const colorPair = createCanvas(size);
  const bumpPair = createCanvas(size);
  const roughPair = createCanvas(size);

  if (!colorPair || !bumpPair || !roughPair) {
    return { map: null, bumpMap: null, roughnessMap: null };
  }

  const cCtx = colorPair.ctx;
  const bCtx = bumpPair.ctx;
  const rCtx = roughPair.ctx;

  // Neutral light-slate #E2E8F0 base so instanceColor tinting stays sharp & natural
  cCtx.fillStyle = "#E2E8F0";
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = "#7c7c7c";
  bCtx.fillRect(0, 0, size, size);

  // Matte woven fabric center (~0.90 => 230)
  rCtx.fillStyle = "rgb(230,230,230)";
  rCtx.fillRect(0, 0, size, size);

  // 1. Multi-layer diagonal twill / jacquard aviation weave
  const colW = 16;
  const step = 4;
  for (let col = 0; col < size / colW; col++) {
    const dir = col % 2 === 0 ? 1 : -1;
    const x0 = col * colW;
    for (let y = 0; y < size; y += step) {
      for (let dx = 0; dx < colW; dx += 2) {
        const phase = (y + dir * dx + size) % 12;
        const isRidge = phase < 6;
        const bShade = isRidge ? 174 : 90;
        const rShade = isRidge ? 222 : 242;
        const aoShade = isRidge ? 230 : 216;

        bCtx.fillStyle = `rgb(${bShade},${bShade},${bShade})`;
        bCtx.fillRect(x0 + dx, y, 2, step - 1);

        rCtx.fillStyle = `rgb(${rShade},${rShade},${rShade})`;
        rCtx.fillRect(x0 + dx, y, 2, step);

        cCtx.fillStyle = `rgb(${aoShade},${aoShade + 4},${aoShade + 10})`;
        cCtx.fillRect(x0 + dx, y, 2, step);
      }
    }
  }

  // 2. Contrasting semi-gloss leatherette side-bolster piping & upper headrest band (~0.34 => 87)
  rCtx.fillStyle = "rgb(87,87,87)";
  rCtx.fillRect(0, 0, 58, size);
  rCtx.fillRect(size - 58, 0, 58, size);
  rCtx.fillRect(0, 0, size, 44);

  // Slightly deeper neutral shading on side bolsters for sculptural depth
  cCtx.fillStyle = "rgba(180, 192, 208, 0.35)";
  cCtx.fillRect(0, 0, 58, size);
  cCtx.fillRect(size - 58, 0, 58, size);

  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < 58; x += 2) {
      const g = ((x * 23 + y * 41) ^ (x * 11)) & 11;
      const bVal = 136 + g;
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(x, y, 2, 2);
      bCtx.fillRect(size - 58 + x, y, 2, 2);
    }
  }

  // 3. Sharp double-needle perimeter bolster stitching + baked micro-AO crevice darkening
  for (const seamX of [58, size - 58]) {
    // Micro-AO crease darkening in albedo
    const grad = cCtx.createLinearGradient(seamX - 10, 0, seamX + 10, 0);
    grad.addColorStop(0, "rgba(15, 23, 42, 0)");
    grad.addColorStop(0.5, "rgba(15, 23, 42, 0.34)");
    grad.addColorStop(1, "rgba(15, 23, 42, 0)");
    cCtx.fillStyle = grad;
    cCtx.fillRect(seamX - 10, 0, 20, size);

    // Deep piping groove in bump
    bCtx.strokeStyle = "#202020";
    bCtx.lineWidth = 5;
    bCtx.beginPath();
    bCtx.moveTo(seamX, 0);
    bCtx.lineTo(seamX, size);
    bCtx.stroke();

    // Double-needle stitch dashes flanking seam
    bCtx.strokeStyle = "#141414";
    bCtx.lineWidth = 1.8;
    bCtx.setLineDash([5, 3]);
    for (const off of [-8, 8]) {
      bCtx.beginPath();
      bCtx.moveTo(seamX + off, 0);
      bCtx.lineTo(seamX + off, size);
      bCtx.stroke();
    }
    bCtx.setLineDash([]);
  }

  // 4. Horizontal lumbar channel quilting seams + subtle cushion fold micro-AO
  for (const seamY of [118, 224, 330, 428]) {
    const hGrad = cCtx.createLinearGradient(0, seamY - 12, 0, seamY + 12);
    hGrad.addColorStop(0, "rgba(15, 23, 42, 0)");
    hGrad.addColorStop(0.5, "rgba(15, 23, 42, 0.28)");
    hGrad.addColorStop(1, "rgba(15, 23, 42, 0)");
    cCtx.fillStyle = hGrad;
    cCtx.fillRect(58, seamY - 12, size - 116, 24);

    bCtx.strokeStyle = "#222222";
    bCtx.lineWidth = 5;
    bCtx.beginPath();
    bCtx.moveTo(58, seamY);
    bCtx.lineTo(size - 58, seamY);
    bCtx.stroke();

    bCtx.strokeStyle = "#bdbdbd";
    bCtx.lineWidth = 2;
    bCtx.beginPath();
    bCtx.moveTo(58, seamY + 4);
    bCtx.lineTo(size - 58, seamY + 4);
    bCtx.stroke();

    rCtx.strokeStyle = "rgb(245,245,245)";
    rCtx.lineWidth = 6;
    rCtx.beginPath();
    rCtx.moveTo(58, seamY);
    rCtx.lineTo(size - 58, seamY);
    rCtx.stroke();
  }

  cachedEcoTextileSet = {
    map: finalizeTexture(colorPair.canvas, 1, 1, true),
    bumpMap: finalizeTexture(bumpPair.canvas, 1, 1),
    roughnessMap: finalizeTexture(roughPair.canvas, 1, 1),
  };
  return cachedEcoTextileSet;
}

/**
 * 16. Economy 11.6" HD Seatback IFE Display UI (512x256 cached emissiveMap):
 *     Dark-mode Aether Air Flight Tracker (CGK -> HND, ALT 35,000 FT, TIME REMAINING 04:12)
 *     + cinema/audio/map dock icons.
 */
export function getEconomyIfeScreenMap(): THREE.CanvasTexture | null {
  if (cachedEcoIfeScreenTex) return cachedEcoIfeScreenTex;

  const width = 512;
  const height = 256;
  const pair = createCanvas(width, height);
  if (!pair) return null;
  const { canvas, ctx } = pair;

  // Deep avionics dark backdrop
  ctx.fillStyle = "#050A14";
  ctx.fillRect(0, 0, width, height);

  // Subtle radar grid
  ctx.strokeStyle = "rgba(56, 189, 248, 0.14)";
  ctx.lineWidth = 1;
  for (let x = 24; x < width; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 34);
    ctx.lineTo(x, height - 42);
    ctx.stroke();
  }
  for (let y = 46; y < height - 42; y += 32) {
    ctx.beginPath();
    ctx.moveTo(16, y);
    ctx.lineTo(width - 16, y);
    ctx.stroke();
  }

  // Top Flight Bar inside IFE
  ctx.fillStyle = "#0B1528";
  ctx.fillRect(0, 0, width, 34);
  ctx.fillStyle = "#F8FAFC";
  ctx.font = '700 12px "JetBrains Mono", monospace';
  ctx.fillText("AETHER AIR  //  CGK → HND", 16, 21);

  ctx.fillStyle = "#38BDF8";
  ctx.font = '600 11px "JetBrains Mono", monospace';
  ctx.fillText("ALT 35,000 FT  •  04:12 REM", width - 208, 21);

  // Flight Path Curve
  ctx.strokeStyle = "#38BDF8";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(72, 168);
  ctx.quadraticCurveTo(256, 56, 440, 114);
  ctx.stroke();

  // Origin, Aircraft Pulse, Destination
  ctx.fillStyle = "#F8FAFC";
  ctx.beginPath();
  ctx.arc(72, 168, 4.5, 0, Math.PI * 2);
  ctx.arc(440, 114, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#F2B705";
  ctx.beginPath();
  ctx.arc(272, 98, 5.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#F8FAFC";
  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.fillText("CGK", 54, 190);
  ctx.fillText("HND", 422, 98);

  // Bottom Entertainment App Dock (Movies | Audio | Map | Info)
  ctx.fillStyle = "#0B1528";
  ctx.fillRect(0, height - 42, width, 42);
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath();
  ctx.moveTo(0, height - 42);
  ctx.lineTo(width, height - 42);
  ctx.stroke();

  const dockItems = ["FLIGHT MAP", "CINEMA 4K", "AUDIO", "CABIN MENU"];
  for (let i = 0; i < dockItems.length; i++) {
    const bx = 18 + i * 122;
    const isActive = i === 0;
    ctx.fillStyle = isActive ? "#38BDF8" : "#16243B";
    ctx.fillRect(bx, height - 32, 110, 22);
    ctx.fillStyle = isActive ? "#050A14" : "#CBD5E1";
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.fillText(dockItems[i], bx + 14, height - 17);
  }

  cachedEcoIfeScreenTex = finalizeTexture(canvas, 1, 1, true);
  return cachedEcoIfeScreenTex;
}

/**
 * 17. A350 Seatback Hardware & Compartments Texture (512x512 singleton):
 *     - Under-screen control strip: USB-C / USB-A ports (glowing LED dot), 3.5mm audio jack, call/light touch icons
 *     - Bi-fold tray table outline + recessed cup-holder ring impression
 *     - Lower woven elastic mesh literature pocket + crisp safety-card top silhouette
 */
export function getEconomySeatbackHardwareSet(): ProceduralTextureSet {
  if (cachedEcoSeatbackSet) return cachedEcoSeatbackSet;

  const size = 512;
  const colorPair = createCanvas(size);
  const emissivePair = createCanvas(size);
  const bumpPair = createCanvas(size);
  const roughPair = createCanvas(size);

  if (!colorPair || !emissivePair || !bumpPair || !roughPair) {
    return {
      map: null,
      emissiveMap: null,
      bumpMap: null,
      roughnessMap: null,
    };
  }

  const cCtx = colorPair.ctx;
  const eCtx = emissivePair.ctx;
  const bCtx = bumpPair.ctx;
  const rCtx = roughPair.ctx;

  // Satin dark-slate molded polymer rear seatback shell
  cCtx.fillStyle = "#333D4D";
  cCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = "#000000";
  eCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "#6e6e6e"; // ~0.42 satin polymer
  rCtx.fillRect(0, 0, size, size);

  // 1. Under-Screen Matte-Dark Control & Port Strip (Y = 178..218)
  cCtx.fillStyle = "#111827";
  cCtx.fillRect(72, 178, 368, 36);
  bCtx.fillStyle = "#484848";
  bCtx.fillRect(72, 178, 368, 36);

  // USB-C port + glowing emerald power indicator LED
  cCtx.fillStyle = "#030712";
  cCtx.fillRect(96, 191, 24, 9);
  cCtx.fillStyle = "#10B981";
  cCtx.beginPath();
  cCtx.arc(128, 195.5, 3, 0, Math.PI * 2);
  cCtx.fill();
  eCtx.fillStyle = "#10B981";
  eCtx.beginPath();
  eCtx.arc(128, 195.5, 3.5, 0, Math.PI * 2);
  eCtx.fill();

  // USB-A port + subtle amber charge indicator
  cCtx.fillStyle = "#030712";
  cCtx.fillRect(148, 189, 26, 12);
  eCtx.fillStyle = "#F59E0B";
  eCtx.beginPath();
  eCtx.arc(182, 195, 2.5, 0, Math.PI * 2);
  eCtx.fill();

  // 3.5mm audio jack circular collar
  cCtx.strokeStyle = "#94A3B8";
  cCtx.lineWidth = 2.5;
  cCtx.beginPath();
  cCtx.arc(218, 195, 6.5, 0, Math.PI * 2);
  cCtx.stroke();
  cCtx.fillStyle = "#020617";
  cCtx.beginPath();
  cCtx.arc(218, 195, 4, 0, Math.PI * 2);
  cCtx.fill();

  // Reading light & cabin crew call touch icons (right side of control strip)
  for (let i = 0; i < 3; i++) {
    const ix = 326 + i * 34;
    cCtx.strokeStyle = "#94A3B8";
    cCtx.lineWidth = 1.6;
    cCtx.strokeRect(ix, 187, 22, 17);
    eCtx.fillStyle = i === 0 ? "#F8FAFC" : "#38BDF8";
    eCtx.beginPath();
    eCtx.arc(ix + 11, 195.5, 3, 0, Math.PI * 2);
    eCtx.fill();
  }

  // 2. Bi-Fold Tray Table Outline + Recessed Cup-Holder Ring Impression (Y = 236..368)
  cCtx.fillStyle = "#3E4A5D";
  cCtx.fillRect(58, 236, 396, 132);
  cCtx.strokeStyle = "#182130";
  cCtx.lineWidth = 5;
  cCtx.strokeRect(58, 236, 396, 132);
  bCtx.strokeStyle = "#262626";
  bCtx.lineWidth = 6;
  bCtx.strokeRect(58, 236, 396, 132);

  // Horizontal bi-fold hinge groove across middle of tray table
  cCtx.strokeStyle = "#202A3A";
  cCtx.lineWidth = 3;
  cCtx.beginPath();
  cCtx.moveTo(64, 302);
  cCtx.lineTo(448, 302);
  cCtx.stroke();
  bCtx.strokeStyle = "#383838";
  bCtx.lineWidth = 3;
  bCtx.beginPath();
  bCtx.moveTo(64, 302);
  bCtx.lineTo(448, 302);
  bCtx.stroke();

  // Subtle recessed cup-holder ring impression on right corner of tray
  cCtx.strokeStyle = "#263143";
  cCtx.lineWidth = 3;
  cCtx.beginPath();
  cCtx.arc(386, 268, 20, 0, Math.PI * 2);
  cCtx.stroke();
  bCtx.strokeStyle = "#484848";
  bCtx.lineWidth = 4;
  bCtx.beginPath();
  bCtx.arc(386, 268, 20, 0, Math.PI * 2);
  bCtx.stroke();

  // 3. Lower Literature Pocket, Crisp Safety-Card Silhouette & Woven Elastic Mesh Net (Y = 382..498)
  // Crisp yellow-and-white Aether Air safety-card top edge peeking above the mesh lip
  cCtx.fillStyle = "#E2E8F0";
  cCtx.fillRect(102, 384, 152, 32);
  cCtx.fillStyle = "#F2B705";
  cCtx.fillRect(102, 384, 152, 8);
  eCtx.fillStyle = "rgba(242, 183, 5, 0.25)";
  eCtx.fillRect(102, 384, 152, 8);

  // Secondary magazine/menu card edge
  cCtx.fillStyle = "#1E3A5F";
  cCtx.fillRect(268, 388, 136, 28);

  // Pocket base & elastic top binding band
  cCtx.fillStyle = "#1B2332";
  cCtx.fillRect(62, 404, 388, 92);
  cCtx.fillStyle = "#0F172A";
  cCtx.fillRect(62, 400, 388, 10);
  bCtx.fillStyle = "#A4A4A4";
  bCtx.fillRect(62, 400, 388, 10);

  // Woven diamond elastic mesh net texture across the lower pocket
  cCtx.strokeStyle = "#475569";
  cCtx.lineWidth = 1.6;
  bCtx.strokeStyle = "#B8B8B8";
  bCtx.lineWidth = 2;
  for (let i = -120; i < 480; i += 16) {
    cCtx.beginPath();
    cCtx.moveTo(64 + i, 410);
    cCtx.lineTo(64 + i + 86, 496);
    cCtx.stroke();

    cCtx.beginPath();
    cCtx.moveTo(64 + i + 86, 410);
    cCtx.lineTo(64 + i, 496);
    cCtx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(64 + i, 410);
    bCtx.lineTo(64 + i + 86, 496);
    bCtx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(64 + i + 86, 410);
    bCtx.lineTo(64 + i, 496);
    bCtx.stroke();
  }

  cachedEcoSeatbackSet = {
    map: finalizeTexture(colorPair.canvas, 1, 1, true),
    emissiveMap: finalizeTexture(emissivePair.canvas, 1, 1, true),
    bumpMap: finalizeTexture(bumpPair.canvas, 1, 1),
    roughnessMap: finalizeTexture(roughPair.canvas, 1, 1),
  };
  return cachedEcoSeatbackSet;
}

// Backwards-compatible aliases
export const getPerforatedLeatherTextureSet = getBusinessPerforatedLeatherSet;
export const getWovenTextileTextureSet = getEconomyHerringboneTextileSet;
