import * as THREE from 'three';

export function generateCity(scene, instancedManager) {
  const BLOCK_SIZE = 5; // 5x5x5 meter grid modules

  // ─── 1. Register Instancing Pools ─────────────────────────────────
  
  // Geometries
  const wallGeo = new THREE.BoxGeometry(BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
  const windowGeo = new THREE.BoxGeometry(BLOCK_SIZE * 0.7, BLOCK_SIZE * 0.7, BLOCK_SIZE + 0.1);
  const balconyGeo = new THREE.BoxGeometry(BLOCK_SIZE * 0.9, 0.5, 2.5);
  const roofPropGeo = new THREE.BoxGeometry(2, 2, 2);
  const neonSignGeo = new THREE.PlaneGeometry(3, 6);
  const pipeGeo = new THREE.CylinderGeometry(0.2, 0.2, BLOCK_SIZE, 8);
  const treeLeafGeo = new THREE.DodecahedronGeometry(2, 1);
  const treeTrunkGeo = new THREE.CylinderGeometry(0.3, 0.3, 3, 8);

  // Materials (PBR setup)
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.8, metalness: 0.2 });
  const windowMat = new THREE.MeshStandardMaterial({ 
    color: 0x221100, 
    emissive: 0xffaa33, 
    emissiveIntensity: 1.5,
    roughness: 0.2,
    metalness: 0.8
  });
  const windowMatOff = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.2, metalness: 0.8 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x444455, roughness: 0.5, metalness: 0.9 });
  const neonMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xff00ff, emissiveIntensity: 2.0, side: THREE.DoubleSide });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x114411, roughness: 0.9 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x332211, roughness: 1.0 });

  instancedManager.register('wall', wallGeo, wallMat);
  instancedManager.register('windowOn', windowGeo, windowMat, false);
  instancedManager.register('windowOff', windowGeo, windowMatOff, false);
  instancedManager.register('balcony', balconyGeo, metalMat);
  instancedManager.register('roofProp', roofPropGeo, metalMat);
  instancedManager.register('neonSign', neonSignGeo, neonMat, false);
  instancedManager.register('pipe', pipeGeo, metalMat);
  instancedManager.register('leaf', treeLeafGeo, leafMat);
  instancedManager.register('trunk', treeTrunkGeo, woodMat);

  // ─── 2. Building Generation Algorithm ─────────────────────────────
  
  const generateBuilding = (startX, startZ, widthBlocks, depthBlocks, heightBlocks) => {
    const dummy = new THREE.Object3D();
    const isCommercial = Math.random() > 0.5;

    for (let y = 0; y < heightBlocks; y++) {
      for (let x = 0; x < widthBlocks; x++) {
        for (let z = 0; z < depthBlocks; z++) {
          
          // Only build the outer shell to save instances!
          const isOuter = (x === 0 || x === widthBlocks - 1 || z === 0 || z === depthBlocks - 1 || y === heightBlocks - 1);
          if (!isOuter) continue;

          // Base block position
          const posX = startX + (x * BLOCK_SIZE);
          const posY = (y * BLOCK_SIZE) + (BLOCK_SIZE / 2);
          const posZ = startZ + (z * BLOCK_SIZE);

          dummy.position.set(posX, posY, posZ);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          instancedManager.addInstance('wall', dummy.matrix);

          // Roof Props
          if (y === heightBlocks - 1 && Math.random() > 0.7) {
            dummy.position.set(posX, posY + BLOCK_SIZE/2 + 1, posZ);
            dummy.updateMatrix();
            instancedManager.addInstance('roofProp', dummy.matrix);
          }

          // Skip windows/balconies on the roof
          if (y === heightBlocks - 1) continue;

          // Windows (70% chance on outer walls)
          if (Math.random() > 0.3) {
            dummy.position.set(posX, posY, posZ);
            // Orient window outwards
            if (x === 0) { dummy.rotation.y = Math.PI / 2; dummy.position.x -= 0.1; }
            else if (x === widthBlocks - 1) { dummy.rotation.y = Math.PI / 2; dummy.position.x += 0.1; }
            else if (z === 0) { dummy.rotation.y = 0; dummy.position.z -= 0.1; }
            else if (z === depthBlocks - 1) { dummy.rotation.y = 0; dummy.position.z += 0.1; }
            
            dummy.updateMatrix();
            const poolName = Math.random() > 0.4 ? 'windowOn' : 'windowOff';
            instancedManager.addInstance(poolName, dummy.matrix);
          }

          // Balconies (15% chance, not on ground floor)
          if (y > 0 && Math.random() > 0.85) {
            dummy.position.set(posX, posY - BLOCK_SIZE/2 + 0.25, posZ);
            if (x === 0) { dummy.rotation.y = Math.PI / 2; dummy.position.x -= BLOCK_SIZE/2 + 1; }
            else if (x === widthBlocks - 1) { dummy.rotation.y = Math.PI / 2; dummy.position.x += BLOCK_SIZE/2 + 1; }
            else if (z === 0) { dummy.rotation.y = 0; dummy.position.z -= BLOCK_SIZE/2 + 1; }
            else if (z === depthBlocks - 1) { dummy.rotation.y = 0; dummy.position.z += BLOCK_SIZE/2 + 1; }
            
            dummy.updateMatrix();
            instancedManager.addInstance('balcony', dummy.matrix);
          }

          // Neon Signs for Commercial (lower floors)
          if (isCommercial && y < 3 && Math.random() > 0.8) {
             dummy.position.set(posX, posY, posZ);
             if (x === 0) { dummy.rotation.y = Math.PI / 2; dummy.position.x -= BLOCK_SIZE/2 + 0.1; }
             else if (x === widthBlocks - 1) { dummy.rotation.y = Math.PI / 2; dummy.position.x += BLOCK_SIZE/2 + 0.1; }
             else if (z === 0) { dummy.rotation.y = 0; dummy.position.z -= BLOCK_SIZE/2 + 0.1; }
             else if (z === depthBlocks - 1) { dummy.rotation.y = 0; dummy.position.z += BLOCK_SIZE/2 + 0.1; }
             
             dummy.updateMatrix();
             const colors = [new THREE.Color(0xff00ff), new THREE.Color(0x00ffff), new THREE.Color(0xff0033)];
             const color = colors[Math.floor(Math.random() * colors.length)];
             instancedManager.addInstance('neonSign', dummy.matrix, color);
          }
        }
      }
    }
  };

  // ─── 3. City Layout Generation ────────────────────────────────────
  
  // Create 40 distinct modular buildings along the procedural street
  for (let i = 0; i < 40; i++) {
    const isLeft = i % 2 === 0;
    
    // Randomized modular dimensions
    const widthBlocks = 2 + Math.floor(Math.random() * 4); // 2 to 5 blocks wide
    const depthBlocks = 2 + Math.floor(Math.random() * 4);
    const heightBlocks = 4 + Math.floor(Math.random() * 16); // 4 to 19 floors
    
    // Position them on the procedural street (offset to X=60)
    // Left side starts at X=20, Right side starts at X=100
    const startX = isLeft ? 60 - 20 - (widthBlocks * BLOCK_SIZE) : 60 + 20;
    const startZ = -90 + (Math.floor(i / 2) * 15) + (Math.random() * 5);
    
    // Gap for intersection
    if (startZ > -25 && startZ < 25 && isLeft) continue;

    generateBuilding(startX, startZ, widthBlocks, depthBlocks, heightBlocks);
  }

  // ─── 4. Vegetation / Street Furniture ─────────────────────────────
  
  // Scatter modular trees along the sidewalks
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 30; i++) {
    const isLeft = Math.random() > 0.5;
    const x = isLeft ? 60 - 16 : 60 + 16;
    const z = -90 + Math.random() * 180;
    
    // Trunk
    dummy.position.set(x, 1.5, z);
    dummy.updateMatrix();
    instancedManager.addInstance('trunk', dummy.matrix);
    
    // Leaves (3 overlapping blobs)
    dummy.position.set(x, 4, z);
    dummy.updateMatrix();
    instancedManager.addInstance('leaf', dummy.matrix);
    
    dummy.position.set(x + 1, 5, z + 1);
    dummy.updateMatrix();
    instancedManager.addInstance('leaf', dummy.matrix);
    
    dummy.position.set(x - 1, 5, z - 0.5);
    dummy.updateMatrix();
    instancedManager.addInstance('leaf', dummy.matrix);
  }
}
