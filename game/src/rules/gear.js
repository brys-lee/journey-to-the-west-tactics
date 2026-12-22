// Everything the heroes can wear, and where it goes.
import { describe, sort } from './skills.js';

// A hero's places for gear. Two take rings and three take charms.
export const SLOTS = {
  weapon: { name: 'Weapon', takes: 'weapon', fixed: true }, // each hero keeps their own
  shoulders: { name: 'Shoulders', takes: 'shoulders' },
  helmet: { name: 'Helmet', takes: 'helmet' },
  amulet: { name: 'Amulet', takes: 'amulet' },
  offhand: { name: 'Second weapon', takes: 'offhand' },
  ring1: { name: 'Ring', takes: 'ring' },
  body: { name: 'Body armour', takes: 'body' },
  ring2: { name: 'Ring', takes: 'ring' },
  gloves: { name: 'Gloves', takes: 'gloves' },
  belt: { name: 'Belt', takes: 'belt' },
  leggings: { name: 'Leggings', takes: 'leggings' },
  boots: { name: 'Boots', takes: 'boots' },
  life: { name: 'Life flask', takes: 'life' },
  charm1: { name: 'Charm', takes: 'charm' },
  charm2: { name: 'Charm', takes: 'charm' },
  charm3: { name: 'Charm', takes: 'charm' },
  spirit: { name: 'Spirit flask', takes: 'spirit' },
};

// The chance that a found item is of each kind, out of 100. The kind is rolled first, then an item within it.
export const RARITY = {
  common: { name: 'Common', odds: 45 },
  uncommon: { name: 'Uncommon', odds: 28 },
  rare: { name: 'Rare', odds: 16 },
  epic: { name: 'Epic', odds: 8 },
  heavenly: { name: 'Heavenly', odds: 3 },
};

// The slot, how rare it is, its name, and what it does for anyone. Then a class, and what it does as well when that
// class wears it. Then a line about it. What gear can do is written the same way as in skills.js.
function item(slot, rarity, name, does, role, bonus, desc) {
  return { slot, rarity, name, role, desc, does: describe(does), bonus: bonus && describe(bonus), base: sort(does), extra: sort(bonus ?? {}) };
}
const FIGHTER = 'Fighter';
const HEALER = 'Healer';
const TANK = 'Tank';
const MAGE = 'Mage';
const SUPPORT = 'Support';

// Carried from the start, or guarded by a demon camp.
const GIVEN = {
  golden_staff: item('weapon', 'heavenly', 'As-You-Will Golden Staff', { str: 6 }, null, null, 'The pillar that once measured the sea.'),
  nine_ring_staff: item('weapon', 'heavenly', 'Nine-Ring Staff', { mag: 4 }, null, null, 'A gift from Guanyin. Its rings warn off evil.'),
  nine_tooth_rake: item('weapon', 'heavenly', 'Nine-Tooth Rake', { str: 5 }, null, null, 'Forged in Heaven, now mostly smells of supper.'),
  dragon_pearl: item('weapon', 'heavenly', 'Dragon Pearl', { mag: 5 }, null, null, "The Dragon Prince's own power, held under the tongue."),
  crescent_spade: item('weapon', 'heavenly', 'Crescent Spade', { str: 4 }, null, null, 'A long staff with a moon-shaped blade.'),

  golden_fillet: item('helmet', 'rare', 'Golden Fillet', { spi: 2 }, FIGHTER, { spi: 1 }, 'It tightens when Tripitaka prays. It does focus the mind.'),
  rosary: item('amulet', 'rare', 'Sandalwood Rosary', { spi: 2 }, HEALER, { spi: 1 }, 'Worn smooth by a thousand li of prayer.'),
  belly_sash: item('belt', 'rare', 'Iron Belly Sash', { hp: 8 }, TANK, { hp: 6 }, 'Holds everything in.'),
  jade_bridle: item('charm', 'rare', 'Jade Bridle', { hp: 4 }, MAGE, { spd: 1 }, 'Light as river mist.'),
  skull_necklace: item('amulet', 'rare', 'Skull Necklace', { def: 2 }, SUPPORT, { def: 1 }, 'Nine reminders of who Sandy used to be.'),

  wolf_fang: item('charm', 'rare', 'Wolf-Fang Charm', { str: 2 }, FIGHTER, { crit: 0.05 }, 'Taken from the gate guards.'),
  snakeskin_boots: item('boots', 'rare', 'Snakeskin Boots', { spd: 1 }, SUPPORT, { spd: 1, quicksand: { range: 1 } }, 'The owner will not be needing these.'),
  elixir_gourd: item('life', 'rare', "Taoist's Elixir Gourd", { regen: 3 }, HEALER, { heal: { heal: 6 } }, 'Still half full.'),
  scholars_fan: item('offhand', 'rare', "Scholar's Fan", { mag: 2 }, MAGE, { spi: 2, water: { power: 3 } }, 'One wave of it clears a room, or an argument.'),
};

const FOUND = {
  tiger_dagger: item('offhand', 'uncommon', 'Tiger-Bone Dagger', { str: 2 }, FIGHTER, { crit: 0.05 }, 'For when the staff is too much of an answer.'),
  prayer_bell: item('offhand', 'uncommon', 'Prayer Bell', { mag: 2 }, HEALER, { heal: { heal: 4 } }, 'One clear note, and the noise stops.'),
  iron_buckler: item('offhand', 'common', 'Iron Buckler', { def: 2 }, TANK, { hp: 10 }, 'Also a plate, if it comes to that.'),
  river_shield: item('offhand', 'rare', 'River-Turtle Shield', { def: 3 }, SUPPORT, { ward: { shield: 10 } }, 'The turtle gave it up willingly, after some talk.'),
  thunder_drum: item('offhand', 'epic', 'Thunder Drum', { str: 2 }, TANK, { boast: { radius: 1 }, tempo: 0.3 }, 'Borrowed from the Lord of Thunder, who may want it back.'),
  banana_fan: item('offhand', 'heavenly', 'Banana-Leaf Fan', { mag: 3 }, MAGE, { mag: 2, dragonfire: { radius: 1 } }, 'Princess Iron Fan has two. Had two.'),
  twin_staff: item('offhand', 'heavenly', "The Staff's Little Brother", { str: 3 }, FIGHTER, { str: 2, sweep: { cooldown: -1 } }, 'It lives behind the other ear.'),

  bronze_cap: item('helmet', 'common', 'Bronze Cap', { def: 1 }, TANK, { def: 2 }, 'Dented on the outside, which is the right side.'),
  scholar_hat: item('helmet', 'uncommon', 'Examination Hat', { mag: 1 }, MAGE, { mag: 2 }, 'Its last owner failed four times.'),
  boatman_hat: item('helmet', 'common', "Boatman's Hat", { hp: 6 }, SUPPORT, { spi: 2 }, 'Broad enough for two in the rain.'),
  wolf_hood: item('helmet', 'rare', 'Wolf-Pelt Hood', { str: 2 }, FIGHTER, { crit: 0.08 }, 'Other wolves look away.'),
  vairocana_hat: item('helmet', 'epic', 'Five-Buddha Crown', { spi: 2 }, HEALER, { mantra: { heal: 6 }, heal: { heal: 4 } }, 'Five small faces, all of them patient.'),
  phoenix_crown: item('helmet', 'heavenly', 'Phoenix-Plume Crown', { str: 2, mag: 2, laststand: 1 }, FIGHTER, { spd: 1 }, 'The bird never really burned out.'),

  jade_amulet: item('amulet', 'uncommon', 'Jade Amulet', { hp: 8 }, TANK, { hp: 8 }, 'Warm to the touch.'),
  tooth_string: item('amulet', 'common', 'String of Teeth', { str: 1 }, FIGHTER, { str: 2 }, 'None of them match.'),
  moon_locket: item('amulet', 'epic', "Chang'e's Locket", { mag: 2 }, HEALER, { regen: 4 }, 'Cold, and always a little bright.'),
  river_pearl: item('amulet', 'rare', 'String of River Pearls', { mag: 2 }, MAGE, { water: { range: 1 } }, 'Every one was a small argument with an oyster.'),
  dragon_torc: item('amulet', 'heavenly', 'Dragon King Torc', { hp: 10, lifesteal: 0.12 }, SUPPORT, { spade: { power: 5 } }, 'It was a gift, says the Monkey King.'),

  straw_cape: item('shoulders', 'common', 'Straw Rain Cape', { hp: 6 }, SUPPORT, { hp: 8 }, 'Keeps off rain, and some arrows.'),
  iron_pauldrons: item('shoulders', 'common', 'Iron Shoulder Guards', { def: 1 }, TANK, { def: 2 }, 'Heavy, honest work.'),
  prayer_shawl: item('shoulders', 'uncommon', 'Prayer Shawl', { spi: 1 }, HEALER, { mag: 2 }, 'Folded the same way for forty years.'),
  crane_mantle: item('shoulders', 'rare', 'Crane-Feather Mantle', { spi: 2 }, MAGE, { spd: 1, height: 0.15 }, 'A gift from an old immortal, or a theft from one.'),
  spiked_pauldrons: item('shoulders', 'epic', 'Hedgehog Spirit Pauldrons', { def: 2 }, TANK, { thorns: 5 }, 'Hugs are discouraged.'),
  lion_pauldrons: item('shoulders', 'heavenly', 'Lion-Head Pauldrons', { str: 2, def: 2 }, FIGHTER, { counter: 0.4 }, 'They growl before you hear anything.'),

  padded_coat: item('body', 'common', 'Padded Coat', { hp: 10 }, SUPPORT, { def: 2 }, 'Three winters old.'),
  patch_robe: item('body', 'uncommon', 'Hundred-Patch Robe', { spi: 2 }, HEALER, { hp: 10 }, 'Every patch is from a different kindness.'),
  scale_vest: item('body', 'uncommon', 'Scale Vest', { def: 2 }, MAGE, { spi: 2 }, 'Fish or snake, no one will say.'),
  tiger_kilt: item('body', 'epic', 'Tiger-Skin Vest', { hp: 6, str: 1 }, FIGHTER, { str: 2, somersault: { power: 4 } }, 'Still smells of tiger.'),
  trigram_robe: item('body', 'rare', 'Eight Trigrams Robe', { mag: 2, spi: 1 }, MAGE, { mag: 2 }, 'The pattern moves when you look away.'),
  brocade_cassock: item('body', 'heavenly', 'Brocade Cassock', { spi: 3, hp: 10 }, HEALER, { heal: { range: 1, heal: 6 }, aura: 2 }, 'Not the stolen one. The other one.'),
  marshal_plate: item('body', 'heavenly', "Marshal Tianpeng's Plate", { hp: 12, def: 3 }, TANK, { screen: 14, charge: { power: 6 } }, 'He let it out a little. Then a little more.'),

  cloth_wraps: item('gloves', 'common', 'Boxing Wraps', { str: 1 }, FIGHTER, { staff: { power: 2 } }, 'Still tied for a smaller fist.'),
  silk_gloves: item('gloves', 'uncommon', 'Silk Gloves', { mag: 1 }, HEALER, { sutra: { power: 3 } }, 'For handling scrolls, and other fragile people.'),
  iron_gauntlets: item('gloves', 'uncommon', 'Iron Gauntlets', { def: 1 }, TANK, { rake: { power: 3 } }, 'Hard to eat with.'),
  fisher_gloves: item('gloves', 'common', "Fisherman's Gloves", { hp: 6 }, SUPPORT, { spade: { power: 3 } }, 'They never quite dry.'),
  tiger_claws: item('gloves', 'rare', 'Tiger-Claw Gauntlets', { str: 2 }, FIGHTER, { critpower: 0.25 }, "The claws are the tiger's. The grudge is too."),
  palm_wraps: item('gloves', 'epic', "Buddha's-Palm Wraps", { mag: 2, spi: 1 }, HEALER, { sutra: { power: 3, range: 1 } }, 'The Monkey King will not touch them. He has met that palm.'),
  thunder_gauntlets: item('gloves', 'heavenly', 'Gauntlets of the Thunder Lord', { mag: 2, str: 2 }, MAGE, { splash: 0.35 }, 'Each blow has an echo.'),

  rope_belt: item('belt', 'common', 'Rope Belt', { hp: 6 }, HEALER, { spi: 2 }, 'It is only rope, but it is good rope.'),
  bandit_belt: item('belt', 'uncommon', "Bandit's Belt", { str: 1 }, FIGHTER, { hp: 10 }, 'Several purses are still attached.'),
  scroll_belt: item('belt', 'uncommon', 'Scroll Belt', { mag: 1 }, MAGE, { hp: 10 }, 'Six loops, five scrolls.'),
  gourd_belt: item('belt', 'epic', 'Belt of Little Gourds', { hp: 6 }, TANK, { regen: 5 }, 'One of them is always full.'),
  ferry_girdle: item('belt', 'rare', "Ferryman's Girdle", { def: 2 }, SUPPORT, { ward: { shield: 6 } }, 'Knotted by someone who has fallen in before.'),
  jade_belt: item('belt', 'heavenly', 'Belt of the Jade Court', { hp: 10, spi: 2 }, SUPPORT, { aura: 3 }, 'Lesser officials bow without knowing why.'),

  copper_ring: item('ring', 'common', 'Copper Ring', { hp: 6 }, TANK, { spi: 2 }, 'It turns the finger green.'),
  bone_ring: item('ring', 'uncommon', 'Bone Ring', { str: 1 }, FIGHTER, { def: 2 }, 'Carved with a very small wolf.'),
  prayer_ring: item('ring', 'uncommon', 'Prayer Ring', { spi: 1 }, HEALER, { heal: { heal: 3 } }, 'One turn, one prayer.'),
  ink_ring: item('ring', 'common', 'Inkstone Ring', { mag: 1 }, MAGE, { mag: 1 }, 'Leaves a mark on everything you sign.'),
  coin_ring: item('ring', 'rare', 'Temple Coin Ring', { crit: 0.05 }, SUPPORT, { crit: 0.08 }, 'It always lands the right way up.'),
  blood_ring: item('ring', 'epic', 'Blood-Jade Ring', { str: 1 }, FIGHTER, { lifesteal: 0.12 }, 'It is a little too warm.'),
  hunter_ring: item('ring', 'rare', "Hunter's Ring", { mag: 1 }, MAGE, { opener: 0.2 }, 'The first arrow is the one that counts.'),
  mercy_ring: item('ring', 'rare', 'Ring of Quiet Mercy', { hp: 6 }, HEALER, { binding: { range: 1, cooldown: -1 } }, 'It hums when someone is about to be unkind.'),
  diamond_snare: item('ring', 'heavenly', 'Diamond Snare', { crit: 0.05, execute: 0.2 }, SUPPORT, { skullstorm: { power: 6 }, spd: 1 }, "Laozi's own. It once knocked out the Monkey King."),

  hemp_trousers: item('leggings', 'common', 'Hemp Trousers', { hp: 6 }, FIGHTER, { spi: 2 }, 'Pockets, at last.'),
  bronze_greaves: item('leggings', 'uncommon', 'Bronze Greaves', { def: 1 }, TANK, { hp: 10 }, 'Good up to the knee.'),
  pilgrim_skirt: item('leggings', 'common', "Pilgrim's Skirt", { spi: 1 }, HEALER, { def: 2 }, 'The hem has seen eleven kingdoms.'),
  rider_leggings: item('leggings', 'rare', "Rider's Leggings", { def: 2 }, MAGE, { spd: 1 }, 'The Horse has opinions about these.'),
  river_leggings: item('leggings', 'epic', 'River-Silk Leggings', { spi: 2 }, SUPPORT, { quicksand: { power: 4 }, slip: 1 }, 'Water steps aside for them.'),
  general_greaves: item('leggings', 'heavenly', "Heavenly General's Greaves", { hp: 10, def: 2 }, FIGHTER, { flanks: 0.2 }, 'Ten thousand soldiers were sent to get them back.'),

  straw_sandals: item('boots', 'uncommon', 'Straw Sandals', { hp: 6 }, HEALER, { spd: 1 }, 'The road west starts here.'),
  iron_boots: item('boots', 'common', 'Iron-Soled Boots', { def: 1 }, TANK, { str: 2 }, 'You will be heard coming.'),
  court_shoes: item('boots', 'common', 'Court Shoes', { spi: 1 }, MAGE, { mag: 2 }, 'Made for marble, not for this.'),
  cloud_boots: item('boots', 'epic', 'Cloud-Silk Boots', { move: 1 }, FIGHTER, { somersault: { cooldown: -1 } }, 'Each step lands a little further than it should.'),
  road_boots: item('boots', 'rare', "Pilgrim's Road Boots", { spd: 1 }, HEALER, { heal: { range: 1 } }, 'Resoled in nine kingdoms.'),
  wind_fire_wheels: item('boots', 'heavenly', 'Wind and Fire Wheels', { move: 1, slip: 1 }, TANK, { spd: 2 }, "Nezha's. Please bring them back."),

  clay_flask: item('life', 'common', 'Clay Flask', { regen: 2 }, TANK, { hp: 12 }, 'Rice wine, medicinally.'),
  peach_wine: item('life', 'uncommon', 'Flask of Peach Wine', { regen: 2, hp: 4 }, SUPPORT, { ward: { shield: 8 } }, 'From the garden he was meant to be guarding.'),
  tortoise_wine: item('life', 'rare', 'Tortoise Wine', { regen: 3 }, TANK, { def: 2 }, 'Aged at the speed of a tortoise.'),
  dragonwell_flask: item('life', 'epic', 'Dragon-Well Flask', { regen: 4 }, MAGE, { spd: 1, hp: 6 }, 'Drawn from a well with someone living in it.'),
  ginseng_flask: item('life', 'heavenly', 'Ginseng Fruit Tonic', { regen: 5, hp: 8 }, HEALER, { heal: { heal: 8 }, aura: 2 }, 'The fruit looks like a baby. It is not a baby.'),
  dew_vase: item('spirit', 'rare', "Guanyin's Dew Vase", { mag: 1, spi: 2 }, HEALER, { heal: { heal: 4, range: 1 } }, 'One drop will do.'),
  morning_dew: item('spirit', 'uncommon', 'Flask of Morning Dew', { mag: 1, spi: 1 }, TANK, { hp: 10 }, 'Gathered before breakfast, by somebody else.'),
  tea_flask: item('spirit', 'common', 'Flask of Bitter Tea', { spi: 2 }, SUPPORT, { spd: 1 }, 'No one has ever slept after it.'),
  star_flask: item('spirit', 'heavenly', 'Flask of Falling Stars', { mag: 3 }, MAGE, { mag: 1, dragonfire: { cooldown: -1 } }, 'Do not hold it up to your ear.'),
  thunder_flask: item('spirit', 'epic', 'Bottled Thunder', { str: 2 }, FIGHTER, { critpower: 0.25 }, 'Shake well. Stand back.'),

  paper_talisman: item('charm', 'common', 'Paper Talisman', { spi: 1 }, HEALER, { hp: 6 }, 'Stick to forehead. The other forehead.'),
  cinnabar_brush: item('charm', 'uncommon', 'Cinnabar Brush', { mag: 1 }, MAGE, { crit: 0.05 }, 'Writes charms that dry instantly.'),
  boar_tusk: item('charm', 'common', 'Boar Tusk', { hp: 5 }, TANK, { str: 2 }, 'He would rather not say whose.'),
  river_stone: item('charm', 'common', 'River Stone', { def: 1 }, SUPPORT, { hp: 8 }, 'Round as a promise.'),
  monkey_hair: item('charm', 'uncommon', 'Lucky Hair', { crit: 0.03 }, FIGHTER, { clone: { cooldown: -1 } }, 'One of eighty-four thousand.'),
  bronze_mirror: item('charm', 'rare', 'Demon-Showing Mirror', { spi: 2 }, SUPPORT, { execute: 0.2 }, 'Demons do not care for what they see in it.'),
  storm_seal: item('charm', 'rare', 'Storm Seal', { mag: 1 }, MAGE, { dragonfire: { cooldown: -1 } }, 'The clouds signed it.'),
  pig_bell: item('charm', 'epic', 'Supper Bell', { hp: 5 }, TANK, { killheal: 12 }, 'He can hear it across two provinces.'),
  heart_sutra: item('charm', 'heavenly', 'The Heart Sutra', { spi: 2, mag: 2 }, HEALER, { heal: { cooldown: -1 } }, 'Short enough to know, long enough to need.'),
};

export const ITEMS = { ...GIVEN, ...FOUND };

// What chests, pouches and beaten camps can hold.
export const FINDABLE = Object.keys(FOUND);

// What each hero sets out with.
export const STARTING_ITEMS = {
  monkey_king: ['golden_staff', 'golden_fillet'],
  tripitaka: ['nine_ring_staff', 'rosary'],
  pigsy: ['nine_tooth_rake', 'belly_sash'],
  white_dragon_horse: ['dragon_pearl', 'jade_bridle'],
  sandy: ['crescent_spade', 'skull_necklace'],
};

// The parts of an item that work for this hero: what it does for anyone, then its class bonus if the class is theirs.
export const partsFor = (u, id) => (ITEMS[id].role === u.role ? [ITEMS[id].base, ITEMS[id].extra] : [ITEMS[id].base]);
