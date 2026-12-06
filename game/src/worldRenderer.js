import * as THREE from 'three';
import { BIOME_PALETTES } from './config.js';
import { buildSurveyShip, buildSurfaceRover } from './shipBuilder.js';

function createNebulaSkybox(primaryHex, secondaryHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Deep Prussian-to-indigo cosmic gradient
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#040818');
  bg.addColorStop(0.45, '#0b1430');
  bg.addColorStop(0.65, '#13163a');
  bg.addColorStop(1, '#050916');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 512);

  // Swirling cosmic dust clouds (Milky Way + vibrant nebula wisps)
  const c1 = new THREE.Color(primaryHex);
  const c2 = new THREE.Color(secondaryHex);
  const clouds = [
    [220, 210, 260, c1, 0.32],
    [540, 270, 310, c2, 0.28],
    [790, 180, 250, new THREE.Color(0x5b3fd6), 0.3],
    [410, 160, 220, new THREE.Color(0x1fb8c9), 0.22],
    [880, 320, 240, c1, 0.25],
  ];
  for (const [x, y, r, col, a] of clouds) {
    const g = ctx.createRadialGradient(x, y, 10, x, y, r);
    const rgb = `${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)}`;
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(0.55, `rgba(${rgb},${a * 0.4})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Crisp pinpoint starfield baked into skybox
  let s = 4219;
  const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 900; i++) {
    const x = rand() * 1024;
    const y = rand() * 512;
    const sz = rand() < 0.08 ? 2.2 : 1.0 + rand() * 0.8;
    ctx.fillStyle = i % 7 === 0 ? '#ffdfa8' : i % 5 === 0 ? '#9be8ff' : '#ffffff';
    ctx.globalAlpha = 0.45 + rand() * 0.55;
    ctx.fillRect(x, y, sz, sz);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  return new THREE.Mesh(
    new THREE.SphereGeometry(420, 32, 20),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false })
  );
}

function createPulsarShaderMaterial(coreColorHex, edgeColorHex) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCore: { value: new THREE.Color(coreColorHex) },
      uEdge: { value: new THREE.Color(edgeColorHex) },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vPos;
      varying vec3 vViewDir;
      void main() {
        vPos = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uCore;
      uniform vec3 uEdge;
      varying vec3 vNormal;
      varying vec3 vPos;
      varying vec3 vViewDir;
      void main() {
        float n = sin(vPos.x * 1.4 + uTime * 2.2) * cos(vPos.y * 1.6 - uTime * 1.7) * sin(vPos.z * 1.5 + uTime);
        float rim = pow(1.0 - max(dot(vNormal, vViewDir), 0.0), 1.8);
        vec3 col = mix(uCore, uEdge, clamp(rim * 1.15 + n * 0.25 + 0.2, 0.0, 1.0));
        col += vec3(0.45, 0.85, 1.0) * pow(rim, 3.0);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function createFresnelAtmosphere(radius, colorHex) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.12, 32, 24),
    new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(colorHex) } },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float rim = pow(1.0 - max(dot(vNormal, vViewDir), 0.0), 2.6);
          gl_FragColor = vec4(uColor, rim * 0.85);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      depthWrite: false,
    })
  );
}

function createRingTexture(colorHex) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 16;
  const ctx = c.getContext('2d');
  const col = new THREE.Color(colorHex);
  const rgb = `${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)}`;
  for (let x = 0; x < 256; x++) {
    const t = x / 255;
    const band = Math.sin(t * 42) * 0.35 + Math.cos(t * 17) * 0.25 + 0.55;
    const gap = (t > 0.52 && t < 0.59) ? 0.06 : 1.0;
    const edge = Math.sin(t * Math.PI);
    const alpha = Math.max(0, Math.min(0.85, band * gap * edge * 0.82));
    ctx.fillStyle = `rgba(${rgb},${alpha})`;
    ctx.fillRect(x, 0, 1, 16);
  }
  return new THREE.CanvasTexture(c);
}

function createPlanetTexture(baseHex, accentHex, seed = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const base = new THREE.Color(baseHex);
  const accent = new THREE.Color(accentHex);

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#' + base.clone().multiplyScalar(0.6).getHexString());
  grad.addColorStop(0.5, '#' + base.getHexString());
  grad.addColorStop(1, '#' + base.clone().multiplyScalar(0.55).getHexString());
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Atmospheric bands & continent swirls
  let s = seed * 9301 + 49297;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };

  for (let i = 0; i < 24; i++) {
    const y = rand() * 256;
    const h = 6 + rand() * 24;
    ctx.fillStyle = i % 2 === 0
      ? `rgba(${Math.round(accent.r * 255)}, ${Math.round(accent.g * 255)}, ${Math.round(accent.b * 255)}, ${0.14 + rand() * 0.22})`
      : `rgba(8, 16, 34, ${0.12 + rand() * 0.2})`;
    ctx.fillRect(0, y, 512, h);
  }

  for (let i = 0; i < 45; i++) {
    const x = rand() * 512;
    const y = 20 + rand() * 216;
    const rx = 14 + rand() * 44;
    const ry = 6 + rand() * 18;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${Math.round(accent.r * 255)}, ${Math.round(accent.g * 255)}, ${Math.round(accent.b * 255)}, ${0.18 + rand() * 0.25})`;
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createGlowSpriteTexture(colorHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const col = new THREE.Color(colorHex);
  const r = Math.round(col.r * 255);
  const g = Math.round(col.g * 255);
  const b = Math.round(col.b * 255);

  const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 128);
  grad.addColorStop(0, `rgba(255, 255, 255, 0.95)`);
  grad.addColorStop(0.22, `rgba(${r}, ${g}, ${b}, 0.72)`);
  grad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, 0.22)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

function createStarfield(count = 1400, radius = 320) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const palette = [0xffffff, 0xffe4b5, 0x99d6ff, 0xffb38a, 0x7afff0];

  for (let i = 0; i < count; i++) {
    const u = Math.random();
    const v = Math.random();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const r = radius * (0.65 + Math.random() * 0.45);

    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const c = new THREE.Color(palette[i % palette.length]);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.PointsMaterial({
    size: 1.45,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
  });
  return new THREE.Points(geo, mat);
}

/**
 * Manages the Three.js WebGL renderer and switches cleanly between
 * Space System Flight, Landable Planet Surface, and Galactic Light-Cone Map.
 */
export class WorldRenderer {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.2, 1200);

    this.spaceGroup = new THREE.Group();
    this.surfaceGroup = new THREE.Group();
    this.mapGroup = new THREE.Group();

    this.scene.add(this.spaceGroup);
    this.scene.add(this.surfaceGroup);
    this.scene.add(this.mapGroup);

    this.ship = buildSurveyShip();
    this.rover = buildSurfaceRover();

    this.planetMeshes = [];
    this.asteroids = [];
    this.surfaceNodes = [];
    this.mapStarMeshes = [];
    this.archiveGhost = null;
    this.pulsarJets = null;
    this.scanWave = null;
    this.driftLine = null;
    this.driftPoints = [];

    this._initLights();
    window.addEventListener('resize', () => this.resize());
  }

  _initLights() {
    this.ambientLight = new THREE.AmbientLight(0x88a8d8, 0.72);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.PointLight(0xffdfa8, 3.6, 480, 0.35);
    this.sunLight.position.set(0, 8, 0);
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x5ceeff, 0.9);
    this.rimLight.position.set(-40, 30, 50);
    this.scene.add(this.rimLight);
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  _clearGroup(group) {
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  }

  /**
   * Builds the 3D living star system for a catalog entry, contrasting
   * Earth's stale telescope ghost wireframe against the real present-day system.
   */
  loadSpaceSystem(system, validated) {
    this._clearGroup(this.spaceGroup);
    this.planetMeshes = [];
    this.asteroids = [];
    this.pulsarJets = null;
    this.scene.fog = new THREE.FogExp2(0x060b1c, 0.0014);
    this.scene.background = new THREE.Color(0x060b1c);

    this.spaceGroup.add(createNebulaSkybox(system.truePresent.nebulaColor, system.truePresent.starColor));
    this.spaceGroup.add(createStarfield(1400, 320));

    // Vibrant nebula cloud sprites for rich cosmic atmosphere
    const nebulaColors = [system.truePresent.nebulaColor, system.truePresent.starColor, 0x2a1f66];
    const nebulaPositions = [
      [-90, 26, -130, 170],
      [95, -18, -110, 150],
      [10, 48, -150, 190],
      [-70, -35, 90, 130],
    ];
    nebulaPositions.forEach(([x, y, z, scale], idx) => {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: createGlowSpriteTexture(nebulaColors[idx % nebulaColors.length]),
          transparent: true,
          opacity: 0.42,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      sprite.position.set(x, y, z);
      sprite.scale.set(scale, scale, 1);
      this.spaceGroup.add(sprite);
    });

    // Central Star / Pulsar / Singularity (with custom GLSL turbulent plasma shader!)
    const starGroup = new THREE.Group();
    this.pulsarMat = null;
    if (system.truePresent.actualType === 'pulsar') {
      this.pulsarMat = createPulsarShaderMaterial(0xe8ffff, system.truePresent.starColor);
      const core = new THREE.Mesh(new THREE.SphereGeometry(7.6, 36, 28), this.pulsarMat);
      starGroup.add(core);
      starGroup.add(createFresnelAtmosphere(7.6, 0x7be8ff));

      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: createGlowSpriteTexture(system.truePresent.starColor),
          blending: THREE.AdditiveBlending,
          transparent: true,
          opacity: 0.78,
          depthWrite: false,
        })
      );
      glow.scale.set(42, 42, 1);
      starGroup.add(glow);

      // Relativistic pulsar jets
      const jets = new THREE.Group();
      const jetMat = new THREE.MeshBasicMaterial({
        color: 0x5ceeff,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      for (const dir of [-1, 1]) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(4.5, 62, 16, 1, true), jetMat);
        cone.position.y = dir * 34;
        cone.rotation.x = dir === 1 ? Math.PI : 0;
        jets.add(cone);
      }
      jets.rotation.z = 0.42;
      starGroup.add(jets);
      this.pulsarJets = jets;

      // Expanding supernova shockwave ring
      const shock = new THREE.Mesh(
        new THREE.RingGeometry(18, 24, 64),
        new THREE.MeshBasicMaterial({
          color: system.truePresent.nebulaColor,
          transparent: true,
          opacity: 0.42,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      shock.rotation.x = Math.PI / 2.3;
      starGroup.add(shock);
    } else if (system.truePresent.actualType === 'singularity') {
      const horizon = new THREE.Mesh(
        new THREE.SphereGeometry(8.5, 28, 24),
        new THREE.MeshBasicMaterial({ color: 0x020308 })
      );
      starGroup.add(horizon);

      const disk = new THREE.Mesh(
        new THREE.RingGeometry(11, 27, 64),
        new THREE.MeshBasicMaterial({
          color: 0xffa63d,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      disk.rotation.x = Math.PI / 2.25;
      starGroup.add(disk);
    } else {
      const sun = new THREE.Mesh(
        new THREE.SphereGeometry(11.5, 28, 24),
        new THREE.MeshBasicMaterial({ color: system.truePresent.starColor })
      );
      starGroup.add(sun);

      const corona = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: createGlowSpriteTexture(system.truePresent.starColor),
          blending: THREE.AdditiveBlending,
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
        })
      );
      corona.scale.set(54, 54, 1);
      starGroup.add(corona);
    }
    this.spaceGroup.add(starGroup);
    this.sunLight.color.setHex(system.truePresent.starColor);

    // Holographic Earth Archive Ghost Wireframe (what Earth expected to see!)
    const ghostGeo = new THREE.IcosahedronGeometry(16.5, 2);
    const ghostMat = new THREE.MeshBasicMaterial({
      color: system.earthArchive.expectedColor,
      wireframe: true,
      transparent: true,
      opacity: validated ? 0.08 : 0.34,
    });
    this.archiveGhost = new THREE.Mesh(ghostGeo, ghostMat);
    this.spaceGroup.add(this.archiveGhost);

    // Landable Planets with Procedural Textures, Atmospheric Halos & Rings
    system.planets.forEach((p, idx) => {
      const orbitRing = new THREE.Mesh(
        new THREE.RingGeometry(p.orbitRadius - 0.18, p.orbitRadius + 0.18, 96),
        new THREE.MeshBasicMaterial({
          color: 0xf6b94c,
          transparent: true,
          opacity: 0.22,
          side: THREE.DoubleSide,
        })
      );
      orbitRing.rotation.x = Math.PI / 2;
      this.spaceGroup.add(orbitRing);

      const pGroup = new THREE.Group();
      pGroup.position.set(
        Math.cos(p.angle) * p.orbitRadius,
        idx % 2 === 0 ? 1.5 : -2.2,
        Math.sin(p.angle) * p.orbitRadius
      );

      const tex = createPlanetTexture(p.color, p.accentColor, idx + 3);
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(p.radius, 32, 24),
        new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.65,
          metalness: 0.12,
        })
      );
      pGroup.add(sphere);

      // Custom GLSL Fresnel atmospheric rim glow
      pGroup.add(createFresnelAtmosphere(p.radius, p.accentColor));

      if (p.hasRing) {
        const ringGeo = new THREE.RingGeometry(p.radius * 1.38, p.radius * 2.35, 80);
        const posAttr = ringGeo.attributes.position;
        const uvAttr = ringGeo.attributes.uv;
        for (let i = 0; i < posAttr.count; i++) {
          const r = Math.hypot(posAttr.getX(i), posAttr.getY(i));
          const u = (r - p.radius * 1.38) / (p.radius * (2.35 - 1.38));
          uvAttr.setXY(i, u, 0.5);
        }
        const ring = new THREE.Mesh(
          ringGeo,
          new THREE.MeshBasicMaterial({
            map: createRingTexture(p.ringColor || 0xffca58),
            transparent: true,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        ring.rotation.x = Math.PI / 2.45;
        ring.rotation.y = 0.25;
        pGroup.add(ring);
      }

      pGroup.userData = { planet: p, sphere };
      this.spaceGroup.add(pGroup);
      this.planetMeshes.push(pGroup);
    });

    // Asteroid Belt with Harvestable Fuel Crystals
    const rockGeo = new THREE.DodecahedronGeometry(1.15, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x626b7d, roughness: 0.85, metalness: 0.2 });
    const crystalRockMat = new THREE.MeshStandardMaterial({
      color: 0x45ffd8,
      emissive: 0x168070,
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });

    for (let i = 0; i < 65; i++) {
      const angle = (i / 65) * Math.PI * 2 + (i % 5) * 0.08;
      const dist = 29 + (i % 7) * 2.4;
      const isFuel = i % 6 === 0;
      const rock = new THREE.Mesh(rockGeo, isFuel ? crystalRockMat : rockMat);
      const s = isFuel ? 1.25 : 0.65 + (i % 4) * 0.42;
      rock.scale.set(s, s * 0.82, s * 1.1);
      rock.position.set(
        Math.cos(angle) * dist,
        ((i % 5) - 2) * 2.2,
        Math.sin(angle) * dist
      );
      rock.userData = { isFuel, harvested: false, spin: 0.4 + (i % 3) * 0.25 };
      this.spaceGroup.add(rock);
      this.asteroids.push(rock);
    }

    // Expanding Chrono-Lidar Scan Ring (clean equatorial pulse, never obscures camera)
    this.scanWave = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.025, 10, 96),
      new THREE.MeshBasicMaterial({
        color: 0x45ffd8,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
      })
    );
    this.scanWave.rotation.x = Math.PI / 2.2;
    this.spaceGroup.add(this.scanWave);

    // Visible Ship Drift Trail Ribbon
    this.driftPoints = [];
    const trailGeo = new THREE.BufferGeometry();
    const trailMat = new THREE.LineBasicMaterial({
      color: 0xffb84d,
      transparent: true,
      opacity: 0.85,
    });
    this.driftLine = new THREE.Line(trailGeo, trailMat);
    this.spaceGroup.add(this.driftLine);

    this.spaceGroup.add(this.ship);
  }

  /**
   * Builds the procedural 3D Alien Planet Surface for Rover exploration,
   * complete with displaced terrain, glowing crystal outcrops, an ancient monolith,
   * the parked Survey Ship, and a giant ringed planet/pulsar looming in the sky.
   */
  loadPlanetSurface(system, planet) {
    this._clearGroup(this.surfaceGroup);
    this.surfaceNodes = [];

    const palette = BIOME_PALETTES[planet.biome] || BIOME_PALETTES.lush_crystal;
    this.scene.background = new THREE.Color(palette.skyTop);
    this.scene.fog = new THREE.FogExp2(palette.fog, 0.0095);

    // Alien Sky Dome with warm atmospheric twilight gradient + stars
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 256;
    skyCanvas.height = 256;
    const sctx = skyCanvas.getContext('2d');
    const sgrad = sctx.createLinearGradient(0, 0, 0, 256);
    sgrad.addColorStop(0, '#091533');
    sgrad.addColorStop(0.38, '#' + new THREE.Color(palette.fog).getHexString());
    sgrad.addColorStop(0.72, '#' + new THREE.Color(palette.skyHorizon).getHexString());
    sgrad.addColorStop(0.88, '#ff9f6b');
    sgrad.addColorStop(1, '#' + new THREE.Color(palette.groundA).getHexString());
    sctx.fillStyle = sgrad;
    sctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 120; i++) {
      sctx.fillStyle = `rgba(255,255,255,${0.35 + (i % 5) * 0.12})`;
      sctx.fillRect((i * 73) % 256, (i * 37) % 115, 1.5, 1.5);
    }

    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(280, 28, 18),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(skyCanvas), side: THREE.BackSide, fog: false })
    );
    this.surfaceGroup.add(skyDome);

    // Towering Ringed Planet + Fresnel Atmosphere looming on the alien horizon!
    const skyPlanet = new THREE.Group();
    skyPlanet.position.set(24, 42, -118);
    const skySphere = new THREE.Mesh(
      new THREE.SphereGeometry(24, 32, 24),
      new THREE.MeshStandardMaterial({
        map: createPlanetTexture(planet.accentColor, system.truePresent.nebulaColor, 9),
        roughness: 0.65,
        fog: false,
      })
    );
    skyPlanet.add(skySphere);
    skyPlanet.add(createFresnelAtmosphere(24, 0x6be8ff));

    const skyRingGeo = new THREE.RingGeometry(31, 52, 80);
    const spPos = skyRingGeo.attributes.position;
    const spUv = skyRingGeo.attributes.uv;
    for (let i = 0; i < spPos.count; i++) {
      const r = Math.hypot(spPos.getX(i), spPos.getY(i));
      spUv.setXY(i, (r - 31) / 21, 0.5);
    }
    const skyRing = new THREE.Mesh(
      skyRingGeo,
      new THREE.MeshBasicMaterial({
        map: createRingTexture(0xffca58),
        transparent: true,
        side: THREE.DoubleSide,
        fog: false,
        depthWrite: false,
      })
    );
    skyRing.rotation.x = Math.PI / 2.5;
    skyRing.rotation.y = -0.35;
    skyPlanet.add(skyRing);
    this.surfaceGroup.add(skyPlanet);

    // Displaced 3D Alien Terrain
    const terrainGeo = new THREE.PlaneGeometry(240, 240, 64, 64);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const colA = new THREE.Color(palette.groundA);
    const colB = new THREE.Color(palette.groundB);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const dist = Math.hypot(x, z);
      const flatCenter = Math.min(1, Math.max(0, (dist - 10) / 18));
      const h =
        (Math.sin(x * 0.08) * Math.cos(z * 0.07) * 3.8 +
          Math.sin((x + z) * 0.04) * 2.5 +
          Math.cos(x * 0.18 - z * 0.15) * 1.1) *
        flatCenter;
      pos.setY(i, h);

      const mix = Math.min(1, Math.max(0, (h + 3) / 7));
      const c = colA.clone().lerp(colB, mix);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrain = new THREE.Mesh(
      terrainGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.08 })
    );
    this.surfaceGroup.add(terrain);

    // Glowing Harvestable Crystal Outcrops
    const crystalMat = new THREE.MeshStandardMaterial({
      color: palette.crystal,
      emissive: palette.crystal,
      emissiveIntensity: 0.65,
      roughness: 0.2,
      metalness: 0.35,
    });
    const nodeSpots = [
      [-14, -18, 'crystal', 'Deuterium Crystal Spire'],
      [16, -24, 'crystal', 'Exotic Isotope Cluster'],
      [-24, -40, 'crystal', 'Cryo-Fuel Seam'],
      [22, -10, 'crystal', 'Resonant Quartz Vein'],
      [4, -34, 'monolith', 'Ancient Light-Lag Monolith'],
    ];

    nodeSpots.forEach(([x, z, kind, label]) => {
      const g = new THREE.Group();
      const y = this.sampleTerrainHeight(x, z);
      g.position.set(x, y, z);

      if (kind === 'monolith') {
        // Sculpted 3-tier Ancient Telemetry Spire with twin rotating golden gyro-rings
        const base = new THREE.Mesh(
          new THREE.CylinderGeometry(3.2, 4.2, 1.8, 6),
          new THREE.MeshStandardMaterial({ color: 0x162238, metalness: 0.8, roughness: 0.3 })
        );
        base.position.y = 0.9;
        g.add(base);

        const obelisk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.95, 2.2, 13.5, 6),
          new THREE.MeshStandardMaterial({ color: 0x111b30, metalness: 0.88, roughness: 0.18 })
        );
        obelisk.position.y = 7.4;
        g.add(obelisk);

        const glyphCore = new THREE.Mesh(
          new THREE.OctahedronGeometry(1.5, 0),
          new THREE.MeshBasicMaterial({ color: 0x7be8ff })
        );
        glyphCore.position.y = 11.4;
        g.add(glyphCore);

        const haloA = new THREE.Mesh(
          new THREE.TorusGeometry(3.5, 0.14, 10, 40),
          new THREE.MeshBasicMaterial({ color: 0xf7b32b })
        );
        haloA.position.y = 11.4;
        g.add(haloA);

        const haloB = new THREE.Mesh(
          new THREE.TorusGeometry(2.6, 0.1, 8, 32),
          new THREE.MeshBasicMaterial({ color: 0x7be8ff })
        );
        haloB.position.y = 11.4;
        haloB.rotation.x = Math.PI / 3;
        haloB.rotation.y = 0.6;
        g.add(haloB);

        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.6, 42, 12, 1, true),
          new THREE.MeshBasicMaterial({
            color: 0x7be8ff,
            transparent: true,
            opacity: 0.34,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        beam.position.y = 26;
        g.add(beam);
      } else {
        for (let k = 0; k < 5; k++) {
          const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), crystalMat);
          shard.scale.set(0.65, 2.4 + (k % 3) * 0.9, 0.65);
          shard.position.set((k - 2) * 0.65, 1.4 + (k % 2) * 0.4, ((k % 3) - 1) * 0.55);
          shard.rotation.z = (k - 2) * 0.22;
          g.add(shard);
        }
      }

      const glowLight = new THREE.PointLight(palette.crystal, 2.2, 18);
      glowLight.position.y = 3.5;
      g.add(glowLight);

      g.userData = { kind, label, harvested: false };
      this.surfaceGroup.add(g);
      this.surfaceNodes.push(g);
    });

    // Alien Bioluminescent Flora & Rocky Crags (No Man's Sky surface richness!)
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x1a3b48, roughness: 0.75 });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0x45ffd8,
      emissive: 0x159a8c,
      emissiveIntensity: 0.65,
      roughness: 0.3,
    });
    const boulderMat = new THREE.MeshStandardMaterial({ color: 0x223846, roughness: 0.9 });
    const floraSpots = [
      [-18, -12], [-22, -26], [-9, -28], [13, -15], [20, -28],
      [28, -18], [-28, -16], [10, -42], [-15, -46], [26, -38],
    ];
    floraSpots.forEach(([x, z], i) => {
      const y = this.sampleTerrainHeight(x, z);
      const plant = new THREE.Group();
      plant.position.set(x, y, z);
      const h = 2.4 + (i % 3) * 1.1;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, h, 7), stemMat);
      stem.position.y = h * 0.5;
      stem.rotation.z = ((i % 3) - 1) * 0.14;
      plant.add(stem);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(1.15 + (i % 2) * 0.45, 0.7, 9), capMat);
      cap.position.y = h + 0.15;
      plant.add(cap);
      this.surfaceGroup.add(plant);

      // Nearby basalt boulder
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0 + (i % 3) * 0.45, 0), boulderMat);
      rock.scale.set(1.3, 0.75, 1.1);
      rock.position.set(x + 2.8, y + 0.3, z + 1.8);
      this.surfaceGroup.add(rock);
    });

    // Parked Survey Ship on the Landing Pad
    const parkedShip = buildSurveyShip();
    parkedShip.position.set(-12, 1.8, -4);
    parkedShip.rotation.y = -0.6;
    parkedShip.userData.plumes.forEach((p) => { p.visible = false; });
    this.surfaceGroup.add(parkedShip);

    // Surface Scan Ring
    this.surfaceScanRing = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1.0, 72),
      new THREE.MeshBasicMaterial({
        color: 0x5effec,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      })
    );
    this.surfaceScanRing.rotation.x = -Math.PI / 2;
    this.surfaceScanRing.position.y = 0.55;
    this.surfaceGroup.add(this.surfaceScanRing);

    this.rover.position.set(0, 0.2, 4);
    this.rover.rotation.set(0, 0, 0);
    this.surfaceGroup.add(this.rover);
  }

  sampleTerrainHeight(x, z) {
    const dist = Math.hypot(x, z);
    const flatCenter = Math.min(1, Math.max(0, (dist - 10) / 18));
    return (
      (Math.sin(x * 0.08) * Math.cos(z * 0.07) * 3.8 +
        Math.sin((x + z) * 0.04) * 2.5 +
        Math.cos(x * 0.18 - z * 0.15) * 1.1) *
      flatCenter
    );
  }

  /**
   * Builds the 3D Galactic Light-Cone Map showing concentric Observation-Age rings,
   * validated True Sky stars vs stale Earth Archive stars, and fuel range.
   */
  loadStarMap(catalog, currentSystemId, validatedSet, fuel) {
    this._clearGroup(this.mapGroup);
    this.mapStarMeshes = [];
    this.scene.background = new THREE.Color(0x050914);
    this.scene.fog = new THREE.FogExp2(0x050914, 0.004);

    this.mapGroup.add(createStarfield(900, 220));

    // Concentric Light-Cone Observation Age Rings
    const ringRadii = [12, 24, 38, 52];
    ringRadii.forEach((r, idx) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r - 0.16, r + 0.16, 96),
        new THREE.MeshBasicMaterial({
          color: idx < 2 ? 0x3ce6c8 : 0xf6b94c,
          transparent: true,
          opacity: idx === 1 ? 0.45 : 0.24,
          side: THREE.DoubleSide,
        })
      );
      ring.rotation.x = Math.PI / 2;
      this.mapGroup.add(ring);
    });

    // Earth Home Beacon at origin
    const earth = new THREE.Mesh(
      new THREE.SphereGeometry(1.7, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0x5ca4f2 })
    );
    this.mapGroup.add(earth);

    // Current system position for route lines
    const currentSys = catalog.find((s) => s.id === currentSystemId) || catalog[0];
    const originVec = new THREE.Vector3(...currentSys.mapPos);

    // Fuel Range Ring around current system
    const rangeRadius = Math.max(14, fuel * 0.48);
    const fuelRing = new THREE.Mesh(
      new THREE.RingGeometry(rangeRadius - 0.25, rangeRadius + 0.25, 72),
      new THREE.MeshBasicMaterial({
        color: 0xffa63d,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
      })
    );
    fuelRing.rotation.x = Math.PI / 2;
    fuelRing.position.set(originVec.x, 0.1, originVec.z);
    this.mapGroup.add(fuelRing);

    catalog.forEach((sys) => {
      const isCurrent = sys.id === currentSystemId;
      const isValidated = validatedSet.has(sys.id);
      const color = isCurrent ? 0x5effec : isValidated ? 0x3ce6c8 : 0xf6b94c;

      const node = new THREE.Group();
      node.position.set(...sys.mapPos);

      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(isCurrent ? 2.3 : 1.85, 20, 16),
        new THREE.MeshBasicMaterial({ color })
      );
      node.add(orb);

      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: createGlowSpriteTexture(color),
          blending: THREE.AdditiveBlending,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        })
      );
      glow.scale.set(isCurrent ? 14 : 10, isCurrent ? 14 : 10, 1);
      node.add(glow);

      // Vertical stem to galactic plane
      const stemGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, -sys.mapPos[1], 0),
      ]);
      node.add(new THREE.Line(stemGeo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.45 })));

      // Route line from current star
      if (!isCurrent) {
        const lineGeo = new THREE.BufferGeometry().setFromPoints([
          originVec,
          new THREE.Vector3(...sys.mapPos),
        ]);
        this.mapGroup.add(
          new THREE.Line(
            lineGeo,
            new THREE.LineBasicMaterial({
              color: isValidated ? 0x3ce6c8 : 0xf6b94c,
              transparent: true,
              opacity: 0.28,
            })
          )
        );
      }

      node.userData = { system: sys };
      this.mapGroup.add(node);
      this.mapStarMeshes.push(orb);
    });
  }

  setModeVisibility(mode) {
    this.spaceGroup.visible = mode === 'space';
    this.surfaceGroup.visible = mode === 'surface';
    this.mapGroup.visible = mode === 'map';
  }

  updateDriftTrail(pos) {
    if (!this.driftLine) return;
    this.driftPoints.push(pos.clone());
    if (this.driftPoints.length > 44) {
      this.driftPoints.shift();
    }
    this.driftLine.geometry.setFromPoints(this.driftPoints);
  }

  projectToScreen(worldVec) {
    const v = worldVec.clone().project(this.camera);
    if (v.z > 1) return null;
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight,
    };
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
