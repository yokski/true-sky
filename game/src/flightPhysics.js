import * as THREE from 'three';
import { GAME_CONFIG } from './config.js';

/**
 * Handles Newtonian 3D spacecraft flight (thrust, momentum drift, banking,
 * gravity-assist pull) and 3D planetary surface rover navigation.
 */
export class FlightPhysics {
  constructor() {
    this.velocity = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.roll = 0;
    this.thrustLevel = 0;
    this.keys = new Set();
    this.pointerDeltaX = 0;
    this.pointerDeltaY = 0;
    this.isDragging = false;
  }

  resetForSpace() {
    this.velocity.set(0, 0, 0);
    this.yaw = -0.35;
    this.pitch = -0.04;
    this.roll = 0;
    this.thrustLevel = 0;
  }

  resetForSurface() {
    this.velocity.set(0, 0, 0);
    this.yaw = 0;
    this.pitch = 0;
    this.roll = 0;
  }

  updateSpaceFlight(dt, ship, world, state) {
    const turnSpeed = 1.65;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) this.yaw += turnSpeed * dt;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) this.yaw -= turnSpeed * dt;
    if (this.keys.has('KeyQ')) this.pitch = Math.min(0.65, this.pitch + 1.1 * dt);
    if (this.keys.has('KeyE')) this.pitch = Math.max(-0.65, this.pitch - 1.1 * dt);

    if (this.isDragging) {
      this.yaw -= this.pointerDeltaX * 0.0045;
      this.pitch = Math.max(-0.65, Math.min(0.65, this.pitch - this.pointerDeltaY * 0.0035));
      this.pointerDeltaX = 0;
      this.pointerDeltaY = 0;
    }

    const forward = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'));
    const boosting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const accel = GAME_CONFIG.shipAccel * (boosting ? GAME_CONFIG.shipBoostMultiplier : 1);

    let thrusting = false;
    if ((this.keys.has('KeyW') || this.keys.has('ArrowUp')) && state.fuel > 0) {
      this.velocity.addScaledVector(forward, accel * dt);
      state.fuel = Math.max(0, state.fuel - (boosting ? 3.2 : 1.1) * dt);
      thrusting = true;
    }
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) {
      this.velocity.multiplyScalar(Math.max(0.82, 1 - 2.4 * dt));
    }

    // Subtle gravity-assist pull toward central star/singularity
    const toStar = new THREE.Vector3(0, 0, 0).sub(ship.position);
    const starDist = Math.max(14, toStar.length());
    const gravStrength = state.currentSystem.truePresent.actualType === 'singularity' ? 420 : 120;
    this.velocity.addScaledVector(toStar.normalize(), (gravStrength / (starDist * starDist)) * dt);

    // Apply cosmic drag & speed cap
    this.velocity.multiplyScalar(Math.pow(GAME_CONFIG.shipDrag, dt * 60));
    if (this.velocity.length() > GAME_CONFIG.shipMaxSpeed) {
      this.velocity.setLength(GAME_CONFIG.shipMaxSpeed);
    }

    ship.position.addScaledVector(this.velocity, dt);

    // Visual banking roll
    const targetRoll =
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 0.36 : 0) +
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? -0.36 : 0);
    this.roll += (targetRoll - this.roll) * Math.min(1, dt * 7);

    ship.rotation.set(this.pitch, this.yaw, this.roll, 'YXZ');

    // Animate thruster plumes
    const targetThrust = thrusting ? (boosting ? 1.55 : 1.0) : 0.25;
    this.thrustLevel += (targetThrust - this.thrustLevel) * Math.min(1, dt * 10);
    ship.userData.plumes.forEach((p, idx) => {
      const flicker = 0.9 + Math.sin(performance.now() * 0.03 + idx) * 0.14;
      p.scale.set(0.85 + this.thrustLevel * 0.2, 0.85 + this.thrustLevel * 0.2, this.thrustLevel * flicker);
    });

    // Dynamic FOV boost kick + micro camera shake juice
    const targetFov = boosting && thrusting ? 68 : thrusting ? 63 : 60;
    world.camera.fov += (targetFov - world.camera.fov) * Math.min(1, dt * 6);
    world.camera.updateProjectionMatrix();

    // Chase camera with dynamic drift offset
    const camOffset = new THREE.Vector3(0, 4.4, 13.5).applyEuler(new THREE.Euler(this.pitch * 0.6, this.yaw, 0, 'YXZ'));
    const desiredCam = ship.position.clone().add(camOffset);
    if (boosting && thrusting) {
      desiredCam.x += (Math.random() - 0.5) * 0.14;
      desiredCam.y += (Math.random() - 0.5) * 0.14;
    }
    world.camera.position.lerp(desiredCam, Math.min(1, dt * 6.5));
    const lookTarget = ship.position.clone().addScaledVector(forward, 14);
    world.camera.lookAt(lookTarget);

    world.updateDriftTrail(ship.position.clone().addScaledVector(forward, -2.5));

    // Radiation hazard near unshielded pulsar/nebula core
    if (state.currentSystem.truePresent.hazard === 'radiation' && starDist < 26) {
      const dmgRate = state.upgrades.has('rad_shield') ? 2.4 : 6.0;
      state.hull = Math.max(10, state.hull - dmgRate * dt);
    }

    // Find nearest landable planet
    let nearestPlanet = null;
    let nearestDist = Infinity;
    for (const pm of world.planetMeshes) {
      const d = ship.position.distanceTo(pm.position) - pm.userData.planet.radius;
      if (d < nearestDist) {
        nearestDist = d;
        nearestPlanet = pm.userData.planet;
      }
    }
    return { nearestPlanet, nearestDist, thrusting };
  }

  updateSurfaceRover(dt, rover, world) {
    const turn = 2.0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) this.yaw += turn * dt;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) this.yaw -= turn * dt;

    let move = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) move += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) move -= 0.7;

    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    rover.position.addScaledVector(fwd, move * GAME_CONFIG.roverSpeed * dt);
    rover.position.x = Math.max(-95, Math.min(95, rover.position.x));
    rover.position.z = Math.max(-95, Math.min(95, rover.position.z));
    rover.position.y = world.sampleTerrainHeight(rover.position.x, rover.position.z) + 0.12;
    rover.rotation.y = this.yaw;

    if (rover.userData.dish) {
      rover.userData.dish.rotation.z += dt * 2.2;
    }

    const camOffset = new THREE.Vector3(Math.sin(this.yaw) * 11, 5.2, Math.cos(this.yaw) * 11);
    world.camera.position.lerp(rover.position.clone().add(camOffset), Math.min(1, dt * 6));
    world.camera.lookAt(rover.position.x, rover.position.y + 2.2, rover.position.z - 4);

    let nearestNode = null;
    let nearestDist = Infinity;
    for (const node of world.surfaceNodes) {
      if (node.userData.harvested) continue;
      const d = rover.position.distanceTo(node.position);
      if (d < nearestDist) {
        nearestDist = d;
        nearestNode = node;
      }
    }
    return { nearestNode, nearestDist };
  }
}
