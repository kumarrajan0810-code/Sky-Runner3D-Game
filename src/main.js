// main.js — Entry point: orchestrates all modules
import * as THREE from 'three';
import { createScene, createRenderer, setupResize } from './scene.js';
import { createCamera } from './camera.js';
import { createControls, updateControls, followCharacter } from './controls.js';
import { createLights } from './lights.js';
import { createEnvironment } from './environment.js';
import { loadCharacter } from './character.js';
import { initAnimations, updateAnimations, setMovementAnimation, setAnimationFinishedCallback } from './animation.js';
import { initUI, updateUI, updateLoadingProgress, hideLoadingScreen } from './ui.js';
import { createPostProcessing, renderPostProcessing, getComposer } from './postprocessing.js';
import { initMovement, updateMovement, getIsActionPlaying, setEnvironmentColliders } from './movement.js';

async function main() {
  // ─── 1. Core setup ─────────────────────────────────────────────
  const scene = createScene();
  const renderer = createRenderer();
  const camera = createCamera();
  const controls = createControls(camera, renderer.domElement);

  // ─── 2. Lighting (before environment for env map) ──────────────
  const lights = createLights(scene, renderer);

  // ─── 3. Post-processing ────────────────────────────────────────
  const composer = createPostProcessing(renderer, scene, camera);

  // ─── 4. Resize handling ────────────────────────────────────────
  setupResize(camera, renderer, composer);

  // ─── 5. Environment (Secret Base GLB) ──────────────────────────
  const environmentModel = await createEnvironment(scene, (pct) => {
    // Map environment loading progress to the first 30% of the bar
    updateLoadingProgress(pct * 0.3);
  });
  updateLoadingProgress(30);

  // ─── 6. Character ──────────────────────────────────────────────
  const charResult = await loadCharacter(scene, (pct) => {
    // Map loading progress from 30% to 90%
    updateLoadingProgress(30 + pct * 0.6);
  });

  updateLoadingProgress(95);

  // ─── 7. Animations & Grounding ─────────────────────────────────
  let clipNames = [];
  let polygonCount = 0;
  let characterModel = null;

  if (charResult) {
    clipNames = initAnimations(charResult.model, charResult.animations);
    polygonCount = charResult.polygonCount;
    characterModel = charResult.model;

    // Start firmly on the balcony floor
    characterModel.position.y = 0;
  }

  // ─── 8. Movement ───────────────────────────────────────────────
  initMovement();
  if (environmentModel && environmentModel.colliders) {
    setEnvironmentColliders(environmentModel.colliders);
  }

  // ─── 9. UI ─────────────────────────────────────────────────────
  initUI(camera, clipNames, polygonCount);

  // ─── 10. Finalize ──────────────────────────────────────────────
  updateLoadingProgress(100);

  // Brief delay for polish — let the bar fill visually
  await new Promise((r) => setTimeout(r, 400));
  hideLoadingScreen();

  // ─── 11. Animation Loop ────────────────────────────────────────
  const clock = new THREE.Clock();

  renderer.setAnimationLoop((timestamp) => {
    const delta = Math.min(clock.getDelta(), 0.1); // Cap delta for tab-away

    // Movement: update character position + get state
    const movementState = updateMovement(characterModel, camera, delta);

    // Auto-switch animation based on movement (idle / walk / run)
    // Skip when a jump or action animation is active
    if (!getIsActionPlaying()) {
      setMovementAnimation(movementState);
    }

    // Camera follows character smoothly
    followCharacter(characterModel, delta);

    // Update systems
    updateControls();
    updateAnimations(delta);
    updateUI(timestamp);

    // Render via post-processing pipeline
    renderPostProcessing();
  });
}

// ─── Bootstrap ───────────────────────────────────────────────────
main().catch((err) => {
  console.error('Failed to initialize viewer:', err);
});

