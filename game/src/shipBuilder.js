import * as THREE from 'three';

/**
 * Builds the player's retro-astronautic FTL Survey Vessel (Helios-IV)
 * with unmistakable twin-boom solar-sail wings, cockpit canopy,
 * twin glowing engine nacelles, and animated plasma thruster plumes.
 */
export function buildSurveyShip() {
  const ship = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xe8e4d8,
    metalness: 0.45,
    roughness: 0.32,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xd98a32,
    metalness: 0.6,
    roughness: 0.28,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.7,
    roughness: 0.35,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x4de8d4,
    emissive: 0x1aa89c,
    emissiveIntensity: 0.65,
    metalness: 0.9,
    roughness: 0.1,
  });
  const sailMat = new THREE.MeshStandardMaterial({
    color: 0xf6b94c,
    emissive: 0x7c480a,
    emissiveIntensity: 0.35,
    metalness: 0.75,
    roughness: 0.2,
    side: THREE.DoubleSide,
  });

  // Main sleek fuselage pointing along -Z
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.8, 8), hullMat);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -2.2;
  ship.add(nose);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 3.2, 8), hullMat);
  body.rotation.x = Math.PI / 2;
  body.position.z = 0.2;
  ship.add(body);

  // Brass telemetry collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 0.42, 12), trimMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.z = -0.35;
  ship.add(collar);

  // Cockpit canopy
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.68, 14, 10), canopyMat);
  canopy.scale.set(0.95, 0.55, 1.55);
  canopy.position.set(0, 0.62, -0.85);
  ship.add(canopy);

  // Forward Chrono-Lidar twin sensor prongs
  for (const side of [-1, 1]) {
    const prong = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 1.9), trimMat);
    prong.position.set(side * 0.55, -0.08, -2.55);
    ship.add(prong);

    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x5effec })
    );
    tip.position.set(side * 0.55, -0.08, -3.55);
    ship.add(tip);
  }

  // Swept wing spars + golden solar-sail collector panels
  for (const side of [-1, 1]) {
    const spar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 0.55), darkMat);
    spar.position.set(side * 2.1, -0.05, 0.45);
    spar.rotation.z = side * -0.14;
    spar.rotation.y = side * -0.22;
    ship.add(spar);

    const sail = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.05, 1.25), sailMat);
    sail.position.set(side * 2.25, -0.06, 0.55);
    sail.rotation.z = side * -0.14;
    sail.rotation.y = side * -0.22;
    ship.add(sail);

    // Wingtip stabilizer fin
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.05, 1.3), trimMat);
    fin.position.set(side * 3.65, 0.15, 0.72);
    ship.add(fin);
  }

  // Twin rear plasma engine nacelles + dynamic plumes
  const plumes = [];
  const plumeMat = new THREE.MeshBasicMaterial({
    color: 0xffa63d,
    transparent: true,
    opacity: 0.9,
  });
  const corePlumeMat = new THREE.MeshBasicMaterial({
    color: 0x7afff0,
    transparent: true,
    opacity: 0.95,
  });

  for (const side of [-1, 1]) {
    const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.46, 1.6, 10), darkMat);
    nacelle.rotation.x = Math.PI / 2;
    nacelle.position.set(side * 0.85, -0.05, 1.75);
    ship.add(nacelle);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 8, 16), trimMat);
    ring.position.set(side * 0.85, -0.05, 2.52);
    ship.add(ring);

    const plumeGroup = new THREE.Group();
    plumeGroup.position.set(side * 0.85, -0.05, 2.6);

    const outerCone = new THREE.Mesh(new THREE.ConeGeometry(0.38, 2.6, 10), plumeMat);
    outerCone.rotation.x = Math.PI / 2;
    outerCone.position.z = 1.3;
    plumeGroup.add(outerCone);

    const innerCone = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.7, 8), corePlumeMat);
    innerCone.rotation.x = Math.PI / 2;
    innerCone.position.z = 0.85;
    plumeGroup.add(innerCone);

    ship.add(plumeGroup);
    plumes.push(plumeGroup);
  }

  // Engine point light for dramatic rim glow
  const engineLight = new THREE.PointLight(0xff9f43, 3.2, 22);
  engineLight.position.set(0, 0.2, 3.5);
  ship.add(engineLight);

  ship.userData = { plumes, engineLight };
  return ship;
}

/**
 * Builds the 6-wheel Planetary Surface Survey Rover with
 * articulated Chrono-Lidar dish mast and forward headlights.
 */
export function buildSurfaceRover() {
  const rover = new THREE.Group();

  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0xf0ebe0,
    metalness: 0.4,
    roughness: 0.35,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf6b94c,
    metalness: 0.65,
    roughness: 0.25,
  });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0x1b2436,
    metalness: 0.3,
    roughness: 0.8,
  });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x45ffd8 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.75, 3.2), chassisMat);
  chassis.position.y = 0.85;
  rover.add(chassis);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.65, 1.45), goldMat);
  cabin.position.set(0, 1.42, -0.35);
  rover.add(cabin);

  // Scanner mast & rotating dish
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.3, 8), chassisMat);
  mast.position.set(0, 1.9, 0.85);
  rover.add(mast);

  const dish = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.32, 12, 1, true), glowMat);
  dish.rotation.x = Math.PI / 2.4;
  dish.position.set(0, 2.55, 0.85);
  rover.add(dish);

  // 6 rugged wheels
  const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.38, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const side of [-1, 1]) {
    for (const z of [-1.15, 0, 1.15]) {
      const wheel = new THREE.Mesh(wheelGeo, wheelMat);
      wheel.position.set(side * 1.25, 0.48, z);
      rover.add(wheel);
    }
  }

  // Forward rover headlight
  const beam = new THREE.PointLight(0x7afff0, 2.5, 24);
  beam.position.set(0, 1.4, -2.2);
  rover.add(beam);

  rover.userData = { dish };
  return rover;
}
