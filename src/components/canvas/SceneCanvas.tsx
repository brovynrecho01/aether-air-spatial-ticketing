"use client";

import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { EffectComposer, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import { HORIZON_COLOR, InFlightEnvironment } from "./InFlightEnvironment";
import { AircraftModel } from "./AircraftModel";
import { CameraRig } from "./CameraRig";

export function SceneCanvas() {
  return (
    <div className="fixed inset-0 z-0 h-screen w-screen bg-[#060D1E]">
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{
          position: [31, 10.5, 40],
          fov: 42,
          near: 0.2,
          far: 500,
        }}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
      >
        {/* High-Altitude Backdrop & Seamless Horizon Atmospheric Mist Fog */}
        <color attach="background" args={["#060D1E"]} />
        <fog attach="fog" args={[HORIZON_COLOR, 110, 340]} />

        {/* Cool Sky Hemisphere Fill (zero shadow cost) */}
        <hemisphereLight args={["#8FB8DE", "#0B1526", 0.75]} />

        {/* Primary Sun Directional Light — Optimized 1024x1024 Shadow Map with Tight Frustum */}
        <directionalLight
          position={[48, 34, 62]}
          intensity={3.0}
          color="#FFF4E0"
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-near={20}
          shadow-camera-far={160}
          shadow-camera-left={-34}
          shadow-camera-right={34}
          shadow-camera-top={34}
          shadow-camera-bottom={-34}
          shadow-bias={-0.0004}
          shadow-normalBias={0.025}
        />

        {/* Lightweight Shadowless Rim Counter-Fill for Crisp Fuselage & Cabin Modeling */}
        <directionalLight
          position={[-40, 20, -28]}
          intensity={0.65}
          color="#8FB8DE"
        />

        {/* High-Contrast Studio/Sky Reflection Map (rendered once, powers metallic & interior IBL) */}
        <Environment resolution={256} frames={1}>
          {/* Overhead Sky + Cabin Ceiling Specular Strip */}
          <Lightformer
            form="rect"
            intensity={2.6}
            color="#E8F1FA"
            position={[0, 22, 4]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[18, 62, 1]}
          />
          {/* High-Contrast Warm Sun Rim Strip */}
          <Lightformer
            form="rect"
            intensity={4.2}
            color="#FFF4E0"
            position={[28, 14, 34]}
            rotation={[0, -Math.PI / 4, 0]}
            scale={[10, 24, 1]}
          />
          {/* Port-Side Horizon Band Reflection */}
          <Lightformer
            form="rect"
            intensity={2.0}
            color="#93B7D8"
            position={[-30, 3, 6]}
            rotation={[0, Math.PI / 2, 0]}
            scale={[54, 4.5, 1]}
          />
          {/* Starboard Horizon Accent Strip */}
          <Lightformer
            form="rect"
            intensity={1.7}
            color="#6EA0CA"
            position={[32, 2, -10]}
            rotation={[0, -Math.PI / 2, 0]}
            scale={[48, 4, 1]}
          />
          {/* Deep Ocean Under-Fill Bounce */}
          <Lightformer
            form="rect"
            intensity={0.65}
            color="#0B1E38"
            position={[0, -18, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            scale={[48, 48, 1]}
          />
        </Environment>

        <Suspense fallback={null}>
          <InFlightEnvironment />
          <AircraftModel />
          <CameraRig />
        </Suspense>

        {/* Zero-MSAA Lightweight Post-Processing for Locked 60 FPS */}
        <EffectComposer multisampling={0}>
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
