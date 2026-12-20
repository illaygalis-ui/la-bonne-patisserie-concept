// Every guest lives here. The game runs one day per guest, in this order.
// To add a guest, append an object with the same shape (see README.md).
//
// Dialogue lines: a plain string is spoken by the guest; { narrator: true, text } is narration.
// Tags used by needs/likes/dislikes are defined in data/hotel.js (TAGS).
// Keepsake effects understood by the game: 'beam', 'fireplace', 'script' (or null for none).

export const GUESTS = [
  {
    id: 'keeper',
    name: 'Orrin Gale',
    short: 'Orrin',
    title: 'The Last Lighthouse Keeper',
    art: {
      kind: 'humanoid', build: 'stout', height: 1,
      coat: '#2d4c6e', trousers: '#2a2d3b', skin: '#eab995', hair: '#eeebe4',
      beard: true, hat: 'cap', hatColor: '#24364f', buttons: '#d9b25c', prop: 'lantern',
    },
    letter: {
      heading: 'A letter that smells faintly of lamp oil',
      body: [
        'Dear Hotel at the Edge,',
        'I have kept the Farrow Point light for fifty-one years. This spring they fitted a clockwork lamp that needs no keeper, and so I find myself on holiday for the first time in my life.',
        'I should like one night where I can see the sea from my pillow, and a good lamp, please. I have never once slept in the dark, and I am too old to start.',
      ],
      signoff: 'Orrin Gale, Keeper of the Farrow Point Light (retired)',
    },
    hostNotes: [
      'Wants to see the sea: the Seaward Corner, or any room with a window seat.',
      'Needs a lamp. He has never slept in the dark.',
      'A proper bed for old bones.',
    ],
    needs: [
      { tag: 'seaview', pts: 20, label: 'A view of the sea' },
      { tag: 'bright',  pts: 20, label: 'A lamp to sleep by' },
      { tag: 'rest',    pts: 12, label: 'A proper bed' },
    ],
    likes: [
      { tag: 'cosy',  pts: 4, label: 'A cosy rug' },
      { tag: 'fresh', pts: 4, label: 'Something green' },
    ],
    dislikes: [],
    placement: {},
    arrival: [
      { narrator: true, text: 'An old man in a salt-stiff coat climbs the cliff path, a small brass lantern swinging from his hand, though it is broad daylight.' },
      'Evening comes early out here, doesn\'t it? No. Forgive me, it\'s morning. I\'ve lost the habit of days.',
      'Fifty-one years I lit the Farrow Point lamp. Every night, storm or calm. Then they put in a clockwork thing, and the clockwork doesn\'t need a keeper.',
      'So. I\'d like to see the water, if you\'ve a window for it. And a lamp, please. A proper one. I\'ve never slept in the dark.',
    ],
    settle: {
      great: 'Oh, look at that. The whole sea, and a light to watch it by. You\'ve done this before.',
      good: 'This will do me very well. Very well indeed.',
      ok: 'It\'s a kind room. I\'ll keep my own lantern lit, if you don\'t mind.',
    },
    dinner: {
      intro: 'Something warm, if you\'re offering. I\'ve been cold since spring.',
      dishes: [
        { id: 'chowder',  name: 'Harbour Chowder',     desc: 'Smoked haddock, potato and cream, with a heel of brown bread.', art: { vessel: 'bowl', food: 'soup', colors: ['#f1dfb8', '#e9b96a', '#7aa35d'] } },
        { id: 'mackerel', name: 'Grilled Mackerel',    desc: 'Fresh off the morning boats, with lemon and samphire.',        art: { vessel: 'plate', food: 'fish', colors: ['#8fa3b0', '#d9b35c', '#6f9a4a'] } },
        { id: 'tart',     name: 'Wild Mushroom Tart',  desc: 'Forest mushrooms and thyme in a buttery crust.',               art: { vessel: 'plate', food: 'tart', colors: ['#d9a35a', '#8a5a3a', '#7aa35d'] } },
      ],
      favourite: 'chowder',
      dislike: 'mackerel',
      reactions: {
        chowder: 'Oh. Oh, that\'s the chowder my Ada made on the point, the winter of the great storm. Salt and pepper and patience. Thank you.',
        mackerel: 'Mackerel. Ha! Fifty-one years of mackerel, friend. I\'ll eat it. I always have.',
        tart: 'Mushrooms from a forest. I don\'t think I\'ve stood in a forest since I was a boy. It\'s very good.',
      },
    },
    story: [
      'On the night the lamp went automatic, I climbed the hundred and twelve steps anyway. Habit. I polished the brass. I trimmed a wick that wasn\'t there any more.',
      'Then I sat in the dark and watched the beam go round without me. It was steady. Steadier than I ever was, if I\'m honest.',
      'But here\'s the thing nobody tells you. A lighthouse isn\'t for the ships that see it. It\'s for the one that doesn\'t. The one in the fog. You keep it lit for someone you\'ll never meet.',
      'I think that\'s what this place is, too. A light at the edge, for whoever\'s still out there.',
      { narrator: true, text: 'The sun slips into the sea. Orrin does not look away until the very last of it is gone.' },
    ],
    farewell: [
      'I slept with the window open and the lamp on, and I dreamed of nothing at all. First time in fifty years.',
      'I want you to have this. It\'s the old lens from the Farrow light. They had no use for it. Put it up high. Somebody out there will be glad of it.',
    ],
    keepsake: {
      id: 'old-lens', name: 'The Old Lens', art: 'lens', effect: 'beam',
      desc: 'A brass-ringed lighthouse lens, still faintly warm from half a century of nights.',
      effectText: 'From tonight, a lighthouse beam sweeps the sea from the hotel tower.',
    },
  },

  {
    id: 'dragon',
    name: 'Cindrel',
    short: 'Cindrel',
    title: 'The Last Dragon',
    art: {
      kind: 'dragon', body: '#b5523b', bodyDark: '#7a3226', belly: '#ecb86e', wing: '#8f3e33', horn: '#efe0bb', eye: '#ffd36b',
    },
    aura: ['heat'],
    leavesMark: 'ember',
    letter: {
      heading: 'A letter with scorched edges',
      body: [
        'TO THE KEEPER OF THE HOTEL AT THE EDGE.',
        'I am the last of the fire-singers. I require a room of STONE. Nothing soft. Nothing that burns. I sneeze in my sleep and I would hate to be rude.',
        'I apologise in advance for the warmth. Rooms beside mine may become uncomfortable, and I will fret about anything flammable next door.',
      ],
      signoff: 'C.  (Dragon)',
    },
    hostNotes: [
      'Needs stone walls: the room must be fireproof.',
      'Nothing flammable inside: no bed, rug, books or plants.',
      'Likes a little glint (a lamp) and a glimpse of the sky-roads over the sea.',
      'Frets about flammable furniture in the rooms next door. An end room gives the tail room to stretch.',
      'Dragon stones stay warm for a long, long time.',
    ],
    needs: [
      { tag: 'fireproof', pts: 30, label: 'Stone walls, nothing to burn' },
      { tag: 'bright',    pts: 10, label: 'A little glint of light' },
      { tag: 'seaview',   pts: 10, label: 'A glimpse of the sky-roads' },
    ],
    likes: [],
    dislikes: [
      { tag: 'flammable', pts: -6, perItem: true, label: 'Something in here could catch' },
    ],
    placement: { endRoom: 5, flammableNeighbour: -3 },
    arrival: [
      { narrator: true, text: 'The windows rattle. A shadow slides over the cliff, circles twice, and lands very carefully on the path, as though trying not to wake anyone.' },
      'Please do not be alarmed. I have folded myself as small as I go.',
      'I flew here along the old sky-roads. They are empty now. No one to race. No one to argue with about the best warm winds.',
      'I need stone around me, host. Stone does not mind me. And nothing soft, nothing that burns. I sneeze in my sleep.',
      'Also... if there is a light, I would like it. We were always fond of things that glitter.',
    ],
    settle: {
      great: 'Stone. Light. The sky beyond. I could weep, but it would steam up your window.',
      good: 'A fine cave. A very fine cave. Thank you, host.',
      ok: 'I shall sleep very still and try not to set anything alight.',
    },
    dinner: {
      intro: 'I am told I am difficult to cook for. I am told this mostly by people I have accidentally cooked.',
      dishes: [
        { id: 'peppers', name: 'Ember-Roasted Peppers', desc: 'Blistered chillies and sweet peppers, charred over open coals.', art: { vessel: 'plate', food: 'peppers', colors: ['#d8432f', '#f0a33a', '#5f8f3e'] } },
        { id: 'sorbet',  name: 'Frost-Melon Sorbet',    desc: 'Three cold scoops of melon and mint in a chilled glass.',        art: { vessel: 'glass', food: 'sorbet', colors: ['#bfe3c9', '#f3c7a0', '#e9f2ea'] } },
        { id: 'roast',   name: 'Slow Roast and Roots',  desc: 'Lamb roasted all afternoon with carrots and parsnips.',         art: { vessel: 'plate', food: 'roast', colors: ['#8a4a32', '#e08a3a', '#d8c08a'] } },
      ],
      favourite: 'peppers',
      dislike: 'sorbet',
      reactions: {
        peppers: 'Ahh. They bite back. Either you have cooked for dragons before, or you have a dragon\'s heart.',
        sorbet: 'It is... cold. It is very cold. I am being polite with my entire face.',
        roast: 'A respectable roast. My grandmother would have cooked it a little longer. With her breath.',
      },
    },
    story: [
      'When I was small, the sky was so full of us you could not see the stars. Some nights we were the stars: sparks over the mountains.',
      'We quarrelled, we raced, we sang. Fire-song carries a hundred miles. You could hear an aunt complaining from three valleys away.',
      'One by one they went quiet. Not in battle; that is only in stories. They grew old, and slept, and stayed asleep in the warm stone.',
      'Last winter I sang from the highest peak and waited all night. Nothing sang back. Only the echo, which is a very poor conversationalist.',
      'But tonight the sea is on fire with the sunset. That is almost like company.',
      { narrator: true, text: 'Cindrel hums, very low. The terrace boards grow warm, and a gull on the railing decides to stay.' },
    ],
    farewell: [
      'Your stones are still warm, I am afraid. They will be for a long while. Stone remembers.',
      'Take this. An ember from my own heart-fire. It will never go out, and from it every hearth in your hotel can be lit.',
    ],
    keepsake: {
      id: 'ember-hearth', name: 'Ember Hearth', art: 'ember', effect: 'fireplace',
      desc: 'A coal from a dragon\'s heart-fire. It never cools, and it hums when you hold it.',
      effectText: 'Every room can now have a fireplace. The room Cindrel slept in stays ember-warm.',
    },
  },

  {
    id: 'speaker',
    name: 'Ysolde Wren',
    short: 'Ysolde',
    title: 'The Last Speaker of Vellish',
    art: {
      kind: 'humanoid', build: 'slim', height: 1.04,
      coat: '#566f4d', trousers: '#3a3a36', skin: '#c99272', hair: '#dcd6d0',
      hairStyle: 'bun', scarf: '#d9a441', cloak: true, prop: 'book', glyphs: true,
    },
    letter: {
      heading: 'A letter in two scripts, one of them yours',
      body: [
        'To whoever reads this,',
        'I write in your language because no one alive can read mine. I am the last speaker of Vellish.',
        'I need quiet, please. Very little noise, and no rooms beside me with fires, music, or warm ticking walls. The far end of a hall suits me best. Books, if you have them. Words keep me company.',
      ],
      signoff: 'Ysolde Wren',
    },
    hostNotes: [
      'Needs a quiet room (books, a rug or stone walls all soften sound) with books in it.',
      'Wants to be far from others: an end room.',
      'Loses happiness beside noise: the piano room, fireplaces next door, or ember-warm stones.',
      'A bed, and perhaps a small fire of her own.',
    ],
    needs: [
      { tag: 'books', pts: 18, label: 'Books for company' },
      { tag: 'quiet', pts: 16, label: 'A quiet room' },
      { tag: 'rest',  pts: 10, label: 'A bed' },
    ],
    likes: [
      { tag: 'warm', pts: 6, label: 'A fire of her own' },
      { tag: 'cosy', pts: 4, label: 'Cosy touches' },
    ],
    dislikes: [],
    placement: { endRoom: 10, noiseOwn: -14, noiseNeighbour: -10, heatOwn: -15, heatNeighbour: -10 },
    arrival: [
      { narrator: true, text: 'A woman in a moss-green cloak arrives on foot, reading as she walks. She says something soft and musical, then smiles and begins again.' },
      'Forgive me. I greet everyone in Vellish first. It is the only chance the language gets to be spoken.',
      'Once there were nine thousand of us. Now it lives in one mouth, and the mouth is getting old.',
      'I would like the quietest room you have, at the far end, with books. I sleep badly near noise: fires crackling, music below, warm walls ticking.',
    ],
    settle: {
      great: 'Listen. Nothing at all. In Vellish we call that "a room that is holding its breath for you".',
      good: 'This is gentle. Thank you. I think I will sleep.',
      ok: 'I can hear the hotel thinking through the walls. It is all right. I have slept in louder places.',
    },
    dinner: {
      intro: 'In Vellish there are fourteen words for the sound of soup. I will not tell you all of them.',
      dishes: [
        { id: 'dumplings', name: 'Plum Dumplings in Rose Broth', desc: 'Soft dumplings with sour plum, in a clear broth scented with rose.', art: { vessel: 'bowl', food: 'dumplings', colors: ['#f3d9d2', '#f4ede2', '#9c4a6a'] } },
        { id: 'pie',       name: 'Crackling Crust Pie',          desc: 'Pork and apple under a crust so crisp it shatters.',                art: { vessel: 'plate', food: 'pie', colors: ['#d79a4a', '#a8642e', '#f2d39a'] } },
        { id: 'bread',     name: 'Barley and Thyme Loaf',        desc: 'Warm from the oven, with salted butter and honey.',                 art: { vessel: 'board', food: 'bread', colors: ['#c98a45', '#8a5a34', '#f1e3c0'] } },
      ],
      favourite: 'dumplings',
      dislike: 'pie',
      reactions: {
        dumplings: 'Plum and rose. In Vellish we call this "sun-in-a-bowl". I have not said that word aloud in eleven years.',
        pie: 'It is delicious, I think. It is also very loud. Every bite is a small avalanche.',
        bread: 'Barley bread. Honest bread. Thank you.',
      },
    },
    story: [
      'My grandmother taught me that every word is a little lamp. When you say it, someone somewhere is a little less alone.',
      'Vellish has a word, "aumerel". It means the feeling of being remembered by a place after you have left it. You have no word for it. That is all right. Now you have ours.',
      'When I am gone the words will not vanish. They will simply stop being said, like a song nobody hums any more.',
      'So every night I write them down in the old script, curling like a shoreline.',
      'Will you keep some of them for me? Not in a book. Somewhere people will see them, and wonder.',
      { narrator: true, text: 'Ysolde traces a letter in the air. For a moment the last light catches it, and it almost seems to stay.' },
    ],
    farewell: [
      'I slept, and in my sleep I spoke Vellish, and for once I think something answered. The sea, perhaps.',
      'Here. The whole alphabet, as my grandmother wrote it. Put it on your signs. Let people wonder what they say.',
    ],
    keepsake: {
      id: 'lost-alphabet', name: 'The Lost Alphabet', art: 'alphabet', effect: 'script',
      desc: 'Thirty-one letters on a strip of old linen, curling like the coastline.',
      effectText: 'The hotel\'s signs are now written in Vellish.',
    },
  },
];
