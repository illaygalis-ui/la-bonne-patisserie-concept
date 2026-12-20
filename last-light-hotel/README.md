# Last Light Hotel

A small, cozy management game. You run a hotel on a cliff at the edge of the world.
Every guest is the last of something. Build and furnish rooms to suit them, cook them
dinner, listen to their story at sunset, and keep the keepsake they leave behind.

There is no fail state. A full playthrough (3 guests, 3 days) takes about 10–15 minutes.

## How to run

The game is plain HTML, CSS and JavaScript (ES modules), with no build step and no dependencies.
Browsers won't load ES modules from `file://`, so serve the folder with any static server:

```sh
cd last-light-hotel
python3 -m http.server 8000
# then open http://localhost:8000
```

(`npx serve` or any other static server works too.) If you open `index.html` directly, the page
shows these instructions instead of a blank screen.

Progress saves to `localStorage` at every step, so a refresh carries on where you left off.
**Menu → New game** starts over.

Works with mouse, touch and keyboard (Space/Enter advance dialogue) on desktop, and on phones in landscape.

## How to play

Each day has four phases:

1. **Morning**: read the guest's letter, then build rooms and furnish them. Furniture gives a room
   tags (*sea view, bright, quiet, warm, fireproof, books…*). Removing furniture refunds its cost
   in full, so experiment freely.
2. **Arrival**: the guest tells you what they need. Pick a room; each room shows how happy they'd be.
3. **Dinner**: choose one of three dishes. Every guest has a favourite and a dish they dislike.
4. **Sunset**: they tell their story. Overnight you see their happiness. The next morning they
   check out and leave a keepsake that changes the hotel for good.

Placement matters: neighbouring rooms can be noisy (fireplaces crackle, warm stones tick, the lobby
piano plays under Room II) or too warm (a dragon's stones stay hot long after it leaves).

## Code layout

```
index.html            page shell, fonts, file:// warning
css/style.css         all UI styling (panels, dialogue, meters, responsive rules)
js/main.js            game flow: one async function per phase, saves at each step
js/state.js           game state, room tags, happiness model, keepsake effects (no DOM)
js/save.js            localStorage save/load
js/data/guests.js     ALL guest content: needs, dialogue, dishes, story, keepsake
js/data/hotel.js      world layout, furniture, room slots, tag labels
js/render/renderer.js render loop: sky layer → tinted world layer → light pass → grade
js/render/sky.js      phase palettes, sky, sun/moon, stars, clouds, sea, gulls
js/render/hotel.js    cliff, hotel shell, lobby, terrace, signs, lighthouse beam
js/render/furniture.js room interiors and furniture art (also the panel icons)
js/render/characters.js guests (data-driven humanoid + dragon), sleeping pose
js/render/props.js    keepsakes and dishes
js/render/script.js   "Vellish", the invented alphabet used after the Lost Alphabet
js/render/camera.js   eased camera that frames a world rectangle around UI panels
js/ui/*.js            DOM helpers, dialogue (typewriter), panels and cards
```

All art is drawn in code with canvas shapes and gradients. There are no image files.

## Adding a new guest

Append an object to `GUESTS` in `js/data/guests.js`. The number of days is the number of
guests, so a fourth entry automatically adds a fourth day. No game logic changes are needed.

```js
{
  id: 'cartographer',                       // unique id
  name: 'Wren Abernathy', short: 'Wren',
  title: 'The Last Cartographer',
  art: {                                     // drawn by js/render/characters.js
    kind: 'humanoid',                        // or 'dragon'
    build: 'slim', height: 1,
    coat: '#7a5a3a', trousers: '#2e2a36', skin: '#e0b08a', hair: '#3a2a24',
    hat: null, hairStyle: 'bun', scarf: '#3f6e78', cloak: false,
    prop: 'book',                            // 'lantern' | 'book' | null
    glyphs: false,                           // floating letters around the book
  },
  letter: { heading: '…', body: ['…', '…'], signoff: '…' },
  hostNotes: ['Plain-language hints shown under the letter.'],

  // Scoring. Tags come from furniture and room slots (see TAGS in data/hotel.js).
  needs:    [{ tag: 'books', pts: 18, label: 'Maps and books' }],   // shown as "would love" if missing
  likes:    [{ tag: 'seaview', pts: 6, label: 'A view of the coast' }],
  dislikes: [{ tag: 'flammable', pts: -6, perItem: true, label: 'Too much to catch fire' }],
  placement: {                              // all optional
    endRoom: 8,                             // bonus for Room I or the last room
    noiseOwn: -12, noiseNeighbour: -10,     // the piano room / crackling or ticking neighbours
    heatOwn: -15, heatNeighbour: -10,       // ember-warm rooms
    flammableNeighbour: -3,                 // per flammable item next door (max -12)
  },
  aura: [],                                 // ['heat'] makes their room hot while they stay
  leavesMark: null,                         // 'ember' leaves their room permanently ember-warm

  arrival: [{ narrator: true, text: '…' }, 'Plain strings are spoken by the guest.'],
  settle: { great: '…', good: '…', ok: '…' },   // said on entering the room, by fit
  dinner: {
    intro: '…',
    dishes: [                                 // exactly three
      { id: 'stew', name: 'Fisherman\'s Stew', desc: '…',
        art: { vessel: 'bowl', food: 'soup', colors: ['#e0b070', '#c0603a', '#6f9a4a'] } },
      // vessel: bowl | plate | glass | board
      // food: soup | fish | tart | peppers | sorbet | roast | dumplings | pie | bread
    ],
    favourite: 'stew', dislike: '…',
    reactions: { stew: '…' /* one line per dish id */ },
  },
  story: ['Sunset story, one panel per line.', { narrator: true, text: '…' }],
  farewell: ['Said at checkout, the next morning.'],
  keepsake: {
    id: 'compass', name: 'The True Compass', art: 'parcel', // 'lens' | 'ember' | 'alphabet' | 'parcel'
    effect: null,           // 'beam' | 'fireplace' | 'script' | null
    desc: '…', effectText: 'What changed in the hotel.',
  },
}
```

Every keepsake you collect is drawn on the lobby's keepsake shelf. To give a new keepsake its own
art or a brand-new effect, add a case to `drawKeepsake` in `js/render/props.js`, and read the effect
flag (`state.effects.<name>`) in the renderer.

Furniture, room slots and tags live in `js/data/hotel.js` and are just as easy to extend: add an
item to `FURNITURE` with its tags, and an art function with the same id in `js/render/furniture.js`.
