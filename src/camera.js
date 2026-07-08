// camera.js — Camera setup
import * as THREE from 'three';

const DEFAULT_POSITION = new THREE.Vector3(3.5, 2.8, 3.5);
const DEFAULT_TARGET = new THREE.Vector3(0, 1.0, 0);

/** Create the perspective camera */
export function createCamera() {
  const camera = new THREE.PerspectiveCamera(
    40,
    window.innerWidth / window.innerHeight,
    0.1,
    200
  );

  camera.position.copy(DEFAULT_POSITION);
  camera.lookAt(DEFAULT_TARGET);

  return camera;
}

/** Reset camera to default position (used by controls module) */
export function getDefaultCameraState() {
  return {
    position: DEFAULT_POSITION.clone(),
    target: DEFAULT_TARGET.clone(),
  };
}
