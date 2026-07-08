import * as THREE from 'three';

/**
 * Manages pools of InstancedMesh for extreme performance rendering.
 * Allows adding thousands of modular building pieces (windows, balconies)
 * and batches them into single WebGL draw calls.
 */
export class InstancedMeshManager {
  constructor() {
    this.pools = new Map();
  }

  /**
   * Register a new instancing pool.
   * @param {string} key Unique identifier for this module type
   * @param {THREE.BufferGeometry} geometry The geometry
   * @param {THREE.Material} material The PBR material
   * @param {boolean} castShadow 
   */
  register(key, geometry, material, castShadow = true) {
    this.pools.set(key, {
      geometry,
      material,
      castShadow,
      matrices: [],
      colors: []
    });
  }

  /**
   * Add an instance to a registered pool.
   * @param {string} key 
   * @param {THREE.Matrix4} matrix Transform matrix
   * @param {THREE.Color} color Optional color tint
   */
  addInstance(key, matrix, color = null) {
    const pool = this.pools.get(key);
    if (pool) {
      pool.matrices.push(matrix.clone());
      if (color) {
        pool.colors.push(color.clone());
      }
    } else {
      console.warn(`InstancedMeshManager: Pool '${key}' not registered.`);
    }
  }

  /**
   * Builds the InstancedMesh objects and adds them to the scene.
   * @param {THREE.Scene} scene 
   * @param {Array} colliders Array to push solid meshes into for raycast physics
   */
  build(scene, colliders) {
    let totalInstances = 0;

    for (const [key, pool] of this.pools.entries()) {
      const count = pool.matrices.length;
      if (count === 0) continue;

      totalInstances += count;

      const instancedMesh = new THREE.InstancedMesh(pool.geometry, pool.material, count);
      instancedMesh.castShadow = pool.castShadow;
      instancedMesh.receiveShadow = true;
      
      // Essential for proper frustum culling of the entire instanced group
      instancedMesh.frustumCulled = true;

      const dummy = new THREE.Object3D();
      for (let i = 0; i < count; i++) {
        instancedMesh.setMatrixAt(i, pool.matrices[i]);
        if (pool.colors[i]) {
          instancedMesh.setColorAt(i, pool.colors[i]);
        }
      }

      // Recompute bounding sphere for frustum culling
      instancedMesh.computeBoundingSphere();
      instancedMesh.computeBoundingBox();

      scene.add(instancedMesh);
      colliders.push(instancedMesh);
    }

    console.log(`InstancedMeshManager: Built ${totalInstances} instances across ${this.pools.size} pools.`);
  }
}
