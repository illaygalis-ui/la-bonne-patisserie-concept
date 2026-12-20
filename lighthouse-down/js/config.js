// ─────────────────────────────────────────────────────────────────────────────
//  Lighthouse Down — every tuning number lives here.
//  Units: world pixels (the world is 1600 × 900), seconds, radians.
// ─────────────────────────────────────────────────────────────────────────────

export const CONFIG = {
  world: {
    width: 1600,
    height: 900,
    horizonY: 330,
    // Vertical distances on screen are foreshortened by the tilted view.
    // Ship steering and collisions multiply screen-y by this to work "on the water".
    groundStretch: 1.6,
  },

  lamp: { x: 150, y: 205 },

  harbour: {
    x: 1470, y: 642,          // final target inside the harbour mouth
    waypointX: 1340,          // ships line up here before entering
    entranceX: 1405,          // crossing this (inside the mouth) counts as saved
    mouthHalfHeight: 62,
  },

  night: {
    durationSec: 360,         // 9 pm → 6 am in real seconds (6 minutes)
    startHour: 21,
    hours: 9,
  },

  beam: {
    stiffness: 30,            // spring pulling the lens toward the pointer
    damping: 6.4,             // lower = more overshoot and swing
    halfWidth: 0.112,         // half-angle of the cone (rad)
    range: 1120,              // how far the light reaches unfocused
    minAngle: -0.2,           // highest the lens can point (into the sky)
    maxAngle: 1.22,           // lowest (at the cliff foot)
    focusDelay: 0.3,          // seconds of holding still before focus starts
    focusRampTime: 1.0,       // seconds from 0 → full focus
    focusWidthMult: 0.5,      // cone width at full focus
    focusRangeMult: 1.5,      // reach at full focus
    stillVelocity: 0.22,      // rad/s under which the lens counts as "still"
    windJitter: 2.2,          // constant storm wobble (scaled by storm strength)
  },

  oil: {
    max: 100,
    start: 100,
    burnPerSec: 1.2,         // base burn
    focusBurnMult: 2.2,       // at full focus burn = base × (1 + this)
    barrelAmount: 18,         // oil per barrel at 9 pm…
    barrelAmountAtDawn: 10,   // …shrinking to this by 6 am
    stormBurn: 0.6,           // wind fans the flame: burn × (1 + this × storm)
    barrelLifeSec: 11,        // how long a barrel floats before it sinks
    barrelHitRadius: 52,      // generous for fingers
    outageSec: 5,             // lamp goes dark this long when oil runs out
    refillAfterOutage: 26,
    lowWarning: 22,
  },

  gust: {
    warnSec: 0.5,
    blowSec: 0.42,
    force: [8, 15],           // angular acceleration (scaled by storm)
    intervalCalm: [10, 15],   // seconds between gusts at the start of the night
    intervalStorm: [3.2, 5.5],// … at the height of the storm
  },

  lightning: {
    interval: [20, 40],
    firstAfter: [9, 13],
    ghostInterval: [7, 11],   // while a ghost ship is out, lightning comes more often
    revealThreshold: 0.45,    // flash brightness that counts as "everything lit"
    afterimageSec: 2.6,       // how long you remember rocks after a flash
  },

  ships: {
    baseSpeed: 56,            // ground units / s for a standard ship at the start
    speedRampEnd: 1.8,       // multiplier reached at dawn
    maxAlive: 8,
    spawnIntervalStart: 9,
    spawnIntervalEnd: 3.3,
    spawnJitter: [0.8, 1.25],
    spawnXRange: [360, 1000], // horizon x range where ships appear
    groupSize: [[0, 1], [0.18, 2], [0.45, 3], [0.75, 4]], // [night progress, max group size]
    lookaheadSec: 2.4,              // how far ahead a ship reacts to a rock it can see
    clearance: 16,
    types: {
      // reactTime: seconds a rock must stay lit before the ship sees it
      // memory: seconds the ship keeps avoiding it after the light moves on
      sloop:   { speed: 1.0,  turnRate: 0.95, reactTime: 0.3,  memory: 0.85, radius: 15, length: 78, lookahead: 2.4 },
      cargo:   { speed: 0.6,  turnRate: 0.3,  reactTime: 1.2,  memory: 1.4, radius: 24, length: 140, lookahead: 4.5 },
      fishing: { speed: 1.65, turnRate: 2.0,  reactTime: 0.12, memory: 0.5, radius: 10, length: 46, lookahead: 1.8 },
      ghost:   { speed: 0.78, turnRate: 0.85, reactTime: 0.3,  memory: 1.5, radius: 18, length: 110, lookahead: 2.6 },
    },
    // chance of each special type once its time has come (night progress 0..1)
    cargoFrom: 0.08, cargoChance: 0.17,
    fishingFrom: 0.12, fishingChance: 0.22,
    ghostFrom: 6 / 9,          // 3 am
    ghostChance: 0.16,
  },

  rocks: {
    initial: 16,
    max: 24,
    addEverySec: 30,          // a new hidden rock surfaces this often
    radius: [28, 46],
    minSpacing: 92,
    harbourClear: 200,
    area: { x0: 340, x1: 1330, y0: 385, y1: 850 },
  },

  upgrades: {
    every: 3,                 // saved ships per upgrade pick
    slowMo: 0.1,              // time scale while picking
    wideBeam: 0.22,           // +22% cone width per pick
    oilBurn: 0.8,             // × burn rate per pick
    steadyDamping: 1.35,      // × lens damping per pick
    steadyGust: 0.62,         // × gust force per pick
    foghornCharges: 2,
    foghornSec: 3,
    foghornSlow: 0.3,         // ships move at 30% speed while the horn sounds
    lifeboatCharges: 1,
  },

  rules: {
    maxSinkings: 5,
    tutorialSec: 26,          // normal spawning starts no later than this
  },

  storm: {
    start: 0.32,
    peakAt: 0.75,             // night progress where the storm peaks
    clearFrom: 0.94,          // the storm eases from here into dawn
  },

  rain: { min: 260, max: 950 },

  fx: {
    shake: 18,
    sinkFlash: 0.55,
    lightningWhiteout: 0.75,
    reducedFlashWhiteout: 0.25,
  },

  render: {
    maxDpr: 2,
    maxPixelWidth: 2560,
    maskScale: 0.25,          // the light mask is soft, so it renders at quarter size
  },
};
