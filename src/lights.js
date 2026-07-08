import * as THREE from 'three';

export function createLights(scene, renderer) {
  const lights = {};

  // ─── Ambient Light (Bright Morning Fill) ──────────────
  const ambientLight = new THREE.AmbientLight(0xffffff, 2.5); // Very bright ambient fill
  scene.add(ambientLight);
  lights.ambient = ambientLight;

  // ─── Directional Light (Morning Sun) ──────
  // Casts strong sunlight and shadows
  const sunLight = new THREE.DirectionalLight(0xfff5e6, 3.0); // Warm morning sun
  sunLight.position.set(50, 100, 50);
  sunLight.castShadow = true;
  
  // Lower shadow map resolution to massively improve FPS with custom models
  sunLight.shadow.mapSize.width = 1024;
  sunLight.shadow.mapSize.height = 1024;
  sunLight.shadow.camera.near = 0.5;
  sunLight.shadow.camera.far = 300;
  sunLight.shadow.camera.left = -100;
  sunLight.shadow.camera.right = 100;
  sunLight.shadow.camera.top = 100;
  sunLight.shadow.camera.bottom = -100;
  sunLight.shadow.bias = -0.001;
  
  scene.add(sunLight);
  lights.sun = sunLight;

  // ─── Cyberpunk Neon Point Lights ────────────────────
  // Kept on for the Secret Base, but much dimmer during the daytime

  // Red neon light near the Secret Base entrance
  const neonRed = new THREE.PointLight(0xff0033, 1.5, 40);
  neonRed.position.set(0, 6, -92);
  scene.add(neonRed);
  lights.neonRed = neonRed;

  return lights;
}
