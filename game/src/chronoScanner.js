import { GAME_CONFIG } from './config.js';

/**
 * Manages the active Chrono-Lidar pulse that dissolves Earth's stale
 * telescope archive wireframe and validates the true present-day star system.
 */
export class ChronoScanner {
  constructor() {
    this.active = false;
    this.radius = 1;
    this.maxRadius = GAME_CONFIG.baseScanRadius;
    this.origin = { x: 0, y: 0, z: 0 };
  }

  trigger(originVec, upgrades) {
    this.active = true;
    this.radius = 2;
    this.maxRadius = upgrades.has('chrono_lidar')
      ? GAME_CONFIG.baseScanRadius * 1.65
      : GAME_CONFIG.baseScanRadius;
    this.origin = { x: originVec.x, y: originVec.y, z: originVec.z };
  }

  update(dt, world, mode) {
    if (!this.active) return false;
    this.radius += dt * 58;
    const progress = this.radius / this.maxRadius;

    if (mode === 'space' && world.scanWave) {
      world.scanWave.position.set(this.origin.x, this.origin.y, this.origin.z);
      world.scanWave.scale.setScalar(this.radius);
      world.scanWave.material.opacity = Math.max(0, (1 - progress) * 0.55);
      if (world.archiveGhost) {
        world.archiveGhost.material.opacity = Math.max(0.06, 0.34 * (1 - progress));
      }
    } else if (mode === 'surface' && world.surfaceScanRing) {
      world.surfaceScanRing.position.set(this.origin.x, this.origin.y + 0.4, this.origin.z);
      world.surfaceScanRing.scale.setScalar(this.radius * 0.55);
      world.surfaceScanRing.material.opacity = Math.max(0, (1 - progress) * 0.78);
    }

    if (progress >= 1) {
      this.active = false;
      if (world.scanWave) world.scanWave.material.opacity = 0;
      if (world.surfaceScanRing) world.surfaceScanRing.material.opacity = 0;
      return true;
    }
    return false;
  }
}
