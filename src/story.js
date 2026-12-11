// All story text and side-quest data (v0.5 "Voices").
// Plain data: game.js runs it. Tokens in lines: {v0}…{v5} are village names, resolved at runtime.
//
// Step types (see docs/STORY.md):
//   talk    speak to `npc` (lines, optional choice)
//   hand    bring `items` to `npc` ({ mats: {ironore: 6}, elix: {swift: 1} })
//   kill    defeat `n` enemies of `key`
//   hunt    defeat a named elite; `where` picks a spot when the step starts
//   dens    break `n` more dens        delve   clear `n` more dungeons
//   bounties finish `n` more bounties  shrines awaken `n` shrines in total
//   sigils  hold `n` sigils in total   explore chart `n` percent of the land
//   hunger  defeat Hollowmaw

export const ELDER = { name: 'Elder Maren', art: 'elder', id: 'maren', vid: 0 };

export const STORY = {
  intro: [
    'Ah. Another traveller with dust on their boots. Sit, sit.',
    'You feel it too, don’t you? The wilds are restless. Beasts that once kept to themselves now come to the walls at night.',
    'Five Wardens guarded this land since before Hearthmoor had a name. Something has turned them. They no longer guard. They hunt.',
    'Each Warden carries a sigil. Break the Warden, take the sigil, and its corner of the land will quiet.',
    'You won’t manage it alone. Buy a mount, hire a sword or two at the inn, befriend a beast. Kin bind tighter than chains.',
    'I’ve marked where the Wardens were last seen on your map. Come back when you hold all five sigils.',
  ],
  progress: (n) => [
    n === 0 ? 'No sigils yet? The Wardens are marked on your map. Start with whichever is nearest, and take friends.'
      : `${n} of five sigils. I can feel the land breathing easier already.`,
    n < 5 ? 'Kharros of the Skyspire is the oldest and the worst. They say only a goat’s hooves can climb to him. Save him for last.' : '',
    n > 0 && n < 5 ? 'And talk to people, traveller. Half the folk in these villages need a hand, and every one of them knows something I don’t.' : '',
  ].filter(Boolean),
  ending: [
    'All five. You actually did it.',
    'Listen. No howling at the walls tonight. Just wind.',
    'The Wardens weren’t evil. Something fed on them, and you’ve starved it. For now.',
    'The wilds are yours to roam, traveller. You and your kin. Hearthmoor will always have a fire for you.',
  ],
  // v0.5: the post-game hook, the reminder while it runs, and the last word
  hook: [
    'Sit a moment longer. There’s something I didn’t say, because I hoped I was wrong.',
    'When the last sigil came home, the ground under the well went cold. Not winter cold. Hungry cold.',
    'Whatever fed on the Wardens hasn’t starved. It’s gone deeper, and it’s waiting.',
    'Gideon Hart in {v4} hunted the Wardens’ trail for thirty years before his knees gave out. If anyone knows where it hides, he does.',
  ],
  hungerWait: [
    'Gideon in {v4} first. Then wherever he points you. Take everyone you trust.',
  ],
  after: ['The wilds are quiet. Go on, enjoy them. Come back and tell me what you find.'],
  after2: [
    'Do you hear that? Neither do I. First time in my life the ground has been truly quiet.',
    'Hearthmoor tells your story now, you know. They get the details wrong. I let them.',
  ],
};

// A Warden's echo speaks once it falls. Read again from the Journal.
export const ECHOES = {
  treant: { who: 'Echo of Thornback', lines: [
    'Light… through the canopy again. I had forgotten its colour.',
    'For an age I kept the roots from rotting. Then something drank from the roots, and I drank with it, and the forest called me hungry.',
    'Plant something where I fell, little warden. Something that will outlive us both.',
  ] },
  wyrm: { who: 'Echo of Ssareth', lines: [
    'The sand is still. Good. It was never meant to be a sea of teeth.',
    'I swam beneath the Sunscar to keep its springs open. One night the springs went black, and the black spoke, and I listened.',
    'It came from below. Always below. Remember that when the others fall.',
  ] },
  matriarch: { who: 'Echo of Ylva', lines: [
    'Ah. Warmth. I do not deserve it, but I will take it.',
    'My imps were children of the frost, nothing worse. When I turned, they turned. Be gentle with the ones you meet.',
    'Four of us sang to it. Four of us were answered. Find the one who did not sing.',
  ] },
  hydra: { who: 'Echo of Mirethrall', lines: [
    'Three heads. Three opinions. For the first time in a hundred years, they agree: thank you.',
    'The fen filters the poison out of the land. That is what I was for. Then the poison learned to filter me.',
    'It hides under the place no Warden guarded. We thought nothing lived there. We were very wrong.',
  ] },
  titan: { who: 'Echo of Kharros', lines: [
    'You climbed the Skyspire. On a goat. I would laugh, if I still had lungs.',
    'I was the first Warden and the last to fall to it. I held it in the stone for nine hundred years. My grip slipped. Only once.',
    'It is called Hollowmaw. It eats guardians. Now that we are gone, it will come looking for the next one. That is you.',
  ] },
  hunger: { who: 'Hollowmaw', lines: [
    'Five… voices… you took them from me.',
    'I was so… full.',
  ] },
};

// Named villagers. `vid` is the village index (0 is always Hearthmoor), `at` an offset in tiles from the village centre.
export const NPCS = [
  { id: 'tamsin', name: 'Tamsin Hale', role: 'Smith', vid: 0, at: [-0.6, 3.1],
    look: { skin: '#d9a878', tunic: '#6a4a3a', pants: '#3a3030', boots: '#2a1d14', hair: '#2a1a14', apron: '#3d2b22', weapon: null },
    idle: ['Hammer’s cold. Nobody’s bringing me ore since the wilds went bad.', 'If it has an edge, I can make it sharper. If it doesn’t, I can give it one.'] },
  { id: 'oswin', name: 'Brother Oswin', role: 'Archivist', vid: 0, at: [0.2, -1.5],
    look: { skin: '#e8c4a0', tunic: '#6a5a3a', trim: '#c9a35a', pants: '#6a5a3a', boots: '#3a2a20', hair: '#9a8a78', weapon: 'staff', orb: '#ffe8a0', robe: true, belt: '#c9a35a' },
    idle: ['Every Warden has a chapter in the Annals. Most of them end mid-sentence.', 'Ink is cheap. Memory is not. Write things down, traveller.'] },
  { id: 'wren', name: 'Wren Ashdown', role: 'Huntress', vid: 1, at: [0.2, -1.5],
    look: { skin: '#d9a878', tunic: '#6a7a3a', trim: '#c9a35a', pants: '#4a3a2a', boots: '#2e2219', hood: '#4a5a2a', weapon: 'bow', cape: '#3a4a22' },
    idle: ['Wolves don’t usually come this close. Something’s pushing them.', 'Quiet. Hear that? No birds. Never a good sign.'] },
  { id: 'hollis', name: 'Hollis Brann', role: 'Innkeeper', vid: 1, at: [-0.6, 3.1],
    look: { skin: '#f0c8a0', tunic: '#8a5a3a', pants: '#4a3a2c', boots: '#2e2219', hair: '#c8c0b0', apron: '#e9dcc0', weapon: null },
    idle: ['Rooms are clean, stew is hot, prices are fair. Two out of three, anyway.', 'Everybody owes Hollis something. Most of them pay.'] },
  { id: 'corwin', name: 'Corwin Vale', role: 'Alchemist', vid: 2, at: [0.2, -1.5],
    look: { skin: '#f0d0b0', tunic: '#3a6a5a', trim: '#c9a35a', pants: '#3a6a5a', boots: '#2a2a20', hair: '#5a3a22', weapon: 'staff', orb: '#c0ff8a', robe: true, belt: '#c9a35a' },
    idle: ['Don’t touch the green one. Or the other green one.', 'Alchemy is just cooking where the mistakes explode.'] },
  { id: 'sela', name: 'Sela Marsh', role: 'Fisher', vid: 2, at: [-0.6, 3.1],
    look: { skin: '#c99772', tunic: '#3a5a7a', pants: '#5a4a3a', boots: '#2a2a2a', hair: '#e8c060', band: '#c23b3b', weapon: null },
    idle: ['The fish know when the weather’s turning. So do I. My knee aches.', 'Best catch I ever had was a boot. Fit me perfectly.'] },
  { id: 'edda', name: 'Edda Thorne', role: 'Weaver', vid: 3, at: [0.2, -1.5],
    look: { skin: '#e4b58e', tunic: '#8a6a9a', pants: '#4b3d4c', boots: '#2e2219', hair: '#7a3a22', apron: '#e9dcc0', weapon: null },
    idle: ['Every thread in {v3} has passed through my hands at some point.', 'Mind the loom. It bites.'] },
  { id: 'ilse', name: 'Ilse Varrow', role: 'Cartographer', vid: 3, at: [-0.6, 3.1],
    look: { skin: '#a8754f', tunic: '#2f5a7a', trim: '#c9a35a', pants: '#3a3a44', boots: '#2a2020', hair: '#1f1a18', cape: '#c9a35a', weapon: null },
    idle: ['Every map is a lie. Mine are just smaller lies.', 'The coastline moved again. I swear it does it to spite me.'] },
  { id: 'gideon', name: 'Gideon Hart', role: 'Old Hunter', vid: 4, at: [0.2, -1.5],
    look: { skin: '#e0b090', tunic: '#5a5a60', trim: '#9a8a70', pants: '#3a3a40', boots: '#2a2020', hair: '#e8e2d6', cape: '#5a1d16', weapon: 'sword' },
    idle: ['Thirty years tracking Wardens. Never once saw one sleep.', 'My knees are done. My eyes aren’t. Tell me what you’ve seen out there.'] },
  { id: 'nell', name: 'Nell Briar', role: 'Beekeeper', vid: 4, at: [-0.6, 3.1],
    look: { skin: '#f0c8a0', tunic: '#e0b040', pants: '#5a4a3a', boots: '#3a2a20', hood: '#f2e8c0', apron: '#f2e8c0', weapon: null },
    idle: ['Bees are honest. They tell you exactly how they feel about you.', 'Hold still. No, the other kind of still.'] },
  { id: 'rook', name: 'Rook', role: 'Informant', vid: 5, at: [0.2, -1.5],
    look: { skin: '#c99772', tunic: '#2a2a30', trim: '#c9a35a', pants: '#22222a', boots: '#18161c', hood: '#3a3a40', mask: true, weapon: 'daggers' },
    idle: ['I don’t sell secrets. I rent them.', 'You didn’t see me. I didn’t see you. Lovely chat.'] },
  { id: 'aldric', name: 'Aldric Stone', role: 'Mason', vid: 5, at: [-0.6, 3.1],
    look: { skin: '#d8a47c', tunic: '#8a8a80', pants: '#4a4a44', boots: '#2e2a24', hair: '#3a2a20', apron: '#6a5a4a', weapon: 'axe' },
    idle: ['A wall is a promise made of rock.', 'This wall’s seen four generations. I’d like it to see a fifth.'] },
];

// Side quests. `req`: { story: minimum stage, quest: id that must be done first }.
export const SIDE = [
  { id: 'ore', name: 'Ore for the Forge', giver: 'tamsin', req: { story: 1 },
    offer: ['You look like someone who goes places with rocks in them.', 'Bring me six Iron Ore. Veins glint grey in the hills and peaks. Do that, and I’ll make it worth your while.'],
    steps: [
      { type: 'hand', npc: 'tamsin', items: { mats: { ironore: 6 } }, desc: 'Bring Tamsin Hale six Iron Ore in {v0}.',
        lines: ['Now that is good ore. Heavy. Honest.', 'So. I can do one of two things with my fee.'],
        choice: { text: 'What will it be?', options: [
          { key: 'blade', label: 'Forge me a blade', reply: ['Ha! Done. Come back to the anvil, it’s still hot.'] },
          { key: 'forge', label: 'Keep the forge hot for me', reply: ['Smart. From now on, reforging costs you a quarter less. Anywhere. I know people.'] },
        ] } },
    ],
    reward: { gold: 60, xp: 200 }, byChoice: { blade: { item: { slot: 'weapon', rar: 2, plus: 1 } }, forge: { flag: 'smith' } },
    done: { blade: ['How’s the edge? Don’t answer. I can see it’s holding.'], forge: ['Reforge anything you like. You’ve got credit at every anvil I’ve ever cursed at.'] } },

  { id: 'annals', name: 'The Warden Annals', giver: 'oswin', req: { story: 1 },
    offer: ['The Annals have a gap where the Wardens’ last century should be. I mean to fill it.', 'Wake three shrines for me. They remember more than people do. Then come back.'],
    steps: [
      { type: 'shrines', n: 3, desc: 'Awaken three shrines.' },
      { type: 'talk', npc: 'oswin', desc: 'Tell Brother Oswin in {v0} what the shrines showed you.',
        lines: ['Three shrines, all waking at once? Then they were waiting for someone.', 'The shrine-keepers wrote that the Wardens drank from the same well. Not water. Something older, beneath the land.', 'One more thing. Break two Wardens and listen to what they say as they go. The dead are terrible liars.'] },
      { type: 'sigils', n: 2, desc: 'Claim two sigils and hear their echoes.' },
      { type: 'talk', npc: 'oswin', desc: 'Bring the echoes back to Brother Oswin.',
        lines: ['They spoke? Tell me everything. Slowly.', '…Below. Always below. That is the line the old keepers never finished.', 'You’ve given the Annals their missing page. Take this in return: a keeper’s focus. It sharpens the mind.'] },
    ],
    reward: { gold: 150, xp: 320, tp: 1 },
    done: ['The Annals grow thicker every week. Half of the new pages are about you.'] },

  { id: 'pack', name: 'The Grey Pack', giver: 'wren', req: {},
    offer: ['A pack’s been raiding the herds. Eight wolves at least, maybe more.', 'Thin them out. Then we’ll go after the one leading them.'],
    steps: [
      { type: 'kill', key: 'wolf', n: 8, desc: 'Thin the pack: defeat eight wolves.' },
      { type: 'talk', npc: 'wren', desc: 'Report to Wren Ashdown in {v1}.', lines: ['Eight? Good. Now the leader will show himself.', 'Old Notch. Grey muzzle, torn ear, smarter than both of us. I’ve marked where he dens.'] },
      { type: 'hunt', key: 'wolf', name: 'Old Notch', lvl: 3, where: { vid: 1, min: 26, max: 42 }, desc: 'Hunt Old Notch. He’s marked on your map.' },
      { type: 'talk', npc: 'wren', desc: 'Tell Wren that Old Notch is down.', lines: ['He’s gone? Then the herds sleep tonight.', 'Take these. Treats for whatever beast follows you around. You clearly have the knack.'] },
    ],
    reward: { gold: 120, xp: 280, treats: 3 },
    done: ['The herds are calm. I almost miss the old devil.'] },

  { id: 'debt', name: 'A Debt in {v3}', giver: 'hollis', req: {},
    offer: ['Edda Thorne, the weaver in {v3}, borrowed a hundred gold off me last spring.', 'I don’t want her hurt. I want my money. Can you ask her for it?'],
    steps: [
      { type: 'talk', npc: 'edda', desc: 'Ask Edda Thorne in {v3} about Hollis’s money.',
        lines: ['Hollis sent you. Of course he did.', 'I can’t pay. Bandits on the south road take a toll from every cart I send. Red Garrick’s lot.', 'All I have left is my mother’s brooch.'],
        choice: { text: 'What do you do?', options: [
          { key: 'paid', label: 'Pay her debt yourself (100 gold)', cost: 100, reply: ['You’d do that? For a stranger?', 'I won’t forget it. Tell Hollis it’s settled.'] },
          { key: 'brooch', label: 'Take the brooch for Hollis', reply: ['…Fine. Here.', 'Tell him I hope it keeps him warm.'] },
        ] } },
      { type: 'talk', npc: 'hollis', desc: 'Return to Hollis Brann in {v1}.', lines: ['Back already? Let’s see.'],
        byChoice: { paid: ['You paid it yourself? Hah. Generous fool. Here’s your courier’s fee, and my respect.'], brooch: ['Her mother’s brooch. …I’ll keep it safe for her. Here’s your fee. Don’t look at me like that.'] } },
    ],
    reward: { xp: 220 }, byChoice: { paid: { gold: 40 }, brooch: { gold: 140 } },
    done: { paid: ['Edda sent a scarf. Says it’s for you, not me. Typical.'], brooch: ['I still have the brooch. One day I’ll give it back. One day.'] } },

  { id: 'toll', name: 'Red Garrick’s Toll', giver: 'edda', req: { quest: 'debt' },
    offer: ['Red Garrick still squats on the south road taking his toll.', 'If you broke him, every weaver and farmer in {v3} would sleep easier. Me most of all.'],
    steps: [
      { type: 'hunt', key: 'bandit', name: 'Red Garrick', lvl: 3, where: { vid: 3, min: 24, max: 40, den: 'camp' }, desc: 'Defeat Red Garrick. He’s marked on your map.' },
      { type: 'talk', npc: 'edda', desc: 'Tell Edda Thorne in {v3} that the road is clear.', lines: ['Garrick’s gone? Truly?'],
        byChoice: { paid: ['You paid my debt and now this. Here. My mother’s brooch. She’d want it to go to someone who earned it.'], brooch: ['Thank you. I mean it. Here, it’s what I can spare.'] } },
    ],
    reward: { xp: 340 }, byChoice: { paid: { item: { slot: 'charm', rar: 3, name: 'Thorne Brooch' } }, brooch: { gold: 160 } },
    choiceFrom: 'debt',
    done: ['The carts run every day now. I’ve taken on two apprentices.'] },

  { id: 'test', name: 'The Apprentice’s Test', giver: 'corwin', req: {},
    offer: ['I need an assistant. I’ve had eleven. They kept exploding.', 'Brew me one Swiftness Brew and one Frostward Tonic. Any market’s Alchemy tab will do. Prove your hands are steady.'],
    steps: [
      { type: 'hand', npc: 'corwin', items: { elix: { swift: 1, ward: 1 } }, desc: 'Bring Corwin Vale in {v2} a Swiftness Brew and a Frostward Tonic.',
        lines: ['Clear colour. Clean smell. No smoke. You pass.', 'Here’s a trick the guild doesn’t teach: steep the Sunleaf twice and one leaf does the work of two.'] },
    ],
    reward: { gold: 100, xp: 240, potions: 2, flag: 'alchemist' },
    done: ['One leaf, two steeps. Healing Draughts for half the herbs. You’re welcome.'] },

  { id: 'nets', name: 'Slime in the Nets', giver: 'sela', req: {},
    offer: ['Slimes. In my nets. Every morning.', 'Clear out ten of them and I’ll pay you in coin and herbs. Not fish. You don’t want my fish.'],
    steps: [
      { type: 'kill', key: 'slime', n: 10, desc: 'Defeat ten slimes.' },
      { type: 'talk', npc: 'sela', desc: 'Tell Sela Marsh in {v2} the nets are clear.', lines: ['Clean nets! I could cry. Here, as promised.'] },
    ],
    reward: { gold: 90, xp: 190, mats: { sunleaf: 3, bogroot: 2 } },
    done: ['Caught a fish this morning. An actual fish. Life is good.'] },

  { id: 'edges', name: 'Edges of the Map', giver: 'ilse', req: {},
    offer: ['My charts have more blank space than ink. Shameful.', 'Walk the land for me. Chart an eighth of it and come back, and I’ll share every shrine I’ve ever heard of.'],
    steps: [
      { type: 'explore', n: 12, desc: 'Explore an eighth of the land.' },
      { type: 'talk', npc: 'ilse', desc: 'Bring your notes to Ilse Varrow in {v3}.', lines: ['Look at that coastline. I was wrong about all of it. Wonderful.', 'As promised. Every shrine in the old surveys, marked on your map.'] },
    ],
    reward: { gold: 150, xp: 300, flag: 'cartographer' },
    done: ['Your notes are pinned above my desk. Don’t tell anyone.'] },

  { id: 'hollows', name: 'Honey from the Hollows', giver: 'nell', req: {},
    offer: ['My bees swarmed into the hole under a broken den. Two dens, actually. They’re adventurous.', 'Go down, clear out whatever lives there, and I’ll fill your pack with honey-draughts.'],
    steps: [
      { type: 'delve', n: 2, desc: 'Clear two dungeons beneath broken dens.' },
      { type: 'talk', npc: 'nell', desc: 'Tell Nell Briar in {v4} the hollows are safe.', lines: ['They’ll come home now. Bees always come home.', 'Honey-draughts, as promised. And something shiny one of them brought back.'] },
    ],
    reward: { gold: 200, xp: 380, potions: 4, item: { rar: 2 } },
    done: ['The new honey tastes faintly of cave. People love it.'] },

  { id: 'marked', name: 'Names on the Board', giver: 'rook', req: {},
    offer: ['The bounty boards are a gold mine if you know how to read them.', 'Finish three bounties, from any board. Show me you’re reliable and I’ll make sure you get paid properly.'],
    steps: [
      { type: 'bounties', n: 3, desc: 'Complete three bounties from any board.' },
      { type: 'talk', npc: 'rook', desc: 'Find Rook in {v5}.', lines: ['Three for three. Reliable.', 'From now on, the boards pay you a quarter more. Don’t ask how.'] },
    ],
    reward: { gold: 120, xp: 280, flag: 'rook' },
    done: ['I put in a good word. I put in several. Some of them were even true.'] },

  { id: 'wall', name: 'Stone for the Wall', giver: 'aldric', req: {},
    offer: ['The wall’s holding, but only just. The dens keep sending things at it.', 'Break three dens anywhere, then bring me four Iron Ore for the new pins.'],
    steps: [
      { type: 'dens', n: 3, desc: 'Break three more dens.' },
      { type: 'hand', npc: 'aldric', items: { mats: { ironore: 4 } }, desc: 'Bring Aldric Stone in {v5} four Iron Ore.',
        lines: ['Good ore, quiet nights. That’s a fair trade.', 'Take this. My father wore it on the wall. It’s seen worse than you.'] },
    ],
    reward: { gold: 220, xp: 320, item: { slot: 'armor', rar: 2 } },
    done: ['Fifth generation of this wall. Thanks to you.'] },

  { id: 'hunger', name: 'The Hunger Beneath', giver: 'maren', main: true, req: { story: 2 },
    steps: [
      { type: 'talk', npc: 'gideon', desc: 'Find Gideon Hart in {v4}.',
        lines: ['Maren sent you. I wondered when she would.', 'Every Warden I tracked was pulled toward one place. A barren stretch none of them would stand on. I always thought it was holy.', 'It’s not holy. It’s a mouth. I’ve marked it on your map. Bring your whole party.'] },
      { type: 'hunger', desc: 'Defeat Hollowmaw. Its lair is marked on your map.' },
      { type: 'talk', npc: 'maren', desc: 'Return to Elder Maren in {v0}.',
        lines: ['It’s done, then. I felt it from here, like a held breath let out.', 'Five Wardens and the thing that ate them. Hearthmoor will be singing about you long after I’m gone.', 'Rest now, Sigilward. That’s what they’re calling you. I think it suits.'] },
    ],
    reward: { gold: 600, xp: 1200, tp: 1, item: { rar: 3 } },
    done: [] },
];

// ---------- v0.6 Kinship: allies have their own stories ----------
// Ally quests use the same engine. Their giver id is 'ally:<key>', and they unlock at loyalty 2.
// Talk to an ally by standing beside them and pressing E when a ! or ? floats over their head.
export const ALLY_TALK = {
  bran: {
    idle: ['Keep your guard up. I’ll keep mine.', 'Long road. Good company makes it shorter.', 'I swore an oath once. I’m still deciding whether it was to you.'],
    loyal: ['Wherever you’re going, I’m already there.', 'You’ve never once asked me to do something I couldn’t stand behind. That’s rarer than you think.'],
  },
  isla: {
    idle: ['Wind’s from the east. Mind your footing.', 'I can hit a thrush at two hundred paces. You walk louder than one.', 'Quiet is fine. Quiet is good.'],
    loyal: ['I don’t stay with anyone this long. Don’t make it weird.', 'If you ever need to vanish, I know every deer track from here to the coast.'],
  },
  mira: {
    idle: ['Drink something. You look pale.', 'Every scar tells me what you were too proud to dodge.', 'The light is kinder than people think. So are you, sometimes.'],
    loyal: ['When this is over, come sit in my chapel. You don’t have to pray. Just sit.', 'I’ve buried a lot of people who should have had someone like you beside them.'],
  },
  thorne: {
    idle: ['Don’t look at me like that. The purse was already loose.', 'Every crowd is a pocket waiting to be picked.', 'I’m not hiding. I’m being unnoticed. Different skill.'],
    loyal: ['You know, I haven’t stolen from you once. Personal record.', 'If anyone comes for you, they’ll find me first. And they won’t find me at all.'],
  },
};

SIDE.push(
  { id: 'oath', name: 'The Oath Unbroken', giver: 'ally:bran', req: { story: 1, loyalty: ['bran', 2] },
    offer: ['Can I tell you something? My order fell to the Sunken Tomb, years ago. One of ours rose with the dead.', 'Sir Caddoc. He was my captain. He still wears our colours. I can’t lay him to rest alone.'],
    steps: [
      { type: 'delve', n: 1, desc: 'Clear any dungeon with Bran, so he knows you can face the dark together.' },
      { type: 'talk', npc: 'ally:bran', desc: 'Talk to Bran.', lines: ['You didn’t flinch down there. Neither will I.', 'Caddoc walks near the nearest tomb. I’ve marked it. Let’s end it.'] },
      { type: 'hunt', key: 'skeleton', name: 'Sir Caddoc, the Hollow Knight', lvl: 3, where: { vid: 0, min: 30, max: 70, den: 'tomb' }, desc: 'Defeat Sir Caddoc. He’s marked on your map.' },
      { type: 'talk', npc: 'ally:bran', desc: 'Talk to Bran.', lines: ['He’s at peace. I felt it go out of him like a held breath.', 'His plate was the finest the order ever made. He’d want it worn by someone still standing. Help me into it.'] },
    ],
    reward: { xp: 300, loyalty: { bran: 160 }, allyItem: { ally: 'bran', slot: 'armor', rar: 3, name: 'Oathkeeper’s Plate' } },
    done: ['The oath is kept. The new one is yours.'] },

  { id: 'longshot', name: 'The Long Shot', giver: 'ally:isla', req: { loyalty: ['isla', 2] },
    offer: ['There’s an archer who sells bandits his arrows. Corvin Blackfeather. He taught me, once. Then he taught them.', 'Thin out his customers first. Then I want to look him in the eye.'],
    steps: [
      { type: 'kill', key: 'archer', n: 10, desc: 'Defeat ten bandit archers.' },
      { type: 'talk', npc: 'ally:isla', desc: 'Talk to Isla.', lines: ['He’ll have noticed. Good. He gets careless when he’s angry.', 'He keeps a perch near the nearest bandit camp. Marked.'] },
      { type: 'hunt', key: 'archer', name: 'Corvin Blackfeather', lvl: 3, where: { vid: 1, min: 26, max: 70, den: 'camp' }, desc: 'Defeat Corvin Blackfeather. He’s marked on your map.' },
      { type: 'talk', npc: 'ally:isla', desc: 'Talk to Isla.', lines: ['He said he was proud of me. Right at the end. I almost believed him.', 'His bow. Better draw than mine ever had. I’ll carry it, and do better with it than he did.'] },
    ],
    reward: { xp: 300, loyalty: { isla: 160 }, allyItem: { ally: 'isla', slot: 'weapon', rar: 3, name: 'Blackfeather Longbow' } },
    done: ['Every arrow I loose now is one he can’t sell.'] },

  { id: 'lantern', name: 'Light for the Lost', giver: 'ally:mira', req: { loyalty: ['mira', 2] },
    offer: ['The restless dead aren’t evil, you know. They’re lost. Bones walk because nobody lit them home.', 'Help me give rest to some of them. And wake the shrines. The dead follow their light.'],
    steps: [
      { type: 'kill', key: 'skeleton', n: 12, desc: 'Lay twelve restless skeletons to rest (they walk at night).' },
      { type: 'shrines', n: 5, desc: 'Have five shrines awake.' },
      { type: 'talk', npc: 'ally:mira', desc: 'Talk to Mira.', lines: ['Can you feel it? The nights are a little quieter.', 'My order gave me these vestments when I took my vows. I think I’ve finally earned them.'] },
    ],
    reward: { xp: 280, potions: 3, loyalty: { mira: 160 }, allyItem: { ally: 'mira', slot: 'armor', rar: 3, name: 'Dawnlight Vestments' } },
    done: ['Light them home. That’s all any of us want.'] },

  { id: 'shadows', name: 'A Debt of Shadows', giver: 'ally:thorne', req: { loyalty: ['thorne', 2] },
    offer: ['So. My old guild wants me back. Or wants me dead. Hard to tell with them.', 'Rook in {v5} brokers for them. Talk to him for me? I’d go myself, but they’d stab me before hello.'],
    steps: [
      { type: 'talk', npc: 'rook', desc: 'Ask Rook in {v5} about Thorne’s old guild.',
        lines: ['Thorne. Of course it’s Thorne.', 'The guild sent the Ninth Knife after him. Or the guild takes three hundred gold and forgets his face.'],
        choice: { text: 'What do you tell Rook?', options: [
          { key: 'pay', label: 'Pay the guild (300 gold)', cost: 300, skip: 1, reply: ['Gold talks. The guild listens. He’s free.'] },
          { key: 'fight', label: 'Send the Ninth Knife my way', reply: ['Brave. Stupid, but brave. The Knife waits near the inn road. I’ll mark it.'] },
        ] } },
      { type: 'hunt', key: 'bandit', name: 'The Ninth Knife', lvl: 4, where: { vid: 5, min: 22, max: 40 }, desc: 'Defeat the Ninth Knife. Marked on your map.' },
      { type: 'talk', npc: 'ally:thorne', desc: 'Tell Thorne what you did.', lines: ['Well?'],
        byChoice: { pay: ['You paid them? With your own gold? …Nobody’s ever bought me anything I didn’t steal first.'], fight: ['The Ninth Knife. You beat the Ninth Knife. For me. I need to sit down.', 'Take these. My guild daggers. No — I’ll keep them, and use them for you. Better.'] } },
    ],
    reward: { xp: 320, loyalty: { thorne: 160 } }, byChoice: { pay: { loyalty: { thorne: 220 } }, fight: { allyItem: { ally: 'thorne', slot: 'weapon', rar: 3, name: 'Ninth Knife' } } },
    done: { pay: ['Still can’t believe you paid. I’ve started paying for things too. It’s awful.'], fight: ['Some nights I think about the Knife. Then I remember who had my back.'] } },
);

// Travel banter. Lines play as speech bubbles when the party is calm. Speakers: ally keys or 'pet'.
export const BANTER = [
  { who: ['bran', 'isla'], lines: [['isla', 'Do you ever take that helmet off?'], ['bran', 'Once. Something bit me.'], ['isla', 'Fair.']] },
  { who: ['bran', 'mira'], lines: [['mira', 'Your shoulder. You’re favouring it.'], ['bran', 'It’s fine.'], ['mira', 'It’s not. Tonight. Bring tea.']] },
  { who: ['bran', 'thorne'], lines: [['thorne', 'Nice shield. Heavy?'], ['bran', 'If you touch it, you’ll find out.'], ['thorne', 'Message received.']] },
  { who: ['isla', 'mira'], lines: [['mira', 'You never eat breakfast.'], ['isla', 'Breakfast is for people who sleep.'], ['mira', 'That explains so much.']] },
  { who: ['isla', 'thorne'], lines: [['thorne', 'Bet you can’t hit that crow.'], ['isla', 'I don’t shoot crows. They remember faces.'], ['thorne', '…Do they?'], ['isla', 'Yours, especially.']] },
  { who: ['mira', 'thorne'], lines: [['mira', 'Thorne, where did that ring come from?'], ['thorne', 'A very generous stranger.'], ['mira', 'Give it back.'], ['thorne', 'He’s… very far away now.']] },
  { who: ['bran', 'pet'], lines: [['bran', 'Good beast. Stays in formation better than my old squad.']] },
  { who: ['isla', 'pet'], lines: [['isla', 'If that animal scares off one more rabbit, we’re eating it instead.'], ['isla', '…I’m joking. Mostly.']] },
  { who: ['mira', 'pet'], lines: [['mira', 'Come here, you. Who’s a brave one? Who’s been bitten again?']] },
  { who: ['thorne', 'pet'], lines: [['thorne', 'This one’s got the right idea. Eat, nap, bite whoever.']] },
  { who: ['bran'], lines: [['bran', 'Clear skies. Good ground. I could walk like this all day.']] },
  { who: ['isla'], lines: [['isla', 'Tracks. Three days old. Whatever made them is long gone. Or it’s very patient.']] },
  { who: ['mira'], lines: [['mira', 'Look at that light on the hills. Somebody should paint this.']] },
  { who: ['thorne'], lines: [['thorne', 'If anyone asks, we were never in that last village.']] },
];

export const RUMOURS = [
  'Tamsin at the Hearthmoor forge pays well for ore.',
  'They say Old Notch has outrun every hunter in {v1}.',
  'Corwin in {v2} is looking for an assistant. Again.',
  'Ilse in {v3} will trade secrets for a good map.',
  'Old Gideon in {v4} knows more about the Wardens than he lets on.',
  'If you want work, ask for Rook in {v5}. Quietly.',
];
