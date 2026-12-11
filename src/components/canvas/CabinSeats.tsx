"use client";

import { useEffect, useMemo, useRef } from "react";
import { ThreeEvent, useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  ALL_SEAT_IDS,
  CabinClass,
  getSeatMetadata,
  normalizeSeatId,
  useBookingStore,
} from "@/store/useBookingStore";
import {
  clearSeatPovAnchors,
  registerInteriorRoot,
  SeatPovAnchor,
  setSeatPovAnchors,
} from "@/store/seatAnchorRegistry";
import {
  ensureBoxProjectedUVs,
  getBusinessPerforatedLeatherSet,
  getCottonBedWeaveSet,
  getDarkWalnutVeneerSet,
  getEconomyHerringboneTextileSet,
  getEconomyIfeScreenMap,
  getEconomySeatbackHardwareSet,
  getExecutiveCinemaScreenMap,
  getExecutiveDiamondLeatherSet,
} from "@/utils/proceduralTextures";

const SEATS_PACK_PATH = "/models/aether_seats_pack.glb";

const COLOR_OCCUPIED = new THREE.Color("#334155");
const COLOR_SELECTED = new THREE.Color("#10B981");
const COLOR_HOVERED = new THREE.Color("#F1F5F9");
const COLOR_EXECUTIVE = new THREE.Color("#F3E5AB"); // Brushed Champagne Platinum
const COLOR_BUSINESS = new THREE.Color("#F59E0B");
const COLOR_SKYPLUS = new THREE.Color("#818CF8");
const COLOR_ECONOMY = new THREE.Color("#38BDF8");
const COLOR_DIMMED = new THREE.Color("#1E293B");

// Base camera quaternion facing forward (+Z) in Three.js camera space (cameras look down -Z)
const FORWARD_CAMERA_QUAT = new THREE.Quaternion().setFromEuler(
  new THREE.Euler(0, Math.PI, 0, "YXZ")
);

interface SeatPlacement {
  seatId: string;
  cabinClass: CabinClass;
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  scale: THREE.Vector3;
}

interface CabinSeatsProps {
  interiorScene: THREE.Object3D;
}

type SeatMeshKind = "executive" | "business" | "economy";

/**
 * Classifies GLTF sub-mesh primitives into distinct PBR material groups:
 * - Executive: 0 = Perforated Leather, 1 = Satin Privacy Shell / Walnut, 2 = Brushed Champagne Gold, 3 = Glossy Control Glass / Dark Chassis
 * - Business:  0 = Perforated Leather, 1 = Satin Privacy Shell / Walnut, 2 = Brushed Champagne Gold, 3 = Glossy IFE / Dark Chassis
 * - Economy:   0 = Woven Textile Upholstery, 1 = Satin Polymer Shell / Tray, 2 = Glossy IFE Bezel / Dark Frame
 */
function classifySeatMaterialGroup(
  materialName: string,
  kind: SeatMeshKind
): number {
  if (kind === "executive" || kind === "business") {
    if (
      materialName.includes("Leather") ||
      materialName.includes("Headrest") ||
      materialName.includes("Fabric")
    ) {
      return 0;
    }
    if (
      materialName.includes("Shell") ||
      materialName.includes("Lining") ||
      materialName.includes("Walnut") ||
      materialName.includes("Wood")
    ) {
      return 1;
    }
    if (
      materialName.includes("Champagne") ||
      materialName.includes("Gold") ||
      materialName.includes("Aluminum") ||
      materialName.includes("WarmLight")
    ) {
      return 2;
    }
    return 3;
  }

  // Economy & SkyPlus (5 material groups: 0=Textile, 1=Leatherette Headrest, 2=Seatback Shell/Hardware, 3=IFE Screen, 4=Bezel/Metal)
  if (
    materialName.includes("Headrest")
  ) {
    return 1;
  }
  if (
    materialName.includes("Fabric") ||
    materialName.includes("CenterInsert") ||
    materialName.includes("Bolster")
  ) {
    return 0;
  }
  if (materialName.includes("Shell") || materialName.includes("TrayTable")) {
    return 2;
  }
  if (materialName.includes("Screen") || materialName.includes("IFE")) {
    return 3;
  }
  return 4;
}

/**
 * Merges all mesh primitives under a GLTF seat node into a single grouped BufferGeometry
 * preserving position, normal, and UV coordinates (auto-projecting UVs when missing)
 * with an optional pre-scale for clean proportioning.
 */
function mergeNodePrimitivesWithGroups(
  root: THREE.Object3D,
  kind: SeatMeshKind,
  groupCount: number,
  preScale?: [number, number, number]
): THREE.BufferGeometry {
  root.updateWorldMatrix(true, true);
  const rootInverse = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const scaleMat = preScale
    ? new THREE.Matrix4().makeScale(preScale[0], preScale[1], preScale[2])
    : null;

  const buckets: Array<
    Array<{
      pos: Float32Array;
      norm: Float32Array;
      uv: Float32Array;
      vertCount: number;
    }>
  > = Array.from({ length: groupCount }, () => []);

  let totalVerts = 0;

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !obj.geometry) return;

    const rawGeo = obj.geometry;
    const geo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();

    const relMatrix = new THREE.Matrix4().multiplyMatrices(
      rootInverse,
      obj.matrixWorld
    );
    if (scaleMat) {
      relMatrix.premultiply(scaleMat);
    }
    geo.applyMatrix4(relMatrix);

    if (!geo.getAttribute("normal")) {
      geo.computeVertexNormals();
    }
    if (!geo.getAttribute("uv")) {
      ensureBoxProjectedUVs(geo, 1.5);
    }

    const posAttr = geo.getAttribute("position");
    const normAttr = geo.getAttribute("normal");
    const uvAttr = geo.getAttribute("uv");
    const count = posAttr.count;

    const posArr = new Float32Array(count * 3);
    const normArr = new Float32Array(count * 3);
    const uvArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const idx3 = i * 3;
      const idx2 = i * 2;
      posArr[idx3] = posAttr.getX(i);
      posArr[idx3 + 1] = posAttr.getY(i);
      posArr[idx3 + 2] = posAttr.getZ(i);

      normArr[idx3] = normAttr.getX(i);
      normArr[idx3 + 1] = normAttr.getY(i);
      normArr[idx3 + 2] = normAttr.getZ(i);

      uvArr[idx2] = uvAttr ? uvAttr.getX(i) : 0;
      uvArr[idx2 + 1] = uvAttr ? uvAttr.getY(i) : 0;
    }

    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    const groupIdx = classifySeatMaterialGroup(mat?.name ?? "", kind);

    buckets[groupIdx].push({
      pos: posArr,
      norm: normArr,
      uv: uvArr,
      vertCount: count,
    });
    totalVerts += count;
    geo.dispose();
  });

  if (totalVerts === 0) {
    return buildSculptedEconomySeatGeometry();
  }

  const mergedPos = new Float32Array(totalVerts * 3);
  const mergedNorm = new Float32Array(totalVerts * 3);
  const mergedUv = new Float32Array(totalVerts * 2);

  const merged = new THREE.BufferGeometry();
  let vertCursor = 0;

  buckets.forEach((parts, materialIndex) => {
    const groupStart = vertCursor;
    let groupVerts = 0;

    for (const part of parts) {
      mergedPos.set(part.pos, vertCursor * 3);
      mergedNorm.set(part.norm, vertCursor * 3);
      mergedUv.set(part.uv, vertCursor * 2);
      vertCursor += part.vertCount;
      groupVerts += part.vertCount;
    }

    if (groupVerts > 0) {
      merged.addGroup(groupStart, groupVerts, materialIndex);
    }
  });

  merged.setAttribute("position", new THREE.BufferAttribute(mergedPos, 3));
  merged.setAttribute("normal", new THREE.BufferAttribute(mergedNorm, 3));
  merged.setAttribute("uv", new THREE.BufferAttribute(mergedUv, 2));
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Projects clean seat-aligned UVs onto a contoured ergonomic upholstery part so
 * the 512x512 vertical bolster seam lines & semi-gloss piping align along X = ±0.22
 * and horizontal lumbar stitch channels align along the cushion/backrest span.
 */
function applySeatUpholsteryUVs(
  geo: THREE.BufferGeometry,
  axisV: "y" | "z",
  vMin: number,
  vMax: number
) {
  const pos = geo.getAttribute("position");
  const uvs = new Float32Array(pos.count * 2);
  const vSpan = Math.max(0.001, vMax - vMin);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const vCoord = axisV === "y" ? pos.getY(i) : pos.getZ(i);
    uvs[i * 2] = THREE.MathUtils.clamp((x + 0.225) / 0.45, 0, 1);
    uvs[i * 2 + 1] = THREE.MathUtils.clamp((vCoord - vMin) / vSpan, 0, 1);
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
}

function normalizeGeometryForMerge(
  raw: THREE.BufferGeometry
): THREE.BufferGeometry {
  const geo = raw.index ? raw.toNonIndexed() : raw.clone();
  if (!geo.getAttribute("normal")) {
    geo.computeVertexNormals();
  }
  if (!geo.getAttribute("uv")) {
    ensureBoxProjectedUVs(geo, 2.0);
  }
  // Keep strictly identical attribute set (position, normal, uv) for mergeGeometries
  for (const key of Object.keys(geo.attributes)) {
    if (key !== "position" && key !== "normal" && key !== "uv") {
      geo.deleteAttribute(key);
    }
  }
  raw.dispose();
  return geo;
}

/**
 * Builds an ultra-detailed, sculpted A350-style Economy / SkyPlus seat geometry
 * (Width 0.46m, Depth 0.62m, Height 1.08m, bottom-center pivot (0,0,0) facing +Z nose)
 * split into 5 clean PBR material groups for locked 60 FPS instanced rendering:
 * - Group 0: Contoured waterfall cushion, side-thigh bolsters, 8° lumbar backrest & anti-macassar drape (512x512 twill/stitch PBR)
 * - Group 1: Adjustable winged semi-gloss leatherette headrest + sleeping side bolsters
 * - Group 2: Molded satin rear seatback shell + flush hardware panel (USB-C/USB-A/3.5mm strip, bi-fold tray, cup ring, mesh literature pocket + safety card)
 * - Group 3: Flush-recessed 11.6" HD IFE monitor glass with crisp dark-mode flight tracker UI (emissiveMap unaffected by instanceColor)
 * - Group 4: Slim beveled satin-black aluminum IFE bezel, raised rotary tray twist latch, metallic coat hook, curved armrests & swept legs
 */
function buildSculptedEconomySeatGeometry(): THREE.BufferGeometry {
  const group0Parts: THREE.BufferGeometry[] = []; // Woven upholstery + anti-macassar drape
  const group1Parts: THREE.BufferGeometry[] = []; // Adjustable winged leatherette headrest
  const group2Parts: THREE.BufferGeometry[] = []; // Satin rear shell & supporting seatback compartments
  const group3Parts: THREE.BufferGeometry[] = []; // Flush 11.6" HD IFE display glass
  const group4Parts: THREE.BufferGeometry[] = []; // Satin-black aluminum bezel, twist latch, coat hook, armrests & legs

  // Shared transform placing any rear-seatback component flush on the 8° reclined backrest shell
  const applySeatbackTransform = (geo: THREE.BufferGeometry) => {
    geo.rotateX(-0.14);
    geo.translate(0, 0.72, -0.258);
  };

  // ---------------------------------------------------------------------------
  // GROUP 0: CONTOURED WATERFALL CUSHION, SIDE-THIGH BOLSTERS & LUMBAR BACKREST
  // ---------------------------------------------------------------------------

  // 1. Contoured Seat Cushion with rounded front waterfall thigh roll
  const cushionShape = new THREE.Shape();
  cushionShape.moveTo(-0.2, 0.36);
  cushionShape.lineTo(0.22, 0.37);
  cushionShape.quadraticCurveTo(0.285, 0.375, 0.285, 0.425);
  cushionShape.quadraticCurveTo(0.28, 0.475, 0.21, 0.482);
  cushionShape.quadraticCurveTo(0.02, 0.462, -0.17, 0.455);
  cushionShape.quadraticCurveTo(-0.22, 0.445, -0.2, 0.36);

  const cushionRaw = new THREE.ExtrudeGeometry(cushionShape, {
    depth: 0.355,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 6,
  });
  cushionRaw.translate(0, 0, -0.1775);
  cushionRaw.rotateY(-Math.PI / 2);
  const cushionGeo = normalizeGeometryForMerge(cushionRaw);
  cushionGeo.computeVertexNormals();
  applySeatUpholsteryUVs(cushionGeo, "z", -0.22, 0.3);
  group0Parts.push(cushionGeo);

  // 2. Sculpted Ergonomic Backrest (~8° recline + anatomical lower lumbar curve)
  const backShape = new THREE.Shape();
  backShape.moveTo(-0.18, 0.43);
  backShape.quadraticCurveTo(-0.122, 0.62, -0.162, 0.78);
  backShape.quadraticCurveTo(-0.194, 0.89, -0.224, 0.945);
  backShape.lineTo(-0.262, 0.935);
  backShape.quadraticCurveTo(-0.238, 0.72, -0.22, 0.43);
  backShape.closePath();

  const backRaw = new THREE.ExtrudeGeometry(backShape, {
    depth: 0.35,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.022,
    bevelSegments: 2,
    curveSegments: 6,
  });
  backRaw.translate(0, 0, -0.175);
  backRaw.rotateY(-Math.PI / 2);
  const backGeo = normalizeGeometryForMerge(backRaw);
  backGeo.computeVertexNormals();
  applySeatUpholsteryUVs(backGeo, "y", 0.42, 0.96);
  group0Parts.push(backGeo);

  // 3. Sculpted Side-Thigh Bolsters + Vertical Lumbar Bolsters
  for (const side of [-1, 1] as const) {
    // Contoured side-thigh cushion bolster framing seat flanks
    const thighRaw = new THREE.CapsuleGeometry(0.026, 0.34, 2, 6);
    thighRaw.rotateX(Math.PI / 2);
    thighRaw.scale(0.95, 1.12, 1.0);
    thighRaw.translate(side * 0.184, 0.456, 0.045);
    const thighGeo = normalizeGeometryForMerge(thighRaw);
    applySeatUpholsteryUVs(thighGeo, "z", -0.22, 0.3);
    group0Parts.push(thighGeo);

    // Sculpted vertical side lumbar bolster hugging backrest flanks
    const bolsterRaw = new THREE.CapsuleGeometry(0.028, 0.37, 2, 6);
    bolsterRaw.rotateX(-0.14);
    bolsterRaw.translate(side * 0.186, 0.695, -0.152);
    const bolsterGeo = normalizeGeometryForMerge(bolsterRaw);
    applySeatUpholsteryUVs(bolsterGeo, "y", 0.46, 0.93);
    group0Parts.push(bolsterGeo);
  }

  // 4. Crisp Anti-Macassar Cloth Drape hugging upper backrest / headrest crown
  const drapeShape = new THREE.Shape();
  drapeShape.moveTo(-0.205, 0.875);
  drapeShape.quadraticCurveTo(-0.18, 0.965, -0.202, 1.045);
  drapeShape.quadraticCurveTo(-0.228, 1.072, -0.264, 1.045);
  drapeShape.lineTo(-0.272, 1.032);
  drapeShape.quadraticCurveTo(-0.238, 1.055, -0.214, 1.032);
  drapeShape.quadraticCurveTo(-0.194, 0.962, -0.216, 0.875);
  drapeShape.closePath();

  const drapeRaw = new THREE.ExtrudeGeometry(drapeShape, {
    depth: 0.25,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 1,
    curveSegments: 5,
  });
  drapeRaw.translate(0, 0, -0.125);
  drapeRaw.rotateY(-Math.PI / 2);
  const drapeGeo = normalizeGeometryForMerge(drapeRaw);
  drapeGeo.computeVertexNormals();
  applySeatUpholsteryUVs(drapeGeo, "y", 0.86, 1.08);
  group0Parts.push(drapeGeo);

  // ---------------------------------------------------------------------------
  // GROUP 1: ADJUSTABLE WINGED SEMI-GLOSS LEATHERETTE HEADREST
  // ---------------------------------------------------------------------------
  const headCenterRaw = new THREE.CapsuleGeometry(0.042, 0.19, 3, 7);
  headCenterRaw.rotateZ(Math.PI / 2);
  headCenterRaw.scale(1.0, 1.55, 0.85);
  headCenterRaw.rotateX(-0.14);
  headCenterRaw.translate(0, 1.005, -0.215);
  const headCenterGeo = normalizeGeometryForMerge(headCenterRaw);
  applySeatUpholsteryUVs(headCenterGeo, "y", 0.93, 1.08);
  group1Parts.push(headCenterGeo);

  for (const side of [-1, 1] as const) {
    // Angled winged headrest side bolster cupping the passenger's head
    const wingRaw = new THREE.CapsuleGeometry(0.031, 0.1, 2, 6);
    wingRaw.scale(0.85, 1.04, 1.18);
    wingRaw.rotateX(-0.14);
    wingRaw.rotateY(side * -0.46);
    wingRaw.translate(side * 0.156, 1.005, -0.184);
    const wingGeo = normalizeGeometryForMerge(wingRaw);
    applySeatUpholsteryUVs(wingGeo, "y", 0.93, 1.08);
    group1Parts.push(wingGeo);
  }

  // ---------------------------------------------------------------------------
  // GROUP 2: A350 MOLDED REAR SEATBACK SHELL & SUPPORTING COMPARTMENTS PANEL
  // ---------------------------------------------------------------------------
  // Structural rear polymer shell backing
  const shellRaw = new THREE.BoxGeometry(0.42, 0.58, 0.028);
  applySeatbackTransform(shellRaw);
  group2Parts.push(normalizeGeometryForMerge(shellRaw));

  // Flush rear seatback hardware face mapped 1:1 to getEconomySeatbackHardwareSet():
  // Under-screen USB-C/USB-A/3.5mm/call strip, bi-fold tray table + cup ring, lower mesh literature pocket + safety card
  const rearFaceRaw = new THREE.PlaneGeometry(0.412, 0.57);
  rearFaceRaw.rotateY(Math.PI); // Faces -Z with upright non-mirrored UVs when viewed from seat behind
  rearFaceRaw.translate(0, 0, -0.0155);
  applySeatbackTransform(rearFaceRaw);
  group2Parts.push(normalizeGeometryForMerge(rearFaceRaw));

  // Subtle physical molded contour rim for the lower literature pocket lip
  const pocketLipRaw = new THREE.BoxGeometry(0.32, 0.012, 0.014);
  pocketLipRaw.translate(0, -0.165, -0.021);
  applySeatbackTransform(pocketLipRaw);
  group2Parts.push(normalizeGeometryForMerge(pocketLipRaw));

  // Lower contoured under-pan shell
  const panRaw = new THREE.BoxGeometry(0.4, 0.038, 0.44);
  panRaw.translate(0, 0.355, 0.01);
  group2Parts.push(normalizeGeometryForMerge(panRaw));

  // ---------------------------------------------------------------------------
  // GROUP 3: FLUSH-RECESSED 11.6" HD IFE MONITOR GLASS (LIVE FLIGHT TRACKER UI)
  // ---------------------------------------------------------------------------
  const ifeScreenRaw = new THREE.PlaneGeometry(0.256, 0.132);
  ifeScreenRaw.rotateY(Math.PI); // Upright left-to-right text ("AETHER AIR // CGK -> HND") from behind
  ifeScreenRaw.translate(0, 0.185, -0.0185);
  applySeatbackTransform(ifeScreenRaw);
  group3Parts.push(normalizeGeometryForMerge(ifeScreenRaw));

  // ---------------------------------------------------------------------------
  // GROUP 4: BEVELED ALUMINUM IFE BEZEL, TWIST LATCH, COAT HOOK, ARMRESTS & LEGS
  // ---------------------------------------------------------------------------
  // Slim 4-bar beveled satin-black aluminum monitor surround framing the 11.6" screen
  const bezelTopRaw = new THREE.BoxGeometry(0.276, 0.011, 0.008);
  bezelTopRaw.translate(0, 0.255, -0.018);
  applySeatbackTransform(bezelTopRaw);
  group4Parts.push(normalizeGeometryForMerge(bezelTopRaw));

  const bezelBotRaw = new THREE.BoxGeometry(0.276, 0.011, 0.008);
  bezelBotRaw.translate(0, 0.115, -0.018);
  applySeatbackTransform(bezelBotRaw);
  group4Parts.push(normalizeGeometryForMerge(bezelBotRaw));

  for (const side of [-1, 1] as const) {
    const bezelSideRaw = new THREE.BoxGeometry(0.011, 0.15, 0.008);
    bezelSideRaw.translate(side * 0.133, 0.185, -0.018);
    applySeatbackTransform(bezelSideRaw);
    group4Parts.push(normalizeGeometryForMerge(bezelSideRaw));
  }

  // Raised metallic rotary tray-table twist latch at top center of bi-fold tray
  const latchBarRaw = new THREE.CapsuleGeometry(0.006, 0.036, 2, 5);
  latchBarRaw.rotateZ(Math.PI / 2);
  latchBarRaw.translate(0, 0.031, -0.022);
  applySeatbackTransform(latchBarRaw);
  group4Parts.push(normalizeGeometryForMerge(latchBarRaw));

  const latchHubRaw = new THREE.CylinderGeometry(0.009, 0.011, 0.009, 6);
  latchHubRaw.rotateX(Math.PI / 2);
  latchHubRaw.translate(0, 0.031, -0.019);
  applySeatbackTransform(latchHubRaw);
  group4Parts.push(normalizeGeometryForMerge(latchHubRaw));

  // Small metallic rounded coat hook on upper-right rear seatback corner (-X is right from viewer behind)
  const hookStemRaw = new THREE.CylinderGeometry(0.0055, 0.0065, 0.016, 6);
  hookStemRaw.rotateX(Math.PI / 2);
  hookStemRaw.translate(-0.175, 0.238, -0.023);
  applySeatbackTransform(hookStemRaw);
  group4Parts.push(normalizeGeometryForMerge(hookStemRaw));

  const hookTipRaw = new THREE.CapsuleGeometry(0.005, 0.012, 2, 5);
  hookTipRaw.translate(-0.175, 0.244, -0.03);
  applySeatbackTransform(hookTipRaw);
  group4Parts.push(normalizeGeometryForMerge(hookTipRaw));

  // Slim curved armrests on left & right (width spans X = ±0.23 -> exact 0.46m seat width)
  const armShape = new THREE.Shape();
  armShape.moveTo(-0.17, 0.57);
  armShape.lineTo(0.17, 0.565);
  armShape.quadraticCurveTo(0.215, 0.568, 0.215, 0.592);
  armShape.quadraticCurveTo(0.21, 0.616, 0.16, 0.618);
  armShape.lineTo(-0.17, 0.625);
  armShape.closePath();

  for (const side of [-1, 1] as const) {
    const armRaw = new THREE.ExtrudeGeometry(armShape, {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.005,
      bevelSegments: 1,
      curveSegments: 4,
    });
    armRaw.translate(0, 0, -0.013);
    armRaw.rotateY(-Math.PI / 2);
    armRaw.translate(side * 0.212, 0, 0);
    group4Parts.push(normalizeGeometryForMerge(armRaw));

    // Swept aerospace aluminum leg struts (clean under-seat legroom)
    const frontLegRaw = new THREE.CylinderGeometry(0.016, 0.014, 0.37, 6);
    frontLegRaw.rotateX(0.18);
    frontLegRaw.translate(side * 0.165, 0.18, 0.13);
    group4Parts.push(normalizeGeometryForMerge(frontLegRaw));

    const rearLegRaw = new THREE.CylinderGeometry(0.016, 0.014, 0.37, 6);
    rearLegRaw.rotateX(-0.22);
    rearLegRaw.translate(side * 0.165, 0.18, -0.14);
    group4Parts.push(normalizeGeometryForMerge(rearLegRaw));

    const footRailRaw = new THREE.BoxGeometry(0.032, 0.02, 0.36);
    footRailRaw.translate(side * 0.165, 0.01, -0.01);
    group4Parts.push(normalizeGeometryForMerge(footRailRaw));
  }

  // Transverse aerospace under-seat support beam
  const crossBeamRaw = new THREE.CylinderGeometry(0.018, 0.018, 0.34, 6);
  crossBeamRaw.rotateZ(Math.PI / 2);
  crossBeamRaw.translate(0, 0.33, 0.06);
  group4Parts.push(normalizeGeometryForMerge(crossBeamRaw));

  // Merge each of the 5 material buckets cleanly via BufferGeometryUtils.mergeGeometries
  const bucketGeos: THREE.BufferGeometry[] = [];
  const groupCounts: Array<{ matIdx: number; vertCount: number }> = [];

  [group0Parts, group1Parts, group2Parts, group3Parts, group4Parts].forEach(
    (bucket, matIdx) => {
      const mergedBucket = mergeGeometries(bucket, false);
      bucket.forEach((g) => g.dispose());
      if (mergedBucket) {
        bucketGeos.push(mergedBucket);
        groupCounts.push({
          matIdx,
          vertCount: mergedBucket.getAttribute("position").count,
        });
      }
    }
  );

  const finalGeo = mergeGeometries(bucketGeos, false);
  bucketGeos.forEach((g) => g.dispose());

  if (!finalGeo) {
    const fallback = new THREE.BoxGeometry(0.46, 1.08, 0.62);
    fallback.translate(0, 0.54, 0);
    return fallback;
  }

  let cursor = 0;
  for (const g of groupCounts) {
    finalGeo.addGroup(cursor, g.vertCount, g.matIdx);
    cursor += g.vertCount;
  }

  finalGeo.computeBoundingBox();
  finalGeo.computeBoundingSphere();
  return finalGeo;
}

/**
 * Parses explicit SEAT_EXEC_*, SEAT_BIZ_*, SEAT_PLUS_*, SEAT_ECO_* and POV_* / POV_EX*
 * Empty anchors from aether_cabin_interior.glb, or synthesizes cabin-aligned anchors
 * matching the interior floor deck, forward monuments, class divider, and window bays.
 */
function extractOrSynthesizeAnchors(interiorScene: THREE.Object3D): {
  executiveSeats: SeatPlacement[];
  businessSeats: SeatPlacement[];
  economySeats: SeatPlacement[];
  povAnchors: SeatPovAnchor[];
} {
  interiorScene.updateMatrixWorld(true);
  const interiorInv = new THREE.Matrix4()
    .copy(interiorScene.matrixWorld)
    .invert();

  const executiveSeats: SeatPlacement[] = [];
  const businessSeats: SeatPlacement[] = [];
  const economySeats: SeatPlacement[] = [];
  const parsedPovMap = new Map<
    string,
    {
      localPos: THREE.Vector3;
      localQuat: THREE.Quaternion;
      anchorObject: THREE.Object3D;
    }
  >();

  const seatRegex = /^SEAT_(EXEC|BIZ|PLUS|ECO)_(EX[12]|\d{1,2}[A-K])$/i;
  const povRegex = /^POV_(EX[12]|\d{1,2}[A-K])$/i;

  interiorScene.traverse((obj) => {
    const seatMatch = obj.name.match(seatRegex);
    if (seatMatch) {
      const seatId = normalizeSeatId(seatMatch[2]);
      const meta = getSeatMetadata(seatId);

      const relMatrix = new THREE.Matrix4().multiplyMatrices(
        interiorInv,
        obj.matrixWorld
      );
      const pos = new THREE.Vector3();
      const quat = new THREE.Quaternion();
      const scl = new THREE.Vector3();
      relMatrix.decompose(pos, quat, scl);

      const placement: SeatPlacement = {
        seatId,
        cabinClass: meta.cabinClass,
        position: pos,
        quaternion: quat,
        scale: new THREE.Vector3(1, 1, 1),
      };

      if (meta.cabinClass === "EXECUTIVE") {
        executiveSeats.push(placement);
      } else if (meta.cabinClass === "BUSINESS") {
        businessSeats.push(placement);
      } else {
        economySeats.push(placement);
      }
      return;
    }

    const povMatch = obj.name.match(povRegex);
    if (povMatch) {
      const seatId = normalizeSeatId(povMatch[1]);
      const relMatrix = new THREE.Matrix4().multiplyMatrices(
        interiorInv,
        obj.matrixWorld
      );
      const pos = new THREE.Vector3();
      const quat = new THREE.Quaternion();
      const scl = new THREE.Vector3();
      relMatrix.decompose(pos, quat, scl);

      parsedPovMap.set(seatId, {
        localPos: pos,
        localQuat: quat,
        anchorObject: obj,
      });
    }
  });

  if (
    executiveSeats.length > 0 ||
    businessSeats.length > 0 ||
    economySeats.length > 0
  ) {
    const allParsed = [...executiveSeats, ...businessSeats, ...economySeats];
    const povAnchors: SeatPovAnchor[] = allParsed.map((seat) => {
      const explicitPov = parsedPovMap.get(seat.seatId);
      const defaultEyeY =
        seat.cabinClass === "EXECUTIVE"
          ? 1.08
          : seat.cabinClass === "BUSINESS"
            ? 1.04
            : 0.98;
      const localPosition = explicitPov
        ? explicitPov.localPos.clone()
        : seat.position.clone().add(new THREE.Vector3(0, defaultEyeY, 0.08));
      const localQuaternion = explicitPov
        ? explicitPov.localQuat.clone()
        : seat.quaternion.clone().multiply(FORWARD_CAMERA_QUAT);

      return {
        seatId: seat.seatId,
        position: localPosition.clone(),
        quaternion: localQuaternion.clone(),
        localPosition,
        localQuaternion,
        anchorObject: explicitPov?.anchorObject,
      };
    });

    return { executiveSeats, businessSeats, economySeats, povAnchors };
  }

  // Fallback synthesis calibrated precisely to aether_cabin_interior.glb:
  // Floor deck Y = -0.55, Forward monuments Z = +7.31, Class divider Z = +3.10, Aft divider Z = -7.20
  const floorY = -0.55;

  const bizRowZ: Record<number, number> = {
    1: 5.26,
    2: 4.44,
    3: 3.62,
  };
  const bizColX: Record<string, number> = {
    A: 1.54,
    D: 0.66,
    G: -0.66,
    K: -1.54,
  };
  const stdColX: Record<string, number> = {
    A: 1.62,
    B: 1.11,
    C: 0.6,
    D: -0.6,
    E: -1.11,
    F: -1.62,
  };

  const identityQuat = new THREE.Quaternion();
  const povAnchors: SeatPovAnchor[] = [];

  for (const seatId of ALL_SEAT_IDS) {
    const meta = getSeatMetadata(seatId);
    let x = 0;
    let z = 0;
    let eyeHeight = 0.98;
    let povXOffset = 0;

    if (meta.cabinClass === "EXECUTIVE") {
      // Flagship 1-1 Private Residence Suites at forward panoramic nose bay (Z = +6.36)
      x = seatId === "EX1" ? 1.04 : -1.04;
      z = 6.36;
      eyeHeight = 1.06;
      // Slight inward eye offset so passenger views 32" cinema screen, personal bed, and triple windows
      povXOffset = seatId === "EX1" ? -0.06 : 0.06;
    } else if (meta.cabinClass === "BUSINESS") {
      x = bizColX[meta.column] ?? 0;
      z = bizRowZ[meta.row] ?? 4.44;
      eyeHeight = 1.04;
    } else if (meta.cabinClass === "SKYPLUS") {
      x = stdColX[meta.column] ?? 0;
      z = 2.42 - (meta.row - 4) * 0.96;
      eyeHeight = 0.99;
    } else {
      x = stdColX[meta.column] ?? 0;
      z = 0.5 - (meta.row - 6) * 0.92;
      eyeHeight = 0.98;
    }

    const position = new THREE.Vector3(x, floorY, z);
    const placement: SeatPlacement = {
      seatId,
      cabinClass: meta.cabinClass,
      position,
      quaternion: identityQuat.clone(),
      scale: new THREE.Vector3(1, 1, 1),
    };

    if (meta.cabinClass === "EXECUTIVE") {
      executiveSeats.push(placement);
    } else if (meta.cabinClass === "BUSINESS") {
      businessSeats.push(placement);
    } else {
      economySeats.push(placement);
    }

    const localPosition = new THREE.Vector3(
      x + povXOffset,
      floorY + eyeHeight,
      z + 0.08
    );
    const localQuaternion = FORWARD_CAMERA_QUAT.clone();

    povAnchors.push({
      seatId,
      position: localPosition.clone(),
      quaternion: localQuaternion.clone(),
      localPosition,
      localQuaternion,
    });
  }

  return { executiveSeats, businessSeats, economySeats, povAnchors };
}

function resolveSeatColor(
  seatId: string,
  cabinClass: CabinClass,
  occupiedSet: Set<string>,
  selectedSet: Set<string>,
  hoveredSeatId: string | null,
  activeCabinFilter: string,
  outColor: THREE.Color
) {
  if (occupiedSet.has(seatId)) {
    outColor.copy(COLOR_OCCUPIED);
    return;
  }

  if (selectedSet.has(seatId)) {
    outColor.copy(COLOR_SELECTED);
    return;
  }

  if (hoveredSeatId === seatId) {
    outColor.copy(COLOR_HOVERED);
    return;
  }

  if (activeCabinFilter !== "ALL" && activeCabinFilter !== cabinClass) {
    outColor.copy(COLOR_DIMMED);
    return;
  }

  if (cabinClass === "EXECUTIVE") {
    outColor.copy(COLOR_EXECUTIVE);
  } else if (cabinClass === "BUSINESS") {
    outColor.copy(COLOR_BUSINESS);
  } else if (cabinClass === "SKYPLUS") {
    outColor.copy(COLOR_SKYPLUS);
  } else {
    outColor.copy(COLOR_ECONOMY);
  }
}

function applyInstanceMatrices(
  mesh: THREE.InstancedMesh | null,
  placements: readonly SeatPlacement[]
) {
  if (!mesh) return;
  const dummy = new THREE.Object3D();
  for (let index = 0; index < placements.length; index++) {
    const seat = placements[index];
    dummy.position.copy(seat.position);
    dummy.quaternion.copy(seat.quaternion);
    dummy.scale.copy(seat.scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
}

function applyInstanceColors(
  mesh: THREE.InstancedMesh | null,
  placements: readonly SeatPlacement[],
  occupiedSet: Set<string>,
  selectedSet: Set<string>,
  hoveredSeatId: string | null,
  activeCabinFilter: string,
  color: THREE.Color
) {
  if (!mesh) return;
  for (let idx = 0; idx < placements.length; idx++) {
    const seat = placements[idx];
    resolveSeatColor(
      seat.seatId,
      seat.cabinClass,
      occupiedSet,
      selectedSet,
      hoveredSeatId,
      activeCabinFilter,
      color
    );
    mesh.setColorAt(idx, color);
  }
  if (mesh.instanceColor) {
    mesh.instanceColor.needsUpdate = true;
  }
}

/**
 * Lightweight, shadow-free Private Residence architectural furnishings for EX1 & EX2:
 * Personal flat bed + matte woven duvet, 32" 4K glossy dark-glass cinema display,
 * matte privacy suite divider walls, and brushed champagne-gold trim.
 */
function ExecutiveSuiteFurnishings({
  suites,
  duvetMaterial,
  shellMaterial,
  goldTrimMaterial,
  cinemaGlassMaterial,
}: {
  suites: SeatPlacement[];
  duvetMaterial: THREE.MeshStandardMaterial;
  shellMaterial: THREE.MeshPhysicalMaterial;
  goldTrimMaterial: THREE.MeshStandardMaterial;
  cinemaGlassMaterial: THREE.MeshPhysicalMaterial;
}) {
  return (
    <group name="Executive_Suite_Private_Residences">
      {suites.map((suite) => {
        // Port suite (EX1, x > 0) puts personal bed along outer port window (+X); Starboard (EX2, x < 0) mirrors
        const dir = suite.position.x >= 0 ? 1 : -1;
        return (
          <group
            key={suite.seatId}
            position={[suite.position.x, suite.position.y, suite.position.z]}
            quaternion={suite.quaternion}
          >
            {/* Personal Flat Bed Base & Matte Woven Fabric Duvet along Window Bay */}
            <mesh
              position={[dir * 0.56, 0.22, 0.12]}
              castShadow={false}
              receiveShadow={false}
            >
              <boxGeometry args={[0.58, 0.34, 1.38]} />
              <primitive object={shellMaterial} attach="material" />
            </mesh>
            <mesh
              position={[dir * 0.56, 0.43, 0.16]}
              castShadow={false}
              receiveShadow={false}
            >
              <boxGeometry args={[0.54, 0.1, 1.24]} />
              <primitive object={duvetMaterial} attach="material" />
            </mesh>
            {/* Sculpted Bed Pillow */}
            <mesh
              position={[dir * 0.56, 0.5, -0.38]}
              rotation={[0.22, 0, 0]}
              castShadow={false}
              receiveShadow={false}
            >
              <boxGeometry args={[0.42, 0.11, 0.24]} />
              <primitive object={duvetMaterial} attach="material" />
            </mesh>

            {/* Forward Suite Credenza & 32" 4K Glossy Dark-Glass Cinema Display */}
            <mesh
              position={[dir * 0.12, 0.42, 0.78]}
              castShadow={false}
              receiveShadow={false}
            >
              <boxGeometry args={[1.18, 0.84, 0.08]} />
              <primitive object={shellMaterial} attach="material" />
            </mesh>
            <mesh
              position={[dir * 0.06, 0.96, 0.74]}
              castShadow={false}
              receiveShadow={false}
            >
              <boxGeometry args={[0.84, 0.48, 0.035]} />
              <primitive object={cinemaGlassMaterial} attach="material" />
            </mesh>
            {/* Brushed Champagne-Gold Cinema Frame Trim */}
            <mesh
              position={[dir * 0.06, 1.21, 0.75]}
              castShadow={false}
              receiveShadow={false}
            >
              <boxGeometry args={[0.88, 0.022, 0.045]} />
              <primitive object={goldTrimMaterial} attach="material" />
            </mesh>

            {/* Aisle-Side Privacy Suite Wall + Brushed Gold Top Rail */}
            <mesh
              position={[-dir * 0.54, 0.58, 0.12]}
              castShadow={false}
              receiveShadow={false}
            >
              <boxGeometry args={[0.06, 1.16, 1.42]} />
              <primitive object={shellMaterial} attach="material" />
            </mesh>
            <mesh
              position={[-dir * 0.54, 1.17, 0.12]}
              castShadow={false}
              receiveShadow={false}
            >
              <boxGeometry args={[0.075, 0.025, 1.44]} />
              <primitive object={goldTrimMaterial} attach="material" />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

export function CabinSeats({ interiorScene }: CabinSeatsProps) {
  const groupRef = useRef<THREE.Group>(null);
  const executiveMeshRef = useRef<THREE.InstancedMesh>(null);
  const businessMeshRef = useRef<THREE.InstancedMesh>(null);
  const economyMeshRef = useRef<THREE.InstancedMesh>(null);

  const seatsPack = useGLTF(SEATS_PACK_PATH, true);

  // Extract Master_Seat_Executive / Master_Seat_First, Master_Seat_Business, Master_Seat_Economy
  const seatAssets = useMemo(() => {
    const execNode =
      seatsPack.scene.getObjectByName("Master_Seat_Executive") ??
      seatsPack.scene.getObjectByName("Master_Seat_First");
    const bizNode =
      seatsPack.scene.getObjectByName("Master_Seat_Business") ??
      seatsPack.scene.getObjectByName("AircraftSeat_Business");
    const ecoNode =
      seatsPack.scene.getObjectByName("Master_Seat_Economy") ??
      seatsPack.scene.getObjectByName("AircraftSeat_Economy");

    const executiveGeometry = execNode
      ? mergeNodePrimitivesWithGroups(execNode, "executive", 4, [0.92, 0.96, 0.92])
      : buildSculptedEconomySeatGeometry();

    // If pack only exports Master_Seat_First, derive sculpted scaled Business pod from it
    const businessGeometry = bizNode
      ? mergeNodePrimitivesWithGroups(bizNode, "business", 4)
      : execNode
        ? mergeNodePrimitivesWithGroups(execNode, "business", 4, [0.68, 0.88, 0.72])
        : buildSculptedEconomySeatGeometry();

    const economyGeometry = ecoNode
      ? mergeNodePrimitivesWithGroups(ecoNode, "economy", 5)
      : buildSculptedEconomySeatGeometry();

    const execLeatherTextures = getExecutiveDiamondLeatherSet();
    const walnutTextures = getDarkWalnutVeneerSet();
    const cottonBedTextures = getCottonBedWeaveSet();
    const cinemaScreenMap = getExecutiveCinemaScreenMap();
    const bizLeatherTextures = getBusinessPerforatedLeatherSet();
    const ecoHerringboneTextures = getEconomyHerringboneTextileSet();
    const ecoIfeScreenMap = getEconomyIfeScreenMap();
    const ecoSeatbackTextures = getEconomySeatbackHardwareSet();

    // Executive Suite Multi-Material PBR Set (512x512 Diamond-Quilted Leather + Satin Walnut + Champagne Gold #D4AF37 + Dark Glass)
    const executiveMaterials: THREE.Material[] = [
      // 0: Diamond-quilted full-grain leather lounge chair & bolsters
      new THREE.MeshPhysicalMaterial({
        color: "#F8F6F0",
        roughness: 0.38,
        metalness: 0.08,
        clearcoat: 0.18,
        clearcoatRoughness: 0.3,
        bumpMap: execLeatherTextures.bumpMap ?? undefined,
        bumpScale: 0.016,
        roughnessMap: execLeatherTextures.roughnessMap ?? undefined,
        envMapIntensity: 1.25,
      }),
      // 1: Satin dark walnut veneer / privacy shell
      new THREE.MeshPhysicalMaterial({
        color: "#FFFFFF",
        map: walnutTextures.map ?? undefined,
        bumpMap: walnutTextures.bumpMap ?? undefined,
        bumpScale: 0.008,
        roughnessMap: walnutTextures.roughnessMap ?? undefined,
        roughness: 0.42,
        metalness: 0.05,
        clearcoat: 0.25,
        clearcoatRoughness: 0.2,
        envMapIntensity: 1.15,
      }),
      // 2: Brushed champagne-gold trim (#D4AF37)
      new THREE.MeshStandardMaterial({
        color: "#D4AF37",
        metalness: 0.9,
        roughness: 0.22,
        envMapIntensity: 1.65,
      }),
      // 3: Dark chassis & glossy control glass
      new THREE.MeshPhysicalMaterial({
        color: "#090E17",
        roughness: 0.05,
        metalness: 0.85,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        envMapIntensity: 1.75,
      }),
    ];

    // Business Class Multi-Material PBR Set (512x512 Double-Stitched Perforated Leather + Satin Dark Composite + Brushed Gold/Alu)
    const businessMaterials: THREE.Material[] = [
      // 0: Perforated aerospace leather with double-stitched seam lines
      new THREE.MeshPhysicalMaterial({
        color: "#F1F5F9",
        roughness: 0.4,
        metalness: 0.08,
        clearcoat: 0.15,
        clearcoatRoughness: 0.34,
        bumpMap: bizLeatherTextures.bumpMap ?? undefined,
        bumpScale: 0.014,
        roughnessMap: bizLeatherTextures.roughnessMap ?? undefined,
        envMapIntensity: 1.15,
      }),
      // 1: Matte satin dark composite pod shell
      new THREE.MeshPhysicalMaterial({
        color: "#2C3545",
        roughness: 0.35,
        metalness: 0.06,
        clearcoat: 0.35,
        clearcoatRoughness: 0.18,
        envMapIntensity: 1.25,
      }),
      // 2: Brushed aluminum / champagne-gold edge accents
      new THREE.MeshStandardMaterial({
        color: "#DFC48C",
        metalness: 0.88,
        roughness: 0.24,
        envMapIntensity: 1.55,
      }),
      // 3: Dark anodized frame & glossy IFE bezel
      new THREE.MeshPhysicalMaterial({
        color: "#0A0F1A",
        roughness: 0.06,
        metalness: 0.82,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.65,
      }),
    ];

    // Economy & SkyPlus 5-Group Ultra-Detailed Aerospace PBR Set:
    // 0: 512x512 Diagonal Twill/Jacquard Textile + Double-Needle Stitch Micro-AO (bumpScale 0.024, roughness 0.90 center / 0.34 piping)
    // 1: Adjustable Winged Semi-Gloss Leatherette Headrest (roughness 0.34, metalness 0.05)
    // 2: Molded Satin Rear Seatback Shell + Supporting Compartments (USB-C/USB-A/3.5mm strip, bi-fold tray, mesh literature pocket + safety card)
    // 3: Flush 11.6" HD IFE Display Glass (roughness 0.05, clearcoat 1.0, emissiveIntensity 0.55 Flight Tracker UI)
    // 4: Slim Beveled Satin-Black Aluminum Bezel, Rotary Twist Latch, Coat Hook, Curved Armrests & Swept Legs
    const economyMaterials: THREE.Material[] = [
      // 0: Neutral #E2E8F0 with micro-AO stitch shading so instanceColor status tinting stays razor-sharp & tactile
      new THREE.MeshStandardMaterial({
        color: "#FFFFFF",
        map: ecoHerringboneTextures.map ?? undefined,
        roughness: 1.0,
        metalness: 0.0,
        bumpMap: ecoHerringboneTextures.bumpMap ?? undefined,
        bumpScale: 0.024,
        roughnessMap: ecoHerringboneTextures.roughnessMap ?? undefined,
        envMapIntensity: 0.85,
      }),
      // 1: Adjustable Winged Leatherette Headrest Cover (semi-gloss piping contrast)
      new THREE.MeshPhysicalMaterial({
        color: "#D8E1EC",
        roughness: 0.34,
        metalness: 0.05,
        clearcoat: 0.14,
        clearcoatRoughness: 0.32,
        bumpMap: bizLeatherTextures.bumpMap ?? undefined,
        bumpScale: 0.008,
        envMapIntensity: 1.05,
      }),
      // 2: Molded Satin Rear Seatback Shell, Under-Screen Control Strip, Bi-Fold Tray Table & Mesh Pocket
      new THREE.MeshStandardMaterial({
        color: "#FFFFFF",
        map: ecoSeatbackTextures.map ?? undefined,
        emissive: new THREE.Color("#FFFFFF"),
        emissiveMap: ecoSeatbackTextures.emissiveMap ?? undefined,
        emissiveIntensity: 0.85,
        bumpMap: ecoSeatbackTextures.bumpMap ?? undefined,
        bumpScale: 0.014,
        roughnessMap: ecoSeatbackTextures.roughnessMap ?? undefined,
        roughness: 0.42,
        metalness: 0.06,
        envMapIntensity: 0.92,
      }),
      // 3: Recessed 11.6" HD IFE Display Glass (emissiveMap stays true full-color across all seat states)
      new THREE.MeshPhysicalMaterial({
        color: "#050A14",
        roughness: 0.05,
        metalness: 0.14,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        emissive: new THREE.Color("#FFFFFF"),
        emissiveMap: ecoIfeScreenMap ?? undefined,
        emissiveIntensity: 0.55,
        envMapIntensity: 1.65,
      }),
      // 4: Slim Beveled Satin-Black Aluminum Monitor Bezel, Rotary Twist Latch, Coat Hook, Armrests & Legs
      new THREE.MeshStandardMaterial({
        color: "#0A0F1A",
        roughness: 0.15,
        metalness: 0.65,
        envMapIntensity: 1.45,
      }),
    ];

    // Executive Private Residence Suite Furnishing Materials:
    // High-thread-count cotton duvet (#F8FAFC), satin dark walnut veneer partition walls, brushed gold trim (#D4AF37), 32" 4K Cinema UI
    const suiteDuvetMaterial = new THREE.MeshStandardMaterial({
      color: "#F8FAFC",
      roughness: 0.88,
      metalness: 0.0,
      bumpMap: cottonBedTextures.bumpMap ?? undefined,
      bumpScale: 0.014,
      roughnessMap: cottonBedTextures.roughnessMap ?? undefined,
      envMapIntensity: 0.65,
    });
    const suiteShellMaterial = new THREE.MeshPhysicalMaterial({
      color: "#FFFFFF",
      map: walnutTextures.map ?? undefined,
      bumpMap: walnutTextures.bumpMap ?? undefined,
      bumpScale: 0.009,
      roughnessMap: walnutTextures.roughnessMap ?? undefined,
      roughness: 0.42,
      metalness: 0.04,
      clearcoat: 0.25,
      clearcoatRoughness: 0.22,
      envMapIntensity: 1.05,
    });
    const suiteGoldTrimMaterial = new THREE.MeshStandardMaterial({
      color: "#D4AF37",
      metalness: 0.9,
      roughness: 0.22,
      envMapIntensity: 1.65,
    });
    const suiteCinemaGlassMaterial = new THREE.MeshPhysicalMaterial({
      color: "#050912",
      roughness: 0.05,
      metalness: 0.85,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      emissive: new THREE.Color("#FFFFFF"),
      emissiveMap: cinemaScreenMap ?? undefined,
      emissiveIntensity: 0.45,
      envMapIntensity: 1.75,
    });

    return {
      executiveGeometry,
      businessGeometry,
      economyGeometry,
      executiveMaterials,
      businessMaterials,
      economyMaterials,
      suiteDuvetMaterial,
      suiteShellMaterial,
      suiteGoldTrimMaterial,
      suiteCinemaGlassMaterial,
      hasCustomExecutiveFullSuite: Boolean(
        seatsPack.scene.getObjectByName("Master_Seat_Executive")
      ),
    };
  }, [seatsPack.scene]);

  const layout = useMemo(
    () => extractOrSynthesizeAnchors(interiorScene),
    [interiorScene]
  );

  // Dispose geometries & PBR materials cleanly on unmount (procedural textures are cached singletons)
  useEffect(() => {
    return () => {
      seatAssets.executiveGeometry.dispose();
      seatAssets.businessGeometry.dispose();
      seatAssets.economyGeometry.dispose();
      seatAssets.executiveMaterials.forEach((m) => m.dispose());
      seatAssets.businessMaterials.forEach((m) => m.dispose());
      seatAssets.economyMaterials.forEach((m) => m.dispose());
      seatAssets.suiteDuvetMaterial.dispose();
      seatAssets.suiteShellMaterial.dispose();
      seatAssets.suiteGoldTrimMaterial.dispose();
      seatAssets.suiteCinemaGlassMaterial.dispose();
    };
  }, [seatAssets]);

  useEffect(() => {
    registerInteriorRoot(groupRef.current);
    setSeatPovAnchors(layout.povAnchors);

    return () => {
      registerInteriorRoot(null);
      clearSeatPovAnchors();
      if (typeof document !== "undefined") {
        document.body.style.cursor = "auto";
      }
    };
  }, [layout.povAnchors]);

  // Populate static instance matrices once on mount
  useEffect(() => {
    applyInstanceMatrices(executiveMeshRef.current, layout.executiveSeats);
    applyInstanceMatrices(businessMeshRef.current, layout.businessSeats);
    applyInstanceMatrices(economyMeshRef.current, layout.economySeats);
  }, [layout]);

  // Keep dynamic instance colors synced in real time with Zustand state
  const lastColorSigRef = useRef("");
  const tempColorRef = useRef(new THREE.Color());

  useFrame(() => {
    const {
      occupiedSeats,
      selectedSeats,
      hoveredSeatId,
      activeCabinFilter,
      cameraMode,
    } = useBookingStore.getState();

    const sig = `${activeCabinFilter}|${hoveredSeatId ?? ""}|${cameraMode}|${selectedSeats.join(",")}|${occupiedSeats.length}`;
    if (sig === lastColorSigRef.current) return;
    lastColorSigRef.current = sig;

    const occupiedSet = new Set(occupiedSeats);
    const selectedSet = new Set(selectedSeats);
    const color = tempColorRef.current;

    applyInstanceColors(
      executiveMeshRef.current,
      layout.executiveSeats,
      occupiedSet,
      selectedSet,
      hoveredSeatId,
      activeCabinFilter,
      color
    );
    applyInstanceColors(
      businessMeshRef.current,
      layout.businessSeats,
      occupiedSet,
      selectedSet,
      hoveredSeatId,
      activeCabinFilter,
      color
    );
    applyInstanceColors(
      economyMeshRef.current,
      layout.economySeats,
      occupiedSet,
      selectedSet,
      hoveredSeatId,
      activeCabinFilter,
      color
    );
  });

  const handleSeatPointerOver = (
    placements: SeatPlacement[],
    event: ThreeEvent<PointerEvent>
  ) => {
    const state = useBookingStore.getState();
    if (state.cameraMode !== "SCROLL_FLOW" || state.scrollProgress <= 0.65) {
      return;
    }

    const idx = event.instanceId;
    if (idx === undefined) return;
    const seat = placements[idx];
    if (!seat) return;

    event.stopPropagation();

    if (state.occupiedSeats.includes(seat.seatId)) {
      state.setHoveredSeatId(null);
      document.body.style.cursor = "not-allowed";
      return;
    }

    state.setHoveredSeatId(seat.seatId);
    document.body.style.cursor = "pointer";
  };

  const handleSeatPointerOut = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    useBookingStore.getState().setHoveredSeatId(null);
    document.body.style.cursor = "auto";
  };

  const handleSeatClick = (
    placements: SeatPlacement[],
    event: ThreeEvent<MouseEvent>
  ) => {
    const state = useBookingStore.getState();
    if (state.cameraMode !== "SCROLL_FLOW" || state.scrollProgress <= 0.65) {
      return;
    }

    const idx = event.instanceId;
    if (idx === undefined) return;
    const seat = placements[idx];
    if (!seat) return;

    event.stopPropagation();

    if (state.occupiedSeats.includes(seat.seatId)) {
      return;
    }

    document.body.style.cursor = "auto";
    state.setHoveredSeatId(null);
    state.enterSeatPov(seat.seatId);
  };

  return (
    <group ref={groupRef} name="Aether_Instanced_Cabin_Seats">
      {/* Flagship Executive Suite 1-1 Private Residences (EX1, EX2 — Brushed Champagne Platinum) */}
      {layout.executiveSeats.length > 0 && (
        <>
          <instancedMesh
            ref={executiveMeshRef}
            name="Instanced_Seats_Executive"
            args={[
              seatAssets.executiveGeometry,
              seatAssets.executiveMaterials,
              layout.executiveSeats.length,
            ]}
            castShadow={false}
            receiveShadow={false}
            onPointerOver={(e) =>
              handleSeatPointerOver(layout.executiveSeats, e)
            }
            onPointerMove={(e) =>
              handleSeatPointerOver(layout.executiveSeats, e)
            }
            onPointerOut={handleSeatPointerOut}
            onClick={(e) => handleSeatClick(layout.executiveSeats, e)}
          />
          {!seatAssets.hasCustomExecutiveFullSuite && (
            <ExecutiveSuiteFurnishings
              suites={layout.executiveSeats}
              duvetMaterial={seatAssets.suiteDuvetMaterial}
              shellMaterial={seatAssets.suiteShellMaterial}
              goldTrimMaterial={seatAssets.suiteGoldTrimMaterial}
              cinemaGlassMaterial={seatAssets.suiteCinemaGlassMaterial}
            />
          )}
        </>
      )}

      {/* Business Class InstancedMesh (Rows 01–03, shadow-free for 60 FPS) */}
      {layout.businessSeats.length > 0 && (
        <instancedMesh
          ref={businessMeshRef}
          name="Instanced_Seats_Business"
          args={[
            seatAssets.businessGeometry,
            seatAssets.businessMaterials,
            layout.businessSeats.length,
          ]}
          castShadow={false}
          receiveShadow={false}
          onPointerOver={(e) => handleSeatPointerOver(layout.businessSeats, e)}
          onPointerMove={(e) => handleSeatPointerOver(layout.businessSeats, e)}
          onPointerOut={handleSeatPointerOut}
          onClick={(e) => handleSeatClick(layout.businessSeats, e)}
        />
      )}

      {/* SkyPlus + Economy InstancedMesh (Rows 04–13, shadow-free for 60 FPS) */}
      {layout.economySeats.length > 0 && (
        <instancedMesh
          ref={economyMeshRef}
          name="Instanced_Seats_Economy_SkyPlus"
          args={[
            seatAssets.economyGeometry,
            seatAssets.economyMaterials,
            layout.economySeats.length,
          ]}
          castShadow={false}
          receiveShadow={false}
          onPointerOver={(e) => handleSeatPointerOver(layout.economySeats, e)}
          onPointerMove={(e) => handleSeatPointerOver(layout.economySeats, e)}
          onPointerOut={handleSeatPointerOut}
          onClick={(e) => handleSeatClick(layout.economySeats, e)}
        />
      )}
    </group>
  );
}

useGLTF.preload(SEATS_PACK_PATH, true);
