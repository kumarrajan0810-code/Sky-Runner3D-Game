import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

function createSkybox(scene) {
  scene.background = new THREE.Color(0x87CEEB);
  // Removed Fog as requested
}

class CityManager {
  constructor(scene, onProgress) {
    this.scene = scene;
    this.onProgress = onProgress;
    this.colliders = [];

    this.loader = new GLTFLoader();
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
    this.loader.setDRACOLoader(dracoLoader);
  }

  loadModel(url) {
    return new Promise((resolve, reject) => {
      this.loader.load(url, (gltf) => {
        const model = gltf.scene;
        model.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = false;
            child.receiveShadow = false;
          }
        });
        resolve(model);
      }, undefined, reject);
    });
  }

  extractColliders(model) {
    model.traverse((child) => {
      if (child.isMesh) this.colliders.push(child);
    });
  }

  createProceduralCity(roadSurfaceY) {
    const numBuildings = 5000;
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    geometry.translate(0, 0.5, 0); 
    
    const material = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const instancedMesh = new THREE.InstancedMesh(geometry, material, numBuildings);
    
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const palette = [0x222222, 0x333333, 0x111111, 0x2a3035, 0x151b1f];
    
    for (let i = 0; i < numBuildings; i++) {
      let x = (Math.random() - 0.5) * 1200;
      let z = (Math.random() - 0.5) * 1200;
      
      if (Math.abs(x) < 40) x += (x > 0 ? 40 : -40);
      
      const width = 5 + Math.random() * 15;
      const depth = 5 + Math.random() * 15;
      const height = 10 + Math.pow(Math.random(), 3) * 140; 
      
      dummy.position.set(x, roadSurfaceY - 0.5, z);
      dummy.scale.set(width, height, depth);
      dummy.rotation.y = Math.random() > 0.5 ? 0 : Math.PI / 2;
      dummy.updateMatrix();
      
      instancedMesh.setMatrixAt(i, dummy.matrix);
      color.setHex(palette[Math.floor(Math.random() * palette.length)]);
      instancedMesh.setColorAt(i, color);
    }
    
    instancedMesh.instanceMatrix.needsUpdate = true;
    instancedMesh.instanceColor.needsUpdate = true;
    this.scene.add(instancedMesh);
    
    const groundGeo = new THREE.PlaneGeometry(2000, 2000);
    const groundMat = new THREE.MeshLambertMaterial({ color: 0x11161a }); 
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = roadSurfaceY - 0.6;
    this.scene.add(ground);
  }

  async build() {
    console.log("CityManager: Loading all assets...");
    const [
      roadTile, secretBase, house1, house2, house3, duplex, dock, bridge, plaza, airplane
    ] = await Promise.all([
      this.loadModel('/Environment Elements/Road Tile/Road Tile.glb'),
      this.loadModel('/Environment Elements/Secret Base/Secret_Base.glb'),
      this.loadModel('/Environment Elements/Houses/House 1.glb'),
      this.loadModel('/Environment Elements/Houses/House 2.glb'),
      this.loadModel('/Environment Elements/Houses/House 3.glb'),
      this.loadModel('/Environment Elements/Duplex/Duplex.glb'),
      this.loadModel('/Environment Elements/Dock/Dock.glb'),
      this.loadModel('/Environment Elements/Bridge/Bridge.glb'),
      this.loadModel('/Environment Elements/Riverside Plaza/Riverside Plaza.glb'),
      this.loadModel('/airplane/airplane.glb')
    ]);

    // ─── 1. ROAD SYSTEM ───
    const ROAD_SCALE = 4.0;
    roadTile.scale.set(ROAD_SCALE, ROAD_SCALE, ROAD_SCALE);

    // Calculate the absolute dimensions of a single road tile
    roadTile.updateMatrixWorld(true);
    let tileBox = new THREE.Box3().setFromObject(roadTile);

    // Shift road tile so its lowest point is exactly at Y=0
    roadTile.position.y -= tileBox.min.y;
    roadTile.updateMatrixWorld(true);
    tileBox = new THREE.Box3().setFromObject(roadTile); // Recalculate after shifting

    const tileWidth = tileBox.max.x - tileBox.min.x;
    const tileDepth = tileBox.max.z - tileBox.min.z;
    const roadSurfaceY = tileBox.max.y; // <--- This is the exact height the player walks on!
    
    // Add procedural city
    this.createProceduralCity(roadSurfaceY);

    const roadLength = 20;

    let globalRoadLeftEdge = Infinity;
    let globalRoadRightEdge = -Infinity;

    // Build 2-lane road starting from Z=10 going deep into negative Z
    for (let x = -1; x <= 0; x++) {
      for (let z = -2; z < roadLength; z++) {
        const clone = roadTile.clone();
        clone.position.set(x * tileWidth, clone.position.y, -(z * tileDepth));

        // Measure exact physical bounds of this tile
        clone.updateMatrixWorld(true);
        const cloneBox = new THREE.Box3().setFromObject(clone);
        if (cloneBox.min.x < globalRoadLeftEdge) globalRoadLeftEdge = cloneBox.min.x;
        if (cloneBox.max.x > globalRoadRightEdge) globalRoadRightEdge = cloneBox.max.x;

        this.scene.add(clone);
        this.extractColliders(clone);
      }
    }

    // Force a small physical overlap to guarantee absolutely zero blue-sky gaps
    const OVERLAP = 1.0;
    const roadLeftEdge = globalRoadLeftEdge + OVERLAP;
    const roadRightEdge = globalRoadRightEdge - OVERLAP;

    // ─── 2. PERFECT GROUND ALIGNMENT HELPER ───
    // This snaps the bottom of ANY model perfectly to the TOP surface of the road
    const snapToRoadSurface = (model) => {
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      if (isFinite(box.min.y)) {
        model.position.y += (roadSurfaceY - box.min.y);
      }
    };

    // ─── 3. PLACING BUILDINGS (Left and Right Flanks) ───
    const leftModels = [plaza, house1, house2, house3, dock];
    const rightModels = [secretBase, duplex, house3.clone(), bridge];

    // Left Side
    let currentZLeft = 10; // Start right where the player spawns
    leftModels.forEach((model) => {
      const scale = 4.0;
      model.scale.set(scale, scale, scale);

      // Face the road
      model.rotation.y = Math.PI / 2;

      // Snap to road surface immediately so bounding box calculations are accurate
      snapToRoadSurface(model);

      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const depth = box.max.z - box.min.z;

      // Align front face perfectly to road left edge
      const xOffset = model.position.x - box.max.x;
      model.position.x = roadLeftEdge + xOffset;

      // Align side perfectly to current Z
      const zOffset = model.position.z - box.max.z;
      model.position.z = currentZLeft + zOffset;

      this.scene.add(model);
      this.extractColliders(model);

      currentZLeft -= depth; // Advance exactly the width of the building
    });

    // Right Side
    let currentZRight = 10; // Start right where the player spawns
    rightModels.forEach((model) => {
      const scale = 4.0;
      model.scale.set(scale, scale, scale);

      // Face the road
      model.rotation.y = -Math.PI / 2;

      snapToRoadSurface(model);

      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const depth = box.max.z - box.min.z;

      // Align front face perfectly to road right edge
      const xOffset = model.position.x - box.min.x;
      model.position.x = roadRightEdge + xOffset;

      // Align side perfectly to current Z
      const zOffset = model.position.z - box.max.z;
      model.position.z = currentZRight + zOffset;

      this.scene.add(model);
      this.extractColliders(model);

      currentZRight -= depth;
    });

    // ─── 4. PLACING THE AIRPLANE ───
    if (airplane) {
      // Set an initial scale
      airplane.scale.set(5.0, 5.0, 5.0);

      // Position on the road at the starting point (behind the player where there are no buildings)
      airplane.position.set(0, 0, tileDepth * 1.5);

      // Snap to road surface so bounding box is calculated correctly from the road
      snapToRoadSurface(airplane);

      airplane.updateMatrixWorld(true);
      const airBox = new THREE.Box3().setFromObject(airplane);
      const airHeight = airBox.max.y - airBox.min.y;

      // Ensure the airplane is significantly larger than the character (~1.8)
      // We aim for a height of at least 4.0 units
      if (airHeight > 0 && airHeight < 4.0) {
        const scaleFactor = 4.0 / airHeight;
        airplane.scale.multiplyScalar(scaleFactor);
        snapToRoadSurface(airplane); // Re-snap after scaling
      }

      // Rotate by 90 degrees
      airplane.rotation.y = Math.PI / 2;

      // Remove shininess completely by replacing materials with MeshLambertMaterial 
      // and drastically darkening the base color to prevent the intense lights (5.5x total) 
      // from causing the white wings to exceed the bloom threshold (0.85).
      airplane.traverse((child) => {
        if (child.isMesh && child.material) {
          const replaceMaterial = (oldMat) => {
            const safeColor = oldMat.color ? oldMat.color.clone() : new THREE.Color(1, 1, 1);
            safeColor.multiplyScalar(0.15); // Darken heavily to counteract intense world lighting

            return new THREE.MeshLambertMaterial({
              color: safeColor,
              map: oldMat.map,
              transparent: oldMat.transparent,
              opacity: oldMat.opacity,
              alphaTest: oldMat.alphaTest,
              side: oldMat.side || THREE.FrontSide,
              emissive: new THREE.Color(0x000000)
            });
          };

          if (Array.isArray(child.material)) {
            child.material = child.material.map(replaceMaterial);
          } else {
            child.material = replaceMaterial(child.material);
          }
        }
      });

      this.scene.add(airplane);
      this.extractColliders(airplane);
    }

    if (this.onProgress) this.onProgress(100);
    console.log(`Street Assembled. Loaded ${this.colliders.length} collision meshes.`);

    return { colliders: this.colliders, airplane: airplane };
  }
}

export async function createEnvironment(scene, onProgress) {
  createSkybox(scene);
  const manager = new CityManager(scene, onProgress);
  return await manager.build();
}
