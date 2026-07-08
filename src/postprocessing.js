// postprocessing.js — Bloom + Anti-aliasing pipeline
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

let composer = null;

/**
 * Create the post-processing pipeline.
 */
export function createPostProcessing(renderer, scene, camera) {
  const w = window.innerWidth;
  const h = window.innerHeight;

  composer = new EffectComposer(renderer);

  // 1. Render the scene
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  // 2. Bloom (glow on emissive elements)
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(w, h),
    0.6,   // strength (increased for neon signs)
    0.5,   // radius
    0.85   // threshold
  );
  composer.addPass(bloomPass);

  // 3. SMAA anti-aliasing
  const smaaPass = new SMAAPass(w * renderer.getPixelRatio(), h * renderer.getPixelRatio());
  composer.addPass(smaaPass);

  // 4. Output pass (handles tone mapping + color space)
  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  return composer;
}

/**
 * Render via the composer pipeline.
 */
export function renderPostProcessing() {
  if (composer) {
    composer.render();
  }
}

/**
 * Get the composer (for resize handling).
 */
export function getComposer() {
  return composer;
}
