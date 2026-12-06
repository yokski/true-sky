export const GAME_CONFIG = {
  title: 'TRUE SKY',
  initialFuel: 100,
  maxFuel: 100,
  initialHull: 100,
  maxHull: 100,
  initialCycles: 20,
  baseKardashev: 0.73,
  baseWarpRangeLy: 850,
  baseScanRadius: 68,
  shipAccel: 26,
  shipBoostMultiplier: 2.1,
  shipDrag: 0.965,
  shipMaxSpeed: 42,
  roverSpeed: 16,
  landProximity: 24,
  harvestProximity: 9,
};

export const TECH_UPGRADES = {
  chrono_lidar: {
    id: 'chrono_lidar',
    label: 'Chrono-Lidar Mk.II',
    effect: '+65% scan range & auto-tags anomalies',
  },
  rad_shield: {
    id: 'rad_shield',
    label: 'Magnetar Shielding',
    effect: '-60% pulsar & nebula hazard damage',
  },
  warp_coils: {
    id: 'warp_coils',
    label: 'Alcubierre Mk.II Coils',
    effect: 'Unlocks deep 100,000 LY light-cone jumps',
  },
  cryo_extractor: {
    id: 'cryo_extractor',
    label: 'Antimatter Siphon',
    effect: '+45% fuel yield from surface & ring harvests',
  },
};

export const BIOME_PALETTES = {
  lush_crystal: {
    skyTop: 0x0b2a4a,
    skyHorizon: 0x38d8c4,
    groundA: 0x165e68,
    groundB: 0x26948c,
    crystal: 0x5effec,
    fog: 0x194d66,
    label: 'Bioluminescent Crystal Ocean',
  },
  amber_volcanic: {
    skyTop: 0x240c18,
    skyHorizon: 0xf07a3e,
    groundA: 0x3b1f24,
    groundB: 0x7a3428,
    crystal: 0xffb84d,
    fog: 0x4d211d,
    label: 'Tectonic Obsidian & Sulfur Flats',
  },
  cryo_archive: {
    skyTop: 0x0a1638,
    skyHorizon: 0x7eb8ff,
    groundA: 0x2b4a78,
    groundB: 0x6c9bd4,
    crystal: 0xa8e6ff,
    fog: 0x1c3561,
    label: 'Glacial Nitrogen Shelf',
  },
  violet_relic: {
    skyTop: 0x190b33,
    skyHorizon: 0xd66bff,
    groundA: 0x331b57,
    groundB: 0x623494,
    crystal: 0xffd166,
    fog: 0x2a144a,
    label: 'Resonant Megastructure Basin',
  },
};
