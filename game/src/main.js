import * as THREE from 'three';
import { GAME_CONFIG, TECH_UPGRADES } from './config.js';
import { createStarCatalog } from './starCatalog.js';
import { WorldRenderer } from './worldRenderer.js';
import { FlightPhysics } from './flightPhysics.js';
import { ChronoScanner } from './chronoScanner.js';
import { AudioSynth } from './audioSynth.js';
import { HudController } from './hudController.js';

const catalog = createStarCatalog();
const canvas = document.getElementById('viewport');
const world = new WorldRenderer(canvas);
const physics = new FlightPhysics();
const scanner = new ChronoScanner();
const audio = new AudioSynth();
const hud = new HudController();

const state = {
  started: false,
  mode: 'space', // 'space' | 'surface' | 'map'
  currentSystem: catalog[0],
  landedPlanet: null,
  fuel: GAME_CONFIG.initialFuel,
  hull: GAME_CONFIG.initialHull,
  cycles: GAME_CONFIG.initialCycles,
  kardashev: GAME_CONFIG.baseKardashev,
  validatedSystems: new Set(),
  upgrades: new Set(),
  log: [
    {
      title: 'HELIOS-IV FTL LAUNCH',
      delta: 'K 0.73',
      detail: 'Entered Betelgeuse-IX. Earth archive shows 640-year-old light — pulse Chrono-Scan to verify present reality.',
      kind: 'drift',
    },
  ],
};

let currentNearestPlanet = null;
let currentNearestDist = Infinity;
let currentSurfaceNode = null;
let currentSurfaceDist = Infinity;

function pushLog(entry) {
  state.log.unshift(entry);
  hud.renderLog(state.log);
}

function enterSpaceSystem(system) {
  state.mode = 'space';
  state.currentSystem = system;
  state.landedPlanet = null;
  world.loadSpaceSystem(system, state.validatedSystems.has(system.id));
  world.setModeVisibility('space');
  world.ship.position.set(22, 5, 48);
  physics.resetForSpace();
  hud.renderState(state, catalog);
}

function landOnPlanet(planet) {
  if (!planet) return;
  state.mode = 'surface';
  state.landedPlanet = planet;
  world.loadPlanetSurface(state.currentSystem, planet);
  world.setModeVisibility('surface');
  physics.resetForSurface();
  audio.playWarpJump();
  pushLog({
    title: `LANDED: ${planet.name.toUpperCase()}`,
    delta: 'SURFACE',
    detail: `Expected "${planet.expectedLabel}" — confirmed ${planet.actualLabel}. Drive rover to harvest fuel & monoliths.`,
    kind: '',
  });
  hud.renderState(state, catalog);
}

function launchToOrbit() {
  state.mode = 'space';
  const p = state.landedPlanet;
  state.landedPlanet = null;
  world.setModeVisibility('space');
  if (p) {
    world.ship.position.set(Math.cos(p.angle) * p.orbitRadius + 14, 5, Math.sin(p.angle) * p.orbitRadius + 14);
  }
  audio.playWarpJump();
  hud.renderState(state, catalog);
}

function openStarMap() {
  if (state.mode === 'map') {
    state.mode = state.landedPlanet ? 'surface' : 'space';
    world.setModeVisibility(state.mode);
    hud.renderState(state, catalog);
    return;
  }
  state.mode = 'map';
  world.loadStarMap(catalog, state.currentSystem.id, state.validatedSystems, state.fuel);
  world.setModeVisibility('map');
  world.camera.position.set(0, 48, 66);
  world.camera.lookAt(0, 0, -4);
  hud.renderStarMapList(catalog, state, warpToSystem);
  hud.renderState(state, catalog);
}

function warpToSystem(targetSys) {
  if (state.fuel < targetSys.fuelCost || state.cycles <= 0) return;
  state.fuel = Math.max(0, state.fuel - targetSys.fuelCost);
  state.cycles = Math.max(0, state.cycles - 1);
  audio.playWarpJump();
  pushLog({
    title: `WARP ➔ ${targetSys.name.toUpperCase()}`,
    delta: `-${targetSys.fuelCost} FUEL`,
    detail: `Outran ${targetSys.earthArchive.ageYears.toLocaleString()} years of Earth telescope light.`,
    kind: 'drift',
  });
  enterSpaceSystem(targetSys);
}

function performChronoScan() {
  audio.playScanPing();
  if (state.mode === 'space') {
    scanner.trigger(world.ship.position, state.upgrades);
    const sys = state.currentSystem;
    if (!state.validatedSystems.has(sys.id)) {
      state.validatedSystems.add(sys.id);
      state.kardashev = Number((state.kardashev + sys.kardashevGain).toFixed(2));
      const rewards = [
        { text: `+${sys.kardashevGain.toFixed(2)} KARDASHEV`, tech: false },
        { text: `${sys.earthArchive.ageYears.toLocaleString()} YR LAG RESOLVED`, tech: false },
      ];
      if (sys.techUnlock && !state.upgrades.has(sys.techUnlock)) {
        state.upgrades.add(sys.techUnlock);
        rewards.push({ text: `UNLOCKED: ${TECH_UPGRADES[sys.techUnlock].label}`, tech: true });
      }

      pushLog({
        title: `VERIFIED: ${sys.name.toUpperCase()}`,
        delta: `+${sys.kardashevGain.toFixed(2)} K`,
        detail: `Archive "${sys.earthArchive.label}" replaced with "${sys.truePresent.label}".`,
        kind: 'drift',
      });
      audio.playDiscoveryChord();
      hud.showValidationModal({
        kicker: `EPOCH DISCREPANCY CONFIRMED · ${sys.earthArchive.ageYears.toLocaleString()} YR LIGHT-LAG`,
        title: sys.name,
        expected: `${sys.earthArchive.label} (${sys.earthArchive.ageYears.toLocaleString()} yr old light)`,
        actual: sys.truePresent.label,
        story: sys.truePresent.story,
        rewards,
      });
      hud.renderState(state, catalog);
    }
  } else if (state.mode === 'surface') {
    scanner.trigger(world.rover.position, state.upgrades);
    pushLog({
      title: 'SURFACE LIDAR PULSE',
      delta: 'ACTIVE',
      detail: 'Highlighted nearby deuterium crystals & resonant monolith signatures.',
      kind: '',
    });
  }
}

function performHarvest() {
  if (state.mode === 'surface' && currentSurfaceNode && currentSurfaceDist < GAME_CONFIG.harvestProximity) {
    currentSurfaceNode.userData.harvested = true;
    currentSurfaceNode.visible = false;
    const isMonolith = currentSurfaceNode.userData.kind === 'monolith';
    const mult = state.upgrades.has('cryo_extractor') ? 1.45 : 1.0;

    if (isMonolith) {
      state.kardashev = Number((state.kardashev + 0.14).toFixed(2));
      state.fuel = Math.min(GAME_CONFIG.maxFuel, state.fuel + 22);
      audio.playDiscoveryChord();
      pushLog({
        title: 'MONOLITH DECODED',
        delta: '+0.14 K',
        detail: `${currentSurfaceNode.userData.label} archived — deep starlight calibration improved.`,
        kind: 'drift',
      });
      hud.showValidationModal({
        kicker: 'SURFACE RELIC DECODED',
        title: currentSurfaceNode.userData.label,
        expected: 'Uncharted Surface Noise',
        actual: 'Pre-Human Stellar Telemetry Spire',
        story: 'The obelisk records the true collapse timeline of neighboring stars, accelerating Earth’s Kardashev transition.',
        rewards: [
          { text: '+0.14 KARDASHEV', tech: false },
          { text: '+22 ANTIMATTER FUEL', tech: false },
        ],
      });
    } else {
      const gain = Math.round(18 * mult);
      state.fuel = Math.min(GAME_CONFIG.maxFuel, state.fuel + gain);
      state.hull = Math.min(GAME_CONFIG.maxHull, state.hull + 8);
      audio.playDiscoveryChord();
      pushLog({
        title: 'HARVESTED FUEL SEAM',
        delta: `+${gain} FUEL`,
        detail: `Collected ${currentSurfaceNode.userData.label} on ${state.landedPlanet.name}.`,
        kind: '',
      });
    }
    hud.renderState(state, catalog);
  } else if (state.mode === 'space') {
    for (const rock of world.asteroids) {
      if (rock.userData.isFuel && !rock.userData.harvested && world.ship.position.distanceTo(rock.position) < 14) {
        rock.userData.harvested = true;
        rock.visible = false;
        state.fuel = Math.min(GAME_CONFIG.maxFuel, state.fuel + 16);
        audio.playDiscoveryChord();
        pushLog({
          title: 'ASTEROID SIPHON',
          delta: '+16 FUEL',
          detail: 'Extracted antimatter isotopes from supernova belt debris.',
          kind: '',
        });
        hud.renderState(state, catalog);
        break;
      }
    }
  }
}

// Wire UI & Keyboard/Mouse Controls
document.getElementById('btn-start').addEventListener('click', () => {
  state.started = true;
  hud.hideTitle();
  audio.playScanPing();
});
document.getElementById('btn-scan').addEventListener('click', performChronoScan);
document.getElementById('btn-land').addEventListener('click', () => {
  if (state.mode === 'space' && currentNearestPlanet) landOnPlanet(currentNearestPlanet);
  else if (state.mode === 'surface') launchToOrbit();
});
document.getElementById('btn-harvest').addEventListener('click', performHarvest);
document.getElementById('btn-map').addEventListener('click', openStarMap);
document.getElementById('btn-modal-close').addEventListener('click', () => hud.hideValidationModal());

window.addEventListener('keydown', (e) => {
  physics.keys.add(e.code);
  if (e.code === 'Space') {
    e.preventDefault();
    if (!state.started) {
      state.started = true;
      hud.hideTitle();
    }
    performChronoScan();
  } else if (e.code === 'KeyL') {
    if (state.mode === 'space' && currentNearestPlanet && currentNearestDist < GAME_CONFIG.landProximity) {
      landOnPlanet(currentNearestPlanet);
    } else if (state.mode === 'surface') {
      launchToOrbit();
    }
  } else if (e.code === 'KeyE') {
    performHarvest();
  } else if (e.code === 'KeyM') {
    openStarMap();
  } else if (e.code === 'Enter' || e.code === 'Escape') {
    hud.hideValidationModal();
  }
});
window.addEventListener('keyup', (e) => physics.keys.delete(e.code));

canvas.addEventListener('pointerdown', () => { physics.isDragging = true; });
window.addEventListener('pointerup', () => { physics.isDragging = false; });
window.addEventListener('pointermove', (e) => {
  if (physics.isDragging) {
    physics.pointerDeltaX += e.movementX;
    physics.pointerDeltaY += e.movementY;
  }
});

function updateProjectedMarkers() {
  const markers = [];
  world.camera.updateMatrixWorld();

  if (state.mode === 'space') {
    const starPos = world.projectToScreen(new THREE.Vector3(0, 12, 0));
    markers.push({
      pos: starPos,
      label: `ARCHIVE GHOST // Δ ${state.currentSystem.earthArchive.ageYears.toLocaleString()} YR`,
      sub: state.validatedSystems.has(state.currentSystem.id)
        ? `VERIFIED: ${state.currentSystem.truePresent.label}`
        : `EXPECTED: ${state.currentSystem.earthArchive.label}`,
      tone: 'amber',
    });

    for (const pm of world.planetMeshes) {
      const p = pm.userData.planet;
      const top = pm.position.clone().add(new THREE.Vector3(0, p.radius + 2.5, 0));
      const d = Math.round(world.ship.position.distanceTo(pm.position));
      markers.push({
        pos: world.projectToScreen(top),
        label: `${p.name.toUpperCase()} // ${d}0M`,
        sub: p.actualLabel.toUpperCase(),
        tone: '',
      });
    }
  } else if (state.mode === 'surface') {
    for (const node of world.surfaceNodes) {
      if (node.userData.harvested) continue;
      if (node.userData.kind === 'monolith' || node.position.z > -25) {
        const lift = node.userData.kind === 'monolith' ? 14 : 4.5;
        const pos = world.projectToScreen(node.position.clone().add(new THREE.Vector3(0, lift, 0)));
        markers.push({
          pos,
          label: node.userData.label.toUpperCase(),
          sub: node.userData.kind === 'monolith' ? 'RELIC SPIRE // DECODE [E]' : '+28 ANTIMATTER FUEL // [E]',
          tone: node.userData.kind === 'monolith' ? 'amber' : '',
        });
      }
    }
  } else if (state.mode === 'map') {
    for (const sys of catalog) {
      const pos = world.projectToScreen(new THREE.Vector3(sys.mapPos[0], sys.mapPos[1] + 3.2, sys.mapPos[2]));
      const verified = state.validatedSystems.has(sys.id);
      markers.push({
        pos,
        label: `${sys.name.toUpperCase()} // ${sys.earthArchive.ageYears.toLocaleString()} YR`,
        sub: verified ? 'VERIFIED TRUTH' : `DRIFT ${sys.driftLevel} · -${sys.fuelCost} FUEL`,
        tone: verified ? '' : 'amber',
      });
    }
  }

  hud.renderWorldMarkers(markers);
}

// Deterministic screenshot staging (?shot=cover|surface|validation|starchart)
const params = new URLSearchParams(window.location.search);
const shotMode = params.get('shot');

function setupDeterministicShot(shot) {
  state.started = true;
  hud.hideTitle();

  if (shot === 'cover') {
    state.fuel = 82;
    state.hull = 94;
    state.cycles = 17;
    state.kardashev = 1.07;
    state.validatedSystems.add('proxima-arc');
    state.validatedSystems.add('betelgeuse-ix');
    state.upgrades.add('chrono_lidar');
    state.upgrades.add('rad_shield');
    enterSpaceSystem(catalog[0]);

    // Position starfighter heroically from rear-3/4 chase angle so delta wings, plumes, pulsar & ringed planet shine
    world.ship.position.set(16, 4.8, 34);
    world.ship.rotation.set(-0.05, -0.52, 0.22, 'YXZ');
    world.ship.userData.plumes.forEach((p) => p.scale.set(1.25, 1.25, 1.65));
    for (let i = 20; i >= 0; i--) {
      world.updateDriftTrail(new THREE.Vector3(16 + i * 0.8, 4.8 - i * 0.1, 34 + i * 1.15));
    }

    // Active visible Chrono-Lidar equatorial pulse ring + subtle Earth Archive ghost
    world.scanWave.position.copy(world.ship.position);
    world.scanWave.scale.setScalar(19);
    world.scanWave.material.opacity = 0.78;
    if (world.archiveGhost) world.archiveGhost.material.opacity = 0.22;

    world.camera.position.set(27, 12.2, 54);
    world.camera.lookAt(14, 2.0, 6);

    state.log = [
      {
        title: 'BETELGEUSE-IX VERIFIED',
        delta: '+0.16 K',
        detail: '640 yr lag » Magnetar Pulsar',
        kind: 'drift',
      },
      {
        title: 'CINDER-IV LOCKED',
        delta: 'LANDABLE',
        detail: 'Obsidian Ring World · [L] Land',
        kind: '',
      },
    ];
    hud.renderLog(state.log);
    hud.renderState(state, catalog, 'CINDER-IV // PRESS [L] TO DEPLOY ROVER');
    world.render();
    updateProjectedMarkers();
  } else if (shot === 'surface') {
    state.fuel = 74;
    state.hull = 92;
    state.cycles = 16;
    state.kardashev = 1.25;
    state.validatedSystems.add('proxima-arc');
    state.validatedSystems.add('betelgeuse-ix');
    state.validatedSystems.add('kepler-442-true');
    state.upgrades.add('chrono_lidar');
    state.upgrades.add('rad_shield');
    state.upgrades.add('cryo_extractor');
    state.currentSystem = catalog[2];
    landOnPlanet(catalog[2].planets[0]);

    world.rover.position.set(0, world.sampleTerrainHeight(0, -10) + 0.15, -10);
    world.rover.rotation.y = -0.35;
    world.surfaceScanRing.position.set(0, world.rover.position.y + 0.65, -10);
    world.surfaceScanRing.scale.setScalar(20);
    world.surfaceScanRing.material.opacity = 0.85;

    world.camera.position.set(-7.5, 7.2, 5.5);
    world.camera.lookAt(4, 5.5, -28);

    state.log = [
      {
        title: 'SURFACE: VERIDIA-PRIME',
        delta: '1,200 YR LAG',
        detail: 'Earth expected Molten Proto-Planet — cooled into Bioluminescent Crystal Ocean.',
        kind: 'drift',
      },
      {
        title: 'MONOLITH SIGNATURE',
        delta: '24M AHEAD',
        detail: 'Chrono-Lidar locked onto resonant telemetry spire. Approach and press [E] to decode.',
        kind: '',
      },
      {
        title: 'HARVESTED FUEL SEAM',
        delta: '+26 FUEL',
        detail: 'Antimatter Siphon extracted deuterium crystals from coastal ridge.',
        kind: '',
      },
    ];
    hud.renderLog(state.log);
    hud.renderState(state, catalog, 'MONOLITH SPIRE // PRESS [E] TO DECODE');
    world.render();
    updateProjectedMarkers();
  } else if (shot === 'validation') {
    setupDeterministicShot('cover');
    const sys = catalog[0];
    hud.showValidationModal({
      kicker: 'EPOCH DISCREPANCY CONFIRMED // 640 YR LIGHT-LAG',
      title: sys.name.toUpperCase(),
      expected: 'Stable Red Supergiant (640 yr old Earth light)',
      actual: 'Magnetar Pulsar & Shattered Ring Nebula',
      story: sys.truePresent.story,
      rewards: [
        { text: '+0.16 KARDASHEV (TYPE 1.07)', tech: false },
        { text: '640 YR ARCHIVE OVERWRITTEN', tech: false },
      ],
      refitChoices: [
        TECH_UPGRADES.rad_shield,
        TECH_UPGRADES.cryo_extractor,
      ],
      onSelectRefit: (id) => state.upgrades.add(id),
    });
  } else if (shot === 'starchart') {
    state.fuel = 78;
    state.hull = 94;
    state.cycles = 14;
    state.kardashev = 1.42;
    state.validatedSystems.add('proxima-arc');
    state.validatedSystems.add('betelgeuse-ix');
    state.validatedSystems.add('kepler-442-true');
    state.upgrades.add('chrono_lidar');
    state.upgrades.add('rad_shield');
    state.upgrades.add('warp_coils');
    state.currentSystem = catalog[0];
    openStarMap();
    world.camera.position.set(14, 46, 62);
    world.camera.lookAt(0, 0, -4);
    state.log = [
      {
        title: 'ALCUBIERRE MK.II ONLINE',
        delta: '100K LY',
        detail: 'Ancient light-cone unlocked — Cygnus-X9 (7,200 yr lag) and Eta-Carinae-Out reachable.',
        kind: 'drift',
      },
      {
        title: '3 / 6 STARS RE-MAPPED',
        delta: 'K 1.42',
        detail: 'Earth star chart updated with live FTL observations.',
        kind: '',
      },
    ];
    hud.renderLog(state.log);
    world.render();
    updateProjectedMarkers();
  }
}

// Initialize game
if (shotMode) {
  setupDeterministicShot(shotMode);
  world.render();
} else {
  enterSpaceSystem(catalog[0]);
  hud.renderLog(state.log);
}

// Main Animation Loop
let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (shotMode) {
    world.render();
    return;
  }

  // Ambient cosmic rotation & GLSL pulsar plasma pulse
  if (world.pulsarMat) world.pulsarMat.uniforms.uTime.value = now * 0.001;
  if (world.pulsarJets) world.pulsarJets.rotation.y += dt * 1.4;
  if (world.archiveGhost) world.archiveGhost.rotation.y -= dt * 0.25;
  for (const pm of world.planetMeshes) {
    pm.userData.sphere.rotation.y += dt * 0.14;
  }
  for (const rock of world.asteroids) {
    rock.rotation.x += dt * rock.userData.spin;
    rock.rotation.y += dt * rock.userData.spin * 0.7;
  }

  let hint = '';
  if (state.started) {
    if (state.mode === 'space') {
      const info = physics.updateSpaceFlight(dt, world.ship, world, state);
      currentNearestPlanet = info.nearestPlanet;
      currentNearestDist = info.nearestDist;
      if (currentNearestPlanet && currentNearestDist < GAME_CONFIG.landProximity) {
        hint = `${currentNearestPlanet.name.toUpperCase()} IN ORBITAL RANGE — PRESS [L] TO LAND`;
      }
    } else if (state.mode === 'surface') {
      const info = physics.updateSurfaceRover(dt, world.rover, world);
      currentSurfaceNode = info.nearestNode;
      currentSurfaceDist = info.nearestDist;
      if (currentSurfaceNode && currentSurfaceDist < GAME_CONFIG.harvestProximity) {
        hint = `${currentSurfaceNode.userData.label.toUpperCase()} — PRESS [E] TO HARVEST`;
      }
    } else if (state.mode === 'map') {
      const t = now * 0.00018;
      world.camera.position.x = Math.sin(t) * 68;
      world.camera.position.z = Math.cos(t) * 68;
      world.camera.lookAt(0, 0, -4);
    }

    scanner.update(dt, world, state.mode);
    hud.renderState(state, catalog, hint);
    updateProjectedMarkers();
  } else {
    // Gentle orbital camera preview behind Title Overlay
    const t = now * 0.00022;
    world.camera.position.set(Math.sin(t) * 58, 16, Math.cos(t) * 58);
    world.camera.lookAt(0, 0, 0);
  }

  world.render();
}

requestAnimationFrame(animate);
