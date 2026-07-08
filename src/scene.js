// scene.js — Scene + Renderer setup
import * as THREE from 'three';

/** Create the Three.js scene with fog for depth */
export function createScene() {
  const scene = new THREE.Scene();
  // Light fog so we can see the skybox panorama!
  scene.fog = new THREE.FogExp2(0x0a0a1a, 0.002);
  return scene;
}

/** Create the WebGL renderer with AAA settings */
export function createRenderer() {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });

  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  // Tone mapping
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  // Color space
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  // Shadows
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // Mount to DOM
  const container = document.getElementById('canvas-container');
  container.appendChild(renderer.domElement);

  return renderer;
}

/** Handle window resize */
export function setupResize(camera, renderer, composer) {
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;

    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    if (composer) {
      composer.setSize(w, h);
    }
  });
}
