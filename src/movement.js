// movement.js — Camera-relative WASD movement + animation hotkeys
import * as THREE from 'three';
import { playAnimation, resetMovementState, getClipNames, getClipDuration, findClipByKeywordList } from './animation.js';

// ─── Configuration ───────────────────────────────────────────────
const WALK_SPEED = 2.5;
const RUN_SPEED = 5.5;
const ROTATION_SPEED = 10; // How fast character turns to face movement direction
const ACCELERATION = 8;
const DECELERATION = 10;
const JUMP_VELOCITY = 10;
const GRAVITY = 25;

// ─── Dedicated animation hotkeys ─────────────────────────────────
const ANIMATION_HOTKEYS = {
  'KeyZ': ['flying kick', 'kick'],
  'KeyX': ['charged ground slam', 'slam', 'ground'],
  'KeyQ': ['backflip', 'flip'],
  'KeyR': ['walking', 'walk'],
  'KeyT': ['slide light', 'slide'],
  'KeyF': ['sit crossed', 'cross', 'sit']
};

// ─── Edge detection dynamically prevents falling off the mesh ────────────

// ─── State ───────────────────────────────────────────────────────
const inputState = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  sprint: false,
};

let currentSpeed = 0;
let movementState = 'idle'; // 'idle' | 'walk' | 'run'
let isJumping = false;
let actionTimeout = null; // Active timeout for one-shot hotkey animations
let velocityY = 0;
let currentGravity = GRAVITY;
let colliders = [];

export function setEnvironmentColliders(meshes) {
  colliders = meshes;
}

const velocity = new THREE.Vector3();
const moveDirection = new THREE.Vector3();

// Reusable vectors (no allocation in loop)
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _desiredDir = new THREE.Vector3();

/**
 * Initialize keyboard input listeners.
 */
export function initMovement() {
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
}

/**
 * Cleanup input listeners.
 */
export function disposeMovement() {
  window.removeEventListener('keydown', onKeyDown);
  window.removeEventListener('keyup', onKeyUp);
}

/**
 * Update character movement each frame.
 * Uses camera-relative direction: W moves "into the screen" relative to where
 * the camera is looking, so WASD feels natural regardless of orbit angle.
 *
 * @param {THREE.Object3D} model - The character model
 * @param {THREE.Camera} camera - The active camera
 * @param {number} delta - Frame delta time
 * @returns {'idle'|'walk'|'run'} The current movement state
 */
export function updateMovement(model, camera, delta) {
  if (!model) return 'idle';

  const isMoving = inputState.forward || inputState.backward || inputState.left || inputState.right;

  // Cancel action animation if user starts moving
  if (isMoving && actionTimeout) {
    clearTimeout(actionTimeout);
    actionTimeout = null;
  }

  const targetSpeed = isMoving ? (inputState.sprint ? RUN_SPEED : WALK_SPEED) : 0;

  // ─── Smooth acceleration / deceleration ─────────────────────
  if (isMoving) {
    currentSpeed += (targetSpeed - currentSpeed) * ACCELERATION * delta;
  } else {
    currentSpeed *= Math.max(0, 1 - DECELERATION * delta);
    if (currentSpeed < 0.01) currentSpeed = 0;
  }

  if (isMoving) {
    // ─── Camera-relative direction ────────────────────────────
    // Get camera forward projected onto XZ plane
    camera.getWorldDirection(_forward);
    _forward.y = 0;
    _forward.normalize();

    // Right vector via right-handed cross: right = forward × up
    _right.crossVectors(_forward, new THREE.Vector3(0, 1, 0)).normalize();

    // Build desired movement direction from input
    _desiredDir.set(0, 0, 0);

    if (inputState.forward) _desiredDir.add(_forward);
    if (inputState.backward) _desiredDir.sub(_forward);
    if (inputState.right) _desiredDir.add(_right);
    if (inputState.left) _desiredDir.sub(_right);

    _desiredDir.normalize();
    moveDirection.copy(_desiredDir);

    // ─── Rotate character to face movement direction ──────────
    if (_desiredDir.lengthSq() > 0.001) {
      const targetAngle = Math.atan2(_desiredDir.x, _desiredDir.z);
      // Smooth rotation via lerp of the angle
      let currentAngle = model.rotation.y;

      // Shortest rotation path
      let angleDiff = targetAngle - currentAngle;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

      model.rotation.y += angleDiff * Math.min(1, ROTATION_SPEED * delta);
    }

    // ─── Edge Detection (Prevent walking off the mesh) ──────────
    velocity.copy(moveDirection).multiplyScalar(currentSpeed * delta);
    
    // Predict next position on the XZ plane
    const nextX = model.position.x + velocity.x;
    const nextZ = model.position.z + velocity.z;
    
    // Raycast down from the predicted next position to check for floor
    if (colliders.length > 0) {
      const edgeRayOrigin = new THREE.Vector3(nextX, model.position.y + 1, nextZ);
      const edgeRayDirection = new THREE.Vector3(0, -1, 0);
      const edgeRaycaster = new THREE.Raycaster(edgeRayOrigin, edgeRayDirection);
      const edgeHits = edgeRaycaster.intersectObjects(colliders, false);
      
      // If no floor is detected ahead, stop XZ movement (invisible wall)
      if (edgeHits.length === 0) {
        velocity.set(0, 0, 0);
      }
    }

    // ─── Apply movement ────────────────────────────────────────
    model.position.add(velocity);
  }

  // ─── Gravity & Raycast Ground Detection ────────────────────
  velocityY -= currentGravity * delta;
  let nextY = model.position.y + velocityY * delta;

  // Cast a ray downwards from slightly above the character's feet
  const rayOrigin = new THREE.Vector3(model.position.x, model.position.y + 1, model.position.z);
  const rayDirection = new THREE.Vector3(0, -1, 0);
  const raycaster = new THREE.Raycaster(rayOrigin, rayDirection);
  
  let groundY = -1000; // Default fall limit
  
  if (colliders.length > 0) {
    // intersectObjects expects an array of meshes. We set recursive=false since we extracted flat meshes
    const hits = raycaster.intersectObjects(colliders, false);
    if (hits.length > 0) {
      groundY = hits[0].point.y;
    }
  } else {
    groundY = 0; // Failsafe before environment loads
  }

  // Snap to ground if falling and we hit the ground
  if (nextY <= groundY && velocityY <= 0) {
    model.position.y = groundY;
    velocityY = 0;
    
    // Clear jump physics state
    if (isJumping) {
      isJumping = false;
    }
  } else {
    model.position.y = nextY;
  }

  // ─── Determine movement state ────────────────────────────────
  if (currentSpeed < 0.1) {
    movementState = 'idle';
  } else if (inputState.sprint && currentSpeed > WALK_SPEED * 0.8) {
    movementState = 'run';
  } else {
    movementState = 'walk';
  }

  return movementState;
}

/**
 * Get whether the character is currently performing a jumping or action override.
 */
export function getIsActionPlaying() {
  return isJumping || actionTimeout !== null;
}

/**
 * Get whether the character is currently jumping.
 */
export function getIsJumping() {
  return isJumping;
}

/**
 * Clear the jump state (called when jump animation finishes).
 */
export function clearJump() {
  isJumping = false;
  resetMovementState();
}

/**
 * Get the current movement state.
 */
export function getMovementState() {
  return movementState;
}

/**
 * Check if any movement input is active.
 */
export function isAnyMovementInput() {
  return inputState.forward || inputState.backward || inputState.left || inputState.right;
}

// ─── Input handlers ──────────────────────────────────────────────

function onKeyDown(e) {
  // Don't capture when typing in input/select elements
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;

  // ─── Movement keys ───────────────────────────────────────────
  switch (e.code) {
    case 'KeyW':
    case 'ArrowUp':
      inputState.forward = true;
      return;
    case 'KeyS':
    case 'ArrowDown':
      inputState.backward = true;
      return;
    case 'KeyA':
    case 'ArrowLeft':
      inputState.left = true;
      return;
    case 'KeyD':
    case 'ArrowRight':
      inputState.right = true;
      return;
    case 'ShiftLeft':
    case 'ShiftRight':
      inputState.sprint = true;
      return;
    case 'Space':
      if (!isJumping) {
        if (actionTimeout) {
          clearTimeout(actionTimeout);
          actionTimeout = null;
        }

        isJumping = true;
        velocityY = JUMP_VELOCITY;
        
        // Sync jump physics with animation duration
        const duration = getClipDuration('Jump');
        if (duration) {
          // Total physical jump time is 2 * (JUMP_VELOCITY / currentGravity)
          // We want to land exactly when the animation finishes
          currentGravity = (2 * JUMP_VELOCITY) / duration;
        } else {
          currentGravity = GRAVITY;
        }

        playAnimation('Jump', 0.2, { loop: false });
      }
      return;
  }

  // ─── Action Hotkeys (Z, X, Q, R, T, F) ───────────────────────
  const keywords = ANIMATION_HOTKEYS[e.code];
  if (keywords) {
    const match = findClipByKeywordList(keywords);
    if (match) {
      if (actionTimeout) clearTimeout(actionTimeout);
      
      resetMovementState();
      playAnimation(match, 0.2, { loop: false });
      
      // Update the dropdown UI visually
      const select = document.getElementById('animation-select');
      if (select) select.value = match;

      const duration = getClipDuration(match) || 1.0;
      actionTimeout = setTimeout(() => {
        actionTimeout = null;
        resetMovementState();
      }, duration * 1000);
    }
    return;
  }
}

function onKeyUp(e) {
  switch (e.code) {
    case 'KeyW':
    case 'ArrowUp':
      inputState.forward = false;
      break;
    case 'KeyS':
    case 'ArrowDown':
      inputState.backward = false;
      break;
    case 'KeyA':
    case 'ArrowLeft':
      inputState.left = false;
      break;
    case 'KeyD':
    case 'ArrowRight':
      inputState.right = false;
      break;
    case 'ShiftLeft':
    case 'ShiftRight':
      inputState.sprint = false;
      break;
  }
}
