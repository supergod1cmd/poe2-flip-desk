/* ---------- catalogue ---------- */
const CATS = [
  ['Life', 'Flesh', 12.5, 0.06, 4],
  ['Mana', 'Neural', 12.0, 0.24, 3.75],
  ['Defences', 'Carapace', 12.5, 0.15, 5],
  ['Physical', "Uul-Netol's", 6.7, 0.2, 4],
  ['Fire', "Xoph's", 10.0, 1, 3],
  ['Cold', "Tul's", 7.1, 0.43, 3.5],
  ['Lightning', "Esh's", 7.8, 0.5, 4],
  ['Chaos', "Chayula's", 3.1, 1, 3],
  ['Attack', 'Reaver', 5.5, 12, 52],
  ['Caster', 'Sibilant', 4.0, 6.65, 95],
  ['Speed', 'Skittering', 3.2, 1.15, 3],
  ['Attribute', 'Adaptive', 10.6, 0.17, 5],
  ['Necrotic', 'Necrotic', 5.0, 0.3, 11.7]
];
/* Belton's tally of 601 refined-catalyst reforges (YouTube, https://www.youtube.com/watch?v=FxvM0ee_Jm8) */
const BELTON = {
  Necrotic: 26,
  Adaptive: 60,
  Skittering: 13,
  Sibilant: 27,
  Reaver: 41,
  "Chayula's": 26,
  "Esh's": 37,
  "Tul's": 48,
  "Xoph's": 47,
  "Uul-Netol's": 41,
  Carapace: 74,
  Neural: 80,
  Flesh: 81
};
const BELTON_SRC =
  'Weights: Belton’s tally of 601 refined-catalyst reforges (his YouTube video). It confirms refined catalysts reforge into refined ones, with odds close to the regular catalysts.';
const EMO = [
  'Diluted Liquid Ire',
  'Diluted Liquid Guilt',
  'Diluted Liquid Greed',
  'Liquid Paranoia',
  'Liquid Envy',
  'Liquid Disgust',
  'Liquid Despair',
  'Concentrated Liquid Fear',
  'Concentrated Liquid Suffering',
  'Concentrated Liquid Isolation'
];
const ESS = [
  ['Body', 'the Body', [50, 100, 300, 1000]],
  ['Mind', 'the Mind', [50, 100, 300, 1000]],
  ['Enhancement', 'Enhancement', [50, 100, 300, 1000]],
  ['Abrasion', 'Abrasion', [70, 140, 410, 1000]],
  ['Flames', 'Flames', [60, 120, 370, 1000]],
  ['Ice', 'Ice', [60, 120, 370, 1000]],
  ['Electricity', 'Electricity', [60, 120, 370, 1000]],
  ['Ruin', 'Ruin', [90, 180, 500, 1000]],
  ['Battle', 'Battle', [80, 160, 450, 1000]],
  ['Sorcery', 'Sorcery', [80, 160, 450, 1000]],
  ['Haste', 'Haste', [100, 200, 500, 1000]],
  ['Infinite', 'the Infinite', [100, 200, 330, 1000]],
  ['Seeking', 'Seeking', [100, 200, 500, 1000]],
  ['Insulation', 'Insulation', [60, 120, 370, 1000]],
  ['Thawing', 'Thawing', [60, 120, 370, 1000]],
  ['Grounding', 'Grounding', [60, 120, 370, 1000]],
  ['Alacrity', 'Alacrity', [100, 200, 500, 1000]],
  ['Opulence', 'Opulence', [100, 200, 500, 1000]],
  ['Command', 'Command', [90, 180, 500, 1000]]
];
const ESSW = {
  Body: 37,
  Mind: 39,
  Enhancement: 52,
  Abrasion: 18,
  Flames: 22,
  Ice: 23,
  Electricity: 25,
  Ruin: 5,
  Battle: 18,
  Sorcery: 21,
  Haste: 16,
  Infinite: 35,
  Seeking: 13,
  Insulation: 30,
  Thawing: 23,
  Grounding: 39,
  Alacrity: 17,
  Opulence: 14,
  Command: 16
};
const ODDS = {
  cat: {
    src: 'Odds: Belton\u2019s 601 reforge results (his video spreadsheet). He reforged Refined catalysts, so for regular catalysts these odds are borrowed, not verified. Log your own results under Advanced to check them.',
    warn: 'Odds not verified for regular catalysts \u2014 borrowed from Belton\u2019s 601 Refined-catalyst reforges.'
  },
  rcat: { src: 'Odds: Belton\u2019s 601 Refined-catalyst reforge results (his video spreadsheet).' },
  sc: {
    src: 'Odds unknown. Equal odds are only a placeholder: soul core results are known to be weighted, but no current, complete data exists (the public experiments are from January 2025, before the 0.5.5 soul core rework, and only report a few results). Log your own results under Advanced to learn the real odds.',
    warn: 'Odds unknown \u2014 equal odds are a placeholder; results are known to be weighted.'
  },
  pess: {
    src: 'Odds: your own log of 463 Perfect Essence reforges. Results are clearly not equal, but this is too few to be precise (about \u00b12\u20133 points each) or to tell whether the essence you put in changes the odds. Keep logging under Advanced.',
    warn: 'Odds incomplete \u2014 from your 463 logged reforges, about \u00b12\u20133 points each.'
  }
};
const ETIER = [
  ['L', 'Lesser '],
  ['N', ''],
  ['G', 'Greater '],
  ['P', 'Perfect ']
];
const essName = (e, t) => t[1] + 'Essence of ' + e[1];
const WOMB = ['Lavish', 'Ornate', 'Banded', 'Signet', 'Revelatory'];
const SOUL = [
  ['Vizoma', ''],
  ['Tacati', 500],
  ['Opiloti', 500],
  ['Jiquani', 850],
  ['Zalatl', 850],
  ['Citaqualotl', 850],
  ['Puhuarte', 850],
  ['Tzamoto', 850],
  ['Xopec', 850],
  ['Azcapa', 1000],
  ['Topotante', 500],
  ['Quipolatl', 850],
  ['Ticaba', 850],
  ['Atmohua', 1000],
  ['Cholotl', 1000],
  ['Zantipi', 1000]
];
const KEYS =
  'ex,chaos,divine,mirror,trans,aug,regal,alch,chance,annul,vaal,fract,artif,jew1,jew2,jew3,glass,gcp,scrap,whet,etch,wis,hine'
    .split(',')
    .concat(
      CATS.map(c => 'c' + c[0]),
      CATS.map(c => 'r' + c[0]),
      EMO.map((e, i) => 'e' + (i + 1)),
      ESS.flatMap(e => ETIER.map(t => 'es' + e[0] + t[0])),
      WOMB.map(w => 'w' + w),
      SOUL.map(x => 'sc' + x[0])
    );
const CAT = [];
const add = (name, icon, badge, group) => CAT.push({ name, icon: 's:' + icon, badge: badge || '', group });
[
  ['Orb of Transmutation', 'trans'],
  ['Orb of Augmentation', 'aug'],
  ['Regal Orb', 'regal'],
  ['Exalted Orb', 'ex'],
  ['Chaos Orb', 'chaos']
].forEach(([n, k]) => {
  const base = n.replace(/^Orb/, 'Orb');
  add(n, k, '', k === 'ex' || k === 'chaos' ? 'Base currency' : 'Orbs');
  add('Greater ' + n, k, 'G', 'Orbs');
  add('Perfect ' + n, k, 'P', 'Orbs');
});
add('Divine Orb', 'divine', '', 'Base currency');
add('Mirror of Kalandra', 'mirror', '', 'Orbs');
[
  ['Orb of Alchemy', 'alch'],
  ['Orb of Chance', 'chance'],
  ['Orb of Annulment', 'annul'],
  ['Vaal Orb', 'vaal'],
  ['Fracturing Orb', 'fract'],
  ["Artificer's Orb", 'artif'],
  ["Lesser Jeweller's Orb", 'jew1'],
  ["Greater Jeweller's Orb", 'jew2'],
  ["Perfect Jeweller's Orb", 'jew3'],
  ["Glassblower's Bauble", 'glass'],
  ["Gemcutter's Prism", 'gcp'],
  ["Armourer's Scrap", 'scrap'],
  ["Blacksmith's Whetstone", 'whet'],
  ["Arcanist's Etcher", 'etch'],
  ['Scroll of Wisdom', 'wis'],
  ["Hinekora's Lock", 'hine']
].forEach(([n, k]) => add(n, k, '', 'Orbs'));
CATS.forEach(c => add(c[1] + ' Catalyst', 'c' + c[0], '', 'Catalysts'));
CATS.forEach(c => add('Refined ' + c[1] + ' Catalyst', 'r' + c[0], '', 'Refined catalysts'));
EMO.forEach((e, i) => add(e, 'e' + (i + 1), '', 'Liquid emotions'));
ESS.forEach(e => ETIER.forEach(t => add(essName(e, t), 'es' + e[0] + t[0], '', 'Essences')));
SOUL.forEach(x => add('Soul Core of ' + x[0], 'sc' + x[0], '', 'Soul cores'));
WOMB.forEach(w => add(w + ' Wombgift', 'w' + w, '', 'Wombgifts'));
[
  'Uncut Skill Gem (Level 20)',
  'Uncut Spirit Gem (Level 20)',
  'Omen of Corruption',
  'Crystallised Corruption'
].forEach(n => add(n, '-', '', 'Gem crafting'));
const GROUPS = [
  'Base currency',
  'Orbs',
  'Omens',
  'Essences',
  'Catalysts',
  'Refined catalysts',
  'Soul cores',
  'Liquid emotions',
  'Wombgifts',
  'Gem crafting',
  'Fragments',
  'Breach',
  'Delirium',
  'Abyss',
  'Ritual',
  'Runes',
  'Idols',
  'Expedition',
  'Verisium',
  'Uncut gems',
  'Lineage gems',
  'Other',
  'Custom'
];

const GOLD2 = {};
ESS.forEach(e =>
  ETIER.forEach((t, i) => {
    GOLD2[essName(e, t)] = e[2][i];
  })
);
SOUL.forEach(x => {
  if (x[1]) GOLD2['Soul Core of ' + x[0]] = x[1];
});
GOLD2['Crystallised Corruption'] = 250;
const GOLD = {
  'Orb of Transmutation': 50,
  'Greater Orb of Transmutation': 150,
  'Perfect Orb of Transmutation': 450,
  'Orb of Augmentation': 20,
  'Greater Orb of Augmentation': 60,
  'Perfect Orb of Augmentation': 180,
  'Regal Orb': 120,
  'Greater Regal Orb': 360,
  'Perfect Regal Orb': 1000,
  'Exalted Orb': 120,
  'Greater Exalted Orb': 360,
  'Perfect Exalted Orb': 1000,
  'Chaos Orb': 160,
  'Greater Chaos Orb': 500,
  'Perfect Chaos Orb': 1500,
  'Divine Orb': 800,
  'Mirror of Kalandra': 25000,
  'Orb of Alchemy': 200,
  'Orb of Chance': 1000,
  'Orb of Annulment': 1000,
  'Vaal Orb': 160,
  'Fracturing Orb': 1000,
  "Artificer's Orb": 1000,
  "Lesser Jeweller's Orb": 200,
  "Greater Jeweller's Orb": 600,
  "Perfect Jeweller's Orb": 1000,
  "Glassblower's Bauble": 750,
  "Gemcutter's Prism": 1000,
  "Armourer's Scrap": 250,
  "Blacksmith's Whetstone": 500,
  "Arcanist's Etcher": 500,
  'Scroll of Wisdom': 1,
  "Hinekora's Lock": 6000,
  'Flesh Catalyst': 100,
  'Refined Flesh Catalyst': 500,
  'Neural Catalyst': 100,
  'Refined Neural Catalyst': 500,
  'Carapace Catalyst': 100,
  'Refined Carapace Catalyst': 500,
  "Uul-Netol's Catalyst": 360,
  "Refined Uul-Netol's Catalyst": 800,
  "Xoph's Catalyst": 260,
  "Refined Xoph's Catalyst": 1300,
  "Tul's Catalyst": 260,
  "Refined Tul's Catalyst": 1300,
  "Esh's Catalyst": 260,
  "Refined Esh's Catalyst": 1300,
  "Chayula's Catalyst": 960,
  "Refined Chayula's Catalyst": 1800,
  'Reaver Catalyst': 560,
  'Refined Reaver Catalyst': 2800,
  'Sibilant Catalyst': 560,
  'Refined Sibilant Catalyst': 2800,
  'Skittering Catalyst': 1000,
  'Refined Skittering Catalyst': 4800,
  'Adaptive Catalyst': 160,
  'Refined Adaptive Catalyst': 5000,
  'Necrotic Catalyst': 560,
  'Refined Necrotic Catalyst': 2800,
  'Diluted Liquid Ire': 100,
  'Diluted Liquid Guilt': 140,
  'Diluted Liquid Greed': 180,
  'Liquid Paranoia': 220,
  'Liquid Envy': 300,
  'Liquid Disgust': 400,
  'Liquid Despair': 520,
  'Concentrated Liquid Fear': 700,
  'Concentrated Liquid Suffering': 920,
  'Concentrated Liquid Isolation': 1000
};
/* Exchange ratios are stored exactly as the game shows them: [I want, I have, stock].
   b = buy side  (I want ITEM : I have CURRENCY)   s = sell side (I want CURRENCY : I have ITEM) */
const blankR = () => ({
  ex: { b: ['', '1', ''], s: ['', '', ''] },
  c: { b: ['', '1', ''], s: ['', '', ''] },
  div: { b: ['', '1', ''], s: ['', '', ''] }
});
Object.assign(GOLD, GOLD2);
/* gold fee to receive 1, from poe2db's Currency Exchange page (Dec 2026) */
const GOLD3 = {
  'Omen of Abyssal Echoes': 1000,
  'Omen of the Sovereign': 1000,
  'Omen of the Liege': 1000,
  'Omen of the Blackblooded': 1000,
  'Omen of Putrefaction': 1000,
  'Omen of Light': 1000,
  'Omen of Sinistral Necromancy': 1000,
  'Omen of Dextral Necromancy': 1000,
  'Omen of Sinistral Alchemy': 120,
  'Omen of Dextral Alchemy': 120,
  'Omen of Sinistral Coronation': 120,
  'Omen of Dextral Coronation': 120,
  'Omen of Homogenising Coronation': 120,
  'Omen of Refreshment': 120,
  'Omen of Resurgence': 120,
  'Omen of Corruption': 450,
  'Omen of Amelioration': 450,
  'Omen of Sinistral Exaltation': 450,
  'Omen of Dextral Exaltation': 450,
  'Omen of Homogenising Exaltation': 600,
  'Omen of Catalysing Exaltation': 600,
  'Omen of Greater Annulment': 920,
  'Omen of Whittling': 800,
  'Omen of Sinistral Erasure': 1000,
  'Omen of Dextral Erasure': 1000,
  'Omen of Chaotic Rarity': 450,
  'Omen of Chaotic Quantity': 450,
  'Omen of Chaotic Monsters': 450,
  'Omen of Chaotic Effectiveness': 450,
  'Omen of Sinistral Annulment': 1000,
  'Omen of Dextral Annulment': 1000,
  'Omen of Chance': 1000,
  'Omen of the Ancients': 250,
  'Omen of Dextral Crystallisation': 800,
  'Omen of Sinistral Crystallisation': 800,
  'Omen of Greater Exaltation': 120,
  'Omen of the Blessed': 800,
  'Omen of Sanctification': 1000,
  'Omen of Gambling': 120,
  'Omen of Bartering': 120,
  'Omen of Answered Prayers': 500,
  'Omen of the Hunt': 500,
  'Omen of Reinforcements': 500,
  'Omen of Secret Compartments': 500,
  'Sacred Bloom': 1000,
  'Cowardly Fate': 350,
  'Deadly Fate': 350,
  'Victorious Fate': 350,
  'Ancient Crisis Fragment': 1000,
  'Faded Crisis Fragment': 1000,
  'Weathered Crisis Fragment': 1000,
  'Origin Cradle': 1000,
  'Origin Spark': 1000,
  'Origin Core': 1000,
  'Call of the Shadows': 1000,
  'Twilight Reliquary Key': 1000,
  "Xesht's Reliquary Key": 1000,
  "The Trialmaster's Reliquary Key": 1000,
  'Ritualistic Reliquary Key': 1000,
  "Tangmazu's Reliquary Key": 1000,
  "Olroth's Reliquary Key": 1000,
  "The Arbiter's Reliquary Key": 1000,
  'Azmeri Reliquary Key': 1000,
  "Kulemak's Invitation": 1500,
  'Head of the King': 1500,
  'Breach Splinter': 3,
  Breachstone: 1500,
  'Breachlord Sac': 1500,
  'Simulacrum Splinter': 3,
  Simulacrum: 1000,
  "Raven's Reflection": 1500,
  'Raven-Touched Shard': 1500,
  'Gnawed Jawbone': 180,
  'Preserved Jawbone': 540,
  'Ancient Jawbone': 1500,
  'Gnawed Rib': 180,
  'Preserved Rib': 540,
  'Ancient Rib': 1500,
  'Gnawed Collarbone': 180,
  'Preserved Collarbone': 540,
  'Ancient Collarbone': 1500,
  'Preserved Cranium': 540,
  'Preserved Vertebrae': 540,
  'Altered Collarbone': 1500,
  "Amanamu's Gaze": 1500,
  "Tecrod's Gaze": 1500,
  "Kurgal's Gaze": 1500,
  "Ulaman's Gaze": 1500,
  'Lesser Desert Rune': 100,
  'Desert Rune': 250,
  'Greater Desert Rune': 750,
  'Lesser Glacial Rune': 100,
  'Glacial Rune': 250,
  'Greater Glacial Rune': 750,
  'Lesser Storm Rune': 100,
  'Storm Rune': 250,
  'Greater Storm Rune': 750,
  'Lesser Iron Rune': 100,
  'Iron Rune': 250,
  'Greater Iron Rune': 750,
  'Lesser Body Rune': 125,
  'Body Rune': 350,
  'Greater Body Rune': 1000,
  'Lesser Mind Rune': 125,
  'Mind Rune': 350,
  'Greater Mind Rune': 1000,
  'Lesser Vision Rune': 125,
  'Vision Rune': 350,
  'Greater Vision Rune': 1000,
  'Lesser Rebirth Rune': 150,
  'Rebirth Rune': 450,
  'Greater Rebirth Rune': 1000,
  'Lesser Inspiration Rune': 150,
  'Inspiration Rune': 450,
  'Greater Inspiration Rune': 1000,
  'Lesser Stone Rune': 175,
  'Stone Rune': 500,
  'Greater Stone Rune': 1000,
  'Lesser Robust Rune': 125,
  'Robust Rune': 350,
  'Greater Robust Rune': 1000,
  'Lesser Adept Rune': 125,
  'Adept Rune': 350,
  'Greater Adept Rune': 1000,
  'Lesser Resolve Rune': 125,
  'Resolve Rune': 350,
  'Greater Resolve Rune': 1000,
  'Masterwork Rune': 1500,
  'Lesser Ward Rune': 100,
  'Ward Rune': 250,
  'Greater Ward Rune': 750,
  'Lesser Charging Rune': 100,
  'Charging Rune': 250,
  'Greater Charging Rune': 750,
  'Perfect Desert Rune': 1500,
  'Perfect Glacial Rune': 1500,
  'Perfect Storm Rune': 1500,
  'Perfect Iron Rune': 1500,
  'Perfect Body Rune': 1500,
  'Perfect Mind Rune': 1500,
  'Perfect Rebirth Rune': 1500,
  'Perfect Inspiration Rune': 1500,
  'Perfect Stone Rune': 1500,
  'Perfect Vision Rune': 1500,
  'Perfect Robust Rune': 1500,
  'Perfect Adept Rune': 1500,
  'Perfect Resolve Rune': 1500,
  'Perfect Ward Rune': 1500,
  'Perfect Charging Rune': 1500,
  "Serle's Triumph": 1500,
  "Cadigan's Epiphany": 1500,
  "Astrid's Creativity": 1500,
  'Emergent Vigour': 1500,
  'Emergent Possibility': 1500,
  'Emergent Protection': 1500,
  'Emergent Instinct': 1500,
  "Aldur's Legacy": 1500,
  "Architect's Orb": 250,
  'Crystallised Corruption': 250,
  'Core Destabiliser': 250,
  'Ancient Infuser': 250,
  'Vaal Cultivation Orb': 250,
  "Yaomac's Orb of Sacrifice": 250,
  "Kopec's Orb of Sacrifice": 250,
  "Kamasa's Orb of Sacrifice": 250,
  "Yugul's Orb of Sacrifice": 250,
  "Vaal Armourer's Infuser": 250,
  "Vaal Blacksmith's Infuser": 250,
  "Vaal Arcanist's Infuser": 250,
  'Vaal Catalysing Infuser': 250,
  'Orb of Extraction': 250,
  'Vaal Siphoner': 250,
  'Bear Idol': 500,
  'Primate Idol': 500,
  'Stag Idol': 500,
  'Boar Idol': 500,
  'Snake Idol': 500,
  'Wolf Idol': 500,
  'Cat Idol': 500,
  'Owl Idol': 500,
  'Ox Idol': 500,
  'Fox Idol': 850,
  'Rabbit Idol': 850,
  'Panther Idol': 1000,
  'Hawk Idol': 1000,
  'Stoat Idol': 1000,
  'Carved Cunning': 1500,
  'Carved Majesty': 1500,
  'Carved Mischief': 1500,
  'Carved Tenacity': 1500,
  'Uncut Support Gem (Level 1)': 100,
  'Uncut Support Gem (Level 2)': 200,
  'Uncut Support Gem (Level 3)': 300,
  'Uncut Support Gem (Level 4)': 400,
  'Uncut Support Gem (Level 5)': 500,
  'Uncut Spirit Gem (Level 4)': 576,
  'Uncut Spirit Gem (Level 5)': 654,
  'Uncut Spirit Gem (Level 6)': 746,
  'Uncut Spirit Gem (Level 7)': 830,
  'Uncut Spirit Gem (Level 8)': 915,
  'Uncut Spirit Gem (Level 9)': 1004,
  'Uncut Spirit Gem (Level 10)': 1243,
  'Uncut Spirit Gem (Level 11)': 1353,
  'Uncut Spirit Gem (Level 12)': 1524,
  'Uncut Spirit Gem (Level 13)': 1654,
  'Uncut Spirit Gem (Level 14)': 1873,
  'Uncut Spirit Gem (Level 15)': 2317,
  'Uncut Spirit Gem (Level 16)': 2579,
  'Uncut Spirit Gem (Level 17)': 2922,
  'Uncut Spirit Gem (Level 18)': 3309,
  'Uncut Spirit Gem (Level 19)': 4010,
  'Uncut Spirit Gem (Level 20)': 16107,
  'Uncut Skill Gem (Level 1)': 270,
  'Uncut Skill Gem (Level 2)': 421,
  'Uncut Skill Gem (Level 3)': 498,
  'Uncut Skill Gem (Level 4)': 576,
  'Uncut Skill Gem (Level 5)': 654,
  'Uncut Skill Gem (Level 6)': 746,
  'Uncut Skill Gem (Level 7)': 830,
  'Uncut Skill Gem (Level 8)': 915,
  'Uncut Skill Gem (Level 9)': 1004,
  'Uncut Skill Gem (Level 10)': 1243,
  'Uncut Skill Gem (Level 11)': 1353,
  'Uncut Skill Gem (Level 12)': 1524,
  'Uncut Skill Gem (Level 13)': 1654,
  'Uncut Skill Gem (Level 14)': 1873,
  'Uncut Skill Gem (Level 15)': 2317,
  'Uncut Skill Gem (Level 16)': 2579,
  'Uncut Skill Gem (Level 17)': 2922,
  'Uncut Skill Gem (Level 18)': 3309,
  'Uncut Skill Gem (Level 19)': 4010,
  'Uncut Skill Gem (Level 20)': 16107,
  'Blazing Flux': 1500,
  'Chilling Flux': 1500,
  'Crackling Flux': 1500,
  'Void Flux': 1500,
  'Perfect Flux': 5000,
  'Expedition Logbook': 1500,
  'Shattered Triskelion': 1500,
  'The Triskelion Reforged': 1500,
  "Aldur's Saga": 2000,
  "Medved's Saga": 2000,
  "Vorana's Saga": 2000,
  "Uhtred's Saga": 2000,
  "Olroth's Saga": 2000,
  Verisium: 10,
  'Exceptional Verisium': 450,
  "Medved's Crest of the Circle": 250,
  "Vorana's Crest of the Scythe": 500,
  "Uhtred's Crest of the Chalice": 1000,
  "Olroth's Crest of the Sun": 1500,
  'Liquid Verisium': 1000,
  'Runic Alloy': 100,
  'Adaptive Alloy': 150,
  'Protective Alloy': 200,
  'Expansive Alloy': 300,
  'Swift Alloy': 450,
  'Cyclonic Alloy': 600,
  'Prismatic Alloy': 800,
  'Mystic Alloy': 1000,
  'Sovereign Alloy': 1500,
  'Celestial Alloy': 1500,
  'Transcendent Alloy': 2000,
  "The Runebinder's Alloy": 2000,
  "The Runefather's Alloy": 2000,
  'Starlit Ore': 2000,
  'Venerable Starlit Ore': 2000,
  'Revered Starlit Ore': 2000,
  'Veridical Starlit Ore': 2000,
  'Warding Starlit Ore': 2000
};
for (const [k, v] of Object.entries(GOLD3)) if (GOLD[k] === undefined) GOLD[k] = v;
function blankItem(o) {
  return Object.assign(
    { id: '', name: '', icon: '', badge: '', group: 'Custom', r: blankR(), g: '', watch: false },
    o
  );
}
const tidy = v => String(+(+v).toPrecision(v >= 100 ? 6 : 4));
function buyPair(P) {
  return P < 1 ? [tidy(1 / P), '1', ''] : ['1', tidy(P), ''];
}
function sellPair(P) {
  return P < 1 ? ['1', tidy(1 / P), ''] : [tidy(P), '1', ''];
}
function migrate(o) {
  if (!o || !Array.isArray(o.items)) return o;
  if (o.v === 1) {
    for (const it of o.items) {
      const r = blankR();
      if (it.p)
        for (const m of ['ex', 'c']) {
          const P = v => {
            const n = num(v);
            return n > 0 ? (it.mode === 'qty' ? 1 / n : n) : NaN;
          };
          const b = P(it.p[m].buy),
            sl = P(it.p[m].sell);
          if (b > 0) r[m].b = buyPair(b);
          if (sl > 0) r[m].s = sellPair(sl);
        }
      it.r = r;
      delete it.p;
      delete it.mode;
      if (it.g === undefined) it.g = GOLD[it.name] !== undefined ? String(GOLD[it.name]) : '';
    }
    o.v = 2;
  }
  for (const it of o.items) {
    if (it.r)
      for (const m of ['ex', 'c']) {
        const x = it.r[m] && it.r[m].s;
        if (x && x[0] === '1' && !String(x[1] || '').trim()) x[0] = '';
      }
  }
  return o;
}
/* Greater -> 3 regular and Perfect -> 3 Greater, modelled on the reported Greater Augmentation vendor trick. Unconfirmed. */
function tplRecipes(have) {
  const out = [];
  const fam = ['Orb of Transmutation', 'Orb of Augmentation', 'Regal Orb', 'Exalted Orb', 'Chaos Orb'];
  const exists = a => (have || []).concat(out).some(r => r.inputs.length === 1 && r.inputs[0].id === a);
  for (const n of fam)
    for (const [from, to] of [
      ['Greater ' + n, n],
      ['Perfect ' + n, 'Greater ' + n]
    ]) {
      const a = slug(from),
        b = slug(to);
      if (exists(a)) continue;
      out.push({
        id: uid(),
        name: 'Vendor a ' + from,
        inputs: [{ id: a, q: 1 }],
        outputs: [{ id: b, q: 3 }],
        verified: false,
        flip: true,
        gold: '',
        tpl: true,
        note: 'Template: assumes the reported “Greater Augmentation → 3 Augmentation” vendor trick also works here. Not confirmed — sell one to a vendor and fix the quantity, or delete this recipe.'
      });
    }
  return out;
}
function newPools() {
  return newPools0().filter(x => !x.dropped);
}
function newPools0() {
  const eq = ids => ids.map(id => ({ id, w: 1 }));
  const unk = ' Odds unknown, so every result starts equal — press + on what you get to learn the real odds.';
  return [
    {
      dropped: 1,
      id: 'gess',
      name: 'Greater Essences',
      members: eq(ESS.map(e => slug(essName(e, ETIER[2])))),
      inQty: 3,
      buy: 'auto',
      batch: '60',
      gold: '',
      useTally: false,
      src:
        '3 Greater Essences of one type → 1 random Greater Essence; the same type can come back (poe2wiki, Reforging Bench).' +
        unk
    },
    {
      id: 'pess',
      name: 'Perfect Essences',
      warn: ODDS.pess.warn,
      members: ESS.map(e => ({ id: slug(essName(e, ETIER[3])), w: ESSW[e[0]] || 1 })),
      inQty: 3,
      buy: 'auto',
      batch: '30',
      gold: '',
      useTally: false,
      src:
        '3 Perfect Essences of one type → 1 random Perfect Essence; the same type can come back (poe2wiki, Reforging Bench).' +
        unk
    },
    {
      id: 'sc',
      name: 'Soul Cores',
      warn: ODDS.sc.warn,
      members: eq(SOUL.map(x => slug('Soul Core of ' + x[0]))),
      inQty: 3,
      buy: 'auto',
      batch: '60',
      gold: '',
      useTally: false,
      src:
        '3 regular Soul Cores of one type → 1 random regular Soul Core; the game weights the results (poe2wiki, Reforging Bench). Vizoma was added in 0.5.5 and may not be in the pool.' +
        unk
    },
    {
      id: 'womb',
      name: 'Wombgifts',
      members: eq(WOMB.map(w => slug(w + ' Wombgift'))),
      inQty: 3,
      buy: 'auto',
      batch: '30',
      gold: '',
      useTally: false,
      src:
        '3 Wombgifts of one type → 1 random Wombgift (poe2wiki, Reforging Bench). Gold fees are not listed on poe2db for Wombgifts.' +
        unk
    }
  ];
}
function defaults() {
  const items = CAT.map(c =>
    blankItem({
      id: slug(c.name),
      name: c.name,
      icon: c.icon,
      badge: c.badge,
      group: c.group,
      g: GOLD[c.name] !== undefined ? String(GOLD[c.name]) : ''
    })
  );
  const by = Object.fromEntries(items.map(i => [i.id, i]));
  const recipes = [
    {
      id: uid(),
      name: 'Vendor a Greater Orb of Augmentation',
      inputs: [{ id: 'greater-orb-of-augmentation', q: 1 }],
      outputs: [{ id: 'orb-of-augmentation', q: 3 }],
      verified: false,
      flip: true,
      gold: '',
      note: 'Reported tech. I could not confirm this vendor recipe in the wiki, poe2db or patch notes. Sell one to a vendor, then correct the output quantity.'
    }
  ];
  for (let i = 0; i < 9; i++)
    recipes.push({
      id: uid(),
      name: 'Bench: 3 ' + EMO[i] + ' → 1 ' + EMO[i + 1],
      inputs: [{ id: slug(EMO[i]), q: 3 }],
      outputs: [{ id: slug(EMO[i + 1]), q: 1 }],
      verified: true,
      flip: true,
      gold: '',
      note: 'Reforging Bench: 3 of the same Liquid Emotion → 1 of the next tier (not Ancient ones).'
    });
  recipes.push(...tplRecipes(recipes));
  const mem = r => CATS.map(c => ({ id: slug((r ? 'Refined ' : '') + c[1] + ' Catalyst'), w: BELTON[c[1]] }));
  const pools = [
    {
      id: 'cat',
      name: 'Catalysts',
      members: mem(false),
      inQty: 3,
      buy: 'auto',
      batch: '300',
      gold: '',
      useTally: false,
      src: ODDS.cat.src,
      warn: ODDS.cat.warn
    },
    {
      id: 'rcat',
      name: 'Refined catalysts',
      members: mem(true),
      inQty: 3,
      buy: 'auto',
      batch: '60',
      gold: '',
      useTally: false,
      src: ODDS.rcat.src
    }
  ];
  pools.push(...newPools());
  const gems = gemDefaults();
  return {
    v: 2,
    savedAt: 0,
    unit: 'ex',
    bank: '100',
    bankU: 'ex',
    spread: false,
    onlyPos: false,
    sort: 'm',
    rates: { c: '', cBuy: '', linked: true, divC: '', divEx: '' },
    items,
    recipes,
    pools,
    tally: {},
    pool: 'cat',
    example: false,
    open: {},
    tpl3: true,
    showUnp: false,
    gems,
    share: { dir: '', me: '', seen: {}, who: {} }
  };
}
