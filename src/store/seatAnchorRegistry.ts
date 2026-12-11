import * as THREE from "three";

export interface SeatPovAnchor {
  seatId: string;
  /** World-space eye position of POV_<seatId> */
  position: THREE.Vector3;
  /** World-space base orientation of POV_<seatId> (camera forward along +Z cabin axis) */
  quaternion: THREE.Quaternion;
  /** Anchor position in cabin-interior local space */
  localPosition: THREE.Vector3;
  /** Anchor base orientation in cabin-interior local space */
  localQuaternion: THREE.Quaternion;
  /** Optional live scene-graph Object3D anchor for direct getWorldPosition() extraction */
  anchorObject?: THREE.Object3D;
}

const WINDOW_SEAT_COLUMNS = new Set(["A", "F", "K"]);
const WINDOW_INWARD_X_OFFSET = 0.15;

const povAnchorMap = new Map<string, SeatPovAnchor>();
let interiorRootObject: THREE.Object3D | null = null;
const tempWorldQuat = new THREE.Quaternion();

export function registerInteriorRoot(root: THREE.Object3D | null) {
  interiorRootObject = root;
}

export function setSeatPovAnchors(anchors: SeatPovAnchor[]) {
  povAnchorMap.clear();
  for (const anchor of anchors) {
    povAnchorMap.set(anchor.seatId, anchor);
  }
}

export function clearSeatPovAnchors() {
  povAnchorMap.clear();
}

function isWindowSeatId(seatId: string): boolean {
  const upper = seatId.toUpperCase();
  if (upper === "EX1" || upper === "EX2") return true;
  const col = upper.slice(-1);
  return WINDOW_SEAT_COLUMNS.has(col);
}

/**
 * Extracts the exact world-space POV camera transform for a given seatId
 * using live matrix world updates (`updateWorldMatrix(true, false)` and
 * `getWorldPosition`) plus a 0.15m inward aisle-side safety offset on X for
 * window seats (A, F, K) so the camera lens never clips curved sidewalls.
 */
export function getSeatPovWorldAnchor(
  seatId: string,
  outPosition: THREE.Vector3,
  outQuaternion: THREE.Quaternion
): boolean {
  const anchor = povAnchorMap.get(seatId);
  if (!anchor) return false;

  if (anchor.anchorObject) {
    if (interiorRootObject) {
      interiorRootObject.updateWorldMatrix(true, true);
    } else {
      anchor.anchorObject.updateWorldMatrix(true, false);
    }
    anchor.anchorObject.getWorldPosition(outPosition);
    anchor.anchorObject.getWorldQuaternion(outQuaternion);
  } else if (interiorRootObject) {
    interiorRootObject.updateWorldMatrix(true, false);
    outPosition
      .copy(anchor.localPosition)
      .applyMatrix4(interiorRootObject.matrixWorld);

    interiorRootObject.getWorldQuaternion(tempWorldQuat);
    outQuaternion.copy(tempWorldQuat).multiply(anchor.localQuaternion);
  } else {
    outPosition.copy(anchor.position);
    outQuaternion.copy(anchor.quaternion);
  }

  // Apply 0.15m inward X-axis safety offset toward cabin centerline (X = 0) for window seats
  if (isWindowSeatId(seatId) && Math.abs(outPosition.x) > WINDOW_INWARD_X_OFFSET) {
    outPosition.x -= Math.sign(outPosition.x) * WINDOW_INWARD_X_OFFSET;
  }

  return true;
}

export function getRegisteredPovAnchorCount(): number {
  return povAnchorMap.size;
}
