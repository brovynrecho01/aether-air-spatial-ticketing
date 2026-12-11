"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useBookingStore } from "@/store/useBookingStore";
import { getSeatPovWorldAnchor } from "@/store/seatAnchorRegistry";

interface CameraKeyframe {
  pos: THREE.Vector3;
  target: THREE.Vector3;
}

const SCROLL_FOV = 42;
const SCROLL_NEAR = 0.2;
const POV_NEAR = 0.05;
const POV_DEFAULT_FOV = 56;
const POV_MIN_FOV = 45;
const POV_MAX_FOV = 65;

const MAX_YAW_RAD = THREE.MathUtils.degToRad(140);
const MAX_PITCH_RAD = THREE.MathUtils.degToRad(45);

// Keyframes calibrated to Aether Air geometry (Nose = +Z, Inset Cabin Center ≈ Z +2.2)
const KEYFRAMES: Record<string, CameraKeyframe> = {
  // 0.00: Dramatic 3/4 front-quarter aerial shot approaching the nose
  heroStart: {
    pos: new THREE.Vector3(31, 10.5, 40),
    target: new THREE.Vector3(0, 0.4, 3.5),
  },
  // 0.35: Orbiting smoothly toward the side & upper wing before cutaway
  heroEnd: {
    pos: new THREE.Vector3(27, 17.5, 11),
    target: new THREE.Vector3(0, 0.0, 2.2),
  },
  // 0.55: High-angle isometric cutaway descent
  cutawayMid: {
    pos: new THREE.Vector3(11, 24, 3.8),
    target: new THREE.Vector3(0, -0.2, 2.2),
  },
  // 0.75: Clean top-down cabin map framing Business, SkyPlus & Economy
  seatMapEnter: {
    pos: new THREE.Vector3(0.01, 26.8, 1.3),
    target: new THREE.Vector3(0, 0.0, 2.2),
  },
  // 1.00: Closer top-down seat selection lock
  seatMapLock: {
    pos: new THREE.Vector3(0.01, 22.2, 1.5),
    target: new THREE.Vector3(0, 0.0, 2.2),
  },
};

function smoothstep01(t: number): number {
  const c = THREE.MathUtils.clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

/**
 * Evaluates the desired scroll-driven camera position and lookAt target
 * across all three choreography phases:
 * - 0.00 - 0.35: Hero Cruising (3/4 front-quarter -> upper wing orbit)
 * - 0.35 - 0.75: Cutaway Descent (rising & pitching to top-down isometric)
 * - 0.75 - 1.00: Seat Selection Lock (clean top-down cabin seat map)
 */
function sampleScrollCamera(
  progress: number,
  outPos: THREE.Vector3,
  outTarget: THREE.Vector3
) {
  if (progress <= 0.35) {
    const t = smoothstep01(progress / 0.35);
    outPos.lerpVectors(KEYFRAMES.heroStart.pos, KEYFRAMES.heroEnd.pos, t);
    outTarget.lerpVectors(
      KEYFRAMES.heroStart.target,
      KEYFRAMES.heroEnd.target,
      t
    );
  } else if (progress <= 0.55) {
    const t = smoothstep01((progress - 0.35) / 0.2);
    outPos.lerpVectors(KEYFRAMES.heroEnd.pos, KEYFRAMES.cutawayMid.pos, t);
    outTarget.lerpVectors(
      KEYFRAMES.heroEnd.target,
      KEYFRAMES.cutawayMid.target,
      t
    );
  } else if (progress <= 0.75) {
    const t = smoothstep01((progress - 0.55) / 0.2);
    outPos.lerpVectors(
      KEYFRAMES.cutawayMid.pos,
      KEYFRAMES.seatMapEnter.pos,
      t
    );
    outTarget.lerpVectors(
      KEYFRAMES.cutawayMid.target,
      KEYFRAMES.seatMapEnter.target,
      t
    );
  } else {
    const t = smoothstep01((progress - 0.75) / 0.25);
    outPos.lerpVectors(
      KEYFRAMES.seatMapEnter.pos,
      KEYFRAMES.seatMapLock.pos,
      t
    );
    outTarget.lerpVectors(
      KEYFRAMES.seatMapEnter.target,
      KEYFRAMES.seatMapLock.target,
      t
    );
  }
}

function attachPovControls(
  domElement: HTMLCanvasElement,
  handlers: {
    onDeltaLook: (dx: number, dy: number, isTouch: boolean) => void;
    onWheelZoom: (deltaY: number) => void;
    onEscape: () => void;
  }
): () => void {
  let isDragging = false;
  let activePointerId: number | null = null;
  let lastX = 0;
  let lastY = 0;

  document.body.style.overflow = "hidden";
  document.documentElement.style.overflow = "hidden";
  domElement.style.touchAction = "none";
  domElement.style.cursor = "grab";

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    isDragging = true;
    activePointerId = e.pointerId;
    lastX = e.clientX;
    lastY = e.clientY;
    domElement.style.cursor = "grabbing";
    try {
      domElement.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture failures on synthetic events
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!isDragging || activePointerId !== e.pointerId) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    handlers.onDeltaLook(dx, dy, e.pointerType === "touch");
  };

  const endDrag = (e: PointerEvent) => {
    if (activePointerId !== e.pointerId) return;
    isDragging = false;
    activePointerId = null;
    domElement.style.cursor = "grab";
    try {
      if (domElement.hasPointerCapture(e.pointerId)) {
        domElement.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
  };

  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    handlers.onWheelZoom(e.deltaY);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      handlers.onEscape();
    }
  };

  domElement.addEventListener("pointerdown", onPointerDown);
  domElement.addEventListener("pointermove", onPointerMove);
  domElement.addEventListener("pointerup", endDrag);
  domElement.addEventListener("pointercancel", endDrag);
  domElement.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("keydown", onKeyDown);

  return () => {
    domElement.removeEventListener("pointerdown", onPointerDown);
    domElement.removeEventListener("pointermove", onPointerMove);
    domElement.removeEventListener("pointerup", endDrag);
    domElement.removeEventListener("pointercancel", endDrag);
    domElement.removeEventListener("wheel", onWheel);
    window.removeEventListener("keydown", onKeyDown);

    document.body.style.overflow = "";
    document.documentElement.style.overflow = "";
    domElement.style.touchAction = "";
    domElement.style.cursor = "auto";
  };
}

export function CameraRig() {
  const gl = useThree((state) => state.gl);
  const cameraMode = useBookingStore((state) => state.cameraMode);
  const activePovSeatId = useBookingStore((state) => state.activePovSeatId);

  // Scroll-flow interpolation scratch refs
  const currentLookAt = useRef(KEYFRAMES.heroStart.target.clone());
  const desiredPos = useRef(KEYFRAMES.heroStart.pos.clone());
  const desiredTarget = useRef(KEYFRAMES.heroStart.target.clone());
  const pointerRef = useRef({ x: 0, y: 0 });
  const initializedRef = useRef(false);

  // First-person Seat POV state refs (0-allocation in useFrame)
  const povPosRef = useRef(new THREE.Vector3());
  const povBaseQuatRef = useRef(new THREE.Quaternion());
  const lookEulerRef = useRef(new THREE.Euler(0, 0, 0, "YXZ"));
  const lookOffsetQuatRef = useRef(new THREE.Quaternion());
  const targetQuatRef = useRef(new THREE.Quaternion());
  const lookMatrixRef = useRef(new THREE.Matrix4());
  const worldUpRef = useRef(new THREE.Vector3(0, 1, 0));

  const targetYawRef = useRef(0);
  const currentYawRef = useRef(0);
  const targetPitchRef = useRef(-0.08);
  const currentPitchRef = useRef(-0.08);
  const targetFovRef = useRef(POV_DEFAULT_FOV);
  const wasInPovRef = useRef(false);

  // Sync window scroll height (400vh container) to Zustand scrollProgress in SCROLL_FLOW mode
  useEffect(() => {
    const syncScroll = () => {
      const state = useBookingStore.getState();
      if (state.cameraMode !== "SCROLL_FLOW") return;

      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const progress = THREE.MathUtils.clamp(window.scrollY / maxScroll, 0, 1);
      state.setScrollProgress(progress);
    };

    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointerRef.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };

    syncScroll();
    window.addEventListener("scroll", syncScroll, { passive: true });
    window.addEventListener("resize", syncScroll, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    return () => {
      window.removeEventListener("scroll", syncScroll);
      window.removeEventListener("resize", syncScroll);
      window.removeEventListener("pointermove", onPointerMove);
    };
  }, []);

  // Lock page vertical scrolling & attach real-time look-around + FOV zoom controls in SEAT_POV
  useEffect(() => {
    if (cameraMode !== "SEAT_POV" || !activePovSeatId) {
      return;
    }

    // Reset look-around angles and FOV for the newly entered seat
    targetYawRef.current = 0;
    currentYawRef.current = 0;
    targetPitchRef.current = -0.08;
    currentPitchRef.current = -0.08;
    targetFovRef.current = POV_DEFAULT_FOV;

    return attachPovControls(gl.domElement, {
      onDeltaLook: (dx, dy, isTouch) => {
        const sensitivity = isTouch ? 0.0052 : 0.0038;
        targetYawRef.current = THREE.MathUtils.clamp(
          targetYawRef.current + dx * sensitivity,
          -MAX_YAW_RAD,
          MAX_YAW_RAD
        );
        targetPitchRef.current = THREE.MathUtils.clamp(
          targetPitchRef.current + dy * sensitivity,
          -MAX_PITCH_RAD,
          MAX_PITCH_RAD
        );
      },
      onWheelZoom: (deltaY) => {
        targetFovRef.current = THREE.MathUtils.clamp(
          targetFovRef.current + deltaY * 0.025,
          POV_MIN_FOV,
          POV_MAX_FOV
        );
      },
      onEscape: () => {
        useBookingStore.getState().exitSeatPov();
      },
    });
  }, [cameraMode, activePovSeatId, gl]);

  useFrame((state, rawDelta) => {
    const camera = state.camera;
    const delta = Math.min(rawDelta, 0.05);
    const {
      cameraMode: mode,
      scrollProgress,
      activePovSeatId: povSeatId,
    } = useBookingStore.getState();

    // =========================================================================
    // MODE 1: FIRST-PERSON SEAT POV
    // =========================================================================
    if (mode === "SEAT_POV" && povSeatId) {
      wasInPovRef.current = true;

      const found = getSeatPovWorldAnchor(
        povSeatId,
        povPosRef.current,
        povBaseQuatRef.current
      );

      if (found) {
        const posLambda = 6.2;
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          povPosRef.current.x,
          posLambda,
          delta
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          povPosRef.current.y,
          posLambda,
          delta
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          povPosRef.current.z,
          posLambda,
          delta
        );

        // Smoothly damp look-around yaw & pitch
        const lookLambda = 11.0;
        currentYawRef.current = THREE.MathUtils.damp(
          currentYawRef.current,
          targetYawRef.current,
          lookLambda,
          delta
        );
        currentPitchRef.current = THREE.MathUtils.damp(
          currentPitchRef.current,
          targetPitchRef.current,
          lookLambda,
          delta
        );

        lookEulerRef.current.set(
          currentPitchRef.current,
          currentYawRef.current,
          0,
          "YXZ"
        );
        lookOffsetQuatRef.current.setFromEuler(lookEulerRef.current);
        targetQuatRef.current
          .copy(povBaseQuatRef.current)
          .multiply(lookOffsetQuatRef.current);

        const slerpAlpha = 1 - Math.exp(-9.5 * delta);
        camera.quaternion.slerp(targetQuatRef.current, slerpAlpha);
      }

      // Gently damp camera FOV (45° - 65°) & tighten near plane (0.05) so close cabin walls never clip
      if (camera instanceof THREE.PerspectiveCamera) {
        let projDirty = false;
        if (Math.abs(camera.near - POV_NEAR) > 0.001) {
          camera.near = POV_NEAR;
          projDirty = true;
        }
        const nextFov = THREE.MathUtils.damp(
          camera.fov,
          targetFovRef.current,
          8.0,
          delta
        );
        if (Math.abs(nextFov - camera.fov) > 0.002) {
          camera.fov = nextFov;
          projDirty = true;
        }
        if (projDirty) {
          camera.updateProjectionMatrix();
        }
      }

      return;
    }

    // =========================================================================
    // MODE 2: SCROLL-DRIVEN CHOREOGRAPHY (HERO -> CUTAWAY -> TOP-DOWN CABIN MAP)
    // =========================================================================
    sampleScrollCamera(
      scrollProgress,
      desiredPos.current,
      desiredTarget.current
    );

    // Subtle spatial pointer parallax during Hero Cruising (fades to 0 before seat map lock)
    const parallaxWeight =
      1 - THREE.MathUtils.smoothstep(scrollProgress, 0.25, 0.65);
    desiredPos.current.x += pointerRef.current.x * 1.6 * parallaxWeight;
    desiredPos.current.y -= pointerRef.current.y * 0.9 * parallaxWeight;

    if (!initializedRef.current) {
      camera.position.copy(desiredPos.current);
      currentLookAt.current.copy(desiredTarget.current);
      camera.lookAt(currentLookAt.current);
      initializedRef.current = true;
      return;
    }

    const dampingLambda = 4.8;
    camera.position.x = THREE.MathUtils.damp(
      camera.position.x,
      desiredPos.current.x,
      dampingLambda,
      delta
    );
    camera.position.y = THREE.MathUtils.damp(
      camera.position.y,
      desiredPos.current.y,
      dampingLambda,
      delta
    );
    camera.position.z = THREE.MathUtils.damp(
      camera.position.z,
      desiredPos.current.z,
      dampingLambda,
      delta
    );

    currentLookAt.current.x = THREE.MathUtils.damp(
      currentLookAt.current.x,
      desiredTarget.current.x,
      dampingLambda,
      delta
    );
    currentLookAt.current.y = THREE.MathUtils.damp(
      currentLookAt.current.y,
      desiredTarget.current.y,
      dampingLambda,
      delta
    );
    currentLookAt.current.z = THREE.MathUtils.damp(
      currentLookAt.current.z,
      desiredTarget.current.z,
      dampingLambda,
      delta
    );

    // Smoothly slerp orientation when flying back out of SEAT_POV to avoid a snap
    if (wasInPovRef.current) {
      lookMatrixRef.current.lookAt(
        camera.position,
        currentLookAt.current,
        worldUpRef.current
      );
      targetQuatRef.current.setFromRotationMatrix(lookMatrixRef.current);
      const slerpAlpha = 1 - Math.exp(-6.5 * delta);
      camera.quaternion.slerp(targetQuatRef.current, slerpAlpha);

      if (camera.quaternion.angleTo(targetQuatRef.current) < 0.005) {
        wasInPovRef.current = false;
      }
    } else {
      camera.lookAt(currentLookAt.current);
    }

    // Smoothly restore default scroll FOV (42°) & exterior near plane (0.2) after leaving SEAT_POV
    if (camera instanceof THREE.PerspectiveCamera) {
      let projDirty = false;
      if (Math.abs(camera.near - SCROLL_NEAR) > 0.001) {
        camera.near = SCROLL_NEAR;
        projDirty = true;
      }
      const nextFov = THREE.MathUtils.damp(camera.fov, SCROLL_FOV, 6.0, delta);
      if (Math.abs(nextFov - camera.fov) > 0.002) {
        camera.fov = nextFov;
        projDirty = true;
      }
      if (projDirty) {
        camera.updateProjectionMatrix();
      }
    }
  });

  return null;
}
