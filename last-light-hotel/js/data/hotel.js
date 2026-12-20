// Hotel layout, furniture and room tags. Game logic reads these; renderers draw them.

export const START_SHELLS = 10;
export const BUILD_COST = 4;

// World geometry (logical units; the camera scales them to the screen).
export const WORLD = {
  horizon: 470,
  ground: 600,
  room: { x0: 800, y: 316, w: 175, h: 139 },
  lobby: { x: 800, y: 465, w: 700, h: 135 },
  terrace: { x: 596, y: 600, w: 192 },
  spots: {
    door: { x: 1575, y: 600 },
    lobby: { x: 1190, y: 600 },
    terraceSeat: { x: 748, y: 600 },
  },
};

export const TAGS = {
  seaview:   { label: 'Sea view',    color: '#3f8f97' },
  bright:    { label: 'Bright',      color: '#d99a2b' },
  quiet:     { label: 'Quiet',       color: '#6f83a8' },
  warm:      { label: 'Warm',        color: '#de7448' },
  fireproof: { label: 'Fireproof',   color: '#857b72' },
  books:     { label: 'Books',       color: '#9a6a4a' },
  rest:      { label: 'Bed',         color: '#c47d82' },
  cosy:      { label: 'Cosy',        color: '#c9875f' },
  fresh:     { label: 'Fresh air',   color: '#62935a' },
  flammable: { label: 'Flammable',   color: '#b8794a' },
  muffled:   { label: 'Thick walls', color: '#7c746c' },
  noisy:     { label: 'Noisy',       color: '#93729f' },
  hot:       { label: 'Ember-warm',  color: '#d9673f' },
};

// `emits` affects neighbouring rooms. `unlock` names an effect a keepsake must grant first.
export const FURNITURE = [
  { id: 'bed',        name: 'Feather bed',    cost: 2, tags: ['rest', 'flammable'],          desc: 'A deep bed under a patchwork quilt.' },
  { id: 'lamp',       name: 'Brass lamp',     cost: 1, tags: ['bright'],                     desc: 'A pendant lamp that glows like a harbour light.' },
  { id: 'bookshelf',  name: 'Bookshelf',      cost: 2, tags: ['books', 'quiet', 'flammable'], desc: 'Old books soak up sound and keep good company.' },
  { id: 'stone',      name: 'Stone walls',    cost: 3, tags: ['fireproof', 'muffled'],       desc: 'Thick cliff stone. Nothing burns and little noise gets through.', finish: true },
  { id: 'rug',        name: 'Woven rug',      cost: 1, tags: ['cosy', 'quiet', 'flammable'], desc: 'Softens footsteps and warms bare feet.' },
  { id: 'plants',     name: 'Hanging plants', cost: 1, tags: ['fresh', 'flammable'],         desc: 'Trailing ivy and sea-thrift in a basket.' },
  { id: 'windowseat', name: 'Window seat',    cost: 2, tags: ['seaview'],                    desc: 'A bay window with a cushioned seat above the sea.' },
  { id: 'fireplace',  name: 'Fireplace',      cost: 2, tags: ['warm', 'cosy'],               desc: 'A small hearth lit from the Ember. It crackles through the walls.', emits: 'crackle', unlock: 'fireplace' },
];

export const SLOTS = [
  { numeral: 'I',   name: 'The Seaward Corner', tags: ['seaview'], note: 'A round window looks straight out over the waves.', startBuilt: true, startItems: ['bed'] },
  { numeral: 'II',  name: 'Above the Piano',    tags: ['noisy'],   note: 'Someone plays the lobby piano every evening, right below.', noiseWhy: 'the piano below' },
  { numeral: 'III', name: 'The Middle Room',    tags: [],          note: 'Snug between two neighbours.' },
  { numeral: 'IV',  name: 'The Cliffside End',  tags: [],          note: 'The far end of the hall, where only the wind visits.' },
];

export const furnitureById = (id) => FURNITURE.find((f) => f.id === id);
