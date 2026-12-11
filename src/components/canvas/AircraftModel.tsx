"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { useBookingStore } from "@/store/useBookingStore";
import { CabinSeats } from "./CabinSeats";
import {
  ensureBoxProjectedUVs,
  getAerospaceFuselageTextureSet,
  getAetherTailEmblemTexture,
  getAetherWordmarkTexture,
  getBulkheadAcousticPanelSet,
  getCabinWallTextureSet,
  getCarpetTextureSet,
  getOverheadBinPanelSet,
  getPassengerWindowFrameTexture,
  getPsuStripTextureSet,
  getSidewallDadoGrilleSet,
  ProceduralTextureSet,
} from "@/utils/proceduralTextures";

const EXTERIOR_MODEL_PATH = "/models/aether_aircraft_exterior.glb";
const INTERIOR_MODEL_PATH = "/models/aether_cabin_interior.glb";

// Landing gear & untextured placeholder title/emblem nodes hidden during airborne flight
const HIDDEN_EXTERIOR_NODES = new Set([
  "A350_Main_Landing_Gear_Port",
  "A350_Main_Landing_Gear_Starboard",
  "A350_Nose_Landing_Gear",
  "A350_Title_Port",
  "A350_Title_Starboard",
  "A350_Tail_Emblem",
  "Airliner_MainGear_L",
  "Airliner_MainGear_R",
  "Airliner_NoseGear",
]);

// Exterior shell nodes dissolved during the 0.35 -> 0.70 cutaway transition
const EXTERIOR_CUTAWAY_NODES = new Set([
  "Fuselage_Shell",
  "A350_Fuselage",
  "A350_Cabin_Windows",
  "A350_Cockpit_Mask",
  "A350_Doors",
  "A350_Antennas_Lights",
  "Airliner_Fuselage",
  "Airliner_CabinWindows",
  "Airliner_CabinDoors",
  "Airliner_SatcomRadome",
  "Airliner_Antennas",
  "Airliner_Beacon_Top",
  "Airliner_CockpitMask",
  "Airliner_CockpitGlass",
]);

// Exterior aero surfaces that cast crisp real-time sun shadows
const SHADOW_CASTER_NODES = new Set([
  "Fuselage_Body",
  "Fuselage_Shell",
  "A350_Fuselage",
  "A350_Belly_Fairing",
  "A350_Wing_Port",
  "A350_Wing_Starboard",
  "A350_Vertical_Stabilizer",
  "A350_HStab_Port",
  "A350_HStab_Starboard",
  "A350_Engine_Nacelle_Port",
  "A350_Engine_Nacelle_Starboard",
  "Airliner_Fuselage",
  "Airliner_BellyFairing",
  "Airliner_Wing_L",
  "Airliner_Wing_R",
  "Airliner_VerticalStabilizer",
  "Airliner_HStab_L",
  "Airliner_HStab_R",
  "Airliner_Engine_L",
  "Airliner_Engine_R",
]);

// Main fuselage nodes receiving Aero Yellow (#F2B705) + diagonal Deep Navy (#0B132B) tail swoosh shader
const LIVERY_SWOOSH_NODES = new Set([
  "Fuselage_Body",
  "Fuselage_Shell",
  "A350_Fuselage",
  "Airliner_Fuselage",
]);

// Deep Stratosphere Navy tail stabilizer nodes
const NAVY_TAIL_NODES = new Set([
  "A350_Vertical_Stabilizer",
  "Airliner_VerticalStabilizer",
]);

// Wing nodes receiving Aerospace Metallic Yellow (#F2B705) + contrasting Deep Navy (#0B132B) sharklet winglet tips
const WING_NODES = new Set([
  "A350_Wing_Port",
  "A350_Wing_Starboard",
  "Airliner_Wing_L",
  "Airliner_Wing_R",
]);

// Secondary painted aerospace surfaces (wing roots, flap-track fairings, HStabs, engine cowls, belly)
const AERO_PAINT_NODES = new Set([
  "A350_Belly_Fairing",
  "A350_HStab_Port",
  "A350_HStab_Starboard",
  "A350_Flap_Track_Fairings",
  "A350_Engine_Nacelle_Port",
  "A350_Engine_Nacelle_Starboard",
  "Airliner_BellyFairing",
  "Airliner_HStab_L",
  "Airliner_HStab_R",
  "Airliner_FlapTrackFairings",
]);

// Engine metallic turbine/intake/pylon nodes
const ENGINE_METAL_NODES = new Set([
  "Engine_Fan_L",
  "Engine_Fan_R",
  "A350_Engine_Fan_Port",
  "A350_Engine_Fan_Starboard",
  "A350_Engine_Core_Port",
  "A350_Engine_Core_Starboard",
  "A350_Engine_Pylon_Port",
  "A350_Engine_Pylon_Starboard",
  "A350_Engine_Strake_Port",
  "A350_Engine_Strake_Starboard",
  "A350_APU_Nozzle",
  "Airliner_Engine_L",
  "Airliner_Engine_R",
  "Airliner_Pylon_L",
  "Airliner_Pylon_R",
]);

const COCKPIT_WINDSHIELD_NODES = new Set([
  "A350_Cockpit_Mask",
  "Airliner_CockpitGlass",
]);

const COCKPIT_MASK_NODES = new Set(["Airliner_CockpitMask"]);

const PASSENGER_WINDOW_NODES = new Set([
  "Cabin_Windows_Glass",
  "A350_Cabin_Windows",
  "Airliner_CabinWindows",
  "Cabin_Window_Glass",
]);

const WINDOW_GLASS_MATERIALS = new Set([
  "Cabin_Window_Glass",
  "Mat_Window_Glass",
]);

const INTERIOR_CARPET_NODES = new Set([
  "Cabin_Aisle_Carpet",
  "Cabin_Floor_Deck",
  "Cabin_Floor_Wall",
]);

const INTERIOR_CARPET_MATERIALS = new Set([
  "Mat_Carpet_Aisle",
  "Mat_Carpet_Main",
  "Cabin_Carpet_Aisle",
  "Cabin_Carpet_Main",
]);

const INTERIOR_WALL_MATERIALS = new Set([
  "Mat_Cabin_Panel_Cream",
  "Mat_Cabin_Ceiling_White",
  "Mat_Cabin_Dado_Grey",
  "Cabin_Panel_Ivory",
  "Cabin_Panel_WarmGray",
  "Cabin_Dado_Slate",
]);

const ALWAYS_HIDDEN_INTERIOR_NODES = new Set([
  "Cube",
  "Fuselage_Backing_Shell",
  "Fuselage_Outer_Shell",
]);

const EMISSIVE_STRIP_MATERIALS = new Set([
  "Mat_Nav_Red",
  "Mat_Nav_Green",
  "Mat_LED_Aisle",
  "Mat_LED_Cove_Cool",
  "Mat_LED_Cove_Warm",
  "Mat_LED_Exit_Red",
  "Cabin_LED_Warm",
  "Cabin_LED_FloorPath",
  "Cabin_LED_Cove_Sky",
  "Cabin_Sign_ExitRed",
]);

function isStaticBakedSeatNode(name: string): boolean {
  return (
    name.startsWith("Seats_Business_") ||
    name.startsWith("Seats_Economy_") ||
    name.startsWith("Seat_Business_") ||
    name.startsWith("Seat_Economy_")
  );
}

function isInteriorRoofCutawayNode(name: string): boolean {
  return (
    name === "Cabin_Vaulted_Ceiling" ||
    name === "Cabin_Ceiling_Vault" ||
    name === "Cabin_Ceiling_Arch_Ribs" ||
    name === "Cabin_Upper_Wall_Cove" ||
    name === "Cabin_LED_Cove_Upper" ||
    name.startsWith("Overhead_Bin_") ||
    name.startsWith("Overhead_Stowage_") ||
    name.startsWith("Overhead_PSU_") ||
    name.startsWith("PSU_Row") ||
    name.startsWith("Ceiling_Exit_Sign_")
  );
}

interface CutawayEntry {
  mesh: THREE.Mesh;
  materials: THREE.Material[];
}

interface AnimationTargets {
  exteriorCutaway: CutawayEntry[];
  interiorRoofCutaway: CutawayEntry[];
  fanLeftTargets: THREE.Object3D[];
  fanRightTargets: THREE.Object3D[];
  hasExplicitFuselageShell: boolean;
}

function getMeshMaterials(mesh: THREE.Mesh): THREE.Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

function cloneMeshMaterials(mesh: THREE.Mesh): THREE.Material[] {
  if (Array.isArray(mesh.material)) {
    const cloned = mesh.material.map((m) => m.clone());
    mesh.material = cloned;
    return cloned;
  }
  const cloned = mesh.material.clone();
  mesh.material = cloned;
  return [cloned];
}

/**
 * Aerospace Gloss Metallic Yellow (#F2B705) Fuselage with an onBeforeCompile
 * sweeping diagonal Deep Stratosphere Navy (#0B132B) rear-tail swoosh & crisp gold cheatline.
 */
function createAeroYellowSwooshFuselageMaterial(
  textures: ProceduralTextureSet,
  name: string
): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    name,
    color: new THREE.Color("#F2B705"),
    metalness: 0.24,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.7,
    bumpMap: textures.bumpMap ?? undefined,
    bumpScale: 0.012,
    roughnessMap: textures.roughnessMap ?? undefined,
    side: THREE.FrontSide,
    transparent: false,
    depthWrite: true,
  });

  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vLiveryLocalPos;`
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vLiveryLocalPos = position;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vLiveryLocalPos;`
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        // Brand Identity System Livery: Aero Yellow (#F2B705) -> Deep Stratosphere Navy (#0B132B)
        // traced by twin Pure White (#F8FAFC) & Metallic Gold (#D4AF37) sweeping contrail ribbons
        float yRel = vLiveryLocalPos.y - 4.9;
        float diagCurve = -17.8 + yRel * 1.65 - 0.14 * yRel * yRel;
        float navyMask = 1.0 - smoothstep(diagCurve - 0.14, diagCurve + 0.14, vLiveryLocalPos.z);
        float tailHeightMask = smoothstep(9.0, 9.8, vLiveryLocalPos.y);
        float finalNavy = max(navyMask, tailHeightMask);

        // Twin sweeping contrail ribbons echoing the Aether Air Brand Monogram
        float whiteRibbon = exp(-pow((vLiveryLocalPos.z - (diagCurve + 0.34)) * 3.8, 2.0)) * (1.0 - tailHeightMask);
        float goldRibbon = exp(-pow((vLiveryLocalPos.z - (diagCurve + 0.82)) * 5.2, 2.0)) * (1.0 - tailHeightMask);

        vec3 aeroYellow = vec3(0.949, 0.718, 0.020);
        vec3 deepNavy = vec3(0.043, 0.075, 0.169);
        vec3 pureWhite = vec3(0.973, 0.980, 0.988);
        vec3 metallicGold = vec3(0.831, 0.686, 0.216);

        vec3 liveryColor = mix(aeroYellow, deepNavy, finalNavy);
        liveryColor = mix(liveryColor, pureWhite, clamp(whiteRibbon * 0.95, 0.0, 1.0));
        liveryColor = mix(liveryColor, metallicGold, clamp(goldRibbon * 0.85, 0.0, 1.0));
        diffuseColor.rgb = liveryColor;`
      )
      .replace(
        "#include <metalnessmap_fragment>",
        `#include <metalnessmap_fragment>
        float yRelM = vLiveryLocalPos.y - 4.9;
        float diagM = -17.8 + yRelM * 1.65 - 0.14 * yRelM * yRelM;
        float navyM = max(1.0 - smoothstep(diagM - 0.14, diagM + 0.14, vLiveryLocalPos.z), smoothstep(9.0, 9.8, vLiveryLocalPos.y));
        metalnessFactor = mix(metalnessFactor, 0.30, navyM);`
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        float yRelR = vLiveryLocalPos.y - 4.9;
        float diagR = -17.8 + yRelR * 1.65 - 0.14 * yRelR * yRelR;
        float navyR = max(1.0 - smoothstep(diagR - 0.14, diagR + 0.14, vLiveryLocalPos.z), smoothstep(9.0, 9.8, vLiveryLocalPos.y));
        roughnessFactor = mix(roughnessFactor, 0.16, navyR);`
      );
  };
  mat.customProgramCacheKey = () => "aether_yellow_navy_swoosh_v2";

  return mat;
}

/**
 * Deep Stratosphere Navy (#0B132B) vertical tail stabilizer with sweeping Aero Yellow (#F2B705),
 * Pure White (#F8FAFC) & Metallic Gold (#D4AF37) lower contrail swoosh tying into the aft fuselage.
 */
function createNavyTailStabilizerMaterial(
  textures: ProceduralTextureSet
): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    name: "Mat_Navy_Tail_Stabilizer",
    color: new THREE.Color("#0B132B"),
    metalness: 0.3,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.75,
    bumpMap: textures.bumpMap ?? undefined,
    bumpScale: 0.01,
    roughnessMap: textures.roughnessMap ?? undefined,
    side: THREE.FrontSide,
  });

  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vTailPos;`
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vTailPos = position;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vTailPos;`
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        // Sweeping Brand Contrail Swoosh rising up the lower vertical tail leading edge
        float tailDiag = -22.2 + (vTailPos.y - 6.7) * 0.92;
        float heightFade = 1.0 - smoothstep(10.8, 11.6, vTailPos.y);
        float yellowTip = smoothstep(tailDiag - 0.12, tailDiag + 0.12, vTailPos.z) * heightFade;
        float whiteContrail = exp(-pow((vTailPos.z - (tailDiag - 0.24)) * 4.5, 2.0)) * heightFade;
        float goldContrail = exp(-pow((vTailPos.z - (tailDiag - 0.56)) * 6.0, 2.0)) * heightFade;

        vec3 deepNavy = vec3(0.043, 0.075, 0.169);
        vec3 aeroYellow = vec3(0.949, 0.718, 0.020);
        vec3 pureWhite = vec3(0.973, 0.980, 0.988);
        vec3 metallicGold = vec3(0.831, 0.686, 0.216);

        vec3 col = mix(deepNavy, aeroYellow, yellowTip);
        col = mix(col, pureWhite, clamp(whiteContrail * 0.92, 0.0, 1.0));
        col = mix(col, metallicGold, clamp(goldContrail * 0.80, 0.0, 1.0));
        diffuseColor.rgb = col;`
      );
  };
  mat.customProgramCacheKey = () => "aether_navy_tail_v2";

  return mat;
}

/**
 * Aerospace Metallic Yellow (#F2B705) main wings with contrasting Deep Stratosphere Navy (#0B132B)
 * curved sharklet winglet tips tying seamlessly into the Navy vertical tail swoosh.
 */
function createAeroYellowWingWithNavyWingletMaterial(
  textures: ProceduralTextureSet,
  nodeName: string
): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    name: `Mat_Aero_Wing_${nodeName}`,
    color: new THREE.Color("#F2B705"),
    metalness: 0.24,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.7,
    bumpMap: textures.bumpMap ?? undefined,
    bumpScale: 0.012,
    roughnessMap: textures.roughnessMap ?? undefined,
    side: THREE.FrontSide,
    transparent: false,
    depthWrite: true,
  });

  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vWingLocalPos;`
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vWingLocalPos = position;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vWingLocalPos;`
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        // Curved upturned sharklet winglet tip (|X| > 28.4 or rising tip Y > 6.2) in Deep Stratosphere Navy (#0B132B)
        float spanMask = smoothstep(28.0, 29.2, abs(vWingLocalPos.x));
        float tipRiseMask = smoothstep(5.6, 6.4, vWingLocalPos.y);
        float wingletNavy = max(spanMask * smoothstep(4.8, 5.5, vWingLocalPos.y), tipRiseMask);
        vec3 aeroYellow = vec3(0.949, 0.718, 0.020);
        vec3 deepNavy = vec3(0.043, 0.075, 0.169);
        diffuseColor.rgb = mix(aeroYellow, deepNavy, wingletNavy);`
      )
      .replace(
        "#include <metalnessmap_fragment>",
        `#include <metalnessmap_fragment>
        float wSpanM = smoothstep(28.0, 29.2, abs(vWingLocalPos.x)) * smoothstep(4.8, 5.5, vWingLocalPos.y);
        float wNavyM = max(wSpanM, smoothstep(5.6, 6.4, vWingLocalPos.y));
        metalnessFactor = mix(metalnessFactor, 0.30, wNavyM);`
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        float wSpanR = smoothstep(28.0, 29.2, abs(vWingLocalPos.x)) * smoothstep(4.8, 5.5, vWingLocalPos.y);
        float wNavyR = max(wSpanR, smoothstep(5.6, 6.4, vWingLocalPos.y));
        roughnessFactor = mix(roughnessFactor, 0.16, wNavyR);`
      );
  };
  mat.customProgramCacheKey = () => "aether_yellow_wing_navy_winglet_v1";

  return mat;
}

/**
 * Unified Aerospace Metallic Yellow (#F2B705) clearcoat paint for flap-track fairings,
 * horizontal stabilizers, engine nacelles, belly fairing, and any other painted hull surfaces.
 */
function createAeroYellowPaintMaterial(
  textures: ProceduralTextureSet,
  nodeName: string
): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    name: `Mat_Aero_Yellow_${nodeName}`,
    color: new THREE.Color("#F2B705"),
    metalness: 0.24,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.7,
    bumpMap: textures.bumpMap ?? undefined,
    bumpScale: 0.012,
    roughnessMap: textures.roughnessMap ?? undefined,
    side: THREE.FrontSide,
    transparent: false,
    depthWrite: true,
  });
}

function createBrushedTitaniumMaterial(
  originalName: string,
  nodeName: string
): THREE.MeshPhysicalMaterial {
  const isFan =
    originalName === "Mat_Engine_Fan" || nodeName.includes("Engine_Fan");
  const isExhaust =
    originalName === "Mat_Metal_Exhaust" ||
    nodeName.includes("Engine_Core") ||
    nodeName.includes("APU_Nozzle");

  return new THREE.MeshPhysicalMaterial({
    name: originalName || "Mat_Brushed_Titanium",
    color: new THREE.Color(
      isFan ? "#1D242E" : isExhaust ? "#474F5B" : "#D4DCE6"
    ),
    metalness: 0.88,
    roughness: 0.22,
    clearcoat: 0.5,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.8,
    side: THREE.FrontSide,
    transparent: false,
    depthWrite: true,
  });
}

/**
 * Polarized dark-tinted aerospace cockpit windshield contrasted against matte-black A350 raccoon mask.
 */
function createCockpitWindshieldMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    name: "Mat_Cockpit_Windshield_Polarized",
    color: new THREE.Color("#030712"),
    metalness: 0.92,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 2.4,
    side: THREE.FrontSide,
    transparent: false,
    depthWrite: true,
  });
}

function createCockpitMaskMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    name: "Mat_Cockpit_RaccoonMask",
    color: new THREE.Color("#070B14"),
    roughness: 0.35,
    metalness: 0.12,
    side: THREE.FrontSide,
  });
}

/**
 * Framed passenger window glass with procedural rounded anodized bezel + gasket + clear inner pane.
 */
function createFramedPassengerGlassMaterial(
  name: string,
  frameTex: THREE.CanvasTexture | null
): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    name,
    color: new THREE.Color("#10203A"),
    map: frameTex ?? undefined,
    transparent: true,
    opacity: 0.28,
    roughness: 0.06,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 0.95,
    ior: 1.5,
    depthWrite: false,
    side: THREE.DoubleSide,
    envMapIntensity: 1.55,
  });
}

function createCabinCarpetMaterial(
  isAisle: boolean,
  textures: ProceduralTextureSet
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    name: isAisle ? "Mat_Carpet_Aisle_PBR" : "Mat_Carpet_Main_PBR",
    color: new THREE.Color(isAisle ? "#16243B" : "#0F1A2C"),
    roughness: 0.92,
    metalness: 0.0,
    bumpMap: textures.bumpMap ?? undefined,
    bumpScale: 0.018,
    roughnessMap: textures.roughnessMap ?? undefined,
    envMapIntensity: 0.5,
    side: THREE.DoubleSide,
    transparent: false,
    opacity: 1.0,
    depthWrite: true,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
}

function createCabinCompositeWallMaterial(
  originalName: string,
  textures: ProceduralTextureSet
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    name: originalName || "Mat_Cabin_Wall_Composite",
    color: new THREE.Color("#ECEFF4"),
    roughness: 0.52,
    metalness: 0.04,
    bumpMap: textures.bumpMap ?? undefined,
    bumpScale: 0.008,
    roughnessMap: textures.roughnessMap ?? undefined,
    envMapIntensity: 1.0,
    emissive: new THREE.Color("#FFF6E8"),
    emissiveIntensity: 0.08,
    side: THREE.DoubleSide,
    transparent: false,
    opacity: 1.0,
    depthWrite: true,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
}

function createSidewallDadoGrilleMaterial(
  textures: ProceduralTextureSet
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    name: "Mat_Cabin_Dado_Grille_PBR",
    color: new THREE.Color("#FFFFFF"),
    map: textures.map ?? undefined,
    bumpMap: textures.bumpMap ?? undefined,
    bumpScale: 0.012,
    roughnessMap: textures.roughnessMap ?? undefined,
    roughness: 0.56,
    metalness: 0.05,
    emissive: new THREE.Color("#FFF6E8"),
    emissiveIntensity: 0.05,
    side: THREE.DoubleSide,
    transparent: false,
    opacity: 1.0,
    depthWrite: true,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
}

function createOverheadBinMaterial(
  textures: ProceduralTextureSet
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    name: "Mat_Overhead_Stowage_Bin_PBR",
    color: new THREE.Color("#FFFFFF"),
    map: textures.map ?? undefined,
    bumpMap: textures.bumpMap ?? undefined,
    bumpScale: 0.008,
    roughnessMap: textures.roughnessMap ?? undefined,
    roughness: 0.52,
    metalness: 0.06,
    emissive: new THREE.Color("#FFF6E8"),
    emissiveIntensity: 0.08,
    side: THREE.DoubleSide,
    transparent: false,
    opacity: 1.0,
    depthWrite: true,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
}

function createBulkheadAcousticMaterial(
  textures: ProceduralTextureSet
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    name: "Mat_Bulkhead_Acoustic_PBR",
    color: new THREE.Color("#FFFFFF"),
    map: textures.map ?? undefined,
    emissive: new THREE.Color("#F3E5AB"),
    emissiveMap: textures.emissiveMap ?? undefined,
    emissiveIntensity: 0.35,
    bumpMap: textures.bumpMap ?? undefined,
    bumpScale: 0.014,
    roughnessMap: textures.roughnessMap ?? undefined,
    roughness: 0.55,
    metalness: 0.08,
    envMapIntensity: 1.05,
    side: THREE.DoubleSide,
    transparent: false,
    opacity: 1.0,
    depthWrite: true,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
}

/**
 * Projects clean [0..1] front-facing planar UVs across a class divider bulkhead mesh
 * so the acoustic ribbing, walnut lower dado, gold bar, and backlit AETHER AIR emblem sit upright.
 */
function applyNormalizedFrontPlanarUVs(geometry: THREE.BufferGeometry): void {
  geometry.computeBoundingBox();
  const bb = geometry.boundingBox;
  const pos = geometry.getAttribute("position");
  if (!bb || !pos) return;

  const spanX = Math.max(0.001, bb.max.x - bb.min.x);
  const spanY = Math.max(0.001, bb.max.y - bb.min.y);
  const uvs = new Float32Array(pos.count * 2);

  for (let i = 0; i < pos.count; i++) {
    // Invert U so looking forward (+Z) reads AETHER AIR left-to-right (+X on left, -X on right)
    uvs[i * 2] = 1 - (pos.getX(i) - bb.min.x) / spanX;
    uvs[i * 2 + 1] = (pos.getY(i) - bb.min.y) / spanY;
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
}

function isUnderNamedNode(obj: THREE.Object3D, names: Set<string>): boolean {
  let curr: THREE.Object3D | null = obj;
  while (curr) {
    if (names.has(curr.name)) return true;
    curr = curr.parent;
  }
  return false;
}

function isUnderRoofCutaway(obj: THREE.Object3D): boolean {
  let curr: THREE.Object3D | null = obj;
  while (curr) {
    if (isInteriorRoofCutawayNode(curr.name)) return true;
    curr = curr.parent;
  }
  return false;
}

function recenterMeshGeometryForSpin(mesh: THREE.Mesh) {
  const geo = mesh.geometry.clone();
  geo.computeBoundingBox();
  if (!geo.boundingBox) return;

  const center = new THREE.Vector3();
  geo.boundingBox.getCenter(center);

  if (center.lengthSq() > 1e-4) {
    geo.translate(-center.x, -center.y, -center.z);
    mesh.geometry = geo;
    mesh.position.add(center);
  }
}

/**
 * Safe per-frame cutaway & turbofan updater:
 * NEVER recreates or replaces materials — ONLY mutates opacity, transparency,
 * visibility, and side flags on locked PBR materials.
 */
function updateAircraftVisuals(
  targets: AnimationTargets,
  fanSpinStep: number,
  cameraMode: "SCROLL_FLOW" | "SEAT_POV",
  scrollProgress: number,
  logoMaterials: THREE.MeshStandardMaterial[],
  logoGroup: THREE.Group | null
) {
  for (const fan of targets.fanLeftTargets) {
    fan.rotation.z += fanSpinStep;
  }
  for (const fan of targets.fanRightTargets) {
    fan.rotation.z -= fanSpinStep;
  }

  const isSeatPov = cameraMode === "SEAT_POV";

  const rawCutaway = THREE.MathUtils.clamp(
    (scrollProgress - 0.35) / (0.7 - 0.35),
    0,
    1
  );
  const easedCutaway = rawCutaway * rawCutaway * (3 - 2 * rawCutaway);
  const scrollShellOpacity = 1 - easedCutaway;

  // 1. Exterior Fuselage_Shell / Upper Hull Cutaway
  const restoreExteriorInPov = targets.hasExplicitFuselageShell;
  const shellOpacity = isSeatPov
    ? restoreExteriorInPov
      ? 1.0
      : 0.0
    : scrollShellOpacity;
  const shellVisible = shellOpacity > 0.04;
  const shellTransparent = !isSeatPov && shellOpacity < 0.995;
  const shellSide =
    isSeatPov && restoreExteriorInPov ? THREE.DoubleSide : THREE.FrontSide;

  for (const entry of targets.exteriorCutaway) {
    entry.mesh.visible = shellVisible;
    entry.mesh.frustumCulled = !(isSeatPov && restoreExteriorInPov);
    for (const mat of entry.materials) {
      const isGlass = mat.name === "Mat_Exterior_Cabin_Glass";
      const desiredTransparent = isGlass ? true : shellTransparent;
      const desiredSide = isGlass ? THREE.DoubleSide : shellSide;
      const desiredOpacity = isGlass ? 0.28 * shellOpacity : shellOpacity;
      const desiredDepthWrite = isGlass ? false : !shellTransparent;

      let dirty = false;
      if (mat.transparent !== desiredTransparent) {
        mat.transparent = desiredTransparent;
        dirty = true;
      }
      if (mat.side !== desiredSide) {
        mat.side = desiredSide;
        dirty = true;
      }
      mat.opacity = desiredOpacity;
      mat.depthWrite = desiredDepthWrite;
      if (dirty) mat.needsUpdate = true;
    }
  }

  // Sync conformal "AETHER AIR" side wordmark logos with the outer fuselage fade
  if (logoGroup) {
    logoGroup.visible = shellVisible && !isSeatPov;
    for (const mat of logoMaterials) {
      mat.opacity = shellOpacity;
    }
  }

  // 2. Interior Roof, Vaulted Ceiling & Overhead Stowage Bins
  const roofOpacity = isSeatPov ? 1.0 : scrollShellOpacity;
  const roofVisible = roofOpacity > 0.04;
  const roofTransparent = !isSeatPov && roofOpacity < 0.995;

  for (const entry of targets.interiorRoofCutaway) {
    entry.mesh.visible = roofVisible;
    for (const mat of entry.materials) {
      if (mat.transparent !== roofTransparent) {
        mat.transparent = roofTransparent;
        mat.needsUpdate = true;
      }
      mat.opacity = roofOpacity;
      mat.depthWrite = !roofTransparent;
      mat.side = THREE.DoubleSide;
    }
  }
}

/**
 * Curved conformal fuselage-hugging "AETHER AIR" side wordmark geometry builder.
 * Hugs the upper-forward A350 fuselage cylinder (R = 2.996m, center Y = 4.905)
 * between cockpit (Z = 26.9) and wing root (Z = 10.1), reading left-to-right on BOTH flanks.
 */
function createConformalSideLogoGeometry(side: "port" | "starboard"): THREE.BufferGeometry {
  const radius = 2.996;
  const zStart = 11.4;
  const zEnd = 21.4;
  const segsZ = 4;
  const segsAng = 10;

  // Upper-flank elevation angle (above A350_Cabin_Windows Y=5.37..6.08 -> 9°..23° -> logo sits at 28°..52°)
  const angBottom = THREE.MathUtils.degToRad(28);
  const angTop = THREE.MathUtils.degToRad(52);
  const signX = side === "port" ? 1 : -1;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segsAng; iy++) {
    const v = iy / segsAng;
    const ang = THREE.MathUtils.lerp(angBottom, angTop, v);
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const x = signX * radius * cosA;
    const y = 4.905 + radius * sinA;

    for (let iz = 0; iz <= segsZ; iz++) {
      const u = iz / segsZ;
      // Port (+X): viewer facing -X has +Z on LEFT and -Z on RIGHT -> u=0 at +Z, u=1 at -Z
      // Starboard (-X): viewer facing +X has -Z on LEFT and +Z on RIGHT -> u=0 at -Z, u=1 at +Z
      const z =
        side === "port"
          ? THREE.MathUtils.lerp(zEnd, zStart, u)
          : THREE.MathUtils.lerp(zStart, zEnd, u);

      positions.push(x, y, z);
      normals.push(signX * cosA, sinA, 0);
      uvs.push(u, v);
    }
  }

  const stride = segsZ + 1;
  for (let iy = 0; iy < segsAng; iy++) {
    for (let iz = 0; iz < segsZ; iz++) {
      const a = iy * stride + iz;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      // Front-facing outward normals on both flanks
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Conformal Vertical Tail Stabilizer Brand Emblem Geometry (Port + Starboard).
 * Hugs the exact tapered airfoil flank of A350_Vertical_Stabilizer (Y = 10.4..14.4, Z = -31.2..-27.2)
 * with outward normals and upright left-to-right orientation on BOTH sides.
 */
function createConformalTailEmblemGeometry(
  side: "port" | "starboard"
): THREE.BufferGeometry {
  const yMin = 10.4;
  const yMax = 14.4;
  const zMin = -31.2;
  const zMax = -27.2;
  const segsZ = 6;
  const segsY = 6;
  const signX = side === "port" ? 1 : -1;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segsY; iy++) {
    const v = iy / segsY;
    const y = THREE.MathUtils.lerp(yMin, yMax, v);
    // Exact measured airfoil half-thickness taper of A350_Vertical_Stabilizer from Y=10.4 (0.433) to Y=14.4 (0.264)
    const finHalfThick = THREE.MathUtils.lerp(0.435, 0.265, v);

    for (let iz = 0; iz <= segsZ; iz++) {
      const u = iz / segsZ;
      const z =
        side === "port"
          ? THREE.MathUtils.lerp(zMax, zMin, u)
          : THREE.MathUtils.lerp(zMin, zMax, u);
      // Gentle convex airfoil camber matching the vertical fin skin + 0.028m clean proud offset
      const chordT = (z - zMin) / (zMax - zMin);
      const airfoilCurve = 0.86 + 0.14 * Math.sin(Math.PI * chordT);
      const x = signX * (finHalfThick * airfoilCurve + 0.028);

      positions.push(x, y, z);
      normals.push(signX, 0, 0);
      uvs.push(u, v);
    }
  }

  const stride = segsZ + 1;
  for (let iy = 0; iy < segsY; iy++) {
    for (let iz = 0; iz < segsZ; iz++) {
      const a = iy * stride + iz;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function applyStaticInstanceMatrices(
  mesh: THREE.InstancedMesh | null,
  matrices: readonly THREE.Matrix4[]
) {
  if (!mesh) return;
  for (let i = 0; i < matrices.length; i++) {
    mesh.setMatrixAt(i, matrices[i]);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
}

function createRoundedRectPath(
  halfW: number,
  halfH: number,
  radius: number
): THREE.Path {
  const path = new THREE.Path();
  path.moveTo(-halfW + radius, -halfH);
  path.lineTo(halfW - radius, -halfH);
  path.quadraticCurveTo(halfW, -halfH, halfW, -halfH + radius);
  path.lineTo(halfW, halfH - radius);
  path.quadraticCurveTo(halfW, halfH, halfW - radius, halfH);
  path.lineTo(-halfW + radius, halfH);
  path.quadraticCurveTo(-halfW, halfH, -halfW, halfH - radius);
  path.lineTo(-halfW, -halfH + radius);
  path.quadraticCurveTo(-halfW, -halfH, -halfW + radius, -halfH);
  return path;
}

/**
 * Contoured oval-rectangular interior window reveal bezel with open aperture cutout.
 * Rotated so the aperture opens cleanly along the cabin X axis (side windows).
 */
function createOvalWindowBezelGeometry(): THREE.BufferGeometry {
  const outer = new THREE.Shape();
  const ow = 0.185;
  const oh = 0.255;
  const or = 0.085;
  outer.moveTo(-ow + or, -oh);
  outer.lineTo(ow - or, -oh);
  outer.quadraticCurveTo(ow, -oh, ow, -oh + or);
  outer.lineTo(ow, oh - or);
  outer.quadraticCurveTo(ow, oh, ow - or, oh);
  outer.lineTo(-ow + or, oh);
  outer.quadraticCurveTo(-ow, oh, -ow, oh - or);
  outer.lineTo(-ow, -oh + or);
  outer.quadraticCurveTo(-ow, -oh, -ow + or, -oh);

  outer.holes.push(createRoundedRectPath(0.135, 0.205, 0.068));

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: 0.056,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -0.028);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Contoured curved A350-style overhead luggage stowage bin profile extruded along Z
 * with UVs aligned so bay seam grooves & brushed-metallic release latches sit along the lower curved door.
 */
function createContouredOverheadBinGeometry(
  side: "port" | "starboard"
): THREE.BufferGeometry {
  const s = side === "port" ? 1 : -1;
  const shape = new THREE.Shape();

  // Aerodynamic curved stowage bin cross-section strictly above window line (Y = 1.24..1.90)
  shape.moveTo(s * 1.98, 1.24);
  shape.lineTo(s * 1.18, 1.35);
  shape.quadraticCurveTo(s * 0.86, 1.54, s * 0.94, 1.84);
  shape.lineTo(s * 1.66, 1.88);
  shape.quadraticCurveTo(s * 1.94, 1.64, s * 1.98, 1.24);

  const length = 19.6;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: false,
    curveSegments: 8,
  });
  geo.translate(0, 0, -length / 2);
  geo.computeVertexNormals();

  const pos = geo.getAttribute("position");
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    const y = pos.getY(i);
    uvs[i * 2] = (z + length / 2) / length;
    uvs[i * 2 + 1] = THREE.MathUtils.clamp((y - 1.26) / 0.62, 0, 1);
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  return geo;
}

/**
 * Slim transverse architectural rib hugging the upper center ceiling vault (strictly upper arc).
 */
function createCenterVaultRibGeometry(): THREE.BufferGeometry {
  const arcRad = THREE.MathUtils.degToRad(56);
  const geo = new THREE.CylinderGeometry(
    2.065,
    2.065,
    0.045,
    14,
    1,
    true,
    -arcRad / 2,
    arcRad
  );
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/**
 * Curved upper-corner bulkhead spandrel cap sealing the triangular void where
 * class/aft divider walls meet the curved overhead bins & ceiling arch (leaves center aisle open).
 */
function createDividerUpperCornerCapGeometry(
  side: "port" | "starboard"
): THREE.BufferGeometry {
  const s = side === "port" ? 1 : -1;
  const shape = new THREE.Shape();
  shape.moveTo(s * 0.44, 1.12);
  shape.lineTo(s * 2.22, 1.12);
  shape.quadraticCurveTo(s * 2.18, 1.88, s * 1.15, 2.14);
  shape.lineTo(s * 0.44, 2.2);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.1,
    bevelEnabled: false,
    curveSegments: 8,
  });
  geo.translate(0, 0, -0.05);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Architectural Cabin Sidewall Trim, Window Reveal Bezels & Shades, Dado Air-Return Grilles,
 * Photoluminescent Aisle Floor Strips & Brushed-Gold Bulkhead Accents.
 * Uses instancing for all 46 window bezels, 46 pleated shade tabs, and 44 full-overlap mullions (3 draw calls total).
 */
function InteriorWindowSealTrim({ isSeatPov }: { isSeatPov: boolean }) {
  const mullionMeshRef = useRef<THREE.InstancedMesh>(null);
  const bezelMeshRef = useRef<THREE.InstancedMesh>(null);
  const shadeMeshRef = useRef<THREE.InstancedMesh>(null);

  const assets = useMemo(() => {
    const wallTex = getCabinWallTextureSet();
    const dadoTex = getSidewallDadoGrilleSet();

    const trimMaterial = new THREE.MeshStandardMaterial({
      color: "#ECEFF4",
      roughness: 0.52,
      metalness: 0.04,
      bumpMap: wallTex.bumpMap ?? undefined,
      bumpScale: 0.008,
      roughnessMap: wallTex.roughnessMap ?? undefined,
      emissive: new THREE.Color("#FFF6E8"),
      emissiveIntensity: 0.07,
      side: THREE.DoubleSide,
      transparent: false,
      depthWrite: true,
    });

    const dadoGrilleMaterial = createSidewallDadoGrilleMaterial(dadoTex);

    const shadeMaterial = new THREE.MeshStandardMaterial({
      color: "#D5DDE8",
      roughness: 0.62,
      metalness: 0.04,
      emissive: new THREE.Color("#FFF6E8"),
      emissiveIntensity: 0.04,
      side: THREE.DoubleSide,
    });

    const aisleStripMaterial = new THREE.MeshStandardMaterial({
      color: "#E2F2FE",
      emissive: new THREE.Color("#38BDF8"),
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.05,
    });

    const goldBarMaterial = new THREE.MeshStandardMaterial({
      color: "#D4AF37",
      metalness: 0.9,
      roughness: 0.22,
      envMapIntensity: 1.6,
    });

    // Widened 0.29m inter-window structural mullions (overlaps 2cm behind adjacent bezels, clears glass by 3cm)
    const mullionGeo = new THREE.BoxGeometry(0.09, 1.2, 0.29);
    const bezelGeo = createOvalWindowBezelGeometry();
    const shadeGeo = new THREE.BoxGeometry(0.024, 0.058, 0.255);

    const dummy = new THREE.Object3D();

    // 44 full-overlap inter-window vertical mullions sealing 100% of vertical panel seams
    const mullionMatrices: THREE.Matrix4[] = [];
    for (let k = 0; k < 22; k++) {
      const z = 6.66 - k * 0.62;
      for (const side of [1, -1] as const) {
        dummy.position.set(side * 2.065, 0.52, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        mullionMatrices.push(dummy.matrix.clone());
      }
    }

    // 46 contoured oval-rectangular window reveal bezels + 46 upper pleated shade tabs
    const bezelMatrices: THREE.Matrix4[] = [];
    const shadeMatrices: THREE.Matrix4[] = [];
    for (let k = 0; k < 23; k++) {
      const z = 6.97 - k * 0.62;
      for (const side of [1, -1] as const) {
        dummy.position.set(side * 1.97, 0.52, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        bezelMatrices.push(dummy.matrix.clone());

        // Recessed pleated pull-down shade tucked cleanly at top of window frame
        dummy.position.set(side * 1.995, 0.695, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        shadeMatrices.push(dummy.matrix.clone());
      }
    }

    return {
      trimMaterial,
      dadoGrilleMaterial,
      shadeMaterial,
      aisleStripMaterial,
      goldBarMaterial,
      mullionGeo,
      bezelGeo,
      shadeGeo,
      mullionMatrices,
      bezelMatrices,
      shadeMatrices,
    };
  }, []);

  useEffect(() => {
    applyStaticInstanceMatrices(mullionMeshRef.current, assets.mullionMatrices);
    applyStaticInstanceMatrices(bezelMeshRef.current, assets.bezelMatrices);
    applyStaticInstanceMatrices(shadeMeshRef.current, assets.shadeMatrices);
  }, [assets]);

  useEffect(() => {
    return () => {
      assets.trimMaterial.dispose();
      assets.dadoGrilleMaterial.dispose();
      assets.shadeMaterial.dispose();
      assets.aisleStripMaterial.dispose();
      assets.goldBarMaterial.dispose();
      assets.mullionGeo.dispose();
      assets.bezelGeo.dispose();
      assets.shadeGeo.dispose();
    };
  }, [assets]);

  return (
    <group name="Interior_Window_LightSeal_Trim">
      {/* Continuous Sidewall Dado Panels & Lower Horizontal Air-Return Ventilation Grilles */}
      <mesh
        position={[2.03, -0.31, 0]}
        material={assets.dadoGrilleMaterial}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      >
        <boxGeometry args={[0.08, 0.52, 20.4]} />
      </mesh>
      <mesh
        position={[-2.03, -0.31, 0]}
        material={assets.dadoGrilleMaterial}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      >
        <boxGeometry args={[0.08, 0.52, 20.4]} />
      </mesh>

      {/* Continuous Lower Window-Sill Backing Band (seals Y = -0.08..+0.30 strictly below glass bottom 0.315) */}
      <mesh
        position={[2.065, 0.11, 0]}
        material={assets.trimMaterial}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      >
        <boxGeometry args={[0.1, 0.38, 20.4]} />
      </mesh>
      <mesh
        position={[-2.065, 0.11, 0]}
        material={assets.trimMaterial}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      >
        <boxGeometry args={[0.1, 0.38, 20.4]} />
      </mesh>

      {/* Solid Forward & Aft Windowless Sidewall Backing (seals Z = +7.12..+10.20 & Z = -10.20..-6.82) */}
      <mesh
        position={[2.065, 0.52, 8.66]}
        material={assets.trimMaterial}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      >
        <boxGeometry args={[0.1, 1.32, 3.08]} />
      </mesh>
      <mesh
        position={[-2.065, 0.52, 8.66]}
        material={assets.trimMaterial}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      >
        <boxGeometry args={[0.1, 1.32, 3.08]} />
      </mesh>
      <mesh
        position={[2.065, 0.52, -8.51]}
        material={assets.trimMaterial}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      >
        <boxGeometry args={[0.1, 1.32, 3.38]} />
      </mesh>
      <mesh
        position={[-2.065, 0.52, -8.51]}
        material={assets.trimMaterial}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      >
        <boxGeometry args={[0.1, 1.32, 3.38]} />
      </mesh>

      {/* Continuous Upper Valance / Window Header Skirts (SEAT_POV only so top-down map stays wide open) */}
      {isSeatPov && (
        <>
          <mesh
            position={[2.06, 1.03, 0]}
            material={assets.trimMaterial}
            castShadow={false}
            receiveShadow={false}
            frustumCulled={false}
          >
            <boxGeometry args={[0.14, 0.5, 20.4]} />
          </mesh>
          <mesh
            position={[-2.06, 1.03, 0]}
            material={assets.trimMaterial}
            castShadow={false}
            receiveShadow={false}
            frustumCulled={false}
          >
            <boxGeometry args={[0.14, 0.5, 20.4]} />
          </mesh>
          <mesh
            position={[1.93, 1.26, 0]}
            rotation={[0, 0, -0.35]}
            material={assets.trimMaterial}
            castShadow={false}
            receiveShadow={false}
            frustumCulled={false}
          >
            <boxGeometry args={[0.38, 0.26, 20.4]} />
          </mesh>
          <mesh
            position={[-1.93, 1.26, 0]}
            rotation={[0, 0, 0.35]}
            material={assets.trimMaterial}
            castShadow={false}
            receiveShadow={false}
            frustumCulled={false}
          >
            <boxGeometry args={[0.38, 0.26, 20.4]} />
          </mesh>
        </>
      )}

      {/* Instanced Full-Overlap Vertical Window Pillar Mullions (44 instances, 1 draw call) */}
      <instancedMesh
        ref={mullionMeshRef}
        args={[assets.mullionGeo, assets.trimMaterial, assets.mullionMatrices.length]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      />

      {/* Instanced Contoured Oval-Rectangular Window Reveal Bezels (46 instances, 1 draw call) */}
      <instancedMesh
        ref={bezelMeshRef}
        args={[assets.bezelGeo, assets.trimMaterial, assets.bezelMatrices.length]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      />

      {/* Instanced Recessed Pleated Pull-Down Window Shade Tabs (46 instances, 1 draw call) */}
      <instancedMesh
        ref={shadeMeshRef}
        args={[assets.shadeGeo, assets.shadeMaterial, assets.shadeMatrices.length]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      />

      {/* Dual Photoluminescent Emissive Aisle Emergency Floor Path Strips */}
      <mesh
        position={[0.35, -0.542, 0.15]}
        material={assets.aisleStripMaterial}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      >
        <boxGeometry args={[0.022, 0.006, 14.8]} />
      </mesh>
      <mesh
        position={[-0.35, -0.542, 0.15]}
        material={assets.aisleStripMaterial}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      >
        <boxGeometry args={[0.022, 0.006, 14.8]} />
      </mesh>

      {/* Brushed Champagne-Gold Horizontal Trim Bars across Class Divider Bulkheads */}
      <mesh
        position={[1.18, 0.36, 3.09]}
        material={assets.goldBarMaterial}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      >
        <boxGeometry args={[1.42, 0.032, 0.095]} />
      </mesh>
      <mesh
        position={[-1.18, 0.36, 3.09]}
        material={assets.goldBarMaterial}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      >
        <boxGeometry args={[1.42, 0.032, 0.095]} />
      </mesh>
    </group>
  );
}

/**
 * Architectural A350 Interior Ceiling Vault, Hermetic Upper Cabin Seal Shell,
 * Contoured Overhead Stowage Bins, Passenger Service Units (PSU), Bulkhead Arch Caps,
 * Transverse Ceiling Ribs & Indirect LED Cove Lighting.
 * Visible ONLY in SEAT_POV, strictly stopping above the window frame tops (Y >= 0.78m).
 */
function ProceduralPovCeilingLiner({ visible }: { visible: boolean }) {
  const ribMeshRef = useRef<THREE.InstancedMesh>(null);

  const assets = useMemo(() => {
    const wallTex = getCabinWallTextureSet();
    const binTex = getOverheadBinPanelSet();
    const psuTex = getPsuStripTextureSet();

    // Inner sculpted ceiling vault sweeping ±66° (down to Y = +0.83m, strictly above window frames)
    const innerArcRad = THREE.MathUtils.degToRad(132);
    const archGeometry = new THREE.CylinderGeometry(
      2.14,
      2.14,
      20.4,
      28,
      1,
      true,
      -innerArcRad / 2,
      innerArcRad
    );
    archGeometry.rotateX(-Math.PI / 2);

    // Overlapping outer matte aerospace seal shell (+0.06m larger radius, sweeping ±68° down to Y = +0.784m)
    // Completely blocks any triangular corner sky-leaks between faceted sidewalls & overhead bins
    const hermeticArcRad = THREE.MathUtils.degToRad(136);
    const hermeticSealArchGeo = new THREE.CylinderGeometry(
      2.2,
      2.2,
      20.6,
      28,
      1,
      true,
      -hermeticArcRad / 2,
      hermeticArcRad
    );
    hermeticSealArchGeo.rotateX(-Math.PI / 2);

    // Solid dark-matte structural pressure-hull backing behind upper seams (Y >= +0.80m)
    const darkBackingArchGeo = new THREE.CylinderGeometry(
      2.24,
      2.24,
      20.8,
      28,
      1,
      true,
      -hermeticArcRad / 2,
      hermeticArcRad
    );
    darkBackingArchGeo.rotateX(-Math.PI / 2);

    // Full-section circular pressure bulkhead end-caps sealing forward cockpit & rear aft corners
    const endBulkheadCapGeo = new THREE.CircleGeometry(2.26, 32);

    // Upper corner arch spandrel caps for class & aft dividers (overlap ceiling by >0.15m)
    const dividerCapPortGeo = createDividerUpperCornerCapGeometry("port");
    const dividerCapStbdGeo = createDividerUpperCornerCapGeometry("starboard");

    const portBinGeo = createContouredOverheadBinGeometry("port");
    const stbdBinGeo = createContouredOverheadBinGeometry("starboard");
    const ribGeo = createCenterVaultRibGeometry();

    // PSU underside strip geometry running along Z (18.4m) facing straight downward (-Y)
    const psuGeo = new THREE.PlaneGeometry(18.4, 0.36);
    psuGeo.rotateX(Math.PI / 2);
    psuGeo.rotateY(Math.PI / 2);

    const ceilingMaterial = new THREE.MeshStandardMaterial({
      color: "#ECEFF4",
      roughness: 0.52,
      metalness: 0.04,
      bumpMap: wallTex.bumpMap ?? undefined,
      bumpScale: 0.008,
      roughnessMap: wallTex.roughnessMap ?? undefined,
      emissive: new THREE.Color("#FFF5E4"),
      emissiveIntensity: 0.12,
      side: THREE.DoubleSide,
      transparent: false,
      depthWrite: true,
    });

    const hermeticBackingMaterial = new THREE.MeshStandardMaterial({
      color: "#E8EDF2",
      roughness: 0.55,
      metalness: 0.03,
      emissive: new THREE.Color("#FFF6E8"),
      emissiveIntensity: 0.07,
      side: THREE.DoubleSide,
      transparent: false,
      depthWrite: true,
    });

    const darkStructuralBackingMaterial = new THREE.MeshStandardMaterial({
      color: "#0F172A",
      roughness: 0.85,
      metalness: 0.08,
      side: THREE.DoubleSide,
      transparent: false,
      depthWrite: true,
    });

    const binMaterial = createOverheadBinMaterial(binTex);

    const ribMaterial = new THREE.MeshStandardMaterial({
      color: "#DCE3EC",
      roughness: 0.48,
      metalness: 0.08,
      emissive: new THREE.Color("#FFF5E4"),
      emissiveIntensity: 0.06,
      side: THREE.DoubleSide,
    });

    const psuMaterial = new THREE.MeshStandardMaterial({
      color: "#FFFFFF",
      map: psuTex.map ?? undefined,
      emissive: new THREE.Color("#FFFFFF"),
      emissiveMap: psuTex.emissiveMap ?? undefined,
      emissiveIntensity: 0.78,
      bumpMap: psuTex.bumpMap ?? undefined,
      bumpScale: 0.01,
      roughness: 0.46,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });

    const warmCoveMaterial = new THREE.MeshStandardMaterial({
      color: "#FFF8EC",
      emissive: new THREE.Color("#FFF5E4"),
      emissiveIntensity: 0.9,
      roughness: 0.25,
      side: THREE.DoubleSide,
    });

    const skyCoveMaterial = new THREE.MeshStandardMaterial({
      color: "#E0F2FE",
      emissive: new THREE.Color("#93C5FD"),
      emissiveIntensity: 0.48,
      roughness: 0.25,
      side: THREE.DoubleSide,
    });

    // 16 repeating transverse architectural ceiling vault ribs
    const dummy = new THREE.Object3D();
    const ribMatrices: THREE.Matrix4[] = [];
    for (let i = 0; i < 16; i++) {
      const z = -8.4 + i * 1.12;
      dummy.position.set(0, -0.04, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      ribMatrices.push(dummy.matrix.clone());
    }

    return {
      archGeometry,
      hermeticSealArchGeo,
      darkBackingArchGeo,
      endBulkheadCapGeo,
      dividerCapPortGeo,
      dividerCapStbdGeo,
      portBinGeo,
      stbdBinGeo,
      ribGeo,
      psuGeo,
      ceilingMaterial,
      hermeticBackingMaterial,
      darkStructuralBackingMaterial,
      binMaterial,
      ribMaterial,
      psuMaterial,
      warmCoveMaterial,
      skyCoveMaterial,
      ribMatrices,
    };
  }, []);

  useEffect(() => {
    applyStaticInstanceMatrices(ribMeshRef.current, assets.ribMatrices);
  }, [assets]);

  useEffect(() => {
    return () => {
      assets.archGeometry.dispose();
      assets.hermeticSealArchGeo.dispose();
      assets.darkBackingArchGeo.dispose();
      assets.endBulkheadCapGeo.dispose();
      assets.dividerCapPortGeo.dispose();
      assets.dividerCapStbdGeo.dispose();
      assets.portBinGeo.dispose();
      assets.stbdBinGeo.dispose();
      assets.ribGeo.dispose();
      assets.psuGeo.dispose();
      assets.ceilingMaterial.dispose();
      assets.hermeticBackingMaterial.dispose();
      assets.darkStructuralBackingMaterial.dispose();
      assets.binMaterial.dispose();
      assets.ribMaterial.dispose();
      assets.psuMaterial.dispose();
      assets.warmCoveMaterial.dispose();
      assets.skyCoveMaterial.dispose();
    };
  }, [assets]);

  return (
    <group name="Procedural_SeatPOV_Ceiling_Liner" visible={visible}>
      {/* Sculpted Recessed Center Ceiling Vault (sweeps ±66° down to Y = +0.83m) */}
      <mesh
        geometry={assets.archGeometry}
        material={assets.ceilingMaterial}
        position={[0, -0.04, 0]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      />

      {/* Overlapping Outer Matte Aerospace Hermetic Seal Shell (+0.06m radius, sweeps past sidewall rim to Y = +0.784m) */}
      <mesh
        geometry={assets.hermeticSealArchGeo}
        material={assets.hermeticBackingMaterial}
        position={[0, -0.04, 0]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      />

      {/* Solid Dark-Matte Structural Backing Behind Upper Seams (eliminates any sub-pixel light bleed) */}
      <mesh
        geometry={assets.darkBackingArchGeo}
        material={assets.darkStructuralBackingMaterial}
        position={[0, -0.04, 0]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      />

      {/* Full-Section Forward Cockpit & Rear Aft Pressure Bulkhead End-Caps (overlap arch by >0.15m) */}
      <mesh
        geometry={assets.endBulkheadCapGeo}
        material={assets.hermeticBackingMaterial}
        position={[0, -0.04, 8.55]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      />
      <mesh
        geometry={assets.endBulkheadCapGeo}
        material={assets.darkStructuralBackingMaterial}
        position={[0, -0.04, 8.59]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      />
      <mesh
        geometry={assets.endBulkheadCapGeo}
        material={assets.hermeticBackingMaterial}
        position={[0, -0.04, -8.45]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      />
      <mesh
        geometry={assets.endBulkheadCapGeo}
        material={assets.darkStructuralBackingMaterial}
        position={[0, -0.04, -8.49]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      />

      {/* Upper-Corner Arch Spandrel Caps over Class Divider (Z = +3.10) & Aft Divider (Z = -7.26) */}
      <mesh
        geometry={assets.dividerCapPortGeo}
        material={assets.hermeticBackingMaterial}
        position={[0, 0, 3.1]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      />
      <mesh
        geometry={assets.dividerCapStbdGeo}
        material={assets.hermeticBackingMaterial}
        position={[0, 0, 3.1]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      />
      <mesh
        geometry={assets.dividerCapPortGeo}
        material={assets.hermeticBackingMaterial}
        position={[0, 0, -7.26]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      />
      <mesh
        geometry={assets.dividerCapStbdGeo}
        material={assets.hermeticBackingMaterial}
        position={[0, 0, -7.26]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      />

      {/* Repeating Transverse Architectural Ceiling Vault Ribs (16 instances, 1 draw call) */}
      <instancedMesh
        ref={ribMeshRef}
        args={[assets.ribGeo, assets.ribMaterial, assets.ribMatrices.length]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      />

      {/* Contoured Curved A350-Style Overhead Luggage Stowage Bins (Port + Starboard) */}
      <mesh
        geometry={assets.portBinGeo}
        material={assets.binMaterial}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      />
      <mesh
        geometry={assets.stbdBinGeo}
        material={assets.binMaterial}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      />

      {/* Passenger Service Unit (PSU) Underside Strips: AC Gaspers, Reading LEDs, Seatbelt Signs & Row Placards */}
      <mesh
        geometry={assets.psuGeo}
        material={assets.psuMaterial}
        position={[1.56, 1.285, 0]}
        rotation={[0, 0, -0.14]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      />
      <mesh
        geometry={assets.psuGeo}
        material={assets.psuMaterial}
        position={[-1.56, 1.285, 0]}
        rotation={[0, 0, 0.14]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      />

      {/* Dual Continuous Warm-White Indirect LED Cove Light Strips Tucked Above Overhead Bins */}
      <mesh
        position={[0.91, 1.855, 0]}
        material={assets.warmCoveMaterial}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      >
        <boxGeometry args={[0.04, 0.025, 19.4]} />
      </mesh>
      <mesh
        position={[-0.91, 1.855, 0]}
        material={assets.warmCoveMaterial}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      >
        <boxGeometry args={[0.04, 0.025, 19.4]} />
      </mesh>

      {/* Dual Cool-Sky Indirect Upper-Sidewall Mood Cove Lighting Strips */}
      <mesh
        position={[1.84, 1.18, 0]}
        material={assets.skyCoveMaterial}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      >
        <boxGeometry args={[0.036, 0.022, 19.2]} />
      </mesh>
      <mesh
        position={[-1.84, 1.18, 0]}
        material={assets.skyCoveMaterial}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      >
        <boxGeometry args={[0.036, 0.022, 19.2]} />
      </mesh>
    </group>
  );
}

/**
 * Pure non-destructive PBR material lock & cutaway target collector invoked once
 * inside useLayoutEffect on mount.
 */
function lockAircraftMaterialsAndCollectTargets(
  exteriorScene: THREE.Object3D,
  interiorScene: THREE.Object3D
): {
  targets: AnimationTargets;
  disposableMaterials: THREE.Material[];
  disposableGeometries: THREE.BufferGeometry[];
} {
  const fuselageTextures = getAerospaceFuselageTextureSet();
  const windowFrameTex = getPassengerWindowFrameTexture();
  const carpetTextures = getCarpetTextureSet();
  const wallTextures = getCabinWallTextureSet();
  const dadoGrilleTextures = getSidewallDadoGrilleSet();
  const overheadBinTextures = getOverheadBinPanelSet();
  const bulkheadTextures = getBulkheadAcousticPanelSet();

  const disposableMaterials: THREE.Material[] = [];
  const disposableGeometries: THREE.BufferGeometry[] = [];
  const exteriorCutaway: CutawayEntry[] = [];
  const interiorRoofCutaway: CutawayEntry[] = [];
  const fanLeftTargets: THREE.Object3D[] = [];
  const fanRightTargets: THREE.Object3D[] = [];

  const hasExplicitFuselageShell = Boolean(
    exteriorScene.getObjectByName("Fuselage_Shell")
  );

  const explicitFanL = exteriorScene.getObjectByName("Engine_Fan_L");
  const explicitFanR = exteriorScene.getObjectByName("Engine_Fan_R");
  if (explicitFanL) fanLeftTargets.push(explicitFanL);
  if (explicitFanR) fanRightTargets.push(explicitFanR);

  // 1. EXTERIOR LIVERY & PBR LOCK
  exteriorScene.traverse((obj) => {
    if (HIDDEN_EXTERIOR_NODES.has(obj.name)) {
      obj.visible = false;
      return;
    }

    if (!(obj instanceof THREE.Mesh)) return;

    const castsAeroShadow = isUnderNamedNode(obj, SHADOW_CASTER_NODES);
    obj.castShadow = castsAeroShadow;
    obj.receiveShadow = castsAeroShadow;

    if (!obj.geometry.getAttribute("uv")) {
      const clonedGeo = obj.geometry.clone();
      ensureBoxProjectedUVs(clonedGeo, 0.08);
      obj.geometry = clonedGeo;
      disposableGeometries.push(clonedGeo);
    }

    const origMats = getMeshMaterials(obj);
    const origMat = origMats[0];
    const origMatName = origMat?.name ?? "";
    const isA350FanPort = obj.name === "A350_Engine_Fan_Port";
    const isA350FanStbd = obj.name === "A350_Engine_Fan_Starboard";
    const isEngineFanSubmesh =
      isA350FanPort ||
      isA350FanStbd ||
      origMats.some((m) => m.name === "Mat_Engine_Fan");

    // A. Polarized dark aerospace cockpit windshield
    if (isUnderNamedNode(obj, COCKPIT_WINDSHIELD_NODES)) {
      const cockpitMat = createCockpitWindshieldMaterial();
      obj.material = cockpitMat;
      disposableMaterials.push(cockpitMat);
    }
    // B. Matte-black cockpit raccoon mask surround
    else if (isUnderNamedNode(obj, COCKPIT_MASK_NODES)) {
      const maskMat = createCockpitMaskMaterial();
      obj.material = maskMat;
      disposableMaterials.push(maskMat);
    }
    // C. Framed see-through passenger windows
    else if (isUnderNamedNode(obj, PASSENGER_WINDOW_NODES)) {
      const glassMat = createFramedPassengerGlassMaterial(
        "Mat_Exterior_Cabin_Glass",
        windowFrameTex
      );
      obj.material = glassMat;
      disposableMaterials.push(glassMat);
    }
    // D. Deep Stratosphere Navy vertical stabilizer with yellow leading-edge slash
    else if (isUnderNamedNode(obj, NAVY_TAIL_NODES)) {
      const tailMat = createNavyTailStabilizerMaterial(fuselageTextures);
      obj.material = tailMat;
      disposableMaterials.push(tailMat);
    }
    // E. Aero Yellow tail emblem contrasting against the Deep Navy stabilizer
    else if (obj.name === "A350_Tail_Emblem") {
      const emblemMat = new THREE.MeshPhysicalMaterial({
        name: "Mat_Tail_Emblem_Yellow",
        color: new THREE.Color("#F2B705"),
        metalness: 0.42,
        roughness: 0.16,
        clearcoat: 1.0,
        envMapIntensity: 1.8,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      obj.material = emblemMat;
      disposableMaterials.push(emblemMat);
    }
    // F. Brushed titanium/aluminum engine intakes, fans, cores, pylons
    else if (
      origMatName === "Mat_Metal_Bare" ||
      origMatName === "Mat_Metal_Exhaust" ||
      origMatName === "Mat_Engine_Fan" ||
      (isUnderNamedNode(obj, ENGINE_METAL_NODES) &&
        origMatName !== "Mat_Fuselage_White")
    ) {
      const titaniumMat = createBrushedTitaniumMaterial(origMatName, obj.name);
      obj.material = titaniumMat;
      disposableMaterials.push(titaniumMat);
    }
    // G. Primary Aero Yellow (#F2B705) fuselage with diagonal Deep Navy (#0B132B) tail swoosh
    else if (isUnderNamedNode(obj, LIVERY_SWOOSH_NODES)) {
      const swooshMat = createAeroYellowSwooshFuselageMaterial(
        fuselageTextures,
        origMatName || "Mat_Aero_Yellow_Fuselage"
      );
      obj.material = swooshMat;
      disposableMaterials.push(swooshMat);
    }
    // H. Aerospace Metallic Yellow (#F2B705) main wings with contrasting Deep Navy (#0B132B) winglet tips
    else if (isUnderNamedNode(obj, WING_NODES)) {
      const wingMat = createAeroYellowWingWithNavyWingletMaterial(
        fuselageTextures,
        obj.name
      );
      obj.material = wingMat;
      disposableMaterials.push(wingMat);
    }
    // I. All other exterior painted surfaces (HStabs, flap-track fairings, engine nacelles, belly, doors, inlets) -> Aero Yellow
    else if (
      !EMISSIVE_STRIP_MATERIALS.has(origMatName) &&
      (isUnderNamedNode(obj, AERO_PAINT_NODES) ||
        origMatName === "" ||
        origMatName === "Mat_Fuselage_White" ||
        origMatName === "Mat_Belly_Grey" ||
        obj.name.startsWith("A350_") ||
        obj.name.startsWith("Airliner_"))
    ) {
      const yellowPaintMat = createAeroYellowPaintMaterial(
        fuselageTextures,
        obj.name
      );
      obj.material = yellowPaintMat;
      disposableMaterials.push(yellowPaintMat);
    } else {
      const cloned = cloneMeshMaterials(obj);
      cloned.forEach((m) => {
        m.side = THREE.FrontSide;
        m.transparent = false;
        m.depthWrite = true;
      });
      disposableMaterials.push(...cloned);
    }

    if (isEngineFanSubmesh) {
      if (
        !explicitFanL &&
        (isA350FanPort || isUnderNamedNode(obj, new Set(["Airliner_Engine_L"])))
      ) {
        recenterMeshGeometryForSpin(obj);
        fanLeftTargets.push(obj);
      } else if (
        !explicitFanR &&
        (isA350FanStbd || isUnderNamedNode(obj, new Set(["Airliner_Engine_R"])))
      ) {
        recenterMeshGeometryForSpin(obj);
        fanRightTargets.push(obj);
      }
    }

    const lockedMats = getMeshMaterials(obj);
    lockedMats.forEach((mat) => {
      if (
        mat instanceof THREE.MeshStandardMaterial &&
        EMISSIVE_STRIP_MATERIALS.has(mat.name)
      ) {
        mat.emissiveIntensity = 1.5;
      }
    });

    const shouldCutaway = hasExplicitFuselageShell
      ? isUnderNamedNode(obj, new Set(["Fuselage_Shell"]))
      : isUnderNamedNode(obj, EXTERIOR_CUTAWAY_NODES);

    if (shouldCutaway) {
      exteriorCutaway.push({ mesh: obj, materials: lockedMats });
    }
  });

  // 2. INTERIOR CABIN PBR LOCK
  interiorScene.traverse((obj) => {
    if (
      ALWAYS_HIDDEN_INTERIOR_NODES.has(obj.name) ||
      isStaticBakedSeatNode(obj.name)
    ) {
      obj.visible = false;
      return;
    }

    if (!(obj instanceof THREE.Mesh)) return;

    obj.castShadow = false;
    obj.receiveShadow = false;
    obj.frustumCulled = false;

    const origMats = getMeshMaterials(obj);
    const origMatName = origMats[0]?.name ?? "";

    const isWindowGlass =
      WINDOW_GLASS_MATERIALS.has(origMatName) ||
      isUnderNamedNode(obj, PASSENGER_WINDOW_NODES);
    const isCarpet =
      INTERIOR_CARPET_MATERIALS.has(origMatName) ||
      isUnderNamedNode(obj, INTERIOR_CARPET_NODES);
    const isBulkhead =
      obj.name.startsWith("Class_Divider_") ||
      obj.name.startsWith("Aft_Cabin_Divider_") ||
      obj.name.includes("Bulkhead") ||
      (obj.parent?.name.startsWith("Class_Divider_") ?? false) ||
      (obj.parent?.name.startsWith("Aft_Cabin_Divider_") ?? false);
    const isOverheadBin =
      obj.name.startsWith("Overhead_Bin_") ||
      obj.name.startsWith("Overhead_Stowage_") ||
      (obj.parent?.name.startsWith("Overhead_Bin_") ?? false);
    const isDadoGrille =
      origMatName === "Mat_Cabin_Dado_Grey" ||
      origMatName === "Cabin_Dado_Slate" ||
      obj.name.includes("Dado");
    const isCompositeWall =
      !isDadoGrille && INTERIOR_WALL_MATERIALS.has(origMatName);

    if (isBulkhead) {
      const clonedGeo = obj.geometry.clone();
      applyNormalizedFrontPlanarUVs(clonedGeo);
      obj.geometry = clonedGeo;
      disposableGeometries.push(clonedGeo);
    } else if (
      !obj.geometry.getAttribute("uv") &&
      (isCarpet || isCompositeWall || isOverheadBin || isDadoGrille)
    ) {
      const clonedGeo = obj.geometry.clone();
      ensureBoxProjectedUVs(
        clonedGeo,
        isCarpet ? 0.12 : isOverheadBin ? 0.18 : 0.28
      );
      obj.geometry = clonedGeo;
      disposableGeometries.push(clonedGeo);
    }

    if (isWindowGlass) {
      const glassMat = createFramedPassengerGlassMaterial(
        "Mat_Interior_Cabin_Glass",
        windowFrameTex
      );
      obj.material = glassMat;
      disposableMaterials.push(glassMat);
    } else if (isBulkhead) {
      const bulkheadMat = createBulkheadAcousticMaterial(bulkheadTextures);
      obj.material = bulkheadMat;
      disposableMaterials.push(bulkheadMat);
    } else if (isOverheadBin) {
      const binMat = createOverheadBinMaterial(overheadBinTextures);
      obj.material = binMat;
      disposableMaterials.push(binMat);
    } else if (isDadoGrille) {
      const dadoMat = createSidewallDadoGrilleMaterial(dadoGrilleTextures);
      obj.material = dadoMat;
      disposableMaterials.push(dadoMat);
    } else if (isCarpet) {
      const isAisle =
        origMatName.includes("Aisle") || obj.name.includes("Aisle");
      const carpetMat = createCabinCarpetMaterial(isAisle, carpetTextures);
      obj.material = carpetMat;
      disposableMaterials.push(carpetMat);
    } else if (isCompositeWall) {
      const wallMat = createCabinCompositeWallMaterial(
        origMatName,
        wallTextures
      );
      obj.material = wallMat;
      disposableMaterials.push(wallMat);
    } else {
      const cloned = cloneMeshMaterials(obj);
      cloned.forEach((m) => {
        m.side = THREE.DoubleSide;
        m.transparent = false;
        m.opacity = 1.0;
        m.depthWrite = true;
        m.polygonOffset = true;
        m.polygonOffsetFactor = 1;
        m.polygonOffsetUnits = 1;
      });
      disposableMaterials.push(...cloned);
    }

    const lockedMats = getMeshMaterials(obj);
    lockedMats.forEach((mat) => {
      if (
        mat instanceof THREE.MeshStandardMaterial &&
        EMISSIVE_STRIP_MATERIALS.has(mat.name)
      ) {
        mat.emissiveIntensity = 1.65;
      }
    });

    if (isUnderRoofCutaway(obj)) {
      interiorRoofCutaway.push({ mesh: obj, materials: lockedMats });
    }
  });

  return {
    targets: {
      exteriorCutaway,
      interiorRoofCutaway,
      fanLeftTargets,
      fanRightTargets,
      hasExplicitFuselageShell,
    },
    disposableMaterials,
    disposableGeometries,
  };
}

export function AircraftModel() {
  const aircraftRootRef = useRef<THREE.Group>(null);
  const interiorGroupRef = useRef<THREE.Group>(null);
  const sideLogoGroupRef = useRef<THREE.Group>(null);

  const cameraMode = useBookingStore((state) => state.cameraMode);

  const turbulenceAmpRef = useRef(1);
  const elapsedRef = useRef(0);

  const exteriorGltf = useGLTF(EXTERIOR_MODEL_PATH, true);
  const interiorGltf = useGLTF(INTERIOR_MODEL_PATH, true);

  const scenes = useMemo(() => {
    const exteriorScene = exteriorGltf.scene.clone(true);
    const interiorScene = interiorGltf.scene.clone(true);
    const isA350Asset = Boolean(exteriorScene.getObjectByName("A350_Fuselage"));
    const isAirlinerAsset = Boolean(
      exteriorScene.getObjectByName("Airliner_Fuselage")
    );
    return { exteriorScene, interiorScene, isA350Asset, isAirlinerAsset };
  }, [exteriorGltf.scene, interiorGltf.scene]);

  // Curved conformal "AETHER AIR" side wordmark + full-color vertical tail brand emblems (Port + Starboard)
  const sideLogoAssets = useMemo(() => {
    const wordmarkTex = getAetherWordmarkTexture();
    const tailEmblemTex = getAetherTailEmblemTexture();
    const portGeo = createConformalSideLogoGeometry("port");
    const stbdGeo = createConformalSideLogoGeometry("starboard");
    const tailPortGeo = createConformalTailEmblemGeometry("port");
    const tailStbdGeo = createConformalTailEmblemGeometry("starboard");

    const makeLogoMat = (tex: THREE.CanvasTexture | null) =>
      new THREE.MeshStandardMaterial({
        map: tex ?? undefined,
        transparent: true,
        opacity: 1,
        roughness: 0.22,
        metalness: 0.14,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      });

    const portMat = makeLogoMat(wordmarkTex);
    const stbdMat = makeLogoMat(wordmarkTex);
    const tailMat = makeLogoMat(tailEmblemTex);
    return {
      portGeo,
      stbdGeo,
      tailPortGeo,
      tailStbdGeo,
      portMat,
      stbdMat,
      tailMat,
    };
  }, []);

  useEffect(() => {
    return () => {
      sideLogoAssets.portGeo.dispose();
      sideLogoAssets.stbdGeo.dispose();
      sideLogoAssets.tailPortGeo.dispose();
      sideLogoAssets.tailStbdGeo.dispose();
      sideLogoAssets.portMat.dispose();
      sideLogoAssets.stbdMat.dispose();
      sideLogoAssets.tailMat.dispose();
    };
  }, [sideLogoAssets]);

  const animTargetsRef = useRef<AnimationTargets>({
    exteriorCutaway: [],
    interiorRoofCutaway: [],
    fanLeftTargets: [],
    fanRightTargets: [],
    hasExplicitFuselageShell: false,
  });

  const logoMatsRef = useRef<THREE.MeshStandardMaterial[]>([]);

  // Single unified, non-destructive PBR material lock on mount
  useLayoutEffect(() => {
    const result = lockAircraftMaterialsAndCollectTargets(
      scenes.exteriorScene,
      scenes.interiorScene
    );
    animTargetsRef.current = result.targets;
    logoMatsRef.current = [sideLogoAssets.portMat, sideLogoAssets.stbdMat];

    return () => {
      result.disposableMaterials.forEach((mat) => mat.dispose());
      result.disposableGeometries.forEach((geo) => geo.dispose());
    };
  }, [
    scenes.exteriorScene,
    scenes.interiorScene,
    sideLogoAssets.portMat,
    sideLogoAssets.stbdMat,
  ]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    elapsedRef.current += dt;

    const { cameraMode: mode, scrollProgress } = useBookingStore.getState();
    const targets = animTargetsRef.current;

    const targetTurb = mode === "SCROLL_FLOW" ? 1 : 0;
    turbulenceAmpRef.current = THREE.MathUtils.damp(
      turbulenceAmpRef.current,
      targetTurb,
      4.5,
      dt
    );

    if (aircraftRootRef.current) {
      const t = elapsedRef.current;
      const mapCalmFactor = THREE.MathUtils.lerp(
        1.0,
        0.22,
        THREE.MathUtils.smoothstep(scrollProgress, 0.65, 0.85)
      );
      const amp = turbulenceAmpRef.current * mapCalmFactor;

      aircraftRootRef.current.rotation.z =
        (Math.sin(t * 0.85) * 0.02 + Math.sin(t * 2.1) * 0.005) * amp;
      aircraftRootRef.current.rotation.x =
        (Math.cos(t * 0.65) * 0.012 + Math.sin(t * 1.7) * 0.004) * amp;
      aircraftRootRef.current.position.y = Math.sin(t * 1.05) * 0.12 * amp;
    }

    updateAircraftVisuals(
      targets,
      dt * 20.0,
      mode,
      scrollProgress,
      logoMatsRef.current,
      sideLogoGroupRef.current
    );

    const showInterior = mode === "SEAT_POV" || scrollProgress >= 0.3;
    if (interiorGroupRef.current) {
      interiorGroupRef.current.visible = showInterior;
    }
  });

  // Flush cross-sectional fit (0.995 width on A350 / 0.985 on pre-aligned GLBs)
  // eliminates window wall cracks while keeping floor strictly above belly fairing / wing root
  const exteriorPosition: [number, number, number] = scenes.isA350Asset
    ? [0, -4.9, 0]
    : scenes.isAirlinerAsset
      ? [0, -5.24, 0]
      : [0, 0, 0];

  const interiorPosition: [number, number, number] =
    scenes.isA350Asset || scenes.isAirlinerAsset
      ? [0, -0.08, 2.2]
      : [0, 0.08, 0];

  const interiorScale: [number, number, number] =
    scenes.isA350Asset || scenes.isAirlinerAsset
      ? [0.995, 0.945, 1.04]
      : [0.985, 0.965, 0.985];

  return (
    <group ref={aircraftRootRef} name="Aether_Aircraft_Root">
      {/* Exterior Aircraft Model + Conformal Curved "AETHER AIR" Side Wordmarks */}
      <group position={exteriorPosition}>
        <primitive object={scenes.exteriorScene} />

        {(scenes.isA350Asset || scenes.isAirlinerAsset) && (
          <>
            <group ref={sideLogoGroupRef} name="Aether_Side_Wordmarks">
              <mesh
                name="Aether_Logo_Port"
                geometry={sideLogoAssets.portGeo}
                material={sideLogoAssets.portMat}
                renderOrder={3}
              />
              <mesh
                name="Aether_Logo_Starboard"
                geometry={sideLogoAssets.stbdGeo}
                material={sideLogoAssets.stbdMat}
                renderOrder={3}
              />
            </group>

            <group name="Aether_Vertical_Tail_Emblems">
              <mesh
                name="Aether_Tail_Emblem_Port"
                geometry={sideLogoAssets.tailPortGeo}
                material={sideLogoAssets.tailMat}
                renderOrder={3}
              />
              <mesh
                name="Aether_Tail_Emblem_Starboard"
                geometry={sideLogoAssets.tailStbdGeo}
                material={sideLogoAssets.tailMat}
                renderOrder={3}
              />
            </group>
          </>
        )}
      </group>

      {/* Cabin Interior, Light-Seal Window Trim & Instanced Seats */}
      <group
        ref={interiorGroupRef}
        name="Aether_Cabin_Interior_Root"
        position={interiorPosition}
        scale={interiorScale}
        visible={false}
      >
        <primitive object={scenes.interiorScene} />
        <InteriorWindowSealTrim isSeatPov={cameraMode === "SEAT_POV"} />
        <ProceduralPovCeilingLiner visible={cameraMode === "SEAT_POV"} />
        <CabinSeats interiorScene={scenes.interiorScene} />
      </group>
    </group>
  );
}

useGLTF.preload(EXTERIOR_MODEL_PATH, true);
useGLTF.preload(INTERIOR_MODEL_PATH, true);
