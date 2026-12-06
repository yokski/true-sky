import * as THREE from 'three';

function createEngineGlowTexture(hex) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const col = new THREE.Color(hex);
  const r = Math.round(col.r * 255);
  const g = Math.round(col.g * 255);
  const b = Math.round(col.b * 255);
  const gr = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.28, `rgba(${r},${g},${b},0.85)`);
  gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/**
 * Builds the sleek, sculpted delta-wing FTL Survey Starfighter (Helios-IV)
 * with layered ceramic-white & coral-gold armor plates, glowing cyan cockpit,
 * swept winglets, and volumetric plasma afterburners.
 */
export function buildSurveyShip() {
  const ship = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xf2f4f8,
    metalness: 0.35,
    roughness: 0.25,
  });
  const coralMat = new THREE.MeshStandardMaterial({
    color: 0xff6b57,
    metalness: 0.4,
    roughness: 0.3,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffca58,
    metalness: 0.72,
    roughness: 0.22,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1a2438,
    metalness: 0.75,
    roughness: 0.3,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x3ef2d8,
    emissive: 0x18c4b0,
    emissiveIntensity: 0.85,
    metalness: 0.95,
    roughness: 0.08,
  });

  // Sculpted tapered needle nose (-Z forward)
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.72, 3.6, 6), hullMat);
  nose.rotation.x = -Math.PI / 2;
  nose.scale.set(1.15, 1, 0.58);
  nose.position.set(0, 0, -2.5);
  ship.add(nose);

  // Mid fuselage spine
  const spine = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.68, 3.0), hullMat);
  spine.position.set(0, 0.05, 0.2);
  ship.add(spine);

  // Racing coral dorsal stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 3.4), coralMat);
  stripe.position.set(0, 0.42, -0.2);
  ship.add(stripe);

  // Sleek bubble cockpit canopy
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), canopyMat);
  canopy.scale.set(0.88, 0.52, 1.85);
  canopy.position.set(0, 0.48, -0.75);
  ship.add(canopy);

  // Swept delta wings (extruded clean wing profile)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, -1.2);
  wingShape.lineTo(3.6, 1.1);
  wingShape.lineTo(3.4, 1.75);
  wingShape.lineTo(0, 1.4);
  wingShape.closePath();

  const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 });
  wingGeo.rotateX(Math.PI / 2);

  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeo, hullMat);
    wing.scale.x = side;
    wing.position.set(side * 0.6, 0.02, 0.35);
    wing.rotation.z = side * -0.08;
    ship.add(wing);

    // Gold wing accent panel
    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.06, 0.65), goldMat);
    panel.position.set(side * 2.05, 0.02, 0.72);
    panel.rotation.y = side * -0.42;
    panel.rotation.z = side * -0.08;
    ship.add(panel);

    // Angled vertical wingtip fin
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.15, 1.45), coralMat);
    fin.position.set(side * 4.05, 0.36, 1.55);
    fin.rotation.z = side * -0.25;
    ship.add(fin);

    // Wingtip nav strobe
    const strobe = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createEngineGlowTexture(side === 1 ? 0x3ef2d8 : 0xff6b57),
        blending: THREE.AdditiveBlending,
        transparent: true,
      })
    );
    strobe.position.set(side * 4.18, 0.92, 1.55);
    strobe.scale.set(1.4, 1.4, 1);
    ship.add(strobe);
  }

  // Twin rear plasma nacelles + layered glowing plumes + bloom halo
  const plumes = [];
  const outerPlumeMat = new THREE.MeshBasicMaterial({
    color: 0x3ef2d8,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
  });
  const innerPlumeMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
  });
  const glowTex = createEngineGlowTexture(0x3ef2d8);

  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 1.7, 12), darkMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(side * 0.82, -0.02, 1.55);
    ship.add(pod);

    const nozzle = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.06, 8, 16), goldMat);
    nozzle.position.set(side * 0.82, -0.02, 2.4);
    ship.add(nozzle);

    const plumeGroup = new THREE.Group();
    plumeGroup.position.set(side * 0.82, -0.02, 2.45);

    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.36, 3.2, 12), outerPlumeMat);
    outer.rotation.x = Math.PI / 2;
    outer.position.z = 1.6;
    plumeGroup.add(outer);

    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.9, 10), innerPlumeMat);
    inner.rotation.x = Math.PI / 2;
    inner.position.z = 0.95;
    plumeGroup.add(inner);

    const flare = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.65 })
    );
    flare.scale.set(1.65, 1.65, 1);
    flare.position.z = 0.25;
    plumeGroup.add(flare);

    ship.add(plumeGroup);
    plumes.push(plumeGroup);
  }

  const engineLight = new THREE.PointLight(0x3ef2d8, 4.0, 26);
  engineLight.position.set(0, 0.4, 3.6);
  ship.add(engineLight);

  ship.userData = { plumes, engineLight };
  return ship;
}

/**
 * Builds a sleek 6-wheel Nomad Exocraft Rover with suspension struts,
 * glowing teal visor dome, coral-gold roll bars, and scanning mast.
 */
export function buildSurfaceRover() {
  const rover = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf2f4f8, metalness: 0.35, roughness: 0.28 });
  const coralMat = new THREE.MeshStandardMaterial({ color: 0xff6b57, metalness: 0.45, roughness: 0.28 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x161f32, metalness: 0.6, roughness: 0.45 });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x3ef2d8,
    emissive: 0x1fd1bc,
    emissiveIntensity: 0.8,
    metalness: 0.9,
    roughness: 0.1,
  });

  // Tapered buggy chassis
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.62, 3.3), bodyMat);
  hull.position.y = 0.92;
  rover.add(hull);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.35, 1.2), coralMat);
  hood.position.set(0, 1.28, -0.75);
  rover.add(hood);

  // Curved glass cockpit dome
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.78, 16, 12), visorMat);
  dome.scale.set(1.0, 0.68, 1.25);
  dome.position.set(0, 1.45, 0.15);
  rover.add(dome);

  // Rear scanner mast + glowing rotating dish
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.35, 8), darkMat);
  mast.position.set(0.45, 1.85, 1.15);
  rover.add(mast);

  const dish = new THREE.Mesh(
    new THREE.TorusGeometry(0.38, 0.07, 8, 20),
    new THREE.MeshBasicMaterial({ color: 0xffca58 })
  );
  dish.position.set(0.45, 2.55, 1.15);
  rover.add(dish);

  // 6 oversized rugged exocraft wheels with gold hubcaps + suspension arms
  const tireGeo = new THREE.CylinderGeometry(0.52, 0.52, 0.42, 16);
  tireGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.45, 10);
  hubGeo.rotateZ(Math.PI / 2);
  const hubMat = new THREE.MeshStandardMaterial({ color: 0xffca58, metalness: 0.7, roughness: 0.25 });

  for (const side of [-1, 1]) {
    for (const z of [-1.2, 0, 1.2]) {
      const tire = new THREE.Mesh(tireGeo, darkMat);
      tire.position.set(side * 1.32, 0.52, z);
      rover.add(tire);

      const hub = new THREE.Mesh(hubGeo, hubMat);
      hub.position.set(side * 1.32, 0.52, z);
      rover.add(hub);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.16), darkMat);
      arm.position.set(side * 1.0, 0.72, z);
      rover.add(arm);
    }
  }

  // Dual tail lights & headlight glow
  const tailGlow = createEngineGlowTexture(0xff6b57);
  for (const side of [-1, 1]) {
    const t = new THREE.Sprite(new THREE.SpriteMaterial({ map: tailGlow, blending: THREE.AdditiveBlending }));
    t.position.set(side * 0.65, 1.05, 1.72);
    t.scale.set(1.2, 1.2, 1);
    rover.add(t);
  }

  const headLight = new THREE.PointLight(0x3ef2d8, 3.2, 26);
  headLight.position.set(0, 1.5, -2.6);
  rover.add(headLight);

  rover.userData = { dish };
  return rover;
}
