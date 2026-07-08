// controls.js — OrbitControls setup + character follow
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { getDefaultCameraState } from './camera.js';

let controls = null;
const _charTarget = new THREE.Vector3();

/** Create orbit controls with damping and limits */
export function createControls(camera, domElement) {
  controls = new OrbitControls(camera, domElement);

  const defaults = getDefaultCameraState();
  controls.target.copy(defaults.target);

  // Damping
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;

  // Zoom limits
  controls.minDistance = 1.5;
  controls.maxDistance = 12;

  // Prevent going below ground
  controls.maxPolarAngle = Math.PI / 2 - 0.05;
  controls.minPolarAngle = 0.1;

  // Pan
  controls.enablePan = true;
  controls.panSpeed = 0.8;

  // Rotation speed
  controls.rotateSpeed = 0.8;

  // Zoom speed
  controls.zoomSpeed = 1.0;

  controls.update();

  return controls;
}

/** Update controls each frame (required for damping) */
export function updateControls() {
  if (controls) controls.update();
}

/**
 * Smoothly move the orbit target to follow the character model.
 * The target tracks the character's position at chest height (~1.0 unit above feet).
 */
export function followCharacter(model, delta) {
  if (!controls || !model) return;

  // Target position: character position + chest height offset
  _charTarget.set(model.position.x, model.position.y + 1.0, model.position.z);

  // Smooth follow using lerp (not instant snap)
  const lerpFactor = 1 - Math.exp(-6 * delta); // ~6 units/sec convergence
  controls.target.lerp(_charTarget, lerpFactor);
}

export function resetCameraToAirplane(airplane) {
  if (!controls || !airplane) return;

  // Set target to airplane
  controls.target.copy(airplane.position);

  // Place camera behind airplane (moves along local -X, so +X is behind)
  const offset = new THREE.Vector3(20, 8, 0);
  offset.applyQuaternion(airplane.quaternion);
  controls.object.position.copy(airplane.position).add(offset);

  controls.update();
}

/** Reset camera to default view */
export function resetCamera(camera) {
  const defaults = getDefaultCameraState();

  // Smooth reset by setting target values — damping handles the lerp
  camera.position.copy(defaults.position);
  if (controls) {
    controls.target.copy(defaults.target);
    controls.update();
  }
}

