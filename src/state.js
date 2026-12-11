// Single shared game state object. Modules read and mutate it.
export const G = {
  world: null,
  ents: [],        // actors: player, allies, pets, mounts, enemies, beasts, dens, villagers
  projs: [],       // projectiles
  parts: [],       // particles / ground fx
  floats: [],      // floating combat text
  loot: [],        // pickups on the ground
  player: null,
  mountEnt: null,  // the player's active mount when not being ridden
  cam: { x: 0, y: 0, z: 2, zt: 2 },
  t: 0, clock: 0.32, day: 1,
  mode: 'title',   // title | play | dead
  panel: null,     // open panel name or null
  cmd: 'follow', holdAt: null,
  shake: 0, hitstop: 0,
  W: 0, H: 0, dpr: 1,
  mouse: { sx: 0, sy: 0, wx: 0, wy: 0, active: 0 },
  party: null, quests: null,
  cleared: new Set(), opened: new Set(), shrines: new Set(), villages: new Set(), seenDens: new Set(),
  fog: null, respawn: null, start: null, seed: 1,
  spawnT: 0, saveT: 0, discT: 0,
  shopStock: {},
  prompt: null,
};
