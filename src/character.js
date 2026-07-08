// character.js — GLB character loader
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let characterModel = null;
let characterHeight = 1.8; // fallback
let polygonCount = 0;

/**
 * Load the GLB character, center it on the platform, enable shadows.
 * Returns { model, animations, height, polygonCount }.
 */
export async function loadCharacter(scene, onProgress) {
  const loader = new GLTFLoader();

  // Try the animations file first (usually has mesh + animations)
  const animGltf = await loadGLB(loader, '/Character/Character_Animations.glb', onProgress);

  let model = null;
  let animations = [];

  if (animGltf) {
    model = animGltf.scene;
    animations = animGltf.animations || [];

    // If this file has no mesh, load the skeleton file too
    let hasMesh = false;
    model.traverse((child) => {
      if (child.isMesh) hasMesh = true;
    });

    if (!hasMesh) {
      const skelGltf = await loadGLB(loader, '/Character/Character_Skeleton.glb', onProgress);
      if (skelGltf) {
        model = skelGltf.scene;
        // Keep animations from the first file
      }
    }
  } else {
    // Fallback: try skeleton file
    const skelGltf = await loadGLB(loader, '/Character/Character_Skeleton.glb', onProgress);
    if (skelGltf) {
      model = skelGltf.scene;
      animations = skelGltf.animations || [];
    }
  }

  // Load the new idle animation file and merge its clips
  const idleGltf = await loadGLB(loader, '/Character/Character_Idle_Animation.glb', onProgress);
  if (idleGltf && idleGltf.animations) {
    idleGltf.animations.forEach((clip, index) => {
      if (!clip.name || clip.name.includes('mixamo.com') || clip.name.includes('Armature')) {
        clip.name = index === 0 ? 'Idle' : `Idle_${index}`;
      }
      animations.push(clip);
    });
  }

  // Load the new jump animation file and merge its clips
  const jumpGltf = await loadGLB(loader, '/Character/Character_Jump_Animation.glb', onProgress);
  if (jumpGltf && jumpGltf.animations) {
    jumpGltf.animations.forEach((clip, index) => {
      if (!clip.name || clip.name.includes('mixamo.com') || clip.name.includes('Armature')) {
        clip.name = index === 0 ? 'Jump' : `Jump_${index}`;
      }
      
      // Fix Root Motion (prevent character from jumping forward/backward and resetting)
      clip.tracks.forEach(track => {
        // Find the root position track (usually Hips or Pelvis)
        if (track.name.endsWith('.position') && (track.name.match(/hips/i) || track.name.match(/pelvis/i) || track.name.match(/armature/i))) {
          const initialX = track.values[0];
          const initialZ = track.values[2];
          // Lock X and Z to the initial frame, but leave Y intact for the jumping/crouching motion!
          for (let i = 0; i < track.values.length; i += 3) {
            track.values[i] = initialX;
            track.values[i + 2] = initialZ;
          }
        }
      });

      animations.push(clip);
    });
  }

  if (!model) {
    console.error('Failed to load any character model');
    return null;
  }

  // ─── Enable shadows on all meshes ──────────────────────────────
  model.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      child.frustumCulled = false;
    }
  });

  // ─── Calculate bounding box (mesh-only, not skeleton) ──────────
  model.position.set(0, 0, 0);
  model.rotation.set(0, 0, 0);
  model.updateMatrixWorld(true);

  const box = new THREE.Box3();
  model.traverse((child) => {
    if (child.isMesh && child.geometry) {
      child.geometry.computeBoundingBox();
      const meshBox = child.geometry.boundingBox.clone();
      meshBox.applyMatrix4(child.matrixWorld);
      box.union(meshBox);
    }
  });

  if (box.isEmpty()) {
    box.setFromObject(model);
  }

  const size = box.getSize(new THREE.Vector3());
  characterHeight = size.y;

  // ─── Position: feet on ground (y=0), centered on X/Z ──────────
  const center = box.getCenter(new THREE.Vector3());
  model.position.x = -center.x;
  model.position.z = -center.z;
  model.position.y = -box.min.y;

  // ─── Count polygons ────────────────────────────────────────────
  polygonCount = 0;
  model.traverse((child) => {
    if (child.isMesh && child.geometry) {
      const geo = child.geometry;
      if (geo.index) {
        polygonCount += geo.index.count / 3;
      } else if (geo.attributes.position) {
        polygonCount += geo.attributes.position.count / 3;
      }
    }
  });

  characterModel = model;
  scene.add(model);

  console.log(`Character loaded — height: ${characterHeight.toFixed(2)}, polygons: ${polygonCount}`);
  console.log(`Animations found: ${animations.length}`, animations.map((a) => a.name));

  return {
    model,
    animations,
    height: characterHeight,
    polygonCount: Math.round(polygonCount),
  };
}

/** Get the loaded character model */
export function getCharacterModel() {
  return characterModel;
}

/** Get polygon count */
export function getPolygonCount() {
  return Math.round(polygonCount);
}

/** Get character height */
export function getCharacterHeight() {
  return characterHeight;
}

// ─── Internal: promise-based GLB loader ──────────────────────────
function loadGLB(loader, path, onProgress) {
  return new Promise((resolve) => {
    loader.load(
      path,
      (gltf) => resolve(gltf),
      (progress) => {
        if (onProgress && progress.total > 0) {
          const pct = (progress.loaded / progress.total) * 100;
          onProgress(pct);
        }
      },
      (error) => {
        console.warn(`Failed to load ${path}:`, error);
        resolve(null);
      }
    );
  });
}
