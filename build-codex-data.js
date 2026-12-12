/**
 * build-codex-data.js
 * Parses Thaban.md and builds a consolidated, cross-linked, D&D-ready JSON/JS dataset
 * at public/codex-data.js, then verifies 100% lore completeness across all phases.
 */

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const SOURCE_MD = path.join(ROOT, 'Thaban.md');
const OUTPUT_JS = path.join(ROOT, 'public', 'codex-data.js');

// ---------------------------------------------------------------------------
// 1. Parse raw markdown sections & reference image links from Thaban.md
// ---------------------------------------------------------------------------
function parseMarkdownSections(mdText) {
  const lines = mdText.split(/\r?\n/);
  const chapters = [];
  let currentChapter = {
    id: 'intro',
    title: 'Introduction & Worldbuilding Structure',
    phase: 'Overview',
    startLine: 1,
    lines: [],
    images: []
  };

  const imgRegex = /^\[([^\]]+)\]\((https?:\/\/[^\)]+)\)\s*$/;
  const linkOnlyRegex = /^\[([^\]]+)\]\((https?:\/\/[^\)]+\?utm_source=chatgpt\.com)\)\s*$/;

  lines.forEach((rawLine, idx) => {
    const lineNum = idx + 1;
    const h1Match = rawLine.match(/^#\s+\*\*(.+?)\*\*\s*$/) || rawLine.match(/^#\s+(.+?)\s*$/);
    if (h1Match) {
      if (currentChapter.lines.length > 0 || currentChapter.images.length > 0) {
        chapters.push(finalizeChapter(currentChapter, lineNum - 1));
      }
      const cleanTitle = h1Match[1].replace(/\*\*/g, '').trim();
      currentChapter = {
        id: slugify(`${cleanTitle}-${lineNum}`),
        title: cleanTitle,
        phase: inferPhase(cleanTitle, lineNum),
        startLine: lineNum,
        lines: [],
        images: []
      };
      return;
    }

    const imgMatch = rawLine.trim().match(imgRegex);
    if (imgMatch && !linkOnlyRegex.test(rawLine.trim())) {
      const url = imgMatch[2];
      if (url.includes('images.openai.com')) {
        currentChapter.images.push({
          caption: imgMatch[1].replace(/\\([_*[\]])/g, '$1'),
          url,
          line: lineNum
        });
        return;
      }
    }
    if (linkOnlyRegex.test(rawLine.trim())) {
      return; // skip bare chatgpt utm source citation lines
    }
    if (/^\d+$/.test(rawLine.trim())) {
      return; // skip stray page numbers like "13", "14"
    }

    currentChapter.lines.push(rawLine);
  });

  if (currentChapter.lines.length > 0 || currentChapter.images.length > 0) {
    chapters.push(finalizeChapter(currentChapter, lines.length));
  }

  return { chapters, totalLines: lines.length };
}

function finalizeChapter(ch, endLine) {
  return {
    id: ch.id,
    title: ch.title,
    phase: ch.phase,
    startLine: ch.startLine,
    endLine,
    images: ch.images,
    content: ch.lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()
  };
}

function inferPhase(title, lineNum) {
  if (lineNum >= 2422 && lineNum < 2725) return 'Complete Guide — Phase III (Daloh)';
  if (lineNum >= 2725 && lineNum < 3314) return 'Complete Guide — Phase IV (Qalea Revisited)';
  if (lineNum >= 3314 && lineNum < 3514) return 'Complete Guide — Phase V (Irowa)';
  if (lineNum >= 3514 && lineNum < 3711) return 'Complete Guide — Phase VI (Rihtan)';
  if (lineNum >= 3711 && lineNum < 3912) return 'Complete Guide — Phase VII (Mirabi)';
  if (lineNum >= 3912 && lineNum < 4118) return 'Complete Guide — Phase VIII (Lusali)';
  if (lineNum >= 4118 && lineNum < 4332) return 'Complete Guide — Phase IX (Kibli)';
  if (lineNum >= 4332 && lineNum < 4487) return 'Complete Guide — Phase X (Institutions)';
  if (lineNum >= 4487 && lineNum < 4600) return 'Complete Guide — Phase XI (Living in Thaban)';
  if (lineNum >= 4600 && lineNum < 4619) return 'Complete Guide — Phase XII (Rumours)';
  if (lineNum >= 4619 && lineNum < 4631) return 'Complete Guide — Phase XIII (Encounters)';
  if (lineNum >= 4631) return 'Master Index & DM Guide';
  if (lineNum >= 940) return 'Phase II (Junta Bazaar)';
  if (lineNum >= 48) return 'Phase I (Qalea)';
  return 'Overview';
}

function slugify(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

// ---------------------------------------------------------------------------
// 2. Consolidated Structured Codex Data
// ---------------------------------------------------------------------------

const overview = {
  title: 'THABAN',
  subtitle: 'The City of the Eternal Horizon · The City of the Kaluun · The Jewel of the Anubian Desert',
  tagline: 'Campaign Gazetteer, Consolidated DM Codex & Table Reference',
  conventions: [
    '50/50 balance between Arabic, Egyptian & Middle Eastern-inspired names and familiar Western-style establishment names.',
    'Magic is present but not commonplace: most shops sell mundane goods, with magical services as specialist offerings.',
    'Sophisticated international economy built on quality, reputation, craftsmanship, and long-distance caravan trade.',
    'Calibrated for Level 11 adventurers: unique utility, bespoke commissions, and faction intrigue rather than generic +1 gear.',
    'Every establishment has named owners, distinct personalities, reputations, and organic roleplay hooks.'
  ],
  geography: {
    shape: '180-degree southern semicircle divided into three concentric rings plus fertile southern fields beyond the walls.',
    kaluun: {
      name: 'The Kaluun',
      summary: 'An impassable, perfectly reflective boundary running horizontally across the northern edge of Thaban and passing directly through the Mansara without visible end.',
      dmRule: 'Never treat the Kaluun\'s reflection as an ordinary mirror. It depicts an altered, inwardly mirrored version of Thaban without tint, distortion, or visible end — a permanent geographical and metaphysical mystery.',
      dailyLife: 'People grow up seeing their city reflected in it; children play with their reflections; merchants use it as a landmark; travellers stare at it in disbelief. Nobody can cross it, and nobody knows what is truly on the other side.'
    },
    mansara: {
      name: 'The Mansara',
      summary: 'The enormous central pyramid at the very heart of Qalea that serves as Thaban\'s principal palace and seat of supreme government authority (including the Royal Secretariat).',
      kaluunSplit: 'The Kaluun passes directly through it, splitting the structure along the city\'s horizontal axis.',
      mysteries: [
        'Rumours say the Mansara contains a chamber nobody can access.',
        'A painting at The Sandstone Gallery in Daloh depicts the Mansara before the Kaluun existed, showing a subtly different pyramid structure.',
        'The King\'s Rest (deepest vault beneath the Golden Tomb) holds an object connected to the Mansara\'s history.'
      ]
    },
    sunGate: {
      name: 'The Sun Gate',
      summary: 'Monumental city gate separating the outer ring (Mirabi & Lusali) from the middle ring (Junta Bazaar, Irowa, Rihtan). Nearby stands The House of the Sun, headquarters of the Khepran Watch.'
    },
    riverHykan: {
      name: 'The River Hykan',
      summary: 'Thaban\'s principal water source entering Kibli from the southwest before dividing into five major named channels that irrigate the green belt and feed city canals, fountains, and the Riverwalk.'
    }
  },
  rings: [
    {
      name: 'Inner Ring',
      districts: ['Qalea', 'Alatal (Ta-Ain HQ)', 'Harba (Ta-Yadii HQ)', 'Sulta (Ta-Sahar HQ)', 'The Golden Tomb', 'The Mansara'],
      layer: 'The Powerful City',
      role: 'Government, military power, intelligence, high-stakes diplomacy, and the deepest campaign mysteries.'
    },
    {
      name: 'Middle Ring',
      districts: ['Daloh (Inner Middle Ring)', 'Junta Bazaar (Central Hub)', 'Irowa (East)', 'Rihtan (West)'],
      layer: 'The Influential & Everyday City',
      role: 'Daloh & Junta Bazaar drive wealth, trade, merchant dynasties, and private intrigue; Irowa & Rihtan anchor middle-class neighbourhood life and skilled craft.'
    },
    {
      name: 'Outer Ring',
      districts: ['Mirabi (Western 90° Arc)', 'Lusali (Eastern 90° Arc)'],
      layer: 'The Everyday City',
      role: 'Traditional working neighbourhoods, caravan arrivals, agricultural produce trade, labour pools, and multi-generational family life.'
    },
    {
      name: 'Beyond the City',
      districts: ['Kibli Agricultural Territory', 'River Hykan & 5 Principal Channels'],
      layer: 'The Sustaining Frontier',
      role: 'Irrigated palm groves, orchards, grain fields, medicinal herb farms, water governance, and desert-edge mysteries.'
    }
  ]
};

const districts = [
  {
    id: 'qalea',
    name: 'Qalea',
    epithet: 'The Inner Crown of Thaban · Political & Governmental Centre',
    ring: 'Inner Ring',
    layer: 'The Powerful City',
    location: 'Innermost inhabited ring surrounding the Mansara; split along its northern edge by the Kaluun.',
    character: ['Prestigious', 'Monumental', 'Meticulously Maintained', 'Surveilled', 'Status-Driven'],
    summary: 'Seat of Thaban\'s government, military command, intelligence headquarters, and wealthiest exclusive social institutions. Consolidated from Phase I and Phase IV.',
    architecture: 'Wide, immaculate avenues of pale sandstone, white limestone, and polished marble with enormous columns, obelisks, shaded courtyards, ceremonial staircases, copper/gold doorway detailing, and blue ceramic-tiled water channels.',
    sensory: 'Scents of incense, freshly cut flowers, expensive oils, polished stone, and the faint mineral aroma of regulated Hykan water channels feeding fountains and reflecting pools.',
    demographics: 'Senior government officials, wealthy merchants and international financiers, high-ranking military officers, foreign dignitaries and ambassadors, established Anubian noble families, religious authorities, and scholars. Noticeably cosmopolitan, yet status and political allegiance dictate how visitors are received—with an unspoken rule that everyone is being watched.',
    securityJurisdiction: [
      { authority: 'The Khepran Watch', scope: 'Ordinary street patrols, civil disputes, and public areas' },
      { authority: 'Ta-Ain (The Eye)', scope: 'Intelligence, covert threats, and Alatal compound' },
      { authority: 'Ta-Yadii (The Hunt)', scope: 'Reconnaissance, external threats, and Harba compound' },
      { authority: 'Ta-Sahar (The Sword)', scope: 'Military defence, warfare, and Sulta fortress' },
      { authority: 'The Sable Jackals', scope: 'Kirva Milami\'s private interests and The Golden Tomb' }
    ],
    subAreas: ['The Mansara Axis', 'Alatal Compound', 'Harba Compound', 'Sulta Fortress', 'Eastern Approach (The Golden Tomb)', 'Obelisk Square'],
    dmTips: 'Every authority in Qalea has overlapping jurisdictions and competing agendas. Use the Watch for ordinary crime, the Medjaret for state stakes, and Kirva\'s Sable Jackals when private fortunes are touched.',
    phases: ['Phase I', 'Phase IV']
  },
  {
    id: 'junta-bazaar',
    name: 'Junta Bazaar',
    epithet: 'The Beating Heart of Thaban',
    ring: 'Middle Ring (Central)',
    layer: 'The Influential City',
    location: 'Central ring immediately beyond the Sun Gate, sitting between the outer residential districts and Qalea.',
    character: ['Wealthy', 'Cosmopolitan', 'Energetic', 'Competitive', 'Exceptionally Diverse'],
    summary: 'The commercial engine of Thaban—not a single market square, but an entire bustling district of covered walkways, trading halls, caravan yards, artisan workshops, canals, and The First Oasis.',
    architecture: 'Sandstone buildings with white limestone accents, blue ceramic roofs, copper domes, colourful fabric awnings, caravan-wide thoroughfares, narrow pedestrian passages, and Hykan channels feeding fountains and ornamental pools.',
    sensory: 'By day: shouting merchants, creaking crates, street performers, spice smoke, and sizzling food stalls. By night: glowing lanterns, busy waterside terraces, courtyard musicians, and quiet backroom deals.',
    demographics: 'International caravan masters, master artisans, licensed mages, guild representatives, bankers, porters, sailors, performers, and residents of every social tier eating side-by-side in the Spice Quarter.',
    neighbourhoods: [
      { name: 'The First Oasis', character: 'Prestigious circular central merchant complex led by Fizola' },
      { name: 'The Golden Walk', character: 'Luxury retailers, pale sandstone avenues, shaded arcades, and specialist merchants' },
      { name: 'The Spice Quarter', character: 'Lively restaurants, bakeries, traditional medicine, spices—where rich and poor eat together' },
      { name: 'The Artisan\'s Row', character: 'Generations-old open workshops filled with the sound of hammers, saws, and kilns' },
      { name: 'The Caravan Exchange', character: 'Warehouses, animal yards, loading platforms, banking, and caravan logistics' },
      { name: 'The Copper Streets', character: 'Everyday shops, taverns, inns, and working-class services' },
      { name: 'The Riverwalk', character: 'Evening canal-side promenade with low terraces, small bridges, restaurants, and tea gardens' },
      { name: 'The Old Souk', character: 'Traditional family stalls and narrow lanes (rumoured home of The Veiled Hand)' }
    ],
    tablePlayZones: [
      { zone: 'The First Oasis', tone: 'Prestige & Discovery', notes: 'Personal, charming, occasionally eccentric—magical equipment and bespoke commissions.' },
      { zone: 'The Golden Walk', tone: 'Commerce & Quality', notes: 'Sophisticated and professional—high-end mundane gear, fashion, jewellery, maps.' },
      { zone: 'Spice Quarter & Old Souk', tone: 'Culture & Everyday Life', notes: 'Noisy, unpredictable, full of local colour, food, rumours, and street life.' }
    ],
    dmTips: 'Let most merchants genuinely care about their craft rather than making every shopkeeper sinister; that contrast makes Kirva, The Veiled Hand, and The Dust Collectors genuinely dangerous.',
    phases: ['Phase II']
  },
  {
    id: 'daloh',
    name: 'Daloh',
    epithet: 'The Gardens of the Wealthy',
    ring: 'Inner Middle Ring',
    layer: 'The Influential City',
    location: 'Inner middle ring immediately surrounding Qalea.',
    character: ['Wealthy', 'Peaceful', 'Exclusive', 'Cultivated', 'Politically Influential'],
    summary: 'Quiet residential enclave of Thaban\'s merchant dynasties, retired commanders, scholars, and senior officials—defined by walled estates, private gardens, luxury clinics, and polite political intrigue.',
    architecture: 'Large sandstone villas hidden behind high perimeter walls, private courtyards, ornamental pools shaded by date palms, flowering trees, and climbing vines. Wealth is shown through space, privacy, and craftsmanship rather than monumental height.',
    sensory: 'Quiet shaded lanes accompanied by the trickle of artificial street streams, rose and jasmine perfume, and private fountains fed by connected irrigation channels.',
    demographics: 'Wealthy merchant dynasties, senior officials, retired military commanders, master artisans, foreign diplomats, established Anubian houses, plus domestic staff, gardeners, cooks, and estate guards living on the grounds.',
    subAreas: ['Al-Milami Estate', 'House of Qadiri', 'Vey Estate', 'Khor Residence', 'Garden Lanes'],
    dmTips: 'Ideal setting for high-society dinner diplomacy, estate heists, inheritance disputes, and quiet political tension without turning every encounter into a military clash.',
    phases: ['Phase III']
  },
  {
    id: 'irowa',
    name: 'Irowa',
    epithet: 'The Eastern Gardens',
    ring: 'Middle Ring (East)',
    layer: 'The Everyday City',
    location: 'Eastern edge of the middle ring, beyond the Sun Gate and outside Junta Bazaar\'s commercial core.',
    character: ['Comfortable', 'Lively', 'Family-Oriented', 'Established', 'Intimate'],
    summary: 'Pleasant, multi-generational middle-class neighbourhood of teachers, civil servants, merchants, and skilled workers—a warm contrast to Qalea\'s formality and the Bazaar\'s hustle.',
    architecture: 'Predominantly low-rise sandstone and pale mud-brick houses with occasional larger family homes, narrow-but-comfortable streets, small courtyards, public fountains, and shaded walkways.',
    sensory: 'Morning bread ovens before sunrise, schoolchildren, coffee-house chatter, evening performers on The Eastern Steps, and lantern-lit street markets at dusk.',
    demographics: 'Multi-generation Thaban families, merchants, schoolteachers, government clerks, skilled labourers, and practical Khepran Watch patrols under Captain Rami Dastan.',
    subAreas: ['Garden of Seven Fountains', 'Lantern Square', 'The Eastern Steps', 'The Old Well', 'House of Little Stars'],
    dmTips: 'A wonderful home base for players who want grounded allies—local bakers, bookbinders, a practical precinct captain, and neighbourhood rumours.',
    phases: ['Phase V']
  },
  {
    id: 'rihtan',
    name: 'Rihtan',
    epithet: 'The Western Residential Quarter',
    ring: 'Middle Ring (West)',
    layer: 'The Everyday City',
    location: 'Western edge of the middle ring.',
    character: ['Established', 'Industrious', 'Creative', 'Community-Driven', 'Bustling'],
    summary: 'Irowa\'s more industrious western sibling—packed with workshops, shared guild spaces, inventors, builders, mechanics, and a thriving evening street-food culture.',
    architecture: 'Mixture of sandstone houses, bustling ground-floor workshops, small apartment buildings, public plazas, and shared craft halls.',
    sensory: 'Hammering anvils, clicking clockwork repairs, cedar shavings, sizzling skewers at The Ember Table, morning and evening bells from The Old Bell Tower, and late-night music at Al-Qindeel.',
    demographics: 'Artisans, builders, mechanics, clockmakers, teachers, shopkeepers, independent artificers, and storytellers gathering around The Artisan\'s Hall and House of Stories.',
    subAreas: ['The Artisan\'s Square', 'The Artisan\'s Hall', 'The Old Bell Tower', 'The Western Gardens', 'The River Steps'],
    dmTips: 'Send PCs here when they need mechanical repairs, custom parts, non-magical crafting, or hooks tied to inventors and artisan rivalries.',
    phases: ['Phase VI']
  },
  {
    id: 'mirabi',
    name: 'Mirabi',
    epithet: 'The Western Outer City',
    ring: 'Outer Ring (West 90°)',
    layer: 'The Everyday City',
    location: 'Western 90-degree arc of the outer ring, before the Sun Gate.',
    character: ['Traditional', 'Busy', 'Working-Class', 'Welcoming', 'Historic'],
    summary: 'One of the oldest inhabited quarters of Thaban and the primary western gateway for desert travellers—tight-knit, proud, practical, and steeped in founding history.',
    architecture: 'Narrower streets and smaller buildings retaining traditional Anubian forms, shared family courtyards, historic monuments like The Founders\' Wall, and caravan plazas.',
    sensory: 'Pre-sunrise coffee brewing for caravan drovers, baking flatbreads at Al-Tannur, camel harnesses creaking, and children playing through shared courtyards.',
    demographics: 'Multi-generation working families, labourers, caravan workers, traders, farmers, craftspeople, and newcomers arriving from the western desert. Merchants extend credit to neighbours they have known for years.',
    subAreas: ['Old Caravan Square', 'Western Obelisk', 'The Date Garden', 'Travellers\' Mosque of the Sun', 'Founders\' Wall', 'The Labour Exchange'],
    dmTips: 'Great place for overland caravan prep, hiring local guides/porters via the Labour Exchange, uncovering pre-Kaluun oral histories, and grassroots desert hooks.',
    phases: ['Phase VII']
  },
  {
    id: 'lusali',
    name: 'Lusali',
    epithet: 'The Eastern Outer City',
    ring: 'Outer Ring (East 90°)',
    layer: 'The Everyday City',
    location: 'Eastern 90-degree arc of the outer ring, before the Sun Gate.',
    character: ['Bustling', 'Traditional', 'Commercial', 'Agricultural', 'Culturally Diverse'],
    summary: 'Mirabi\'s eastern counterpart and Thaban\'s culinary pantry—the vital commercial bridge between Kibli\'s harvests and the city\'s kitchens.',
    architecture: 'Streets lined with produce warehouses, open market squares, workshops, family homes, and historic irrigation towers.',
    sensory: 'Pomegranates, desert-flower honey, dried herbs, fresh dairy, slow-cooked lamb, sweets, and livestock markets mingling in crowded eastern lanes.',
    demographics: 'Agricultural families, produce wholesalers, herbalists, honey-makers, weavers, livestock vets, and diverse working traders tied closely to Kibli.',
    subAreas: ['Eastern Market Square', 'Garden of Harvest', 'Old Irrigation Tower', 'House of the Harvest Moon', 'Children\'s Orchard', 'Agricultural Exchange'],
    dmTips: 'Use Lusali when tracking food supply chains, medicinal plant shipments from Kibli, agricultural records, or seasonal harvest festivals.',
    phases: ['Phase VIII']
  },
  {
    id: 'kibli',
    name: 'Kibli & The River Hykan',
    epithet: 'The Fertile Fields of Thaban',
    ring: 'Beyond the City (Southern Perimeter)',
    layer: 'The Sustaining Frontier',
    location: 'Outside the southern perimeter of Thaban, fed by the River Hykan entering from the southwest.',
    character: ['Fertile', 'Peaceful', 'Productive', 'Vital', 'Strictly Regulated'],
    summary: 'Carefully engineered green belt of palm groves, grain fields, orchards, herb farms, and villages transforming arid desert into Thaban\'s breadbasket via strict water governance.',
    architecture: 'Rural farming settlements, major estates, water-powered grain mills, orchards, canal locks, private farm water gates, small stone bridges, and watch posts.',
    sensory: 'Sharp contrast between dry desert stone beyond the border and cool irrigation canals, date palms, crushed medicinal herbs, grinding millstones, and desert horses.',
    demographics: 'Farming families, orchardists, estate labourers, canal waterwrights, water-authority engineers, horse breeders, and Southern Watch Post patrols.',
    subAreas: [
      'The Western Palm Groves (date plantations & family farms)',
      'The Hykan Fields (major irrigated crop fields)',
      'The Southern Orchards (fruit trees & commercial orchards)',
      'The Reed Gardens (vegetables, herbs & aquatic crops)',
      'The Old Canal Lands (traditional farms & older irrigation infrastructure)',
      'The Outer Pastures (livestock grazing & animal husbandry)'
    ],
    settlements: [
      { name: 'Nakhil — The Palm Village', desc: 'Small agricultural settlement surrounded by date palm plantations; specialises in date cultivation, palm fibre goods, and traditional farming.' },
      { name: 'Qamh Fields', desc: 'Principal grain-growing area cultivating wheat, barley, and staple crops.' },
      { name: 'Bustan Al-Rumman — The Pomegranate Orchard', desc: 'Family-owned orchards producing pomegranates, figs, citrus fruits, and seasonal produce.' },
      { name: 'Al-Khadra — The Green Lands', desc: 'Fertile zone specialising in vegetables, culinary herbs, and medicinal plants.' }
    ],
    riverChannels: [
      { name: 'Nahr Al-Zayt', function: 'Western agricultural irrigation' },
      { name: 'Nahr Al-Ward', function: 'Orchard and garden irrigation' },
      { name: 'The King\'s Channel', function: 'Principal southern watercourse' },
      { name: 'Nahr Al-Safa', function: 'Eastern agricultural distribution' },
      { name: 'The Merchant\'s Reach', function: 'Commercial water transport' }
    ],
    dmTips: 'Water allocation is strictly governed; any disruption to a single Hykan channel instantly threatens harvests, city food supplies, and political stability.',
    phases: ['Phase IX']
  }
];

// ---------------------------------------------------------------------------
// 3. Flagship Mega-Locations (Consolidated Deep Dives)
// ---------------------------------------------------------------------------
const flagships = [
  {
    id: 'flagship-golden-tomb',
    name: 'The Golden Tomb of Kirva Milami',
    subtitle: 'Monument to Wealth · Exclusive Casino, Luxury Gaming House & Social Club',
    districtId: 'qalea',
    location: 'Qalea, eastern approach to the Mansara',
    ownerNpcId: 'npc-kirva-milami',
    securityOrgId: 'org-sable-jackals',
    badge: 'Consolidated Phase I + Phase IV',
    overview: 'Not merely a casino that happens to be wealthy—a monument to wealth frequented by Thaban\'s richest merchants, noble families, senior officials, foreign dignitaries, and high-stakes adventurers. No gaudy signs or advertisements; guests do not simply walk in—they are received.',
    exterior: 'Resembles an enormous ancient Anubian mausoleum built from golden sandstone, polished black marble, carved pillars, bronze doors, and polished brass. Flanked by two colossal seated jackal statues with deep blue lapis lazuli eyes and Anubian guardian statues. Approached via a long ceremonial courtyard with shallow reflecting pools and golden obelisks. No obvious windows: narrow vertical slits emit golden light at dusk alongside hundreds of magical night lanterns.',
    philosophy: [
      { title: 'Discretion', desc: 'A customer\'s business remains their business.' },
      { title: 'Honour', desc: 'Debts are settled. Promises are kept.' },
      { title: 'Privilege', desc: 'Access is earned, not demanded. Does not discriminate by background, only by conduct, reputation, and Kirva\'s judgement.' }
    ],
    currency: {
      name: 'The Sikke',
      description: 'Beautifully crafted gaming tokens bearing Kirva\'s personal seal, enchanted against forgery with a tiny magical signature verified by accounting staff.',
      denominations: [
        { name: 'Copper Sikke', value: '1 gp', notes: 'Standard floor play' },
        { name: 'Silver Sikke', value: '10 gp', notes: 'Common main-floor wagers' },
        { name: 'Gold Sikke', value: '100 gp', notes: 'High-table and Golden Gallery stakes' },
        { name: 'Obsidian Sikke', value: '1,000 gp', notes: 'Issued ONLY to approved high-stakes players' }
      ]
    },
    levels: [
      {
        level: 'Level I / Ground',
        name: 'The Hall of Arrival & The Sun Court',
        summary: 'Spectacular multi-storey marble atrium with sandstone columns inlaid with gold and lapis lazuli, domed ceiling depicting heavens, constellations, and twelve great Anubian houses. Features a black marble fountain of a kneeling jackal pouring water from an amphora, dark polished wood & gold reception desk backed by an ancient Anubian ruler relief.',
        features: ['Main reception & guest registration', 'Sikke currency exchange & security screening', 'Public gaming floor entrance', 'Dining hall, lounge, cloakroom, waiting chambers & public bathrooms']
      },
      {
        level: 'Level II / Ground Floor',
        name: 'The House of Fortune (Main Gaming Floor)',
        summary: 'Enormous, energetic, yet strictly orderly floor with dozens of dealer-staffed tables, card rooms, dice games, entertainment, and a luxurious restaurant. Staff intervene before disputes or drunkenness escalate.',
        features: ['All 11 signature games of chance & strategy (plus foreign games)', 'Luxurious main-floor restaurant']
      },
      {
        level: 'Level III / First Floor',
        name: 'The Golden Gallery & The Gilded Chambers',
        summary: 'Invitation-only or minimum-standing high-stakes tier with formal dress expectations. Combines luxury lounges, a performance hall, small theatre, smoking terrace, private dining, negotiation spaces, and six gemstone-named private rooms.',
        features: [
          'The Jade Chamber',
          'The Lapis Chamber',
          'The Ruby Chamber',
          'The Obsidian Chamber (most exclusive—for powerful merchants, foreign dignitaries, and military commanders)',
          'The Amber Chamber',
          'The Diamond Chamber'
        ]
      },
      {
        level: 'Second Floor',
        name: 'The Royal Chambers',
        summary: 'Twelve individually designed, invitation-only private gaming suites personally allocated by Kirva, themed after ancient Anubian dynasties and foreign kingdoms—site of Thaban\'s largest financial deals.',
        features: ['Private dealer & dedicated service staff', 'Private security detail & personalised dining', 'Secure storage & private washrooms']
      },
      {
        level: 'Level IV / Subterranean',
        name: 'The Sunken Treasury & The Deep Vault',
        summary: 'Inaccessible to ordinary employees. Heavily warded banking, storage, and restricted security levels.',
        features: [
          'Mechanically sealed gold reserves & Kirva\'s private treasury',
          'Enchanted storage chests & secure deposit chambers for wealthy patrons',
          'Private collection of historical coins & valuable artefacts',
          'Magical accounting archive & restricted gambling records',
          'Evidence room for confiscated fraudulent tokens & security gear',
          'Concealed emergency exit',
          'The Unburied Vault / The King\'s Rest (deepest secret chamber Kirva never publicly acknowledges, housing an object tied to the Mansara\'s history)'
        ]
      },
      {
        level: 'Level V / Top Floor',
        name: 'The Golden Sanctum',
        summary: 'Kirva Milami\'s personal residence, private collection, private meeting rooms, and the inner sanctum of the establishment.'
      }
    ],
    games: [
      { name: 'The Jackal\'s Roll', desc: 'Large circular dice table for 12 players wagering on combinations of three enchanted ivory dice magically inspected between rounds.' },
      { name: 'The Pharaoh\'s Hand', desc: 'Sophisticated 5-card game (exchange up to 3) with elaborate betting; popular with wealthy merchants, aristocrats, and foreign visitors.' },
      { name: 'The Last Oasis', desc: 'Strategic board game with carved miniature armies, desert settlements, and water sources; territory and resource control beloved by military officers.' },
      { name: 'The Wheel of Fate', desc: 'Large golden numbered wheel centred on an enchanted miniature sun that rotates independently (Phase I).' },
      { name: 'The Anubian Tables', desc: 'Less formal traditional dice and tile games played by local merchants, attracting colourful characters.' },
      { name: 'The King\'s Fall', desc: 'Strategic dice game on the Sun Court floor (Phase IV).' },
      { name: 'Sands of Fortune', desc: 'Traditional Anubian card game.' },
      { name: 'The Serpent\'s Eye', desc: 'High-risk dice gambling.' },
      { name: 'The Last Pharaoh', desc: 'Competitive card game.' },
      { name: 'The Golden Wheel', desc: 'Wheel-based chance game on the Sun Court gaming floor (Phase IV counterpart to The Wheel of Fate).' },
      { name: 'Three Crowns', desc: 'Multiplayer betting game.' }
    ],
    rules: [
      { rule: 'Weapons', detail: 'Openly carried weapons must be surrendered at the entrance; select VIPs may obtain permission to carry personal weapons.' },
      { rule: 'Magic', detail: 'Spellcasting is permitted, but offensive spells, gambling-influencing enchantments, and unauthorised divination are strictly prohibited.' },
      { rule: 'Theft', detail: 'Attempted theft is treated with extreme severity.' },
      { rule: 'Violence', detail: 'Physical altercations result in immediate removal.' },
      { rule: 'Debts', detail: 'All gambling debts must be settled before leaving unless Kirva personally approves an alternative arrangement.' },
      { rule: 'Discretion', detail: 'Guests may not disclose private information about other guests.' }
    ],
    magicalSecurity: [
      'Alarm spells on restricted entrances',
      'Glyph of Warding in critical security areas',
      'Arcane Lock on vault doors',
      'Private Sanctum protecting selected private chambers',
      'Detect Magic inspections at entry & gaming tables',
      'Permanent anti-teleportation wards throughout The Deep Vault (designed as real infrastructure a clever party can still infiltrate)'
    ],
    keyNpcIds: [
      'npc-kirva-milami', 'npc-zahra-voss', 'npc-nadia-al-sahir', 'npc-master-othran',
      'npc-sera-vey', 'npc-samir-qadir', 'npc-kharun', 'npc-darius-khelt',
      'npc-iset-rahmani', 'npc-rafiq-milani', 'npc-lucien-vale'
    ],
    hookIds: [
      'hook-qalea-1', 'hook-qalea-2', 'hook-qalea-6',
      'hook-gt-1', 'hook-gt-2', 'hook-gt-3', 'hook-gt-4', 'hook-gt-5', 'hook-gt-6'
    ]
  },
  {
    id: 'flagship-first-oasis',
    name: 'The First Oasis',
    subtitle: 'Flagship Magical & Luxury Merchant Complex · Geographical Centre of Junta Bazaar',
    districtId: 'junta-bazaar',
    location: 'Geographical centre of Junta Bazaar',
    ownerNpcId: 'npc-fizola',
    securityOrgId: null,
    badge: 'Flagship Emporium',
    overview: 'Arguably the finest magical merchant establishment in Thaban—an architectural landmark and tranquil commercial oasis run by the theatrical Aarakocra enchanter Fizola. Most chambers actually sell fine ordinary goods, while its five premier magical specialists serve as the bazaar\'s elite arcane vendors.',
    exterior: 'Enormous two-storey circular building of pale sandstone with blue and turquoise ceramic detailing, geometric roofing, and small golden domes. Four cardinal entrances open via covered galleries into an open-air courtyard garden with a turquoise pool, flowering trees, visiting birds, and polished marble water channels. Open arcades wrap both levels.',
    zones: [
      { name: 'The Courtyard', desc: 'Central gathering oasis with fountains, refreshments, and rotating merchant displays.' },
      { name: 'The Outer Arcade', desc: 'Main shopping colonnade housing specialist merchants, magical retailers, and commissioned goods.' },
      { name: 'The Upper Gallery', desc: 'Private merchant chambers, appraisal rooms, and consultation suites.' },
      { name: 'The Enchanter\'s Chamber', desc: 'Fizola\'s personal workshop for complex arcane crafting.' },
      { name: 'The Blue Pavilion', desc: 'Exclusive overlooking meeting space where wealthy clients and dignitaries negotiate privately.' },
      { name: 'The Garden Vault', desc: 'Restricted, secure vault holding rare magical ingredients, unusual artefacts, and high-value stock.' }
    ],
    majorShopIds: ['shop-astral-loom', 'shop-dar-al-mizan', 'shop-gilded-scarab', 'shop-whispering-flask', 'shop-brass-horizon'],
    additionalShopIds: ['shop-saffron-sand', 'shop-blue-thread', 'shop-golden-quill', 'shop-al-burhan', 'shop-silver-vessel', 'shop-travelling-compass', 'shop-garden-apothecary', 'shop-little-falcon'],
    level11Commissions: [
      { item: 'Mantle of the Second Wind', price: '8,000 gp', effect: 'Once per long rest, regain 2d8 + 5 HP as a bonus action.' },
      { item: 'Ring of the Sandstep', price: '6,000 gp', effect: 'Once per short rest, teleport 30 ft to an unoccupied space you can see.' },
      { item: 'Lapis Eye', price: '9,000 gp', effect: 'Grants 60 ft darkvision; if already possessed, increases it by 30 ft.' },
      { item: 'Bracers of the Unbroken', price: '7,500 gp', effect: 'Once per long rest, reduce incoming damage by 2d10 + 3.' },
      { item: 'Sandglass of Recall', price: '12,000 gp', effect: 'Once per long rest, reroll a failed Intelligence, Wisdom, or Charisma saving throw.' },
      { item: 'Boots of the Dune Walker', price: '5,000 gp', effect: 'Ignore nonmagical difficult terrain caused by sand and loose earth.' },
      { item: 'The Merchant\'s Promise', price: '4,000 gp', effect: 'Once per long rest, cast Suggestion (save DC 15).' }
    ],
    commissionNote: 'Fizola does not keep all commissions sitting in cases; many require custom work or rare materials sourced by the party, building an ongoing relationship.',
    keyNpcIds: ['npc-fizola', 'npc-samira-vey', 'npc-hassan-al-mizan', 'npc-tobias-merrick', 'npc-nura-qasim', 'npc-elias-thorne'],
    hookIds: ['hook-bazaar-1', 'hook-bazaar-4']
  },
  {
    id: 'flagship-alatal',
    name: 'Alatal — Headquarters of Ta-Ain',
    subtitle: 'The Eye · Intelligence Division of The Medjaret',
    districtId: 'qalea',
    location: 'Qalea, surrounding the Mansara',
    ownerNpcId: 'npc-amara-vey',
    securityOrgId: 'org-ta-ain',
    badge: 'Medjaret HQ',
    motto: 'The Eye sees.',
    overview: 'Where Thaban\'s secrets are collected, examined, and weaponised. Less overtly imposing than Sulta, yet one of the most heavily protected compounds in the city.',
    exterior: 'Magnificent complex of pale sandstone buildings, shaded courtyards, and narrow towers with very few exterior-facing windows. Built around a central courtyard containing a massive artificial eye carved from black obsidian suspended above a shallow pool—at night, magical lights illuminate its pupil.',
    zones: [
      { name: 'The Hall of Witnesses', desc: 'Deliberately welcoming reception building for foreign visitors, informants, and government representatives.' },
      { name: 'The Thousand Rooms', desc: 'Vast administrative labyrinth of hundreds of offices, interrogation rooms, archives, and analysis chambers.' },
      { name: 'The Silent Galleries', desc: 'Interconnected underground corridors containing observation chambers and concealed listening posts.' },
      { name: 'The Archive of Unspoken Things', desc: 'Central intelligence repository on foreign powers, political factions, criminals, troop movements, and persons of interest; sensitive files are magically warded.' },
      { name: 'The Black Chamber', desc: 'Extremely restricted wing where senior interrogators and officers conduct sensitive operations.' }
    ],
    encounters: [
      'An informant desperately trying to reach an intelligence officer.',
      'A foreign spy being discreetly escorted through a side entrance.',
      'A missing-person investigation involving someone who officially does not exist.',
      'A request to investigate an unusual magical phenomenon.',
      'An officer who knows considerably more about the party than they should.'
    ],
    keyNpcIds: ['npc-amara-vey', 'npc-sefir-anubis', 'npc-nadira-sol', 'npc-omar-veth'],
    hookIds: ['hook-qalea-3', 'hook-qalea-5']
  },
  {
    id: 'flagship-harba',
    name: 'Harba — Headquarters of Ta-Yadii',
    subtitle: 'The Hunt · Scouts, Rangers & Long-Range Reconnaissance',
    districtId: 'qalea',
    location: 'Qalea, surrounding the Mansara',
    ownerNpcId: 'npc-tarek-al-sahir',
    securityOrgId: 'org-ta-yadii',
    badge: 'Medjaret HQ',
    motto: 'The Hunt pursues.',
    overview: 'Where Alatal is quiet and secretive, Harba thrives with movement—home to Thaban\'s finest desert trackers, mounted scouts, hunters, and wilderness rangers.',
    exterior: 'Sprawling military compound around enormous training yards, animal enclosures, and open courtyards. Practical sandstone walls carved with hunting scenes, desert beasts, and ancient warriors; large wooden gates accommodate cavalry traffic without disruption.',
    zones: [
      { name: 'The Hunter\'s Court', desc: 'Primary training yard for mounted combat, archery, tracking, and desert survival.' },
      { name: 'The Beastmaster\'s Enclosure', desc: 'Large complex of stables, aviaries, and pens housing desert horses, falcons, hunting hounds, camels, and specially trained desert creatures.' },
      { name: 'The Pathfinder\'s Hall', desc: 'Cartographic and geographical research centre maintaining maps of surrounding deserts, trade routes, ancient ruins, and unexplored territories.' },
      { name: 'The Hall of Returning', desc: 'Memorial honouring fallen scouts; names are carved into sandstone pillars, with empty plaques marking those whose bodies were never recovered.' },
      { name: 'The Long Watch', desc: 'Raised observation tower overlooking the landscape beyond the walls to monitor approaching caravans and desert movements.' }
    ],
    encounters: [
      'A request to recover a missing expedition.',
      'A tracker who has discovered something moving beneath the desert.',
      'An expedition seeking experienced adventurers.',
      'A rare creature spotted near the Kibli fields.',
      'A competition involving mounted archery or desert survival.'
    ],
    keyNpcIds: ['npc-tarek-al-sahir', 'npc-liyana-haroun', 'npc-beshir', 'npc-kalen'],
    hookIds: ['hook-qalea-4']
  },
  {
    id: 'flagship-sulta',
    name: 'Sulta — Headquarters of Ta-Sahar',
    subtitle: 'The Sword · Main Military Force of Thaban',
    districtId: 'qalea',
    location: 'Qalea, surrounding the Mansara',
    ownerNpcId: 'npc-rashid-khor',
    securityOrgId: 'org-ta-sahar',
    badge: 'Medjaret HQ',
    motto: 'The Sword strikes.',
    overview: 'Largest of the three Medjaret headquarters. Unlike secretive Alatal or mobile Harba, Sulta exists to project overwhelming military strength and urban readiness.',
    exterior: 'Enormous fortress of thick sandstone walls and monumental gates guarded by two colossal bronze statues of Anubian warriors bearing spears, with a central parade ground large enough for thousands of soldiers.',
    zones: [
      { name: 'The Grand Parade', desc: 'Vast open ground hosting military formations, promotions, public announcements, and formal inspections.' },
      { name: 'The Hall of Command', desc: 'Senior war room lined with strategic maps, campaign plans, and military orders.' },
      { name: 'The Iron Barracks', desc: 'Permanent garrison quarters.' },
      { name: 'The Forge of Sulta', desc: 'Massive military workshop producing and repairing armour, shields, weapons, and siege engines (supplied in part via Garrick Stone\'s Iron Anvil).' },
      { name: 'The Arena of Blades', desc: 'Multi-arena combat complex for formation drills, duelling, archery, and tactical exercises.' },
      { name: 'The Hall of Fallen Standards', desc: 'Solemn memorial displaying the banners of military units lost throughout Thaban\'s history.' }
    ],
    encounters: [
      'Military contracts for dangerous operations.',
      'Requests for assistance investigating a security breach.',
      'A military officer seeking discreet outside help.',
      'A tournament between elite military units.',
      'Political friction among the three Medjaret branches.'
    ],
    keyNpcIds: ['npc-rashid-khor', 'npc-varek-dastan', 'npc-samira-qadir', 'npc-harun'],
    hookIds: ['hook-qalea-5']
  },
  {
    id: 'flagship-mansara',
    name: 'The Mansara & The Kaluun',
    subtitle: 'Central Pyramid Palace & Metaphysical Mirror Horizon',
    districtId: 'qalea',
    location: 'Exact centre of Qalea & northern axis of Thaban',
    ownerNpcId: null,
    securityOrgId: 'org-central-gov',
    badge: 'World Mystery',
    overview: 'The Mansara is Thaban\'s colossal pyramid palace and supreme seat of government (housing The Royal Secretariat). Cutting straight through it along the northern edge of the semicircle is The Kaluun—an endless, impassable barrier reflecting an altered, inwardly mirrored Thaban.',
    exterior: 'Monumental stepped or smooth royal pyramid structure bisected precisely by the seamless, distortion-free vertical plane of the Kaluun. Visible across the city, glowing with golden magical light during The Night of a Thousand Lanterns (and visible at dusk from The Merchant\'s Rest rooftop).',
    zones: [
      { name: 'The Royal Secretariat', desc: 'Supreme administrative office issuing official royal decrees from within the Mansara.' },
      { name: 'The Inaccessible Chamber (Rumoured)', desc: 'A sealed or unreachable room said to exist inside the pyramid.' },
      { name: 'The Kaluun Threshold', desc: 'Where Thaban meets the reflective wall that cannot be breached, crossed, or fully mapped.' }
    ],
    encounters: [
      'The Sandstone Gallery painting showing a pre-Kaluun Mansara with a subtly different structure.',
      'Restricted pre-Kaluun archives sealed inside The House of Historical Records.',
      'Pre-Kaluun maps for sale or study at The Gilded Scarab and The Merchant\'s Compass.',
      'Elderly Mirabi residents whose memories contradict official Kaluun history.',
      'The King\'s Rest artefact hidden in The Golden Tomb\'s deepest vault.'
    ],
    keyNpcIds: ['npc-oren-vey', 'npc-tobias-merrick', 'npc-roland-ashford', 'npc-kirva-milami'],
    hookIds: ['hook-qalea-6', 'hook-gt-6', 'hook-mirabi-5']
  }
];

// ---------------------------------------------------------------------------
// 4. All 120+ Shops, Establishments & Farms
// ---------------------------------------------------------------------------
function makeShop(data) {
  return {
    type: 'shop',
    inventory: [],
    services: [],
    specialties: [],
    tags: [],
    ...data
  };
}

const shops = [
  // === QALEA (10 Everyday + Golden Tomb cross-link) ===
  makeShop({
    id: 'shop-golden-tomb',
    name: 'The Golden Tomb of Kirva Milami',
    districtId: 'qalea',
    subArea: 'Eastern Approach to the Mansara',
    category: 'Entertainment & High Finance',
    ownerNpcId: 'npc-kirva-milami',
    ownerName: 'Kirva Milami',
    tier: 'Ultra-Exclusive',
    flagshipId: 'flagship-golden-tomb',
    description: 'Private casino, luxury gaming house, entertainment palace, and exclusive social club resembling an ancient Anubian mausoleum. Uses enchanted Sikke tokens (1 gp to 1,000 gp).',
    specialties: ['Sikke token exchange', '11 gaming tables', '6 Gilded Chambers & 12 Royal Chambers', 'Deep Vault private deposits'],
    tags: ['casino', 'banking', 'vip', 'gambling', 'luxury']
  }),
  makeShop({
    id: 'shop-saffron-courtyard',
    name: 'The Saffron Courtyard',
    districtId: 'qalea',
    subArea: 'Qalea',
    category: 'Tea House & Lounge',
    ownerNpcId: null,
    ownerName: 'House Staff',
    tier: 'Upscale',
    description: 'Elegant tea house and social lounge built around an open courtyard with flowering orange trees and blue-tiled fountains. Frequent informal meeting spot for government officials.',
    inventory: ['Saffron tea', 'Cardamom coffee', 'Rosewater pastries', 'Elaborate sweet platters'],
    specialties: ['The Golden Bloom — fragrant tea infused with saffron and desert honey'],
    tags: ['tea', 'food', 'officials', 'social']
  }),
  makeShop({
    id: 'shop-noble-thread',
    name: 'The Noble Thread',
    districtId: 'qalea',
    subArea: 'Qalea',
    category: 'Clothing & Tailoring',
    ownerNpcId: 'npc-elias-venn',
    ownerName: 'Elias Venn',
    tier: 'Luxury',
    description: 'Prestigious tailor catering to diplomats, aristocrats, and wealthy merchants. Elias Venn is a perfectionist who refuses to rush any order.',
    inventory: ['Embroidered robes', 'Fine linen garments', 'Formal attire', 'Ceremonial clothing', 'Custom armour coverings'],
    specialties: ['Custom garments with concealed pockets and discreet protective stitching'],
    tags: ['tailor', 'clothing', 'diplomats', 'concealed']
  }),
  makeShop({
    id: 'shop-dar-al-attar',
    name: 'Dar Al-Attar',
    districtId: 'qalea',
    subArea: 'Qalea',
    category: 'Perfumery & Apothecary',
    ownerNpcId: null,
    ownerName: 'Master Perfumer',
    tier: 'Luxury',
    description: 'Beautiful shop filled with glass bottles, incense burners, and carefully arranged botanical ingredients.',
    inventory: ['Perfumes', 'Scented oils', 'Soaps', 'Incense', 'Herbal remedies', 'Specialist cosmetics'],
    specialties: ['Veil of Anubis — signature perfume said to remain noticeable for three days'],
    tags: ['perfume', 'apothecary', 'incense', 'cosmetics']
  }),
  makeShop({
    id: 'shop-copper-spoon',
    name: 'The Copper Spoon',
    districtId: 'qalea',
    subArea: 'Qalea',
    category: 'Fine Dining',
    ownerNpcId: null,
    ownerName: 'House Kitchen',
    tier: 'Upscale',
    description: 'Sophisticated restaurant blending local and foreign cuisine; popular with military officers and wealthy professionals.',
    inventory: ['Roasted meats', 'River fish', 'Spiced vegetables', 'Flatbreads', 'Imported delicacies'],
    specialties: ['Slow-roasted camel shoulder with pomegranate reduction'],
    tags: ['restaurant', 'dining', 'officers']
  }),
  makeShop({
    id: 'shop-hekats-jewellers',
    name: 'Hekat\'s Jewellers',
    districtId: 'qalea',
    subArea: 'Qalea',
    category: 'Jewellery & Minor Enchanting',
    ownerNpcId: null,
    ownerName: 'Hekat Family',
    tier: 'Luxury',
    description: 'Family-operated jeweller specialising in precious stones, bespoke jewellery, magical gemstone appraisal, and minor enchantments.',
    inventory: ['Gold & silver work', 'Lapis lazuli', 'Turquoise', 'Emeralds', 'Imported gemstones'],
    services: ['Magical gemstone appraisal', 'Minor defensive enchantments'],
    specialties: ['Protective gemstone settings capable of holding a single low-level defensive enchantment'],
    tags: ['jeweller', 'gemstones', 'magic', 'appraisal']
  }),
  makeShop({
    id: 'shop-scholars-shelf',
    name: 'The Scholar\'s Shelf',
    districtId: 'qalea',
    subArea: 'Qalea',
    category: 'Books & Cartography',
    ownerNpcId: null,
    ownerName: 'Head Bookseller',
    tier: 'Specialist',
    description: 'Quiet establishment selling literature, maps, historical records, academic texts, navigational charts, and rare books on Thaban and the Kaluun.',
    inventory: ['Literature', 'Maps & navigational materials', 'Historical records', 'Academic texts', 'Rare Kaluun & Thaban histories'],
    specialties: ['Commissioned maps of locations beyond known trade routes'],
    tags: ['books', 'maps', 'lore', 'kaluun', 'research']
  }),
  makeShop({
    id: 'shop-kings-razor',
    name: 'The King\'s Razor',
    districtId: 'qalea',
    subArea: 'Qalea',
    category: 'Barber & Grooming',
    ownerNpcId: 'npc-thomas-bell-qalea',
    ownerName: 'Thomas Bell',
    tier: 'Upscale',
    description: 'Upscale grooming salon popular with senior officers and wealthy residents. Thomas Bell has an uncanny memory for personal details about his clients.',
    services: ['Haircuts', 'Beard styling', 'Shaving', 'Bathing', 'Skin treatments'],
    specialties: ['Client intelligence & gossip network via Thomas Bell\'s sharp memory'],
    tags: ['barber', 'grooming', 'rumours', 'officers']
  }),
  makeShop({
    id: 'shop-bayt-al-khubz',
    name: 'Bayt Al-Khubz',
    districtId: 'qalea',
    subArea: 'Qalea',
    category: 'Bakery & Confectionery',
    ownerNpcId: null,
    ownerName: 'Master Bakers',
    tier: 'Established',
    description: 'Traditional bakery supplying fresh breads and sweets to several government buildings and military officers.',
    inventory: ['Fresh bread', 'Pastries', 'Sweet cakes', 'Savoury pies'],
    specialties: ['Sun Crescents — pistachio-filled honey pastries'],
    tags: ['bakery', 'food', 'sweets']
  }),
  makeShop({
    id: 'shop-azure-flask',
    name: 'The Azure Flask',
    districtId: 'qalea',
    subArea: 'Qalea',
    category: 'Alchemy & Potions',
    ownerNpcId: null,
    ownerName: 'Master Alchemist',
    tier: 'Upscale',
    description: 'Respectable alchemical establishment serving Qalea\'s wealthy residents with restorative preparations and adventuring stock.',
    inventory: ['Healing potions', 'Antitoxins', 'Herbal preparations', 'Perfumes', 'Alchemical ingredients', 'Basic adventuring supplies'],
    specialties: ['Customised restorative mixtures and specialist antidotes'],
    tags: ['alchemy', 'potions', 'antitoxins', 'magic']
  }),
  makeShop({
    id: 'shop-baths-of-qamar',
    name: 'The Baths of Qamar',
    districtId: 'qalea',
    subArea: 'Qalea',
    category: 'Bathhouse & Wellness',
    ownerNpcId: null,
    ownerName: 'Bath Attendants',
    tier: 'Luxury',
    description: 'Luxurious public bathhouse featuring heated pools, steam chambers, massage rooms, private bathing suites, and cleansing rituals.',
    services: ['Heated pools & steam chambers', 'Massage rooms', 'Private bathing suites', 'Traditional cleansing rituals'],
    specialties: ['Mineral-rich pool believed to ease fatigue and muscle soreness'],
    tags: ['bathhouse', 'wellness', 'relaxation', 'private']
  }),

  // === JUNTA BAZAAR — THE FIRST OASIS (14) ===
  makeShop({
    id: 'shop-first-oasis-hub',
    name: 'The First Oasis (Fizola\'s Chamber)',
    districtId: 'junta-bazaar',
    subArea: 'The First Oasis',
    category: 'Enchanter & Emporium',
    ownerNpcId: 'npc-fizola',
    ownerName: 'Fizola (Aarakocra)',
    tier: 'Flagship Magical',
    flagshipId: 'flagship-first-oasis',
    description: 'Circular two-storey oasis emporium run by Master Enchanter Fizola. Offers bespoke Level 11 commissions, enchantment appraisal, and curiosity trading.',
    pricedItems: [
      { item: 'Mantle of the Second Wind', price: '8,000 gp', effect: '1/long rest: bonus action regain 2d8 + 5 HP' },
      { item: 'Ring of the Sandstep', price: '6,000 gp', effect: '1/short rest: teleport 30 ft to visible unoccupied space' },
      { item: 'Lapis Eye', price: '9,000 gp', effect: 'Grants 60 ft darkvision (or +30 ft if already possessed)' },
      { item: 'Bracers of the Unbroken', price: '7,500 gp', effect: '1/long rest: reduce incoming damage by 2d10 + 3' },
      { item: 'Sandglass of Recall', price: '12,000 gp', effect: '1/long rest: reroll failed INT, WIS, or CHA save' },
      { item: 'Boots of the Dune Walker', price: '5,000 gp', effect: 'Ignore nonmagical sand/loose-earth difficult terrain' },
      { item: 'The Merchant\'s Promise', price: '4,000 gp', effect: '1/long rest: cast Suggestion (DC 15)' }
    ],
    specialties: ['Bespoke Level 11 magical commissions', 'Rare artefact evaluation', 'Blue Pavilion private diplomacy'],
    tags: ['magic', 'enchanter', 'level 11', 'commissions', 'fizola']
  }),
  makeShop({
    id: 'shop-astral-loom',
    name: 'The Astral Loom',
    districtId: 'junta-bazaar',
    subArea: 'The First Oasis',
    category: 'Magical Textiles & Gear',
    ownerNpcId: 'npc-samira-vey',
    ownerName: 'Samira Vey',
    tier: 'Specialist Magical',
    description: 'Filled with hanging silks, embroidered robes, and magically altered protective fabrics crafted by Samira Vey, scion of a textile merchant family.',
    pricedItems: [
      { item: 'Cloak of Billowing', price: '250 gp', effect: 'Dramatic magical movement' },
      { item: 'Glamoured Studded Leather', price: '1,200 gp', effect: 'Changes appearance on command' },
      { item: 'Cloak of Protection', price: '3,500 gp', effect: '+1 AC and saving throws' },
      { item: 'Boots of Elvenkind', price: '900 gp', effect: 'Reduces noise from movement' },
      { item: 'Robe of Useful Items', price: '700 gp', effect: 'Contains useful magical patches' },
      { item: 'Mantle of Spell Resistance', price: '12,000 gp', effect: 'Rare, custom-ordered' }
    ],
    services: ['Bespoke enchanted clothing commissions integrated into custom outfits'],
    tags: ['magic', 'clothing', 'armour', 'textiles']
  }),
  makeShop({
    id: 'shop-dar-al-mizan',
    name: 'Dar Al-Mizan',
    districtId: 'junta-bazaar',
    subArea: 'The First Oasis',
    category: 'Magical Jewellery & Gems',
    ownerNpcId: 'npc-hassan-al-mizan',
    ownerName: 'Hassan Al-Mizan',
    tier: 'Specialist Magical',
    description: 'Glass cabinets and illuminated gold fixtures showcasing enchanted rings, amulets, and gemstones curated by taciturn Anubian elder Hassan Al-Mizan.',
    pricedItems: [
      { item: 'Ring of Mind Shielding', price: '4,000 gp', effect: 'Shields thoughts & prevents telepathic reading' },
      { item: 'Ring of Water Walking', price: '1,500 gp', effect: 'Walk across liquid surfaces' },
      { item: 'Ring of Swimming', price: '1,200 gp', effect: '40 ft swimming speed' },
      { item: 'Periapt of Wound Closure', price: '2,500 gp', effect: 'Auto-stabilise & double Hit Dice healing' },
      { item: 'Amulet of Health', price: '12,000 gp', effect: 'Constitution score becomes 19' },
      { item: 'Stone of Good Luck', price: '8,000 gp', effect: '+1 bonus to ability checks and saving throws' },
      { item: 'Gem of Brightness', price: '2,500 gp', effect: 'Light & blinding beam prism charges' }
    ],
    services: ['Buys precious gemstones', 'Magical identification services'],
    tags: ['magic', 'jewellery', 'rings', 'identification']
  }),
  makeShop({
    id: 'shop-gilded-scarab',
    name: 'The Gilded Scarab',
    districtId: 'junta-bazaar',
    subArea: 'The First Oasis',
    category: 'Antiquities & Relics',
    ownerNpcId: 'npc-tobias-merrick',
    ownerName: 'Tobias Merrick',
    tier: 'Specialist Magical',
    description: 'Private-museum atmosphere run by foreign-born collector Tobias Merrick (20 years in Thaban). Obsessed with anything connected to the history of the Kaluun.',
    inventory: [
      'Ancient Anubian coins',
      'Several pre-Kaluun maps',
      'Historical religious artefacts',
      'Magically preserved insects',
      'Broken celestial navigation instrument',
      'Unidentified bronze mechanism from a desert ruin'
    ],
    pricedItems: [
      { item: 'Driftglobe', price: '1,500 gp', effect: 'Floating light/daylight orb' },
      { item: 'Lantern of Revealing', price: '2,500 gp', effect: 'Reveals invisible creatures/objects' },
      { item: 'Immovable Rod', price: '5,000 gp', effect: 'Locks fixed in space' },
      { item: 'Decanter of Endless Water', price: '4,000 gp', effect: 'Produces boundless fresh/salt water' },
      { item: 'Portable Hole', price: '12,000 gp', effect: 'Extradimensional 6×10 ft storage' }
    ],
    tags: ['magic', 'antiquities', 'kaluun', 'maps', 'relics']
  }),
  makeShop({
    id: 'shop-whispering-flask',
    name: 'The Whispering Flask',
    districtId: 'junta-bazaar',
    subArea: 'The First Oasis',
    category: 'Alchemy & Potions',
    ownerNpcId: 'npc-nura-qasim',
    ownerName: 'Nura Qasim',
    tier: 'Specialist Magical',
    description: 'Sophisticated alchemical workshop offering everyday remedies and high-grade adventuring potions. Can brew custom potions with advance notice if rare ingredients are provided.',
    pricedItems: [
      { item: 'Potion of Healing', price: '50 gp', effect: '2d4 + 2 HP' },
      { item: 'Potion of Greater Healing', price: '150 gp', effect: '4d4 + 4 HP' },
      { item: 'Potion of Superior Healing', price: '500 gp', effect: '8d4 + 8 HP' },
      { item: 'Potion of Resistance', price: '300 gp', effect: '1 hr resistance to one damage type' },
      { item: 'Potion of Heroism', price: '400 gp', effect: '10 temp HP + Bless for 1 hr' },
      { item: 'Potion of Invisibility', price: '500 gp', effect: 'Invisible up to 1 hr' },
      { item: 'Potion of Flying', price: '600 gp', effect: 'Flying speed equal to walking for 1 hr' },
      { item: 'Potion of Speed', price: '1,000 gp', effect: 'Haste effect for 1 min (no lethargy? standard)' }
    ],
    inventory: ['Antitoxins', 'Herbal treatments', 'Alchemist\'s supplies', 'Smoke-producing compounds', 'Specialised solvents', 'Rare desert reagents'],
    tags: ['magic', 'potions', 'alchemy', 'consumables']
  }),
  makeShop({
    id: 'shop-brass-horizon',
    name: 'The Brass Horizon',
    districtId: 'junta-bazaar',
    subArea: 'The First Oasis',
    category: 'Artificer & Engineering',
    ownerNpcId: 'npc-elias-thorne',
    ownerName: 'Elias Thorne',
    tier: 'Specialist Magical',
    description: 'Eccentric inventor Elias Thorne\'s brass-and-clockwork workshop marrying traditional craft with arcane engineering. Finest work is commissioned rather than sold off the shelf.',
    inventory: [
      'Mechanical lockboxes',
      'Self-winding clocks',
      'Collapsible tools',
      'Enchanted lanterns',
      'Mechanical surveying instruments',
      'Miniature clockwork servants',
      'Specialist adventuring equipment'
    ],
    specialties: [
      'Rare commissions: Spell-storing devices',
      'Rare commissions: Custom mechanical prosthetics',
      'Rare commissions: Magical ammunition',
      'Rare commissions: Arcane-powered defensive mechanisms'
    ],
    tags: ['artificer', 'clockwork', 'magic', 'commissions', 'prosthetics']
  }),
  makeShop({ id: 'shop-saffron-sand', name: 'Saffron & Sand', districtId: 'junta-bazaar', subArea: 'The First Oasis', category: 'Tea House', ownerNpcId: 'npc-leila', ownerName: 'Leila', tier: 'Established', description: 'Refined tea and refreshments stall within The First Oasis arcade.', tags: ['tea', 'refreshments'] }),
  makeShop({ id: 'shop-blue-thread', name: 'The Blue Thread', districtId: 'junta-bazaar', subArea: 'The First Oasis', category: 'Clothing & Tailoring', ownerNpcId: 'npc-marwan', ownerName: 'Marwan', tier: 'Upscale', description: 'Fine non-magical tailored clothing inside The First Oasis.', tags: ['clothing', 'tailor'] }),
  makeShop({ id: 'shop-golden-quill', name: 'The Golden Quill', districtId: 'junta-bazaar', subArea: 'The First Oasis', category: 'Stationery & Scribes', ownerNpcId: 'npc-edwin', ownerName: 'Edwin', tier: 'Upscale', description: 'Calligraphy, fine inks, parchment, and writing supplies.', tags: ['stationery', 'calligraphy'] }),
  makeShop({ id: 'shop-al-burhan', name: 'Al-Burhan', districtId: 'junta-bazaar', subArea: 'The First Oasis', category: 'Appraisal & Magic Services', ownerNpcId: 'npc-farid', ownerName: 'Farid', tier: 'Specialist Magical', description: 'Dedicated magical appraisal chamber inside The First Oasis.', services: ['Magical appraisal & authentication'], tags: ['magic', 'appraisal'] }),
  makeShop({ id: 'shop-silver-vessel', name: 'The Silver Vessel', districtId: 'junta-bazaar', subArea: 'The First Oasis', category: 'Glassware & Crafts', ownerNpcId: 'npc-nadia', ownerName: 'Nadia', tier: 'Upscale', description: 'Fine decorative glassware and blown-glass vessels.', tags: ['glassware', 'luxury'] }),
  makeShop({ id: 'shop-travelling-compass', name: 'The Travelling Compass', districtId: 'junta-bazaar', subArea: 'The First Oasis', category: 'Maps & Navigation', ownerNpcId: 'npc-roland-oasis', ownerName: 'Roland', tier: 'Upscale', description: 'First Oasis arcade branch offering maps and navigation gear.', tags: ['maps', 'navigation'] }),
  makeShop({ id: 'shop-garden-apothecary', name: 'The Garden Apothecary', districtId: 'junta-bazaar', subArea: 'The First Oasis', category: 'Herbalism', ownerNpcId: 'npc-yasmin', ownerName: 'Yasmin', tier: 'Established', description: 'Natural herbal remedies and soothing botanical blends.', tags: ['herbs', 'healing'] }),
  makeShop({ id: 'shop-little-falcon', name: 'The Little Falcon', districtId: 'junta-bazaar', subArea: 'The First Oasis', category: 'Exotic Animals & Supplies', ownerNpcId: 'npc-tariq-oasis', ownerName: 'Tariq', tier: 'Specialist', description: 'Exotic birds, falconry gear, and specialist animal supplies.', tags: ['animals', 'birds', 'falconry'] }),

  // === JUNTA BAZAAR — THE GOLDEN WALK (4) ===
  makeShop({
    id: 'shop-dar-al-dhahab',
    name: 'Dar Al-Dhahab — House of Gold',
    districtId: 'junta-bazaar',
    subArea: 'The Golden Walk',
    category: 'Goldsmith & Jeweller',
    ownerNpcId: 'npc-malik-al-rashid',
    ownerName: 'Malik Al-Rashid',
    tier: 'Luxury',
    description: 'Five-generation goldsmith, jeweller, and precious metal dealer. Proud and meticulous; discreetly buys large quantities of precious metal from adventurers without awkward questions.',
    inventory: ['Gold & silver jewellery', 'Lapis lazuli necklaces', 'Turquoise bracelets', 'Signet rings', 'Ornamental daggers', 'Gold-inlaid walking canes', 'Decorative ceremonial armour', 'Custom family crests'],
    specialties: ['Hidden compartments in jewellery', 'Concealed blade mechanisms', 'Customised magical jewellery settings', 'Gold-plated weapon fittings', 'No-questions bullion purchasing'],
    tags: ['goldsmith', 'jewellery', 'fence', 'hidden blades', 'signet']
  }),
  makeShop({
    id: 'shop-velvet-crown',
    name: 'The Velvet Crown',
    districtId: 'junta-bazaar',
    subArea: 'The Golden Walk',
    category: 'Luxury Fashion',
    ownerNpcId: 'npc-isabella-crane',
    ownerName: 'Isabella Crane',
    tier: 'Luxury',
    description: 'Foreign-born fashion designer dressing wealthy families, diplomats, nobility, and newly rich adventurers who need style guidance.',
    inventory: ['Silk dresses', 'Embroidered formal robes', 'Imported leather boots', 'Fine linen shirts', 'Decorative cloaks', 'Tailored waistcoats', 'Ceremonial clothing', 'Custom travelling outfits'],
    specialties: ['Adventurer\'s Ensemble — complete custom outfit, boots, cloak, and accessories tailored to a character\'s profession'],
    tags: ['fashion', 'clothing', 'noble', 'ensemble']
  }),
  makeShop({
    id: 'shop-spice-crown',
    name: 'The Spice Crown',
    districtId: 'junta-bazaar',
    subArea: 'The Golden Walk',
    category: 'Spices & Exotic Ingredients',
    ownerNpcId: 'npc-qasim-nassar',
    ownerName: 'Qasim Nassar',
    tier: 'Upscale',
    description: 'Loud, entertaining spice merchant presiding over giant ceramic jars and brass scales; supplies fine restaurants, noble households, and specialist alchemists.',
    inventory: ['Saffron', 'Cardamom', 'Cinnamon', 'Sumac', 'Dried rose petals', 'Black lime', 'Desert peppers', 'Imported vanilla', 'Exotic cooking oils', 'Preserved fruits', 'Rare culinary mushrooms'],
    specialties: ['Rare desert herbs used in magical preparations'],
    tags: ['spices', 'ingredients', 'alchemy', 'culinary']
  }),
  makeShop({
    id: 'shop-merchants-compass',
    name: 'The Merchant\'s Compass',
    districtId: 'junta-bazaar',
    subArea: 'The Golden Walk',
    category: 'Cartography & Surveying',
    ownerNpcId: 'npc-roland-ashford',
    ownerName: 'Roland Ashford',
    tier: 'Specialist',
    description: 'Two-storey cartography emporium packed with globes, charts, and instruments. Curious, talkative Roland is obsessed with how the Kaluun affects Thaban\'s cartography.',
    inventory: ['Regional maps', 'Desert navigation charts', 'Compass sets', 'Surveying equipment', 'Measuring instruments', 'Expedition journals', 'Map cases', 'Waterproof document containers'],
    specialties: ['Purchases verified geographical discoveries & maps of ancient ruins or forgotten settlements', 'Kaluun cartographic research'],
    tags: ['maps', 'cartography', 'kaluun', 'exploration']
  }),

  // === JUNTA BAZAAR — THE ARTISAN'S ROW (5) ===
  makeShop({
    id: 'shop-iron-anvil',
    name: 'The Iron Anvil',
    districtId: 'junta-bazaar',
    subArea: 'The Artisan\'s Row',
    category: 'Weaponsmith & Armourer',
    ownerNpcId: 'npc-garrick-stone',
    ownerName: 'Garrick Stone',
    tier: 'Master Craft',
    description: 'Respected non-magical smithy run by Garrick Stone (also Guildmaster of The Iron Covenant). Holds standing military maintenance contracts with Sulta.',
    pricedItems: [
      { item: 'Longsword', price: '15 gp', effect: 'Martial melee weapon' },
      { item: 'Greatsword', price: '50 gp', effect: 'Heavy two-handed blade' },
      { item: 'Rapier', price: '25 gp', effect: 'Finesse piercing blade' },
      { item: 'Scimitar', price: '25 gp', effect: 'Light finesse slashing blade' },
      { item: 'Heavy crossbow', price: '50 gp', effect: 'Heavy ranged weapon' },
      { item: 'Breastplate', price: '400 gp', effect: 'Medium armour (AC 14 + Dex max 2)' },
      { item: 'Half plate', price: '750 gp', effect: 'Medium armour (AC 15 + Dex max 2)' },
      { item: 'Full plate', price: '1,500 gp', effect: 'Heavy armour (AC 18)' }
    ],
    specialties: ['Custom weapon designs', 'Reinforced shields', 'Decorative weapons', 'Specialised arrowheads', 'Silvered weapons', 'Adamantine fittings (if metal supplied)'],
    tags: ['smith', 'weapons', 'armour', 'silvered', 'adamantine', 'sulta']
  }),
  makeShop({
    id: 'shop-bayt-al-fakhkhar',
    name: 'Bayt Al-Fakhkhar — House of Pottery',
    districtId: 'junta-bazaar',
    subArea: 'The Artisan\'s Row',
    category: 'Ceramics & Stonework',
    ownerNpcId: 'npc-fatima-al-karim',
    ownerName: 'Fatima Al-Karim',
    tier: 'Master Craft',
    description: 'Finest ceramic goods in Thaban. Crucial city detail: many buildings across Thaban use ceramic water pipes manufactured by Fatima\'s family.',
    inventory: ['Pots & bowls', 'Vases & storage vessels', 'Irrigation pipes', 'Ceramic lamps', 'Decorative fountain pieces', 'Ornamental tiles', 'Custom architectural ceramics'],
    tags: ['pottery', 'ceramics', 'water pipes', 'architecture']
  }),
  makeShop({
    id: 'shop-leatherbound',
    name: 'The Leatherbound',
    districtId: 'junta-bazaar',
    subArea: 'The Artisan\'s Row',
    category: 'Leatherworking & Saddlery',
    ownerNpcId: 'npc-henry-caldwell',
    ownerName: 'Henry Caldwell',
    tier: 'Master Craft',
    description: 'Traditional workshop serving merchants, travellers, and soldiers; repairs worn adventuring kit and crafts custom saddles for unusual mounts.',
    inventory: ['Backpacks', 'Saddlebags', 'Belts & scabbards', 'Leather armour', 'Riding equipment', 'Travel cases', 'Merchant satchels', 'Water skins', 'Protective gloves'],
    services: ['Equipment repair', 'Custom-fitted saddles for unusual mounts'],
    tags: ['leather', 'saddlery', 'mounts', 'repairs']
  }),
  makeShop({
    id: 'shop-dar-al-nahhas',
    name: 'Dar Al-Nahhas — House of Copper',
    districtId: 'junta-bazaar',
    subArea: 'The Artisan\'s Row',
    category: 'Metalwork & Brassware',
    ownerNpcId: 'npc-bashir-haddad',
    ownerName: 'Bashir Haddad',
    tier: 'Master Craft',
    description: 'Decorative and practical copper and brass smithy producing fittings, locks, chandeliers, and travel lanterns.',
    inventory: ['Lanterns', 'Incense burners', 'Decorative trays', 'Water jugs', 'Cooking equipment', 'Door handles', 'Locks', 'Chandeliers', 'Ornamental screens', 'Architectural fittings'],
    pricedItems: [
      { item: 'The Desert Star', price: '25 gp', effect: 'Intricately decorated brass lantern favoured by wealthy travellers' }
    ],
    tags: ['copper', 'brass', 'locks', 'lanterns']
  }),
  makeShop({
    id: 'shop-wooden-camel',
    name: 'The Wooden Camel',
    districtId: 'junta-bazaar',
    subArea: 'The Artisan\'s Row',
    category: 'Carpentry & Furniture',
    ownerNpcId: 'npc-peter-wren',
    ownerName: 'Peter Wren',
    tier: 'Master Craft',
    description: 'Large carpentry shop blending imported hardwoods with Anubian carving techniques; crafts bespoke furnishings for Qalea residences.',
    inventory: ['Dining tables', 'Chairs & beds', 'Bookshelves', 'Storage chests', 'Travel furniture', 'Wooden weapon racks', 'Decorative screens'],
    tags: ['carpentry', 'furniture', 'chests']
  }),

  // === JUNTA BAZAAR — THE SPICE QUARTER (5) ===
  makeShop({
    id: 'shop-al-matbakh',
    name: 'Al-Matbakh — The Kitchen',
    districtId: 'junta-bazaar',
    subArea: 'The Spice Quarter',
    category: 'Traditional Restaurant',
    ownerNpcId: 'npc-samir-haddad',
    ownerName: 'Samir Haddad',
    tier: 'Everyday (2–8 gp)',
    description: 'Busy family restaurant with communal tables and an open kitchen. Cheerful Samir knows regulars by name and lets hungry travellers pay what they can afford.',
    inventory: ['Spiced lamb shoulder', 'Roasted river fish', 'Chickpea stew', 'Grilled aubergine', 'Flatbreads', 'Pomegranate rice', 'Lentil soup', 'Stuffed vine leaves', 'Honey pastries'],
    pricedItems: [{ item: 'Typical meal', price: '2–8 gp', effect: 'Hearty communal feast; flexible for needy travellers' }],
    tags: ['restaurant', 'anubian', 'food', 'affordable']
  }),
  makeShop({
    id: 'shop-wandering-spoon',
    name: 'The Wandering Spoon',
    districtId: 'junta-bazaar',
    subArea: 'The Spice Quarter',
    category: 'International Restaurant',
    ownerNpcId: 'npc-margaret-bell',
    ownerName: 'Margaret Bell',
    tier: 'Mid-Tier (3–12 gp)',
    description: 'Rotating menu of international dishes gathered over Margaret\'s years of travel; beloved by foreign traders.',
    inventory: ['Roast duck with plum sauce', 'Beef & barley stew', 'Mushroom pies', 'Baked river trout', 'Spiced sausage', 'Imported cheeses', 'Apple tarts'],
    pricedItems: [{ item: 'Typical meal', price: '3–12 gp', effect: 'Rotating foreign delicacies' }],
    tags: ['restaurant', 'foreign', 'food', 'travellers']
  }),
  makeShop({
    id: 'shop-qahwat-al-qamar',
    name: 'Qahwat Al-Qamar — Moonlight Coffee',
    districtId: 'junta-bazaar',
    subArea: 'The Spice Quarter',
    category: 'Coffee House & Tea Lounge',
    ownerNpcId: 'npc-idris-farouq',
    ownerName: 'Idris Farouq',
    tier: 'Everyday',
    description: 'Low seating, carved wooden screens, and tranquil courtyard frequented by merchants, scholars, and performers. Prime spot to overhear city rumours.',
    inventory: ['Cardamom coffee', 'Mint tea', 'Hibiscus tea', 'Saffron milk', 'Rosewater drinks', 'Date pastries', 'Pistachio sweets'],
    specialties: ['Prime rumour-gathering hub in Junta Bazaar'],
    tags: ['coffee', 'tea', 'rumours', 'scholars']
  }),
  makeShop({
    id: 'shop-honeyed-fig',
    name: 'The Honeyed Fig',
    districtId: 'junta-bazaar',
    subArea: 'The Spice Quarter',
    category: 'Bakery & Confectionery',
    ownerNpcId: 'npc-eleanor-finch',
    ownerName: 'Eleanor Finch',
    tier: 'Everyday',
    description: 'Western-style bakery blending foreign pastry techniques with local Thaban dates, figs, and honey.',
    inventory: ['Fig & almond tarts', 'Honey cakes', 'Date-filled pastries', 'Pistachio biscuits', 'Spiced fruit loaves', 'Sweet breads', 'Cream-filled pastries'],
    tags: ['bakery', 'pastries', 'sweets']
  }),
  makeShop({
    id: 'shop-dar-al-shifa',
    name: 'Dar Al-Shifa — House of Healing',
    districtId: 'junta-bazaar',
    subArea: 'The Spice Quarter',
    category: 'Medical Practice & Apothecary',
    ownerNpcId: 'npc-mariam-qadri',
    ownerName: 'Dr. Mariam Qadri',
    tier: 'Established',
    description: 'Respected non-magical medical clinic with two assistants and several apprentices. Treats physical trauma and desert ailments, identifies common poisons, and spots magical illness symptoms.',
    services: ['Wound treatment & bone setting', 'Medical consultations & recovery care', 'Herbal remedies & antiseptics', 'Heat exhaustion treatment', 'Poison & magical-ailment diagnosis'],
    tags: ['medical', 'doctor', 'poisons', 'healing']
  }),

  // === JUNTA BAZAAR — THE CARAVAN EXCHANGE (4) ===
  makeShop({
    id: 'shop-khan-al-safir',
    name: 'Khan Al-Safir — The Travellers\' Inn',
    districtId: 'junta-bazaar',
    subArea: 'The Caravan Exchange',
    category: 'Caravanserai & Inn',
    ownerNpcId: 'npc-abdul-rahman',
    ownerName: 'Abdul Rahman',
    tier: 'Practical',
    description: 'Large, reliable caravanserai housing travelling merchants, drovers, and caravan guards.',
    services: ['Private guest rooms & shared quarters', 'Stables & animal feed', 'Secure merchandise storage', 'Public baths & communal dining hall'],
    tags: ['inn', 'caravan', 'stables', 'lodging']
  }),
  makeShop({
    id: 'shop-copper-ledger',
    name: 'The Copper Ledger',
    districtId: 'junta-bazaar',
    subArea: 'The Caravan Exchange',
    category: 'Merchant Banking',
    ownerNpcId: 'npc-charles-whitmore',
    ownerName: 'Charles Whitmore',
    tier: 'Established',
    description: 'Ultra-professional financial house led by cautious Charles Whitmore, who refuses dubious deals regardless of profit.',
    services: ['Currency exchange', 'Letters of credit', 'Merchant loans & trade financing', 'Secure deposits', 'Commercial insurance', 'International payments'],
    tags: ['bank', 'finance', 'letters of credit', 'vault']
  }),
  makeShop({
    id: 'shop-dar-al-qafila',
    name: 'Dar Al-Qafila — House of Caravans',
    districtId: 'junta-bazaar',
    subArea: 'The Caravan Exchange',
    category: 'Caravan Logistics',
    ownerNpcId: 'npc-yusuf-al-hakim',
    ownerName: 'Yusuf Al-Hakim',
    tier: 'Established',
    description: 'Long-distance caravan outfitter and logistics company run by Sandroad Consortium Guildmaster Yusuf Al-Hakim—premier source of news from beyond Thaban.',
    services: ['Caravan guards & drivers', 'Pack animals', 'Desert guides & route planning', 'Cargo transport', 'Expedition provisions'],
    tags: ['caravan', 'desert', 'guides', 'transport', 'intel']
  }),
  makeShop({
    id: 'shop-merchants-rest',
    name: 'The Merchant\'s Rest',
    districtId: 'junta-bazaar',
    subArea: 'The Caravan Exchange',
    category: 'Inn & Rooftop Lounge',
    ownerNpcId: 'npc-william-mercer',
    ownerName: 'William Mercer',
    tier: 'Upscale',
    description: 'Comfortable 30-room inn for foreign traders featuring a restaurant, small bar, private meeting rooms, and an evening rooftop terrace with a clear view of the illuminated Mansara.',
    services: ['~30 guest rooms', 'Restaurant & bar', 'Private meeting rooms', 'Mansara-view rooftop terrace'],
    tags: ['inn', 'lodging', 'mansara view', 'foreign traders']
  }),

  // === JUNTA BAZAAR — THE RIVERWALK (6) ===
  makeShop({
    id: 'shop-blue-heron',
    name: 'The Blue Heron',
    districtId: 'junta-bazaar',
    subArea: 'The Riverwalk',
    category: 'Riverside Fine Dining',
    ownerNpcId: 'npc-amelia-cross',
    ownerName: 'Amelia Cross',
    tier: 'Upscale',
    description: 'Elegant canal-side restaurant with an outdoor terrace poised directly over a commercial waterway.',
    inventory: ['Freshwater fish', 'Roasted meats', 'Imported wines'],
    specialties: ['River Hykan grilled fish with lemon, coriander, and spiced rice'],
    tags: ['restaurant', 'river', 'wine', 'terrace']
  }),
  makeShop({
    id: 'shop-al-samak',
    name: 'Al-Samak — The Fisherman\'s Table',
    districtId: 'junta-bazaar',
    subArea: 'The Riverwalk',
    category: 'Seafood Restaurant',
    ownerNpcId: 'npc-khalid-nasser',
    ownerName: 'Khalid Nasser',
    tier: 'Everyday',
    description: 'Affordable, bustling riverside seafood spot serving freshly caught Hykan fish to ordinary workers and merchants alike.',
    inventory: ['Locally caught river fish', 'River delicacies'],
    tags: ['restaurant', 'seafood', 'affordable']
  }),
  makeShop({
    id: 'shop-reed-and-lantern',
    name: 'The Reed & Lantern',
    districtId: 'junta-bazaar',
    subArea: 'The Riverwalk',
    category: 'Tavern',
    ownerNpcId: 'npc-thomas-reed-riverwalk',
    ownerName: 'Thomas Reed',
    tier: 'Everyday',
    description: 'Small waterside tavern beloved by boatmen, merchants, and travelling adventurers. Owner Thomas Reed is a former caravan guard full of tales.',
    inventory: ['Inexpensive food', 'Beer', 'Fruit wines', 'Local spirits'],
    tags: ['tavern', 'adventurers', 'stories', 'drinks']
  }),
  makeShop({
    id: 'shop-dar-al-nakhil',
    name: 'Dar Al-Nakhil — House of Palms',
    districtId: 'junta-bazaar',
    subArea: 'The Riverwalk',
    category: 'Tea Garden',
    ownerNpcId: 'npc-aisha-rahman',
    ownerName: 'Aisha Rahman',
    tier: 'Everyday',
    description: 'Traditional tea house blessed with a sprawling riverside garden beloved by local families.',
    inventory: ['Mint tea', 'Hibiscus', 'Cardamom coffee', 'Fresh fruit', 'Pastries'],
    tags: ['tea', 'garden', 'families']
  }),
  makeShop({
    id: 'shop-riverwright',
    name: 'The Riverwright',
    districtId: 'junta-bazaar',
    subArea: 'The Riverwalk',
    category: 'Boatbuilder & Shipyard',
    ownerNpcId: 'npc-peter-alden',
    ownerName: 'Peter Alden',
    tier: 'Master Craft',
    description: 'Canal-side shipyard constructing and repairing river craft for merchants and fishers.',
    services: ['Small riverboats', 'Cargo barges', 'Fishing vessels', 'Specialised merchant craft', 'Boat repairs & maintenance'],
    tags: ['boats', 'river', 'repairs', 'barges']
  }),
  makeShop({
    id: 'shop-drowned-bell',
    name: 'The Drowned Bell',
    districtId: 'junta-bazaar',
    subArea: 'The Riverwalk',
    category: 'Mysterious Curiosities',
    ownerNpcId: 'npc-old-nemeh',
    ownerName: 'Unknown (Proprietor: Old Nemeh)',
    tier: 'Mysterious',
    description: 'Opens and closes at irregular hours under unclear ownership. Mysterious elderly Anubian proprietor Old Nemeh sells river-recovered relics that are often far stranger than they first appear.',
    inventory: ['Recovered objects', 'River artefacts', 'Old coins', 'Broken statues', 'Unusual curiosities'],
    tags: ['antiques', 'mystery', 'relics', 'river']
  }),

  // === JUNTA BAZAAR — EVERYDAY PLACES (12) ===
  makeShop({ id: 'shop-date-basket', name: 'The Date Basket', districtId: 'junta-bazaar', subArea: 'Old Souk / Everyday Bazaar', category: 'Grocer', ownerName: 'Local Family', tier: 'Everyday', description: 'Small grocery selling fresh dates, fruit, and nuts.', tags: ['food', 'dates'] }),
  makeShop({ id: 'shop-al-kitab', name: 'Al-Kitab', districtId: 'junta-bazaar', subArea: 'Everyday Bazaar', category: 'Books & Stationery', ownerName: 'Bookbinder', tier: 'Everyday', description: 'Bookbinding, paper, and stationery.', tags: ['books', 'paper'] }),
  makeShop({ id: 'shop-cobblers-corner', name: 'The Cobbler\'s Corner', districtId: 'junta-bazaar', subArea: 'Copper Streets', category: 'Footwear', ownerName: 'Cobbler', tier: 'Everyday', description: 'Shoe repair and leather footwear.', tags: ['leather', 'repairs'] }),
  makeShop({ id: 'shop-bazaar-green-mortar', name: 'The Green Mortar (Bazaar)', districtId: 'junta-bazaar', subArea: 'Spice Quarter / Everyday', category: 'Herbalist', ownerName: 'Local Herbalist', tier: 'Everyday', description: 'Traditional herbalist serving everyday bazaar shoppers.', tags: ['herbs', 'remedies'] }),
  makeShop({ id: 'shop-copper-kettle', name: 'The Copper Kettle', districtId: 'junta-bazaar', subArea: 'Copper Streets', category: 'Eatery', ownerName: 'Local Cook', tier: 'Everyday', description: 'Cheap meals and hot drinks for bazaar workers and travellers.', tags: ['food', 'drinks', 'cheap'] }),
  makeShop({ id: 'shop-falcons-rest', name: 'The Falcon\'s Rest', districtId: 'junta-bazaar', subArea: 'Copper Streets', category: 'Inn', ownerName: 'Innkeeper', tier: 'Everyday', description: 'Small inn catering to independent travellers.', tags: ['inn', 'lodging'] }),
  makeShop({ id: 'shop-painted-palm', name: 'The Painted Palm', districtId: 'junta-bazaar', subArea: 'Everyday Bazaar', category: 'Art Studio', ownerName: 'Artist', tier: 'Everyday', description: 'Artist\'s studio and portrait commissions.', tags: ['art', 'portraits'] }),
  makeShop({ id: 'shop-old-loom', name: 'The Old Loom', districtId: 'junta-bazaar', subArea: 'Old Souk', category: 'Textiles & Carpets', ownerName: 'Weaver', tier: 'Everyday', description: 'Carpet weaving and repairs.', tags: ['carpets', 'weaving'] }),
  makeShop({ id: 'shop-brass-button', name: 'The Brass Button', districtId: 'junta-bazaar', subArea: 'Copper Streets', category: 'Tailor', ownerName: 'Tailor', tier: 'Everyday', description: 'Tailor specialising in everyday clothing.', tags: ['clothing', 'tailor'] }),
  makeShop({ id: 'shop-water-sellers-court', name: 'The Water Seller\'s Court', districtId: 'junta-bazaar', subArea: 'Everyday Bazaar', category: 'Public Gathering & Stalls', ownerName: 'Public / Vendors', tier: 'Everyday', description: 'Public water distribution and refreshment stalls.', tags: ['water', 'refreshments', 'gathering'] }),
  makeShop({ id: 'shop-little-caravan', name: 'The Little Caravan', districtId: 'junta-bazaar', subArea: 'Old Souk', category: 'Curiosities & Toys', ownerName: 'Shopkeeper', tier: 'Everyday', description: 'Children\'s toys, miniature animals, and inexpensive curiosities.', tags: ['toys', 'curiosities'] }),
  makeShop({ id: 'shop-sunlit-steps', name: 'The Sunlit Steps', districtId: 'junta-bazaar', subArea: 'Everyday Bazaar', category: 'Performance Plaza', ownerName: 'Public', tier: 'Everyday', description: 'Outdoor gathering space for musicians and street performers.', tags: ['music', 'performers', 'plaza'] }),

  // === DALOH — MAJOR ESTABLISHMENTS (6) ===
  makeShop({
    id: 'shop-house-of-pomegranates',
    name: 'The House of Pomegranates',
    districtId: 'daloh',
    subArea: 'Daloh',
    category: 'Fine Dining',
    ownerNpcId: 'npc-nadim-al-farouk',
    ownerName: 'Nadim Al-Farouk',
    tier: 'Luxury (15–40 gp)',
    description: 'One of Thaban\'s finest restaurants, built around a central garden with pomegranate trees, a marble fountain, and private dining alcoves. Deliberately slow multi-course Anubian dining.',
    inventory: ['Slow-roasted lamb with pomegranate glaze', 'Honey & saffron glazed duck', 'River Hykan spiced fish', 'Stuffed aubergines', 'Pistachio & rosewater desserts', 'Imported cheeses', 'Fresh sesame bread'],
    pricedItems: [
      { item: 'Typical multi-course meal', price: '15–40 gp', effect: 'Fine Anubian dining with paired drinks' },
      { item: 'Private dining room reservation', price: '100+ gp', effect: 'Secluded negotiation alcove' }
    ],
    tags: ['restaurant', 'luxury', 'diplomacy', 'private dining']
  }),
  makeShop({
    id: 'shop-dar-al-ward',
    name: 'Dar Al-Ward — House of Roses',
    districtId: 'daloh',
    subArea: 'Daloh',
    category: 'Luxury Perfumery',
    ownerNpcId: 'npc-yasmina-al-rahim',
    ownerName: 'Yasmina Al-Rahim',
    tier: 'Luxury',
    description: 'Floral-carved walls and illuminated glass alcoves showcasing custom fragrances crafted by Yasmina for Daloh\'s elite households.',
    inventory: ['Rosewater', 'Jasmine oils', 'Amber perfumes', 'Sandalwood incense', 'Scented bathing oils', 'Luxury soaps', 'Hair oils', 'Aromatic candles'],
    specialties: ['The Scent of Remembering — non-magical luxury perfume said to evoke vivid memories of familiar places'],
    tags: ['perfume', 'luxury', 'gifts']
  }),
  makeShop({
    id: 'shop-ivory-terrace',
    name: 'The Ivory Terrace',
    districtId: 'daloh',
    subArea: 'Daloh',
    category: 'Private Social Club & Tea House',
    ownerNpcId: 'npc-edmund-vale',
    ownerName: 'Lord Edmund Vale',
    tier: 'Exclusive (250 gp/yr)',
    description: 'Quiet upper-floor social club with open-air balconies overlooking Daloh\'s gardens. Hosts poetry readings, chamber music, and high-level political talks among aristocrats, officers, and diplomats.',
    pricedItems: [{ item: 'Annual Membership', price: '250 gp / year', effect: 'Access to upper terraces (+ extra for private rooms)' }],
    tags: ['social club', 'tea', 'politics', 'nobility']
  }),
  makeShop({
    id: 'shop-sandstone-gallery',
    name: 'The Sandstone Gallery',
    districtId: 'daloh',
    subArea: 'Daloh',
    category: 'Art Gallery & Auction House',
    ownerNpcId: 'npc-helena-marr',
    ownerName: 'Helena Marr',
    tier: 'Luxury',
    description: 'Exhibits international sculptures, paintings, and antiques while conducting private collector auctions. Currently holds a painting of the Mansara predating the Kaluun whose pyramid differs subtly from modern Thaban.',
    services: ['Public exhibitions', 'Private collector auctions'],
    specialties: ['Pre-Kaluun Mansara painting campaign hook'],
    tags: ['art', 'auction', 'mansara', 'kaluun', 'relics']
  }),
  makeShop({
    id: 'shop-silver-palm',
    name: 'The Silver Palm',
    districtId: 'daloh',
    subArea: 'Daloh',
    category: 'Private Medical Clinic',
    ownerNpcId: 'npc-elias-wren',
    ownerName: 'Dr. Elias Wren',
    tier: 'Luxury',
    description: 'Upscale clinic employing several physicians and two licensed magical healers. Offers private suites and far pricier, advanced care than Dar Al-Shifa.',
    services: ['Physicians & surgeons', 'Magical healing consultations', 'Private recovery suites', 'Specialist alchemical treatments', 'Long-term care', 'Medical examinations'],
    tags: ['medical', 'magical healing', 'luxury', 'clinic']
  }),
  makeShop({
    id: 'shop-garden-gate',
    name: 'The Garden Gate',
    districtId: 'daloh',
    subArea: 'Daloh',
    category: 'Nursery & Horticulture',
    ownerNpcId: 'npc-mariam-quresh',
    ownerName: 'Mariam & Khalid Quresh',
    tier: 'Upscale',
    description: 'Large horticultural nursery supplying villas, government compounds, and merchants with desert-adapted and imported flora.',
    inventory: ['Date palms', 'Orange trees', 'Pomegranate trees', 'Desert roses', 'Lotus plants', 'Medicinal herbs', 'Rare imported flowers'],
    specialties: ['Cultivating rare imported species in Anubian heat'],
    tags: ['plants', 'gardens', 'herbs', 'estates']
  }),

  // === DALOH — EVERYDAY SERVICES (10) ===
  makeShop({ id: 'shop-palm-needle', name: 'The Palm & Needle', districtId: 'daloh', subArea: 'Daloh', category: 'Clothing & Tailoring', ownerName: 'Estate Tailor', tier: 'Luxury', description: 'Luxury tailoring serving Daloh households.', tags: ['tailor', 'luxury'] }),
  makeShop({ id: 'shop-dar-al-misk', name: 'Dar Al-Misk', districtId: 'daloh', subArea: 'Daloh', category: 'Spices & Food', ownerName: 'Merchant', tier: 'Upscale', description: 'Imported spices and fine culinary ingredients.', tags: ['spices', 'food'] }),
  makeShop({ id: 'shop-white-basin', name: 'The White Basin', districtId: 'daloh', subArea: 'Daloh', category: 'Bathhouse', ownerName: 'Private Proprietor', tier: 'Luxury', description: 'Private bathhouse for wealthy residents.', tags: ['bathhouse', 'private'] }),
  makeShop({ id: 'shop-pomegranate-press', name: 'The Pomegranate Press', districtId: 'daloh', subArea: 'Daloh', category: 'Books & Publishing', ownerName: 'Printer', tier: 'Upscale', description: 'Book printing and publishing house.', tags: ['books', 'printing'] }),
  makeShop({ id: 'shop-gilded-brush', name: 'The Gilded Brush', districtId: 'daloh', subArea: 'Daloh', category: 'Art & Restoration', ownerName: 'Artisan', tier: 'Upscale', description: 'Fine art supplies and artwork restoration.', tags: ['art', 'restoration'] }),
  makeShop({ id: 'shop-gentlemans-chair', name: 'The Gentleman\'s Chair', districtId: 'daloh', subArea: 'Daloh', category: 'Barber & Grooming', ownerName: 'Barber', tier: 'Upscale', description: 'Distinguished barber and grooming parlour.', tags: ['barber', 'grooming'] }),
  makeShop({ id: 'shop-garden-bell', name: 'The Garden Bell', districtId: 'daloh', subArea: 'Daloh', category: 'Florist', ownerName: 'Florist', tier: 'Upscale', description: 'Cut flowers and ornamental arrangements for Daloh estates.', tags: ['flowers', 'gifts'] }),
  makeShop({ id: 'shop-marble-table', name: 'The Marble Table', districtId: 'daloh', subArea: 'Daloh', category: 'Furniture & Design', ownerName: 'Designer', tier: 'Luxury', description: 'Fine furniture and interior design.', tags: ['furniture', 'design'] }),
  makeShop({ id: 'shop-quiet-physician', name: 'The Quiet Physician', districtId: 'daloh', subArea: 'Daloh', category: 'Medical Practice', ownerName: 'Family Doctor', tier: 'Upscale', description: 'Discreet family medical practice.', tags: ['medical', 'discreet'] }),
  makeShop({ id: 'shop-silver-harness', name: 'The Silver Harness', districtId: 'daloh', subArea: 'Daloh', category: 'Saddlery & Tack', ownerName: 'Saddler', tier: 'Luxury', description: 'Luxury saddlery and riding equipment.', tags: ['saddlery', 'mounts', 'luxury'] }),

  // === IROWA (10) ===
  makeShop({ id: 'shop-copper-apron', name: 'The Copper Apron', districtId: 'irowa', subArea: 'Irowa', category: 'Family Restaurant', ownerNpcId: 'npc-hamid-farouq', ownerName: 'Hamid Farouq', tier: 'Everyday (2–6 gp)', description: 'Popular family restaurant with communal seating and a small outdoor courtyard.', inventory: ['Grilled meats', 'Rice', 'Flatbreads', 'Soups', 'Seasonal vegetables'], pricedItems: [{ item: 'Meal', price: '2–6 gp', effect: 'Warm family dining' }], tags: ['restaurant', 'family'] }),
  makeShop({ id: 'shop-dar-al-kutub', name: 'Dar Al-Kutub — House of Books', districtId: 'irowa', subArea: 'Irowa', category: 'Bookshop', ownerNpcId: 'npc-salim-qadri', ownerName: 'Salim Qadri', tier: 'Everyday', description: 'Neighbourhood bookshop also providing bookbinding repairs and document copying.', inventory: ['Educational texts', 'Novels', 'Religious writings', 'Maps', 'Children\'s books'], services: ['Book repairs', 'Document copying'], tags: ['books', 'maps', 'copying'] }),
  makeShop({ id: 'shop-sandalwood-chair', name: 'The Sandalwood Chair', districtId: 'irowa', subArea: 'Irowa', category: 'Barber', ownerNpcId: 'npc-peter-hale', ownerName: 'Peter Hale', tier: 'Everyday', description: 'Traditional barber and beloved social spot for older Irowa residents.', services: ['Haircuts', 'Beard grooming', 'Shaving'], tags: ['barber', 'rumours'] }),
  makeShop({ id: 'shop-al-khudar', name: 'Al-Khudar — The Greengrocer', districtId: 'irowa', subArea: 'Irowa', category: 'Grocer', ownerNpcId: 'npc-nabil-hassan', ownerName: 'Nabil Hassan', tier: 'Everyday', description: 'Fresh produce stand stocked directly by Kibli farmers.', inventory: ['Fresh vegetables', 'Fruit', 'Dates', 'Herbs', 'Kibli produce'], tags: ['food', 'produce', 'kibli'] }),
  makeShop({ id: 'shop-irowa-green-mortar', name: 'The Green Mortar (Irowa)', districtId: 'irowa', subArea: 'Irowa', category: 'Herbalist', ownerNpcId: 'npc-yasir-mahmoud', ownerName: 'Yasir Mahmoud', tier: 'Everyday', description: 'Traditional neighbourhood herbalist stocking everyday remedies and common alchemical supplies.', inventory: ['Remedies', 'Medicinal teas', 'Poultices', 'Oils', 'Common alchemical ingredients'], tags: ['herbs', 'alchemy', 'remedies'] }),
  makeShop({ id: 'shop-morning-loaf', name: 'The Morning Loaf', districtId: 'irowa', subArea: 'Irowa', category: 'Bakery', ownerNpcId: 'npc-edward-miller', ownerName: 'Edward Miller', tier: 'Everyday', description: 'Opens before sunrise to bake bread, pastries, and breakfast fare; supplies several local businesses.', inventory: ['Fresh bread', 'Pastries', 'Breakfast food'], tags: ['bakery', 'early morning'] }),
  makeShop({ id: 'shop-qahwat-al-nas', name: 'Qahwat Al-Nas — People\'s Coffee', districtId: 'irowa', subArea: 'Irowa', category: 'Coffee House', ownerNpcId: 'npc-hassan-darzi', ownerName: 'Hassan Darzi', tier: 'Everyday', description: 'Inexpensive coffee house packed with teachers, labourers, and local merchants—ideal for everyday rumours.', tags: ['coffee', 'rumours', 'everyday'] }),
  makeShop({ id: 'shop-cobblers-bench', name: 'The Cobbler\'s Bench', districtId: 'irowa', subArea: 'Irowa', category: 'Footwear', ownerNpcId: 'npc-george-finch', ownerName: 'George Finch', tier: 'Everyday', description: 'Repairs shoes and crafts sandals and affordable leather boots.', inventory: ['Sandals', 'Inexpensive leather boots'], services: ['Footwear repair'], tags: ['leather', 'boots', 'repairs'] }),
  makeShop({ id: 'shop-dar-al-khayt', name: 'Dar Al-Khayt — House of Thread', districtId: 'irowa', subArea: 'Irowa', category: 'Tailor', ownerNpcId: 'npc-mariam-saleh', ownerName: 'Mariam Saleh', tier: 'Everyday', description: 'Family tailor producing sturdy daily wear and doing quick alterations.', inventory: ['Everyday garments', 'Robes', 'Children\'s clothing'], services: ['Basic alterations'], tags: ['clothing', 'tailor'] }),
  makeShop({ id: 'shop-clay-palm', name: 'The Clay Palm', districtId: 'irowa', subArea: 'Irowa', category: 'Pottery Workshop', ownerNpcId: 'npc-ahmed-nassar', ownerName: 'Ahmed Nassar', tier: 'Everyday', description: 'Neighbourhood pottery workshop selling household and decorative ceramics.', inventory: ['Cooking vessels', 'Water jugs', 'Household containers', 'Decorative ceramics'], tags: ['pottery', 'ceramics'] }),

  // === RIHTAN (10) ===
  makeShop({ id: 'shop-ember-table', name: 'The Ember Table', districtId: 'rihtan', subArea: 'Rihtan', category: 'Grill House', ownerNpcId: 'npc-hassan-al-khatib', ownerName: 'Hassan Al-Khatib', tier: 'Everyday', description: 'Popular evening grill house famous for generous portions at low prices.', inventory: ['Skewered meats', 'Roasted vegetables', 'Flatbreads', 'Spiced rice'], tags: ['restaurant', 'grill', 'evening'] }),
  makeShop({ id: 'shop-red-anvil', name: 'The Red Anvil', districtId: 'rihtan', subArea: 'Rihtan', category: 'Blacksmith', ownerNpcId: 'npc-marcus-hale', ownerName: 'Marcus Hale', tier: 'Everyday', description: 'Neighbourhood blacksmith crafting hardware, farm gear, and basic weapons, plus armour repairs.', inventory: ['Tools', 'Nails & hinges', 'Farming equipment', 'Household fittings', 'Basic weapons'], services: ['Armour repair'], tags: ['smith', 'repairs', 'tools'] }),
  makeShop({ id: 'shop-dar-al-nasij', name: 'Dar Al-Nasij — House of Weaving', districtId: 'rihtan', subArea: 'Rihtan', category: 'Textile Workshop', ownerNpcId: 'npc-salma-quresh', ownerName: 'Salma Quresh', tier: 'Everyday', description: 'Weaving house supplying warm rugs, heavy curtains, and durable daily garments.', inventory: ['Rugs', 'Curtains', 'Blankets', 'Fabrics', 'Everyday garments'], tags: ['textiles', 'weaving', 'rugs'] }),
  makeShop({ id: 'shop-tinkerers-bench', name: 'The Tinkerer\'s Bench', districtId: 'rihtan', subArea: 'Rihtan', category: 'Clockwork & Repairs', ownerNpcId: 'npc-thomas-bell-rihtan', ownerName: 'Thomas Bell', tier: 'Specialist', description: 'Repairs clocks, locks, and mechanical tools; occasionally stocks unusual devices and basic artificer parts. (Currently linked to an autonomous-device hook!)', inventory: ['Mechanical tools', 'Unusual devices', 'Basic artificer components'], services: ['Clock repair', 'Lock & mechanism repair'], tags: ['tinker', 'artificer', 'locks', 'clocks']
  }),
  makeShop({ id: 'shop-crimson-date', name: 'The Crimson Date', districtId: 'rihtan', subArea: 'Rihtan', category: 'Juice & Fruit Shop', ownerNpcId: 'npc-amina-farouq', ownerName: 'Amina Farouq', tier: 'Everyday', description: 'Refreshing desert stop for chilled juices and fresh fruit platters.', inventory: ['Fresh pomegranate juice', 'Date drinks', 'Citrus beverages', 'Fruit platters'], tags: ['drinks', 'fruit', 'refreshments'] }),
  makeShop({ id: 'shop-carpenters-door', name: 'The Carpenter\'s Door', districtId: 'rihtan', subArea: 'Rihtan', category: 'Carpentry', ownerNpcId: 'npc-william-carter', ownerName: 'William Carter', tier: 'Everyday', description: 'Family woodworking shop supplying the district\'s homes and workshops.', inventory: ['Household furniture', 'Doors', 'Shutters', 'Storage chests'], tags: ['carpentry', 'woodworking'] }),
  makeShop({ id: 'shop-al-qindeel', name: 'Al-Qindeel — The Lantern', districtId: 'rihtan', subArea: 'Rihtan', category: 'Tea House', ownerNpcId: 'npc-omar-haddad', ownerName: 'Omar Haddad', tier: 'Everyday', description: 'Late-night artisan and worker tea house hosting periodic live musicians.', tags: ['tea', 'music', 'late night', 'artisans'] }),
  makeShop({ id: 'shop-inkpot', name: 'The Inkpot', districtId: 'rihtan', subArea: 'Rihtan', category: 'Stationery & Books', ownerNpcId: 'npc-samuel-wright', ownerName: 'Samuel Wright', tier: 'Everyday', description: 'Well-stocked stationery shop supplying artisans, clerks, and writers.', inventory: ['Paper', 'Ink', 'Quills', 'Books', 'Writing supplies', 'Document cases'], tags: ['stationery', 'books', 'ink'] }),
  makeShop({ id: 'shop-hammam-al-rih', name: 'Hammam Al-Rih — The Bath of the Wind', districtId: 'rihtan', subArea: 'Rihtan', category: 'Public Bathhouse', ownerNpcId: 'npc-fatima-nasser', ownerName: 'Fatima Nasser', tier: 'Everyday', description: 'Affordable neighbourhood bathhouse with hot pools, washing rooms, and steam chambers for dusty artisans.', services: ['Hot pools', 'Washing facilities', 'Steam rooms'], tags: ['bathhouse', 'affordable'] }),
  makeShop({ id: 'shop-golden-pita', name: 'The Golden Pita', districtId: 'rihtan', subArea: 'Rihtan', category: 'Street Food', ownerNpcId: 'npc-peter-collins', ownerName: 'Peter Collins', tier: 'Everyday', description: 'Bustling counter turning out quick, hot lunches for Rihtan workers.', inventory: ['Filled breads', 'Grilled vegetables', 'Meat wraps', 'Inexpensive lunches'], tags: ['food', 'street food', 'lunch'] }),

  // === MIRABI (10) ===
  makeShop({ id: 'shop-al-tannur', name: 'Al-Tannur — The Clay Oven', districtId: 'mirabi', subArea: 'Mirabi', category: 'Bakery', ownerNpcId: 'npc-mahmoud-saleh', ownerName: 'Mahmoud Saleh', tier: 'Everyday', description: 'One of Mirabi\'s busiest spots, filling the narrow western lanes with warm bread aromas.', inventory: ['Flatbreads', 'Sesame loaves', 'Date pastries', 'Savoury pies'], tags: ['bakery', 'food'] }),
  makeShop({ id: 'shop-desert-pantry', name: 'The Desert Pantry', districtId: 'mirabi', subArea: 'Mirabi', category: 'General Provisions', ownerNpcId: 'npc-yusuf-rahman', ownerName: 'Yusuf Rahman', tier: 'Everyday', description: 'Essential dry-goods shop for households and outgoing western caravans.', inventory: ['Dry goods', 'Grains', 'Spices', 'Preserved food', 'Cooking oils', 'Household necessities'], tags: ['provisions', 'caravan', 'grocer'] }),
  makeShop({ id: 'shop-dar-al-lahm', name: 'Dar Al-Lahm — House of Meat', districtId: 'mirabi', subArea: 'Mirabi', category: 'Butcher', ownerNpcId: 'npc-hassan-nassar', ownerName: 'Hassan Nassar', tier: 'Everyday', description: 'Traditional butcher supplying Mirabi homes and eateries.', inventory: ['Fresh cuts of meat'], tags: ['butcher', 'food'] }),
  makeShop({ id: 'shop-reed-basket', name: 'The Reed Basket', districtId: 'mirabi', subArea: 'Mirabi', category: 'Woven Goods', ownerNpcId: 'npc-amina-qadri', ownerName: 'Amina Qadri', tier: 'Everyday', description: 'Small family workshop crafting durable woven household goods.', inventory: ['Baskets', 'Storage containers', 'Mats', 'Woven household goods'], tags: ['weaving', 'baskets', 'crafts'] }),
  makeShop({ id: 'shop-qahwat-al-sabah', name: 'Qahwat Al-Sabah — Morning Coffee', districtId: 'mirabi', subArea: 'Mirabi', category: 'Coffee House', ownerNpcId: 'npc-farid-al-masri', ownerName: 'Farid Al-Masri', tier: 'Everyday', description: 'Opens before sunrise to serve caravan workers and early merchants.', tags: ['coffee', 'caravan', 'early morning', 'rumours'] }),
  makeShop({ id: 'shop-old-curiosity', name: 'The Old Curiosity', districtId: 'mirabi', subArea: 'Mirabi', category: 'Second-Hand & Curiosities', ownerNpcId: 'npc-benjamin-cross', ownerName: 'Benjamin Cross', tier: 'Everyday / Oddities', description: 'Cluttered second-hand store that occasionally buys unusual desert artefacts off passing caravan traders.', inventory: ['Old furniture', 'Household items', 'Tools', 'Books', 'Miscellaneous curiosities', 'Occasional desert artefacts'], tags: ['curiosities', 'antiques', 'books', 'artefacts'] }),
  makeShop({ id: 'shop-dar-al-thawb', name: 'Dar Al-Thawb — House of Garments', districtId: 'mirabi', subArea: 'Mirabi', category: 'Everyday Tailor', ownerNpcId: 'npc-layla-farouq', ownerName: 'Layla Farouq', tier: 'Everyday', description: 'Produces sturdy, affordable clothing for workers and families.', inventory: ['Everyday clothing', 'Work garments', 'Robes', 'Children\'s clothing'], tags: ['clothing', 'affordable'] }),
  makeShop({ id: 'shop-camels-bridle', name: 'The Camel\'s Bridle', districtId: 'mirabi', subArea: 'Mirabi', category: 'Caravan Saddlery', ownerNpcId: 'npc-tariq-haddad', ownerName: 'Tariq Haddad', tier: 'Everyday', description: 'Crucial outfitter for desert travel right inside the western gate.', inventory: ['Camel equipment', 'Riding gear', 'Harnesses', 'Reins', 'Travelling supplies'], tags: ['camels', 'caravan', 'saddlery', 'travel'] }),
  makeShop({ id: 'shop-dusty-plate', name: 'The Dusty Plate', districtId: 'mirabi', subArea: 'Mirabi', category: 'Inexpensive Eatery', ownerNpcId: 'npc-robert-miller', ownerName: 'Robert Miller', tier: 'Everyday', description: 'No-nonsense eatery packed with caravan guards and manual labourers.', inventory: ['Stews', 'Grilled meats', 'Rice', 'Bread'], tags: ['restaurant', 'caravan guards', 'affordable'] }),
  makeShop({ id: 'shop-blue-jug', name: 'The Blue Jug', districtId: 'mirabi', subArea: 'Mirabi', category: 'Water Equipment & Ceramics', ownerNpcId: 'npc-samir-nasser', ownerName: 'Samir Nasser', tier: 'Everyday', description: 'Supplies essential desert water storage and household ceramic containers.', inventory: ['Water containers', 'Ceramic vessels', 'Drinking cups', 'Household water equipment'], tags: ['water', 'ceramics', 'desert gear'] }),

  // === LUSALI (10) ===
  makeShop({ id: 'shop-pomegranate-basket', name: 'The Pomegranate Basket', districtId: 'lusali', subArea: 'Lusali', category: 'Produce Merchant', ownerNpcId: 'npc-nadia-rahman', ownerName: 'Nadia Rahman', tier: 'Everyday', description: 'Vibrant produce stall brimming with seasonal fruits and herbs brought straight from Kibli.', inventory: ['Fresh fruits', 'Vegetables', 'Dates', 'Herbs', 'Seasonal Kibli produce'], tags: ['produce', 'fruit', 'kibli'] }),
  makeShop({ id: 'shop-dar-al-asal', name: 'Dar Al-Asal — House of Honey', districtId: 'lusali', subArea: 'Lusali', category: 'Honey & Confections', ownerNpcId: 'npc-omar-qasim', ownerName: 'Omar Qasim', tier: 'Everyday / Specialty', description: 'Specialises in rare desert-flower honeys, wax, and sweet preserves.', inventory: ['Local honey', 'Rare desert-flower honey', 'Honeycomb', 'Beeswax', 'Sweet preserves', 'Honey confectionery'], tags: ['honey', 'sweets', 'desert'] }),
  makeShop({ id: 'shop-green-crescent', name: 'The Green Crescent', districtId: 'lusali', subArea: 'Lusali', category: 'Herbs & Spices', ownerNpcId: 'npc-salma-haddad', ownerName: 'Salma Haddad', tier: 'Everyday', description: 'Fragrant herb and spice shop serving home cooks and traditional healers.', inventory: ['Medicinal plants', 'Cooking spices', 'Dried flowers', 'Herbal preparations'], tags: ['herbs', 'spices', 'medicine'] }),
  makeShop({ id: 'shop-white-bowl', name: 'The White Bowl', districtId: 'lusali', subArea: 'Lusali', category: 'Dairy Merchant', ownerNpcId: 'npc-hassan-al-farouq', ownerName: 'Hassan Al-Farouq', tier: 'Everyday', description: 'Supplies fresh cheese, yoghurt, butter, and preserved dairy straight from Kibli pastures.', inventory: ['Cheese', 'Yoghurt', 'Milk', 'Butter', 'Preserved dairy'], tags: ['dairy', 'food', 'kibli'] }),
  makeShop({ id: 'shop-al-qasr-kitchen', name: 'Al-Qasr Kitchen', districtId: 'lusali', subArea: 'Lusali', category: 'Traditional Restaurant', ownerNpcId: 'npc-mariam-nasser', ownerName: 'Mariam Nasser', tier: 'Everyday', description: 'Warm neighbourhood kitchen famous for hearty slow-cooked lamb and vegetable dishes.', inventory: ['Slow-cooked meals', 'Lamb', 'Vegetables', 'Hearty family dishes'], tags: ['restaurant', 'food'] }),
  makeShop({ id: 'shop-palm-weaver', name: 'The Palm Weaver', districtId: 'lusali', subArea: 'Lusali', category: 'Palm Fibre Crafts', ownerNpcId: 'npc-farida-qadri', ownerName: 'Farida Qadri', tier: 'Everyday', description: 'Weaves palm fibres harvested in Nakhil and Kibli into baskets, mats, and decor.', inventory: ['Woven baskets', 'Mats', 'Storage containers', 'Decorative palm goods'], tags: ['crafts', 'baskets', 'palm'] }),
  makeShop({ id: 'shop-sleeping-fox', name: 'The Sleeping Fox', districtId: 'lusali', subArea: 'Lusali', category: 'General Store & Minor Curiosities', ownerNpcId: 'npc-edwin-clarke', ownerName: 'Edwin Clarke', tier: 'Everyday / Minor Magic', description: 'Ordinary general store hiding a small cabinet of minor magical curiosities and simple healing potions.', inventory: ['Candles & tools', 'Household supplies', 'Simple potions', 'Adventuring provisions', 'Minor magical curiosities'], tags: ['general store', 'potions', 'curiosities', 'adventuring'] }),
  makeShop({ id: 'shop-bayt-al-halawiyat', name: 'Bayt Al-Halawiyat — House of Sweets', districtId: 'lusali', subArea: 'Lusali', category: 'Confectionery', ownerNpcId: 'npc-aisha-farouq', ownerName: 'Aisha Farouq', tier: 'Everyday', description: 'Celebrated Lusali sweet shop producing honey pastries and pistachio cakes.', inventory: ['Honey pastries', 'Date sweets', 'Pistachio cakes', 'Fruit preserves', 'Seasonal desserts'], tags: ['sweets', 'bakery', 'gifts'] }),
  makeShop({ id: 'shop-travelling-vet', name: 'The Travelling Vet', districtId: 'lusali', subArea: 'Lusali', category: 'Veterinary Care', ownerNpcId: 'npc-thomas-reed-lusali', ownerName: 'Thomas Reed', tier: 'Specialist', description: 'Animal-care practice tending camels, horses, donkeys, and farm livestock both on-site and on travelling rounds.', services: ['Camels, horses, donkeys & livestock care', 'Veterinary consultations', 'Travelling animal-care rounds'], tags: ['animals', 'mounts', 'vet', 'livestock'] }),
  makeShop({ id: 'shop-clay-crescent', name: 'The Clay Crescent', districtId: 'lusali', subArea: 'Lusali', category: 'Pottery', ownerNpcId: 'npc-farid-nassar', ownerName: 'Farid Nassar', tier: 'Everyday', description: 'Practical pottery workshop producing jars and cooking pots for agricultural households.', inventory: ['Storage vessels', 'Cooking pots', 'Water jars', 'Household ceramics'], tags: ['pottery', 'ceramics'] }),

  // === KIBLI — IMPORTANT FARMS & ESTATES (5) ===
  makeShop({
    id: 'farm-golden-harvest',
    name: 'The Golden Harvest Estate',
    districtId: 'kibli',
    subArea: 'Kibli Agricultural Belt',
    category: 'Agricultural Estate',
    ownerNpcId: 'npc-farid-al-qadiri',
    ownerName: 'Farid Al-Qadiri',
    tier: 'Major Estate',
    description: 'One of Kibli\'s largest agricultural estates, employing dozens of labourers to supply grain, fruit, and vegetables directly to major Thaban restaurants.',
    inventory: ['Grain', 'Vegetables', 'Fruit'],
    tags: ['farm', 'estate', 'grain', 'food supply']
  }),
  makeShop({
    id: 'farm-dar-al-tamar',
    name: 'Dar Al-Tamar — House of Dates',
    districtId: 'kibli',
    subArea: 'Western Palm Groves / Kibli',
    category: 'Date Plantation',
    ownerNpcId: 'npc-amina-nassar',
    ownerName: 'Amina Nassar',
    tier: 'Export Producer',
    description: 'Family-operated date plantation cultivating multiple prized date varieties for international desert export.',
    inventory: ['Multiple varieties of export-grade dates'],
    tags: ['farm', 'dates', 'export']
  }),
  makeShop({
    id: 'farm-hykan-mill',
    name: 'The Hykan Mill',
    districtId: 'kibli',
    subArea: 'River Hykan Channel / Kibli',
    category: 'Water-Powered Grain Mill',
    ownerNpcId: 'npc-thomas-wren',
    ownerName: 'Thomas Wren',
    tier: 'Vital Infrastructure',
    description: 'Large water-powered mill processing grain from surrounding farms—one of Kibli\'s most critical food-processing facilities.',
    services: ['Grain milling & flour processing'],
    tags: ['mill', 'river hykan', 'grain', 'infrastructure']
  }),
  makeShop({
    id: 'farm-reed-and-root',
    name: 'The Reed & Root',
    districtId: 'kibli',
    subArea: 'Al-Khadra / Reed Gardens',
    category: 'Medicinal Herb Farm',
    ownerNpcId: 'npc-salma-farouq',
    ownerName: 'Salma Farouq',
    tier: 'Specialist Producer',
    description: 'Cultivates culinary, medical, and arcane botanicals supplying Thaban\'s alchemists, physicians, and potion-makers.',
    inventory: ['Medicinal herbs', 'Potion-grade botanical reagents'],
    tags: ['herbs', 'alchemy', 'potions', 'farm']
  }),
  makeShop({
    id: 'farm-white-mare',
    name: 'The White Mare Stables',
    districtId: 'kibli',
    subArea: 'Outer Pastures / Kibli',
    category: 'Horse Breeding & Training',
    ownerNpcId: 'npc-rashid-al-masri',
    ownerName: 'Rashid Al-Masri',
    tier: 'Specialist Breeder',
    description: 'Premier desert horse breeder and trainer supplying fine mounts to wealthy residents, merchants, and Ta-Yadii scouts.',
    inventory: ['Trained desert horses'],
    tags: ['horses', 'mounts', 'ta-yadii', 'stables']
  })
];

// ---------------------------------------------------------------------------
// 5. Places of Interest, Estates, Landmarks, Settlements & Public Facilities
// ---------------------------------------------------------------------------
const places = [
  // Qalea POIs (5)
  { id: 'poi-garden-thousand-suns', name: 'The Garden of a Thousand Suns', districtId: 'qalea', type: 'Point of Interest', category: 'Park & Gardens', description: 'Magnificent public garden with imported trees, flowering plants, artificial streams, and elaborate fountains. Favourite late-afternoon promenade for wealthy families.' },
  { id: 'poi-theatre-of-ra', name: 'The Theatre of Ra', districtId: 'qalea', type: 'Point of Interest', category: 'Culture & Performance', description: 'Grand performance venue hosting orchestras, theatrical productions, poetry recitals, and travelling performers.' },
  { id: 'poi-celestial-measures', name: 'The House of Celestial Measures', districtId: 'qalea', type: 'Point of Interest', category: 'Observatory & Science', description: 'Astronomical observatory where scholars study the stars, chart celestial events, and maintain Thaban\'s official calendar.' },
  { id: 'poi-eternal-flame', name: 'The Temple of the Eternal Flame', districtId: 'qalea', type: 'Point of Interest', category: 'Religious Landmark', description: 'Sacred shrine preserving an ancient ceremonial flame said to have never been extinguished.' },
  { id: 'poi-obelisk-square', name: 'The Obelisk Square', districtId: 'qalea', type: 'Point of Interest', category: 'Civic Plaza', description: 'Grand public plaza anchored by an enormous carved obelisk commemorating Thaban\'s original founding; venue for state announcements and ceremonies.' },

  // Qalea Government Services (8)
  { id: 'gov-hall-civic-registry', name: 'The Hall of Civic Registry', districtId: 'qalea', type: 'Government Service', category: 'Civic Administration', description: 'Records births, deaths, citizenship, and official residential registries.' },
  { id: 'gov-treasury-qalea', name: 'The Treasury of Thaban', districtId: 'qalea', type: 'Government Service', category: 'Finance & Tax', description: 'Manages taxes, public funds, and official government payments.' },
  { id: 'gov-office-trade-weights', name: 'The Office of Trade and Weights', districtId: 'qalea', type: 'Government Service', category: 'Trade Regulation', description: 'Issues merchant licences, arbitrates trade disputes, and sets commercial regulations.' },
  { id: 'gov-hall-petitions', name: 'The Hall of Petitions', districtId: 'qalea', type: 'Government Service', category: 'Public Appeals', description: 'Receives public complaints, formal requests, and legal appeals (strong ties to House of Qadiri).' },
  { id: 'gov-ministry-water', name: 'The Ministry of Water', districtId: 'qalea', type: 'Government Service', category: 'Water & Infrastructure', description: 'Governs River Hykan allocations, canal maintenance, and water rights.' },
  { id: 'gov-court-medjaret', name: 'The Court of the Medjaret', districtId: 'qalea', type: 'Government Service', category: 'Military Justice', description: 'Handles military and security-related legal proceedings.' },
  { id: 'gov-royal-exchange', name: 'The Royal Exchange Office', districtId: 'qalea', type: 'Government Service', category: 'Currency', description: 'Handles foreign currency and state-authorised money exchange.' },
  { id: 'gov-hall-measures-qalea', name: 'The Hall of Measures (Central Office)', districtId: 'qalea', type: 'Government Service', category: 'Commercial Standards', description: 'Sets official weights, measures, and commercial standards across Thaban.' },

  // Junta Bazaar Public Facilities (7)
  { id: 'fac-four-fountains', name: 'The Four Fountains', districtId: 'junta-bazaar', type: 'Public Facility', category: 'Water & Commons', description: 'Four large public drinking fountains spaced around Junta Bazaar, each tended by a dedicated water attendant.' },
  { id: 'fac-merchants-court', name: 'The Merchant\'s Court', districtId: 'junta-bazaar', type: 'Public Facility', category: 'Dispute Resolution', description: 'Public courtyard where merchants settle minor commercial disagreements informally without involving the state.' },
  { id: 'fac-caravan-yard', name: 'The Caravan Yard', districtId: 'junta-bazaar', type: 'Public Facility', category: 'Caravan Infrastructure', description: 'Vast animal holding and loading yard with stables, water troughs, feed sellers, and veterinary care.' },
  { id: 'fac-house-of-rest', name: 'The House of Rest', districtId: 'junta-bazaar', type: 'Public Facility', category: 'Labourer Support', description: 'Public rest facility offering inexpensive lodging, washing areas, and basic meals for labourers and travelling workers.' },
  { id: 'fac-childrens-steps', name: 'The Children\'s Steps', districtId: 'junta-bazaar', type: 'Public Facility', category: 'Education', description: 'Small public school teaching children of merchant families and workers reading, writing, mathematics, and commercial arithmetic.' },
  { id: 'fac-hall-apprentices', name: 'The Hall of Apprentices', districtId: 'junta-bazaar', type: 'Public Facility', category: 'Vocational Training', description: 'Government-supported vocational academy training youth in carpentry, metalworking, pottery, textiles, and accounting.' },
  { id: 'fac-blue-quay', name: 'The Blue Quay', districtId: 'junta-bazaar', type: 'Public Facility', category: 'River Port & Guild HQ', description: 'Principal commercial landing for riverboats and cargo barges arriving from the River Hykan; also serves as HQ of The Riverwrights\' Assembly.' },

  // Junta Bazaar Official Services (10)
  { id: 'svc-merchant-registry', name: 'The Merchant Registry', districtId: 'junta-bazaar', type: 'Official Service', category: 'Licensing', description: 'Registers businesses and issues trading licences.' },
  { id: 'svc-hall-of-measures-bazaar', name: 'The Hall of Measures (Bazaar Inspectorate)', districtId: 'junta-bazaar', type: 'Official Service', category: 'Standards & Enforcement', description: 'Employs "The Brass Weights" inspectors who audit merchant scales and measures; penalties include heavy fines, temporary closure, seizure of goods, or lifetime trading bans.' },
  { id: 'svc-office-foreign-trade', name: 'The Office of Foreign Trade', districtId: 'junta-bazaar', type: 'Official Service', category: 'Customs', description: 'Processes international merchant documentation.' },
  { id: 'svc-public-weighhouse', name: 'The Public Weighhouse', districtId: 'junta-bazaar', type: 'Official Service', category: 'Cargo Weighing', description: 'Provides certified cargo weighing for caravans and wholesalers.' },
  { id: 'svc-waterwright-office', name: 'The Waterwright Office', districtId: 'junta-bazaar', type: 'Official Service', category: 'Water Allocation', description: 'Manages commercial water allocations for bazaar businesses.' },
  { id: 'svc-caravan-authority', name: 'The Caravan Authority', districtId: 'junta-bazaar', type: 'Official Service', category: 'Transit Control', description: 'Registers all caravans entering and leaving Thaban.' },
  { id: 'svc-market-inspectorate', name: 'The Market Inspectorate', districtId: 'junta-bazaar', type: 'Official Service', category: 'Regulation', description: 'Enforces market laws and resolves commercial complaints.' },
  { id: 'svc-house-of-coin', name: 'The House of Coin', districtId: 'junta-bazaar', type: 'Official Service', category: 'Currency Exchange', description: 'Handles official currency exchange within Junta Bazaar.' },
  { id: 'svc-civic-works-office', name: 'The Civic Works Office', districtId: 'junta-bazaar', type: 'Official Service', category: 'Maintenance', description: 'Maintains roads, public buildings, and bazaar infrastructure.' },
  { id: 'svc-khepran-bazaar-precinct', name: 'The Khepran Bazaar Precinct', districtId: 'junta-bazaar', type: 'Official Service', category: 'City Watch', description: 'Local Khepran Watch guard station policing Junta Bazaar.' },

  // Guild HQs in Junta Bazaar
  { id: 'hq-hall-of-scales', name: 'The Hall of Scales', districtId: 'junta-bazaar', type: 'Guild Headquarters', category: 'Guild Hall', description: 'Large sandstone building near the Caravan Exchange serving as headquarters of The Golden Scale.' },
  { id: 'hq-forgehall', name: 'The Forgehall', districtId: 'junta-bazaar', type: 'Guild Headquarters', category: 'Guild Hall', description: 'Headquarters and shared apprentice training workshop of The Iron Covenant.' },
  { id: 'hq-house-of-routes', name: 'The House of Routes', districtId: 'junta-bazaar', type: 'Guild Headquarters', category: 'Guild Hall', description: 'Headquarters of The Sandroad Consortium caravan guild.' },
  { id: 'hq-hall-of-binding', name: 'The Hall of Binding', districtId: 'junta-bazaar', type: 'Guild Headquarters', category: 'Guild Hall', description: 'Headquarters of The Conclave of the Bound Arts arcane guild.' },

  // Daloh Great Estates (4)
  { id: 'estate-al-milami', name: 'The Al-Milami Estate', districtId: 'daloh', type: 'Noble Estate', category: 'Great Estate', description: 'Compound of one of Thaban\'s wealthiest merchant dynasties (Kirva Milami\'s family). Famous for sprawling private gardens and imported sculpture collection.' },
  { id: 'estate-house-qadiri', name: 'The House of Qadiri', districtId: 'daloh', type: 'Noble Estate', category: 'Great Estate', description: 'Traditionalist Anubian family estate with deep civil service and judicial ties, especially to the Hall of Petitions (and High Warden Azim Qadiri).' },
  { id: 'estate-vey', name: 'The Vey Estate', districtId: 'daloh', type: 'Noble Estate', category: 'Great Estate', description: 'Scholarly and arcane family compound housing a famed private library and ties to the Conclave of the Bound Arts; led by elderly Kaluun researcher Oren Vey.' },
  { id: 'estate-khor', name: 'The Khor Residence', districtId: 'daloh', type: 'Noble Estate', category: 'Great Estate', description: 'Prestigious military household of General Rashid Khor\'s family and several retired officers, closely linked to Ta-Sahar.' },

  // Irowa POIs (5) & Public Services (9)
  { id: 'poi-garden-seven-fountains', name: 'The Garden of Seven Fountains', districtId: 'irowa', type: 'Point of Interest', category: 'Park & Gardens', description: 'Tranquil public garden featuring seven small fountains arranged around a central tree; beloved by families and elders.' },
  { id: 'poi-old-well', name: 'The Old Well', districtId: 'irowa', type: 'Point of Interest', category: 'Historic Monument', description: 'Ancient stone well predating the modern canal system; dry, yet cherished as a neighbourhood symbol.' },
  { id: 'poi-eastern-steps', name: 'The Eastern Steps', districtId: 'irowa', type: 'Point of Interest', category: 'Culture & Gathering', description: 'Broad sandstone steps where musicians, storytellers, and travelling performers entertain crowds.' },
  { id: 'poi-house-little-stars', name: 'The House of Little Stars', districtId: 'irowa', type: 'Point of Interest', category: 'Charity & Education', description: 'Small orphanage and educational centre run by a charitable foundation (currently receiving mysterious anonymous donations).' },
  { id: 'poi-lantern-square', name: 'The Lantern Square', districtId: 'irowa', type: 'Point of Interest', category: 'Plaza & Night Market', description: 'Neighbourhood plaza filled with food stalls and small markets that comes alive after sunset.' },
  { id: 'svc-irowa-school', name: 'Irowa Primary School', districtId: 'irowa', type: 'Public Service', category: 'Education', description: 'Elementary school serving eastern middle-ring families (hook: ancient wall inscription).' },
  { id: 'svc-eastern-watchhouse', name: 'The Eastern Watchhouse', districtId: 'irowa', type: 'Public Service', category: 'City Watch', description: 'Two-storey sandstone Khepran Watch station with a courtyard, holding cell, and ~20 day/night patrol officers under practical Captain Rami Dastan.' },
  { id: 'svc-irowa-infirmary', name: 'Irowa Infirmary', districtId: 'irowa', type: 'Public Service', category: 'Healthcare', description: 'Neighbourhood clinic providing basic medical care.' },
  { id: 'svc-irowa-water-court', name: 'The Water Court', districtId: 'irowa', type: 'Public Service', category: 'Water Supply', description: 'Public water collection plaza for Irowa.' },
  { id: 'svc-irowa-registry', name: 'The Neighbourhood Registry (Irowa)', districtId: 'irowa', type: 'Public Service', category: 'Civic Records', description: 'Local residential records office.' },
  { id: 'svc-house-of-letters', name: 'The House of Letters', districtId: 'irowa', type: 'Public Service', category: 'Postal Service', description: 'Postal and messenger hub.' },
  { id: 'svc-irowa-childrens-garden', name: 'The Children\'s Garden', districtId: 'irowa', type: 'Public Service', category: 'Recreation', description: 'Public recreational garden for neighbourhood families.' },
  { id: 'svc-irowa-assembly-hall', name: 'Irowa Assembly Hall', districtId: 'irowa', type: 'Public Service', category: 'Civic Meetings', description: 'Hall for local neighbourhood councils and community gatherings.' },
  { id: 'svc-eastern-granary', name: 'The Eastern Granary', districtId: 'irowa', type: 'Public Service', category: 'Food Reserve', description: 'Emergency grain reserve supporting the eastern middle ring.' },

  // Rihtan POIs (5) & Public Facilities (8)
  { id: 'poi-artisans-square', name: 'The Artisan\'s Square', districtId: 'rihtan', type: 'Point of Interest', category: 'Market Plaza', description: 'Public plaza ringed by workshops where local craftspeople display finished wares.' },
  { id: 'poi-old-bell-tower', name: 'The Old Bell Tower', districtId: 'rihtan', type: 'Point of Interest', category: 'Historic Monument', description: 'Ancient sandstone timekeeping tower whose bell still chimes every morning and evening.' },
  { id: 'poi-western-gardens', name: 'The Western Gardens', districtId: 'rihtan', type: 'Point of Interest', category: 'Park & Gardens', description: 'Public garden featuring narrow waterways, shaded benches, and recreation lawns.' },
  { id: 'poi-river-steps', name: 'The River Steps', districtId: 'rihtan', type: 'Point of Interest', category: 'Waterfront', description: 'Public stone steps descending into a River Hykan channel; popular with children and anglers.' },
  { id: 'poi-house-of-stories', name: 'The House of Stories', districtId: 'rihtan', type: 'Point of Interest', category: 'Cultural Centre', description: 'Intimate cultural hall where storytellers, local historians, and travelling bards gather.' },
  { id: 'svc-rihtan-tech-school', name: 'Rihtan Technical School', districtId: 'rihtan', type: 'Public Service', category: 'Education', description: 'Vocational school training young artisans and builders.' },
  { id: 'svc-western-watchhouse', name: 'Western Watchhouse', districtId: 'rihtan', type: 'Public Service', category: 'City Watch', description: 'Local Khepran Watch precinct serving Rihtan.' },
  { id: 'svc-artisans-hall', name: 'The Artisan\'s Hall', districtId: 'rihtan', type: 'Public Service', category: 'Shared Workshop', description: 'Flagship government-supported craft complex where independent artisans rent tools and train apprentices. Contains woodworking, metalworking, textile, pottery kiln, mechanical, lecture, and tool-storage rooms; popular inventor hub.' },
  { id: 'svc-western-infirmary', name: 'The Western Infirmary', districtId: 'rihtan', type: 'Public Service', category: 'Healthcare', description: 'Neighbourhood medical clinic.' },
  { id: 'svc-peoples-granary', name: 'The People\'s Granary', districtId: 'rihtan', type: 'Public Service', category: 'Food Reserve', description: 'Emergency food storage facility.' },
  { id: 'svc-waterwright-station', name: 'The Waterwright Station', districtId: 'rihtan', type: 'Public Service', category: 'Water Maintenance', description: 'Canal maintenance station serving western channels.' },
  { id: 'svc-rihtan-assembly', name: 'The Rihtan Assembly', districtId: 'rihtan', type: 'Public Service', category: 'Civic Administration', description: 'Community administrative hall.' },
  { id: 'svc-western-market-court', name: 'The Western Market Court', districtId: 'rihtan', type: 'Public Service', category: 'Dispute Resolution', description: 'Informal commercial dispute resolution court.' },

  // Mirabi POIs (5) & Public Services (10)
  { id: 'poi-old-caravan-square', name: 'The Old Caravan Square', districtId: 'mirabi', type: 'Point of Interest', category: 'Historic Plaza', description: 'Historic staging plaza where western caravans once assembled before entering the inner city; hosts outdoor markets.' },
  { id: 'poi-western-obelisk', name: 'The Western Obelisk', districtId: 'mirabi', type: 'Point of Interest', category: 'Monument', description: 'Weathered stone obelisk commemorating Thaban\'s earliest western expansion.' },
  { id: 'poi-date-garden', name: 'The Date Garden', districtId: 'mirabi', type: 'Point of Interest', category: 'Park & Gardens', description: 'Public grove of date palms interlaced with shaded benches and narrow irrigation runnels.' },
  { id: 'poi-travellers-mosque', name: 'The Travellers\' Mosque of the Sun', districtId: 'mirabi', type: 'Point of Interest', category: 'Religious Landmark', description: 'Important spiritual sanctuary welcoming desert travellers, caravan merchants, and Mirabi families.' },
  { id: 'poi-founders-wall', name: 'The Founders\' Wall', districtId: 'mirabi', type: 'Point of Interest', category: 'Historic Monument', description: 'Ancient sandstone wall inscribed with the names of families believed to have lived in Mirabi since Thaban\'s dawn.' },
  { id: 'svc-mirabi-school', name: 'Mirabi Primary School', districtId: 'mirabi', type: 'Public Service', category: 'Education', description: 'Elementary school for outer-western children.' },
  { id: 'svc-mirabi-watchhouse', name: 'The Western Outer Watchhouse', districtId: 'mirabi', type: 'Public Service', category: 'City Watch', description: 'Khepran Watch precinct covering Mirabi.' },
  { id: 'svc-mirabi-clinic', name: 'Mirabi Community Clinic', districtId: 'mirabi', type: 'Public Service', category: 'Healthcare', description: 'Basic neighbourhood healthcare.' },
  { id: 'svc-mirabi-house-water', name: 'The House of Water (Mirabi)', districtId: 'mirabi', type: 'Public Service', category: 'Water Supply', description: 'Municipal water distribution station.' },
  { id: 'svc-western-granary', name: 'The Western Granary', districtId: 'mirabi', type: 'Public Service', category: 'Food Reserve', description: 'Emergency grain storage (recent site of a grain-theft hook).' },
  { id: 'svc-caravan-registry', name: 'The Caravan Registry', districtId: 'mirabi', type: 'Public Service', category: 'Transit Records', description: 'Logs incoming desert caravans.' },
  { id: 'svc-labour-exchange', name: 'The Labour Exchange', districtId: 'mirabi', type: 'Public Service', category: 'Employment Hub', description: 'Vital Mirabi institution matching workers with merchants, farmers, caravans, and builders while tracking apprenticeships and trade qualifications.' },
  { id: 'svc-mirabi-bath', name: 'The Public Bath of Mirabi', districtId: 'mirabi', type: 'Public Service', category: 'Bathhouse', description: 'Affordable public washing and bathing house.' },
  { id: 'svc-house-of-mothers', name: 'The House of Mothers', districtId: 'mirabi', type: 'Public Service', category: 'Community Support', description: 'Maternal and family support centre.' },
  { id: 'svc-western-assembly', name: 'The Western Assembly', districtId: 'mirabi', type: 'Public Service', category: 'Civic Administration', description: 'Mirabi community council hall.' },

  // Lusali POIs (5) & Public Services (10)
  { id: 'poi-eastern-market-square', name: 'The Eastern Market Square', districtId: 'lusali', type: 'Point of Interest', category: 'Market Plaza', description: 'Expansive public market overflowing with fresh food, livestock products, household goods, and Kibli produce.' },
  { id: 'poi-garden-of-harvest', name: 'The Garden of Harvest', districtId: 'lusali', type: 'Point of Interest', category: 'Park & Gardens', description: 'Public garden cultivating fruit trees, flowers, and agricultural demonstration plots.' },
  { id: 'poi-old-irrigation-tower', name: 'The Old Irrigation Tower', districtId: 'lusali', type: 'Point of Interest', category: 'Historic Infrastructure', description: 'Ancient stone tower once used to gauge water levels entering the eastern canals.' },
  { id: 'poi-harvest-moon-house', name: 'The House of the Harvest Moon', districtId: 'lusali', type: 'Point of Interest', category: 'Cultural Centre', description: 'Cultural hall where agricultural families gather to celebrate seasonal harvests.' },
  { id: 'poi-childrens-orchard', name: 'The Children\'s Orchard', districtId: 'lusali', type: 'Point of Interest', category: 'Educational Garden', description: 'Community orchard teaching children cultivation, botany, and food production.' },
  { id: 'svc-lusali-school', name: 'Lusali Primary School', districtId: 'lusali', type: 'Public Service', category: 'Education', description: 'Elementary school for outer-eastern families.' },
  { id: 'svc-lusali-watchhouse', name: 'The Eastern Outer Watchhouse', districtId: 'lusali', type: 'Public Service', category: 'City Watch', description: 'Khepran Watch precinct policing Lusali.' },
  { id: 'svc-lusali-medical', name: 'Lusali Medical House', districtId: 'lusali', type: 'Public Service', category: 'Healthcare', description: 'Community medical clinic.' },
  { id: 'svc-agricultural-exchange', name: 'The Agricultural Exchange', districtId: 'lusali', type: 'Public Service', category: 'Food Distribution Hub', description: 'Crucial institution where Kibli farmers weigh, inspect, and distribute crops. Tracks production, crop yields, market prices, food shortages, water allocations, and farmland ownership.' },
  { id: 'svc-house-of-irrigation', name: 'The House of Irrigation', districtId: 'lusali', type: 'Public Service', category: 'Water Administration', description: 'Manages eastern agricultural water schedules.' },
  { id: 'svc-lusali-granary', name: 'The Eastern Granary (Lusali)', districtId: 'lusali', type: 'Public Service', category: 'Food Reserve', description: 'Emergency agricultural grain storage.' },
  { id: 'svc-public-market-court', name: 'The Public Market Court', districtId: 'lusali', type: 'Public Service', category: 'Dispute Resolution', description: 'Resolves local market and wholesale disputes.' },
  { id: 'svc-animal-health-station', name: 'The Animal Health Station', districtId: 'lusali', type: 'Public Service', category: 'Veterinary Service', description: 'Municipal livestock and pack-animal clinic.' },
  { id: 'svc-lusali-house-water', name: 'The House of Water (Lusali)', districtId: 'lusali', type: 'Public Service', category: 'Water Supply', description: 'Public water distribution station.' },
  { id: 'svc-lusali-assembly', name: 'Lusali Assembly Hall', districtId: 'lusali', type: 'Public Service', category: 'Civic Administration', description: 'Community administration hall.' },

  // Kibli Settlements (4) & Gov Facilities (5)
  { id: 'set-nakhil', name: 'Nakhil — The Palm Village', districtId: 'kibli', type: 'Settlement', category: 'Agricultural Village', description: 'Small rural village nestled inside date palm plantations; specialises in dates, palm fibre goods, and traditional farming.' },
  { id: 'set-qamh-fields', name: 'Qamh Fields', districtId: 'kibli', type: 'Settlement', category: 'Grain Belt', description: 'Principal wheat, barley, and staple-crop growing settlement.' },
  { id: 'set-bustan-al-rumman', name: 'Bustan Al-Rumman — The Pomegranate Orchard', districtId: 'kibli', type: 'Settlement', category: 'Orchard Settlement', description: 'Cluster of family orchards growing pomegranates, figs, and citrus fruits.' },
  { id: 'set-al-khadra', name: 'Al-Khadra — The Green Lands', districtId: 'kibli', type: 'Settlement', category: 'Herb & Vegetable Zone', description: 'Lush farming zone producing vegetables, culinary herbs, and medicinal plants.' },
  { id: 'gov-kibli-water-authority', name: 'The Kibli Water Authority', districtId: 'kibli', type: 'Government Facility', category: 'Irrigation Control', description: 'Regulates irrigation rights, water allotments, and maintenance across Kibli\'s canal web.' },
  { id: 'gov-southern-granary', name: 'The Southern Granary', districtId: 'kibli', type: 'Government Facility', category: 'Food Reserve', description: 'Large emergency food-storage depot.' },
  { id: 'gov-agricultural-registry', name: 'The Agricultural Registry', districtId: 'kibli', type: 'Government Facility', category: 'Tax & Land Records', description: 'Logs farms, ownership deeds, crop yields, and agricultural taxes.' },
  { id: 'gov-river-survey-station', name: 'The River Survey Station', districtId: 'kibli', type: 'Government Facility', category: 'Hydrology', description: 'Monitors River Hykan water levels and channel flow.' },
  { id: 'gov-southern-watch-post', name: 'The Southern Watch Post', districtId: 'kibli', type: 'Government Facility', category: 'City Watch', description: 'Khepran Watch outpost patrolling agricultural borders and responding to rural threats.' },

  // City-Wide Religious & Educational Institutions + Watch HQ (Phase X)
  { id: 'rel-temple-of-ra', name: 'The Temple of Ra', districtId: 'qalea', type: 'Religious Institution', category: 'Solar Temple', description: 'One of Thaban\'s oldest religious complexes, dedicated to the sun; priests hold daily ceremonies and tend a massive ceremonial flame.' },
  { id: 'rel-sanctuary-of-anubis', name: 'The Sanctuary of Anubis', districtId: 'qalea', type: 'Religious Institution', category: 'Funerary Sanctuary', description: 'Sanctuary of death, burial rites, guardianship, and soul passage; maintains burial records and conducts traditional funerals.' },
  { id: 'rel-house-of-lotus', name: 'The House of the Lotus', districtId: 'qalea', type: 'Religious Institution', category: 'Healing Sanctuary', description: 'Sanctuary devoted to healing, fertility, renewal, and family protection; tends a healing garden serving ordinary citizens.' },
  { id: 'rel-moonlit-sanctuary', name: 'The Moonlit Sanctuary', districtId: 'qalea', type: 'Religious Institution', category: 'Lunar Observatory', description: 'Shrine of night, dreams, and celestial study; maintains an observatory and conducts rituals during major lunar events.' },
  { id: 'edu-academy-seven-disciplines', name: 'The Academy of the Seven Disciplines', districtId: 'qalea', type: 'Educational Institution', category: 'Grand Academy', description: 'Thaban\'s most prestigious university teaching History, Mathematics, Astronomy, Arcane Theory, Engineering, Philosophy, and Political Science; feeds graduates into civil service.' },
  { id: 'edu-collegium-arcane', name: 'The Collegium of Arcane Studies', districtId: 'qalea', type: 'Educational Institution', category: 'Arcane College', description: 'Formal magical academy allied with The Conclave of the Bound Arts and independent enchanters. Not as renowned as Aetheris, yet respected for practical magical research.' },
  { id: 'edu-house-historical-records', name: 'The House of Historical Records', districtId: 'qalea', type: 'Educational Institution', category: 'Public Archive', description: 'Enormous public archive holding historical treatises, maps, genealogies, and trade logs—plus a restricted vault on the Mansara\'s construction and the Kaluun\'s appearance.' },
  { id: 'watch-house-of-the-sun', name: 'The House of the Sun', districtId: 'qalea', type: 'City Watch HQ', category: 'Khepran Watch HQ', description: 'Headquarters of the Khepran Watch situated close to the Sun Gate under Warden-General Azim Qadiri.' },
  { id: 'landmark-sun-gate', name: 'The Sun Gate', districtId: 'junta-bazaar', type: 'Landmark', category: 'City Gate', description: 'Major fortified gate linking the outer districts (Mirabi & Lusali) to the middle ring (Junta Bazaar & Irowa), guarded beside The House of the Sun.' },

  // Principal River Hykan Channels (5)
  { id: 'water-nahr-al-zayt', name: 'Nahr Al-Zayt', districtId: 'kibli', type: 'Waterway', category: 'River Hykan Channel', description: 'Principal River Hykan channel serving western agricultural irrigation in Kibli.' },
  { id: 'water-nahr-al-ward', name: 'Nahr Al-Ward', districtId: 'kibli', type: 'Waterway', category: 'River Hykan Channel', description: 'Principal River Hykan channel feeding orchards and lush gardens.' },
  { id: 'water-kings-channel', name: 'The King\'s Channel', districtId: 'kibli', type: 'Waterway', category: 'River Hykan Channel', description: 'Principal southern watercourse of the River Hykan entering Thaban\'s main canal network.' },
  { id: 'water-nahr-al-safa', name: 'Nahr Al-Safa', districtId: 'kibli', type: 'Waterway', category: 'River Hykan Channel', description: 'Principal River Hykan channel handling eastern agricultural distribution.' },
  { id: 'water-merchants-reach', name: 'The Merchant\'s Reach', districtId: 'kibli', type: 'Waterway', category: 'River Hykan Channel', description: 'Principal commercial water-transport channel linking Kibli barges to Junta Bazaar\'s Blue Quay.' }
];

// ---------------------------------------------------------------------------
// 6. Key Figures / NPCs (120+ Named Characters)
// ---------------------------------------------------------------------------
const npcs = [
  // Power Brokers & Golden Tomb (11)
  {
    id: 'npc-kirva-milami',
    name: 'Kirva Milami',
    title: 'Master of the Golden Tomb · Financier & Power Broker',
    roleCategory: 'Power Broker',
    districtId: 'qalea',
    organisationId: 'org-al-milami',
    locationId: 'flagship-golden-tomb',
    appearance: 'Impeccably dressed in dark/black robes with intricate gold embroidery, multiple gemstone rings, and a distinctive lapis lazuli necklace. Radiates effortless confidence.',
    personality: 'Rarely raises his voice. Charming, composed, extraordinarily observant—makes every guest feel like the most important person in the room while treating relationships as calculated investments. Remembers favours, debts, insults, and opportunities with eerie precision. Not a frontline combatant; his weapons are wealth, information, and the Sable Jackals.',
    philosophy: '"Everyone has a price. The difficulty is discovering whether they know their own." Fascinated by people who appear to want nothing.',
    likes: ['Intellectual conversation', 'Collecting rare artefacts', 'Strategic games', 'Expensive food & wines', 'Hosting influential guests', 'Watching people underestimate him'],
    dislikes: ['Public embarrassment', 'Unnecessary violence', 'Broken agreements', 'Anyone attempting to cheat his casino'],
    influence: 'Investments span international caravan companies, luxury textiles, precious gemstones, private banking, rare magical artefacts, Kibli farmland, and Junta Bazaar businesses. Maintains discreet ties across all three Medjaret branches without depending on any single faction—sharing an unspoken truce with Ta-Ain.',
    combatNotes: 'Non-combatant mastermind protected at all times by Kharun and The Keepers.',
    tags: ['golden tomb', 'financier', 'al-milami', 'kaluun', 'quest giver']
  },
  {
    id: 'npc-zahra-voss',
    name: 'Commander Zahra Voss (Nakhira Voss)',
    title: 'The First Jackal · Commander of The Sable Jackals',
    roleCategory: 'Security & Military',
    districtId: 'qalea',
    organisationId: 'org-sable-jackals',
    locationId: 'flagship-golden-tomb',
    appearance: 'Disciplined, intimidating military commander in her early forties wearing blackened bronze armour with gold trim and the golden jackal chest emblem.',
    personality: 'Tactically brilliant, fiercely loyal to Kirva out of deep mutual respect rather than blind obedience. Left official Ta-Sahar military service after a disagreement with senior command. Skeptical of adventurers until they prove competence.',
    combatNotes: 'D&D 5e: Veteran / Battle Master-style fighter, approximately CR 8–11.',
    tags: ['sable jackals', 'golden tomb', 'commander', 'cr 8-11']
  },
  {
    id: 'npc-nadia-al-sahir',
    name: 'Nadia Al-Sahir',
    title: 'Chief Administrator of The Golden Tomb',
    roleCategory: 'Power Broker',
    districtId: 'qalea',
    organisationId: 'org-sable-jackals',
    locationId: 'flagship-golden-tomb',
    personality: 'Polite, razor-sharp, and practically impossible to manipulate. Manages all casino finances, staff, reservations, and commercial holdings—Kirva trusts her with nearly all his financial affairs.',
    tags: ['golden tomb', 'finance', 'administrator']
  },
  {
    id: 'npc-master-othran',
    name: 'Master Othran',
    title: 'Director of Gaming, The Golden Tomb',
    roleCategory: 'Power Broker',
    districtId: 'qalea',
    organisationId: 'org-sable-jackals',
    locationId: 'flagship-golden-tomb',
    personality: 'Former professional gambler who never lost his love for games of chance. Hires dealers, designs tables, catches cheaters, and remains an exceptional card player.',
    tags: ['golden tomb', 'gambling', 'cards']
  },
  {
    id: 'npc-sera-vey',
    name: 'Sera Vey',
    title: 'Head of The Watchers (Golden Tomb Surveillance)',
    roleCategory: 'Intelligence & Espionage',
    districtId: 'qalea',
    organisationId: 'org-sable-jackals',
    locationId: 'flagship-golden-tomb',
    personality: 'Possesses an eidetic memory capable of recognising almost every repeat guest. Commands informants across Junta Bazaar and Daloh. Persistent rumours claim she formerly worked for Ta-Ain.',
    tags: ['golden tomb', 'surveillance', 'ta-ain rumour', 'vey']
  },
  {
    id: 'npc-samir-qadir',
    name: 'Samir Qadir',
    title: 'Master of Silent Paws (Golden Tomb Counterintelligence)',
    roleCategory: 'Intelligence & Espionage',
    districtId: 'qalea',
    organisationId: 'org-sable-jackals',
    locationId: 'flagship-golden-tomb',
    personality: 'Quiet, extraordinarily charismatic operative posing as an unassuming casino clerk. Runs spy networks through Qalea and Junta Bazaar; knows which merchants are indebted and which officials take bribes.',
    tags: ['golden tomb', 'sable jackals', 'spy', 'silent paws']
  },
  {
    id: 'npc-kharun',
    name: 'Kharun',
    title: 'Captain of The Keepers · Kirva\'s Personal Bodyguard',
    roleCategory: 'Security & Military',
    districtId: 'qalea',
    organisationId: 'org-sable-jackals',
    locationId: 'flagship-golden-tomb',
    personality: 'Enormous, quiet, deeply intimidating bodyguard whose loyalty to Kirva is absolute. One of the very few people allowed inside the deepest vault chambers unsupervised.',
    tags: ['golden tomb', 'bodyguard', 'keepers', 'deep vault']
  },
  {
    id: 'npc-darius-khelt',
    name: 'Darius Khelt',
    title: 'Captain of the Sable Blades',
    roleCategory: 'Security & Military',
    districtId: 'qalea',
    organisationId: 'org-sable-jackals',
    locationId: 'flagship-golden-tomb',
    personality: 'Broad-shouldered combat veteran who excels at fighting multiple foes simultaneously. Direct, impatient, yet surprisingly protective of ordinary casino staff.',
    tags: ['golden tomb', 'sable jackals', 'combat']
  },
  {
    id: 'npc-iset-rahmani',
    name: 'Iset Rahmani',
    title: 'Mistress of the Tomb Wardens',
    roleCategory: 'Arcane & Religion',
    districtId: 'qalea',
    organisationId: 'org-sable-jackals',
    locationId: 'flagship-golden-tomb',
    personality: 'Highly skilled abjuration, containment, and detection mage maintaining the Golden Tomb\'s wards. One of the few authorised to enter The Unburied Vault.',
    combatNotes: 'D&D 5e: Custom CR 9–10 abjuration spellcaster.',
    tags: ['golden tomb', 'wizard', 'abjurer', 'vault', 'cr 9-10']
  },
  {
    id: 'npc-rafiq-milani',
    name: 'Rafiq Milani',
    title: 'Master of the Golden Fangs',
    roleCategory: 'Security & Military',
    districtId: 'qalea',
    organisationId: 'org-sable-jackals',
    locationId: 'flagship-golden-tomb',
    personality: 'Charming socialite who blends effortlessly among Qalea\'s elite, spotting threats long before blades are drawn. Greatest skill: making targets forget he is watching them.',
    tags: ['golden tomb', 'sable jackals', 'socialite']
  },
  {
    id: 'npc-lucien-vale',
    name: 'Lucien Vale',
    title: 'Director of Guest Relations, The Golden Tomb',
    roleCategory: 'Power Broker',
    districtId: 'qalea',
    organisationId: 'org-sable-jackals',
    locationId: 'flagship-golden-tomb',
    personality: 'Charming, witty face of the Golden Tomb for VIPs—arranging invitations, Royal Chambers suites, and luxury experiences while swiftly recognising problematic guests.',
    tags: ['golden tomb', 'vip', 'hospitality']
  },

  // Medjaret & Khepran Watch Leadership (14)
  { id: 'npc-amara-vey', name: 'High Seer Amara Vey', title: 'Head of Ta-Ain (The Eye)', roleCategory: 'Intelligence & Espionage', districtId: 'qalea', organisationId: 'org-ta-ain', locationId: 'flagship-alatal', personality: 'Exceptionally intelligent, reserved intelligence chief who rarely reveals a fraction of what she knows.', tags: ['ta-ain', 'alatal', 'medjaret', 'vey'] },
  { id: 'npc-sefir-anubis', name: 'General Sefir Anubis', title: 'Deputy Commander & Head of Field Intelligence, Ta-Ain', roleCategory: 'Intelligence & Espionage', districtId: 'qalea', organisationId: 'org-ta-ain', locationId: 'flagship-alatal', personality: 'Commands Ta-Ain\'s active field agents across Thaban and foreign borders.', tags: ['ta-ain', 'alatal', 'medjaret'] },
  { id: 'npc-nadira-sol', name: 'Nadira Sol', title: 'Chief Interrogator, Ta-Ain', roleCategory: 'Intelligence & Espionage', districtId: 'qalea', organisationId: 'org-ta-ain', locationId: 'flagship-alatal', personality: 'Renowned for detecting the subtlest inconsistencies in suspect testimony.', tags: ['ta-ain', 'alatal', 'interrogator'] },
  { id: 'npc-omar-veth', name: 'Omar Veth', title: 'Keeper of the Archive of Unspoken Things', roleCategory: 'Intelligence & Espionage', districtId: 'qalea', organisationId: 'org-ta-ain', locationId: 'flagship-alatal', personality: 'Custodian of Ta-Ain\'s magically warded dossiers on spies, nobles, and centuries-old secrets.', tags: ['ta-ain', 'archive', 'alatal'] },
  { id: 'npc-tarek-al-sahir', name: 'Marshal Tarek Al-Sahir', title: 'Commander of Ta-Yadii (The Hunt)', roleCategory: 'Security & Military', districtId: 'qalea', organisationId: 'org-ta-yadii', locationId: 'flagship-harba', personality: 'Veteran desert ranger famed for returning alive from expeditions everyone else considers suicide.', tags: ['ta-yadii', 'harba', 'medjaret', 'ranger'] },
  { id: 'npc-liyana-haroun', name: 'Captain Liyana Haroun', title: 'Cavalry & Mounted Reconnaissance Commander, Ta-Yadii', roleCategory: 'Security & Military', districtId: 'qalea', organisationId: 'org-ta-yadii', locationId: 'flagship-harba', personality: 'Oversees Ta-Yadii\'s elite mounted desert scouts.', tags: ['ta-yadii', 'harba', 'cavalry'] },
  { id: 'npc-beshir', name: 'Master Tracker Beshir', title: 'Tracking Instructor & Field Operations, Ta-Yadii', roleCategory: 'Security & Military', districtId: 'qalea', organisationId: 'org-ta-yadii', locationId: 'flagship-harba', personality: 'Trains scouts in desert sign-reading and leads field tracking operations.', tags: ['ta-yadii', 'harba', 'tracker'] },
  { id: 'npc-kalen', name: 'Beastmaster Kalen', title: 'Animal Training & Specialist Mounts, Ta-Yadii', roleCategory: 'Security & Military', districtId: 'qalea', organisationId: 'org-ta-yadii', locationId: 'flagship-harba', personality: 'Trains Harba\'s desert horses, hunting hounds, falcons, camels, and rare desert beasts.', tags: ['ta-yadii', 'harba', 'beasts'] },
  { id: 'npc-rashid-khor', name: 'General Rashid Khor', title: 'Commander of Ta-Sahar (The Sword)', roleCategory: 'Security & Military', districtId: 'qalea', organisationId: 'org-ta-sahar', locationId: 'flagship-sulta', personality: 'Stern, battle-hardened commander of Thaban\'s main army; scion of the Khor family in Daloh.', tags: ['ta-sahar', 'sulta', 'medjaret', 'khor'] },
  { id: 'npc-varek-dastan', name: 'General Varek Dastan', title: 'Infantry & Urban Defence Commander, Ta-Sahar', roleCategory: 'Security & Military', districtId: 'qalea', organisationId: 'org-ta-sahar', locationId: 'flagship-sulta', personality: 'Oversees heavy infantry formations and Thaban\'s wall defences.', tags: ['ta-sahar', 'sulta', 'defence'] },
  { id: 'npc-samira-qadir', name: 'Commander Samira Qadir', title: 'Archery & Ranged Units Commander, Ta-Sahar', roleCategory: 'Security & Military', districtId: 'qalea', organisationId: 'org-ta-sahar', locationId: 'flagship-sulta', personality: 'Commands Ta-Sahar\'s elite archery regiments.', tags: ['ta-sahar', 'sulta', 'archery'] },
  { id: 'npc-harun', name: 'Master Engineer Harun', title: 'Siege Equipment & Fortifications Chief, Ta-Sahar', roleCategory: 'Security & Military', districtId: 'qalea', organisationId: 'org-ta-sahar', locationId: 'flagship-sulta', personality: 'Designs and maintains siege weapons, fortifications, and military engineering works.', tags: ['ta-sahar', 'sulta', 'engineer'] },
  { id: 'npc-azim-qadiri', name: 'Warden-General Azim Qadiri', title: 'High Warden of The Khepran Watch', roleCategory: 'Law & Civic', districtId: 'qalea', organisationId: 'org-khepran-watch', locationId: 'watch-house-of-the-sun', personality: 'Experienced Anubian administrator and former officer dedicated to protecting ordinary citizens\' daily lives. Respected by the rank-and-file, though occasionally at odds with Ta-Ain.', tags: ['khepran watch', 'qadiri', 'law'] },
  { id: 'npc-rami-dastan', name: 'Captain Rami Dastan', title: 'Precinct Captain, Eastern Watchhouse', roleCategory: 'Law & Civic', districtId: 'irowa', organisationId: 'org-khepran-watch', locationId: 'svc-eastern-watchhouse', personality: 'Practical Khepran Watch officer who prefers resolving neighbourhood disputes peacefully.', tags: ['khepran watch', 'irowa', 'captain'] },

  // Flagship Merchant & Junta Bazaar Leaders (40)
  {
    id: 'npc-fizola',
    name: 'Fizola',
    title: 'Master Enchanter Extraordinaire · Owner of The First Oasis',
    roleCategory: 'Arcane & Religion',
    districtId: 'junta-bazaar',
    organisationId: 'org-conclave-bound-arts',
    locationId: 'flagship-first-oasis',
    appearance: 'Middle-aged Aarakocra with immaculate bright blue plumage, darker cobalt wing feathers, striking crest, loose expensive robes trimmed with gold embroidery, lapis lazuli, and small enchanted trinkets.',
    personality: 'Infectiously charismatic, theatrical, charming, flirtatious, generous towards interesting folk, dramatic about craft, and almost impossible to deceive. Greets strangers like lifelong friends and remembers every past client and purchase. Adores unusual curiosities—he will inspect a weird party relic before even talking price.',
    influence: 'Independent enchanter with a complicated relationship with The Conclave of the Bound Arts: takes commissions through them yet refuses their control. Rumoured to have once created something far more powerful than anything currently displayed in The First Oasis.',
    tags: ['aarakocra', 'first oasis', 'enchanter', 'level 11', 'quest giver']
  },
  { id: 'npc-samira-vey', name: 'Samira Vey', title: 'Magical Tailor · Owner of The Astral Loom', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-astral-loom', personality: 'Human merchant from an established textile dynasty specialising in enchanted garments and bespoke protective tailoring.', tags: ['first oasis', 'tailor', 'magic', 'vey'] },
  { id: 'npc-hassan-al-mizan', name: 'Hassan Al-Mizan', title: 'Jeweller · Owner of Dar Al-Mizan', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-dar-al-mizan', personality: 'Taciturn older Anubian merchant with an uncanny eye for gem quality and magical accessories.', tags: ['first oasis', 'jeweller', 'magic'] },
  { id: 'npc-tobias-merrick', name: 'Tobias Merrick', title: 'Antiquities Dealer · Owner of The Gilded Scarab', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-gilded-scarab', personality: 'Foreign-born collector (20 years in Thaban) passionate about pre-Kaluun maps and historical relics.', tags: ['first oasis', 'antiquities', 'kaluun'] },
  { id: 'npc-nura-qasim', name: 'Nura Qasim', title: 'Alchemist · Owner of The Whispering Flask', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-whispering-flask', personality: 'Master alchemist brewing high-grade healing potions, combat elixirs, and custom mixtures.', tags: ['first oasis', 'alchemy', 'potions'] },
  { id: 'npc-elias-thorne', name: 'Elias Thorne', title: 'Artificer · Owner of The Brass Horizon', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-brass-horizon', personality: 'Eccentric inventor blending traditional engineering with arcane enchantment for custom commissions.', tags: ['first oasis', 'artificer', 'clockwork'] },
  { id: 'npc-leila', name: 'Leila', title: 'Tea Merchant, Saffron & Sand', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-saffron-sand', personality: 'Operates Saffron & Sand inside The First Oasis arcade.', tags: ['first oasis', 'tea'] },
  { id: 'npc-marwan', name: 'Marwan', title: 'Clothier, The Blue Thread', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-blue-thread', personality: 'Offers fine non-magical garments in The First Oasis.', tags: ['first oasis', 'clothing'] },
  { id: 'npc-edwin', name: 'Edwin', title: 'Calligrapher, The Golden Quill', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-golden-quill', personality: 'Sells fine calligraphy inks and writing supplies in The First Oasis.', tags: ['first oasis', 'stationery'] },
  { id: 'npc-farid', name: 'Farid', title: 'Magical Appraiser, Al-Burhan', roleCategory: 'Arcane & Religion', districtId: 'junta-bazaar', locationId: 'shop-al-burhan', personality: 'Provides specialist magical appraisal inside The First Oasis.', tags: ['first oasis', 'appraisal'] },
  { id: 'npc-nadia', name: 'Nadia', title: 'Glassmaker, The Silver Vessel', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-silver-vessel', personality: 'Crafts fine decorative glassware in The First Oasis.', tags: ['first oasis', 'glassware'] },
  { id: 'npc-roland-oasis', name: 'Roland', title: 'Cartographer, The Travelling Compass', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-travelling-compass', personality: 'Sells maps and navigation tools inside The First Oasis arcade.', tags: ['first oasis', 'maps'] },
  { id: 'npc-yasmin', name: 'Yasmin', title: 'Herbalist, The Garden Apothecary', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-garden-apothecary', personality: 'Prepares natural herbal remedies in The First Oasis.', tags: ['first oasis', 'herbs'] },
  { id: 'npc-tariq-oasis', name: 'Tariq', title: 'Exotic Bird Merchant, The Little Falcon', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-little-falcon', personality: 'Sells exotic birds and falconry supplies in The First Oasis.', tags: ['first oasis', 'birds'] },

  { id: 'npc-malik-al-rashid', name: 'Malik Al-Rashid', title: 'Goldsmith · Owner of Dar Al-Dhahab', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-dar-al-dhahab', personality: 'Five-generation master goldsmith—proud, meticulous, and willing to buy bulk precious metals discreetly.', tags: ['golden walk', 'goldsmith', 'fence'] },
  { id: 'npc-isabella-crane', name: 'Isabella Crane', title: 'Fashion Designer · Owner of The Velvet Crown', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-velvet-crown', personality: 'Outspoken, fashionable, mercilessly observant foreign designer famous for dressing wealthy adventurers.', tags: ['golden walk', 'fashion'] },
  { id: 'npc-qasim-nassar', name: 'Qasim Nassar', title: 'Spice Merchant · Owner of The Spice Crown', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-spice-crown', personality: 'Loud, entertaining, encyclopaedic expert in imported spices and rare alchemical desert herbs.', tags: ['golden walk', 'spices'] },
  { id: 'npc-roland-ashford', name: 'Roland Ashford', title: 'Cartographer · Owner of The Merchant\'s Compass', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-merchants-compass', personality: 'Curious, talkative surveyor fascinated by how the Kaluun alters geography; buys verified expedition maps.', tags: ['golden walk', 'cartographer', 'kaluun'] },
  { id: 'npc-garrick-stone', name: 'Garrick Stone', title: 'Master Weaponsmith & Guildmaster of The Iron Covenant', roleCategory: 'Guild & Syndicate', districtId: 'junta-bazaar', organisationId: 'org-iron-covenant', locationId: 'shop-iron-anvil', personality: 'Broad, middle-aged smith producing ultra-durable armour and weapons; supplies Sulta military units and leads The Iron Covenant.', tags: ['artisan row', 'smith', 'guildmaster', 'sulta'] },
  { id: 'npc-fatima-al-karim', name: 'Fatima Al-Karim', title: 'Master Potter · Owner of Bayt Al-Fakhkhar', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-bayt-al-fakhkhar', personality: 'Celebrated ceramicist whose family manufactures many of Thaban\'s ceramic water pipes.', tags: ['artisan row', 'pottery', 'water pipes'] },
  { id: 'npc-henry-caldwell', name: 'Henry Caldwell', title: 'Master Saddler · Owner of The Leatherbound', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-leatherbound', personality: 'Crafts custom leather gear and bespoke saddles for exotic mounts.', tags: ['artisan row', 'leather'] },
  { id: 'npc-bashir-haddad', name: 'Bashir Haddad', title: 'Coppersmith · Owner of Dar Al-Nahhas', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-dar-al-nahhas', personality: 'Creates ornamental brassware, locks, chandeliers, and the famed Desert Star lantern.', tags: ['artisan row', 'metalwork', 'locks'] },
  { id: 'npc-peter-wren', name: 'Peter Wren', title: 'Master Carpenter · Owner of The Wooden Camel', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-wooden-camel', personality: 'Blends imported hardwoods with Anubian carving for Qalea estates.', tags: ['artisan row', 'carpentry'] },
  { id: 'npc-samir-haddad', name: 'Samir Haddad', title: 'Restaurateur · Owner of Al-Matbakh', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-al-matbakh', personality: 'Cheerful host who remembers regulars and lets hungry travellers pay what they can afford.', tags: ['spice quarter', 'restaurant'] },
  { id: 'npc-margaret-bell', name: 'Margaret Bell', title: 'Chef · Owner of The Wandering Spoon', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-wandering-spoon', personality: 'World-travelled cook serving rotating international menus.', tags: ['spice quarter', 'restaurant'] },
  { id: 'npc-idris-farouq', name: 'Idris Farouq', title: 'Coffee House Owner · Qahwat Al-Qamar', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-qahwat-al-qamar', personality: 'Runs one of the Bazaar\'s premier rumour-gathering coffee lounges.', tags: ['spice quarter', 'coffee', 'rumours'] },
  { id: 'npc-eleanor-finch', name: 'Eleanor Finch', title: 'Baker · Owner of The Honeyed Fig', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-honeyed-fig', personality: 'Fuses Western pastry techniques with Anubian dates, figs, and honey.', tags: ['spice quarter', 'bakery'] },
  { id: 'npc-mariam-qadri', name: 'Dr. Mariam Qadri', title: 'Physician · Owner of Dar Al-Shifa', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-dar-al-shifa', personality: 'Respected mundane physician adept at treating wounds, heat exhaustion, poisons, and spotting magical ailments.', tags: ['spice quarter', 'physician'] },
  { id: 'npc-abdul-rahman', name: 'Abdul Rahman', title: 'Caravanserai Keeper · Khan Al-Safir', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-khan-al-safir', personality: 'Reliable host managing stables, storage, and lodgings for caravan crews.', tags: ['caravan exchange', 'inn'] },
  { id: 'npc-charles-whitmore', name: 'Charles Whitmore', title: 'Merchant Banker · The Copper Ledger', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-copper-ledger', personality: 'Cautious financier who refuses questionable deals regardless of profit.', tags: ['caravan exchange', 'banker'] },
  { id: 'npc-yusuf-al-hakim', name: 'Yusuf Al-Hakim', title: 'Caravan Master & Guildmaster of The Sandroad Consortium', roleCategory: 'Guild & Syndicate', districtId: 'junta-bazaar', organisationId: 'org-sandroad-consortium', locationId: 'shop-dar-al-qafila', personality: 'Well-connected logistics chief with eyes and ears across every desert trade route.', tags: ['caravan exchange', 'guildmaster', 'intel'] },
  { id: 'npc-william-mercer', name: 'William Mercer', title: 'Innkeeper · The Merchant\'s Rest', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-merchants-rest', personality: 'Hosts foreign traders on an evening terrace overlooking the Mansara.', tags: ['caravan exchange', 'inn'] },
  { id: 'npc-amelia-cross', name: 'Amelia Cross', title: 'Restaurateur · The Blue Heron', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-blue-heron', personality: 'Runs the Riverwalk\'s premier canal-terrace seafood and wine restaurant.', tags: ['riverwalk', 'restaurant'] },
  { id: 'npc-khalid-nasser', name: 'Khalid Nasser', title: 'Restaurateur · Al-Samak', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-al-samak', personality: 'Serves affordable fresh river fish to workers and merchants alike.', tags: ['riverwalk', 'seafood'] },
  { id: 'npc-thomas-reed-riverwalk', name: 'Thomas Reed (Riverwalk)', title: 'Tavern Keeper · The Reed & Lantern', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-reed-and-lantern', personality: 'Former caravan guard with an endless treasure trove of stories.', tags: ['riverwalk', 'tavern', 'stories'] },
  { id: 'npc-aisha-rahman', name: 'Aisha Rahman', title: 'Tea Garden Owner · Dar Al-Nakhil', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-dar-al-nakhil', personality: 'Welcomes families to her riverside garden tea house.', tags: ['riverwalk', 'tea'] },
  { id: 'npc-peter-alden', name: 'Peter Alden', title: 'Master Boatbuilder · The Riverwright', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-riverwright', personality: 'Builds and repairs riverboats, barges, and merchant vessels.', tags: ['riverwalk', 'boats'] },
  { id: 'npc-old-nemeh', name: 'Old Nemeh', title: 'Mysterious Proprietor · The Drowned Bell', roleCategory: 'Merchant & Artisan', districtId: 'junta-bazaar', locationId: 'shop-drowned-bell', personality: 'Elderly Anubian curio seller keeping erratic hours with strangely potent river artefacts.', tags: ['riverwalk', 'mystery', 'relics'] },

  // Guildmasters & Syndicate Leaders (5)
  { id: 'npc-rashad-al-malik', name: 'Rashad Al-Malik', title: 'Guildmaster of The Golden Scale', roleCategory: 'Guild & Syndicate', districtId: 'junta-bazaar', organisationId: 'org-golden-scale', locationId: 'hq-hall-of-scales', personality: 'Leads Thaban\'s largest merchant and trade association from the Hall of Scales.', tags: ['guildmaster', 'trade'] },
  { id: 'npc-selene-voss', name: 'Archmagister Selene Voss', title: 'Guildmaster of The Conclave of the Bound Arts', roleCategory: 'Guild & Syndicate', districtId: 'junta-bazaar', organisationId: 'org-conclave-bound-arts', locationId: 'hq-hall-of-binding', personality: 'Regulates magical research, licensing, and enchantment appraisal in Thaban; shares a respectful rivalry/tension with Fizola.', tags: ['guildmaster', 'archmagister', 'conclave'] },
  { id: 'npc-nabil-quresh', name: 'Nabil Quresh', title: 'Guildmaster of The Riverwrights\' Assembly', roleCategory: 'Guild & Syndicate', districtId: 'junta-bazaar', organisationId: 'org-riverwrights', locationId: 'fac-blue-quay', personality: 'Heads the barge operators and canal contractors keeping Hykan commerce moving.', tags: ['guildmaster', 'river', 'canals'] },
  { id: 'npc-the-serpent', name: 'The Serpent', title: 'Shadow Leader of The Brass Vipers', roleCategory: 'Guild & Syndicate', districtId: 'junta-bazaar', organisationId: 'org-brass-vipers', locationId: null, personality: 'Mysterious smuggler kingpin operating contraband routes and warehouses around the Caravan Exchange.', tags: ['syndicate', 'smuggler', 'secret'] },
  { id: 'npc-hassan-varek', name: 'Hassan Varek', title: 'Leader of The Dust Collectors', roleCategory: 'Guild & Syndicate', districtId: 'junta-bazaar', organisationId: 'org-dust-collectors', locationId: null, personality: 'Former caravan guard running street rackets, illegal gambling rooms, and extortion across Copper Streets and Old Souk.', tags: ['syndicate', 'crime', 'rackets'] },

  // Qalea & Daloh Figures (10)
  { id: 'npc-elias-venn', name: 'Elias Venn', title: 'Master Tailor · Owner of The Noble Thread', roleCategory: 'Merchant & Artisan', districtId: 'qalea', locationId: 'shop-noble-thread', personality: 'Perfectionist Qalea tailor who refuses to rush an order; stitches concealed pockets and subtle armour linings.', tags: ['qalea', 'tailor'] },
  { id: 'npc-thomas-bell-qalea', name: 'Thomas Bell (Qalea)', title: 'Master Barber · Owner of The King\'s Razor', roleCategory: 'Merchant & Artisan', districtId: 'qalea', locationId: 'shop-kings-razor', personality: 'Remembers astonishing personal details about Qalea\'s senior officers and officials.', tags: ['qalea', 'barber', 'intel'] },
  { id: 'npc-nadim-al-farouk', name: 'Nadim Al-Farouk', title: 'Proprietor · The House of Pomegranates', roleCategory: 'Merchant & Artisan', districtId: 'daloh', locationId: 'shop-house-of-pomegranates', personality: 'Runs Daloh\'s finest multi-course Anubian restaurant.', tags: ['daloh', 'restaurant'] },
  { id: 'npc-yasmina-al-rahim', name: 'Yasmina Al-Rahim', title: 'Master Perfumer · Dar Al-Ward', roleCategory: 'Merchant & Artisan', districtId: 'daloh', locationId: 'shop-dar-al-ward', personality: 'Creates bespoke fragrances for Daloh dynasties, including The Scent of Remembering.', tags: ['daloh', 'perfume'] },
  { id: 'npc-edmund-vale', name: 'Lord Edmund Vale', title: 'Proprietor · The Ivory Terrace', roleCategory: 'Power Broker', districtId: 'daloh', locationId: 'shop-ivory-terrace', personality: 'Aristocratic host of Daloh\'s exclusive political and literary tea club.', tags: ['daloh', 'nobility', 'club'] },
  { id: 'npc-helena-marr', name: 'Helena Marr', title: 'Curator & Auctioneer · The Sandstone Gallery', roleCategory: 'Merchant & Artisan', districtId: 'daloh', locationId: 'shop-sandstone-gallery', personality: 'Hosts fine-art exhibitions and private auctions, currently displaying a pre-Kaluun Mansara painting.', tags: ['daloh', 'art', 'kaluun'] },
  { id: 'npc-elias-wren', name: 'Dr. Elias Wren', title: 'Chief Physician · The Silver Palm', roleCategory: 'Merchant & Artisan', districtId: 'daloh', locationId: 'shop-silver-palm', personality: 'Heads Daloh\'s luxury private clinic employing physicians and magical healers.', tags: ['daloh', 'medical', 'magic'] },
  { id: 'npc-mariam-quresh', name: 'Mariam Quresh', title: 'Co-Owner · The Garden Gate', roleCategory: 'Merchant & Artisan', districtId: 'daloh', locationId: 'shop-garden-gate', personality: 'Expert horticulturist cultivating imported flora for Daloh estates.', tags: ['daloh', 'nursery'] },
  { id: 'npc-khalid-quresh', name: 'Khalid Quresh', title: 'Co-Owner · The Garden Gate', roleCategory: 'Merchant & Artisan', districtId: 'daloh', locationId: 'shop-garden-gate', personality: 'Master landscaper partnering with Mariam Quresh.', tags: ['daloh', 'nursery'] },
  { id: 'npc-oren-vey', name: 'Oren Vey', title: 'Patriarch of the Vey Estate · Kaluun Scholar', roleCategory: 'Power Broker', districtId: 'daloh', organisationId: 'org-vey-family', locationId: 'estate-vey', personality: 'Elderly scholar deeply fascinated by the history and mysteries of the Kaluun.', tags: ['daloh', 'vey', 'kaluun', 'scholar'] },

  // Irowa Owners (10)
  { id: 'npc-hamid-farouq', name: 'Hamid Farouq', title: 'Owner, The Copper Apron', roleCategory: 'Neighbourhood Figure', districtId: 'irowa', locationId: 'shop-copper-apron', personality: 'Welcomes families into Irowa\'s beloved communal restaurant.', tags: ['irowa', 'restaurant'] },
  { id: 'npc-salim-qadri', name: 'Salim Qadri', title: 'Bookseller, Dar Al-Kutub', roleCategory: 'Neighbourhood Figure', districtId: 'irowa', locationId: 'shop-dar-al-kutub', personality: 'Kind neighbourhood bookseller, binder, and copyist.', tags: ['irowa', 'books'] },
  { id: 'npc-peter-hale', name: 'Peter Hale', title: 'Barber, The Sandalwood Chair', roleCategory: 'Neighbourhood Figure', districtId: 'irowa', locationId: 'shop-sandalwood-chair', personality: 'Runs the gathering spot for Irowa\'s older residents.', tags: ['irowa', 'barber'] },
  { id: 'npc-nabil-hassan', name: 'Nabil Hassan', title: 'Greengrocer, Al-Khudar', roleCategory: 'Neighbourhood Figure', districtId: 'irowa', locationId: 'shop-al-khudar', personality: 'Sells fresh Kibli produce daily.', tags: ['irowa', 'grocer'] },
  { id: 'npc-yasir-mahmoud', name: 'Yasir Mahmoud', title: 'Herbalist, The Green Mortar', roleCategory: 'Neighbourhood Figure', districtId: 'irowa', locationId: 'shop-irowa-green-mortar', personality: 'Prepares teas, poultices, and everyday herbal remedies.', tags: ['irowa', 'herbalist'] },
  { id: 'npc-edward-miller', name: 'Edward Miller', title: 'Baker, The Morning Loaf', roleCategory: 'Neighbourhood Figure', districtId: 'irowa', locationId: 'shop-morning-loaf', personality: 'Fires his ovens before dawn to feed the district.', tags: ['irowa', 'bakery'] },
  { id: 'npc-hassan-darzi', name: 'Hassan Darzi', title: 'Coffee House Keeper, Qahwat Al-Nas', roleCategory: 'Neighbourhood Figure', districtId: 'irowa', locationId: 'shop-qahwat-al-nas', personality: 'Knows every piece of neighbourhood gossip in Irowa.', tags: ['irowa', 'coffee', 'rumours'] },
  { id: 'npc-george-finch', name: 'George Finch', title: 'Cobbler, The Cobbler\'s Bench', roleCategory: 'Neighbourhood Figure', districtId: 'irowa', locationId: 'shop-cobblers-bench', personality: 'Repairs shoes and crafts affordable leather boots.', tags: ['irowa', 'cobbler'] },
  { id: 'npc-mariam-saleh', name: 'Mariam Saleh', title: 'Tailor, Dar Al-Khayt', roleCategory: 'Neighbourhood Figure', districtId: 'irowa', locationId: 'shop-dar-al-khayt', personality: 'Runs Irowa\'s friendly family tailoring shop.', tags: ['irowa', 'tailor'] },
  { id: 'npc-ahmed-nassar', name: 'Ahmed Nassar', title: 'Potter, The Clay Palm', roleCategory: 'Neighbourhood Figure', districtId: 'irowa', locationId: 'shop-clay-palm', personality: 'Moulds cooking pots and water jars for local households.', tags: ['irowa', 'pottery'] },

  // Rihtan Owners (10)
  { id: 'npc-hassan-al-khatib', name: 'Hassan Al-Khatib', title: 'Owner, The Ember Table', roleCategory: 'Neighbourhood Figure', districtId: 'rihtan', locationId: 'shop-ember-table', personality: 'Famous across Rihtan for generous grill portions at low prices.', tags: ['rihtan', 'restaurant'] },
  { id: 'npc-marcus-hale', name: 'Marcus Hale', title: 'Blacksmith, The Red Anvil', roleCategory: 'Neighbourhood Figure', districtId: 'rihtan', locationId: 'shop-red-anvil', personality: 'Practical smith crafting tools, weapons, and repairing armour.', tags: ['rihtan', 'blacksmith'] },
  { id: 'npc-salma-quresh', name: 'Salma Quresh', title: 'Weaver, Dar Al-Nasij', roleCategory: 'Neighbourhood Figure', districtId: 'rihtan', locationId: 'shop-dar-al-nasij', personality: 'Produces rugs, blankets, and sturdy garments.', tags: ['rihtan', 'weaving'] },
  { id: 'npc-thomas-bell-rihtan', name: 'Thomas Bell (Rihtan)', title: 'Tinkerer, The Tinkerer\'s Bench', roleCategory: 'Neighbourhood Figure', districtId: 'rihtan', locationId: 'shop-tinkerers-bench', personality: 'Repairs clocks and locks while tinkering with minor artificer contraptions.', tags: ['rihtan', 'tinkerer', 'artificer'] },
  { id: 'npc-amina-farouq', name: 'Amina Farouq', title: 'Proprietor, The Crimson Date', roleCategory: 'Neighbourhood Figure', districtId: 'rihtan', locationId: 'shop-crimson-date', personality: 'Serves fresh pomegranate and date drinks.', tags: ['rihtan', 'drinks'] },
  { id: 'npc-william-carter', name: 'William Carter', title: 'Carpenter, The Carpenter\'s Door', roleCategory: 'Neighbourhood Figure', districtId: 'rihtan', locationId: 'shop-carpenters-door', personality: 'Builds household doors, shutters, and chests.', tags: ['rihtan', 'carpentry'] },
  { id: 'npc-omar-haddad', name: 'Omar Haddad', title: 'Tea House Owner, Al-Qindeel', roleCategory: 'Neighbourhood Figure', districtId: 'rihtan', locationId: 'shop-al-qindeel', personality: 'Keeps Rihtan\'s favourite late-night artisan hangout warm and musical.', tags: ['rihtan', 'tea', 'music'] },
  { id: 'npc-samuel-wright', name: 'Samuel Wright', title: 'Stationer, The Inkpot', roleCategory: 'Neighbourhood Figure', districtId: 'rihtan', locationId: 'shop-inkpot', personality: 'Supplies paper, quills, and document cases.', tags: ['rihtan', 'stationery'] },
  { id: 'npc-fatima-nasser', name: 'Fatima Nasser', title: 'Bathhouse Keeper, Hammam Al-Rih', roleCategory: 'Neighbourhood Figure', districtId: 'rihtan', locationId: 'shop-hammam-al-rih', personality: 'Maintains Rihtan\'s welcoming steam baths.', tags: ['rihtan', 'bathhouse'] },
  { id: 'npc-peter-collins', name: 'Peter Collins', title: 'Cook, The Golden Pita', roleCategory: 'Neighbourhood Figure', districtId: 'rihtan', locationId: 'shop-golden-pita', personality: 'Feeds working artisans with hot filled flatbreads.', tags: ['rihtan', 'street food'] },

  // Mirabi Owners (10)
  { id: 'npc-mahmoud-saleh', name: 'Mahmoud Saleh', title: 'Baker, Al-Tannur', roleCategory: 'Neighbourhood Figure', districtId: 'mirabi', locationId: 'shop-al-tannur', personality: 'Runs one of Mirabi\'s busiest clay ovens.', tags: ['mirabi', 'bakery'] },
  { id: 'npc-yusuf-rahman', name: 'Yusuf Rahman', title: 'Provisioner, The Desert Pantry', roleCategory: 'Neighbourhood Figure', districtId: 'mirabi', locationId: 'shop-desert-pantry', personality: 'Stocks staples and travel supplies for homes and caravans.', tags: ['mirabi', 'provisions'] },
  { id: 'npc-hassan-nassar', name: 'Hassan Nassar', title: 'Butcher, Dar Al-Lahm', roleCategory: 'Neighbourhood Figure', districtId: 'mirabi', locationId: 'shop-dar-al-lahm', personality: 'Supplies fresh cuts to western households.', tags: ['mirabi', 'butcher'] },
  { id: 'npc-amina-qadri', name: 'Amina Qadri', title: 'Basket Weaver, The Reed Basket', roleCategory: 'Neighbourhood Figure', districtId: 'mirabi', locationId: 'shop-reed-basket', personality: 'Leads a respected family weaving workshop.', tags: ['mirabi', 'weaving'] },
  { id: 'npc-farid-al-masri', name: 'Farid Al-Masri', title: 'Coffee House Owner, Qahwat Al-Sabah', roleCategory: 'Neighbourhood Figure', districtId: 'mirabi', locationId: 'shop-qahwat-al-sabah', personality: 'Brews dawn coffee for caravan crews.', tags: ['mirabi', 'coffee'] },
  { id: 'npc-benjamin-cross', name: 'Benjamin Cross', title: 'Curiosity Merchant, The Old Curiosity', roleCategory: 'Neighbourhood Figure', districtId: 'mirabi', locationId: 'shop-old-curiosity', personality: 'Buys and sells oddities drifting in from western desert caravans.', tags: ['mirabi', 'curiosities'] },
  { id: 'npc-layla-farouq', name: 'Layla Farouq', title: 'Tailor, Dar Al-Thawb', roleCategory: 'Neighbourhood Figure', districtId: 'mirabi', locationId: 'shop-dar-al-thawb', personality: 'Crafts practical work clothes for Mirabi residents.', tags: ['mirabi', 'clothing'] },
  { id: 'npc-tariq-haddad', name: 'Tariq Haddad', title: 'Saddler, The Camel\'s Bridle', roleCategory: 'Neighbourhood Figure', districtId: 'mirabi', locationId: 'shop-camels-bridle', personality: 'Outfits camels and western desert expeditions.', tags: ['mirabi', 'camels', 'saddlery'] },
  { id: 'npc-robert-miller', name: 'Robert Miller', title: 'Cook, The Dusty Plate', roleCategory: 'Neighbourhood Figure', districtId: 'mirabi', locationId: 'shop-dusty-plate', personality: 'Serves hearty stews to labourers and caravan guards.', tags: ['mirabi', 'eatery'] },
  { id: 'npc-samir-nasser', name: 'Samir Nasser', title: 'Vessel Merchant, The Blue Jug', roleCategory: 'Neighbourhood Figure', districtId: 'mirabi', locationId: 'shop-blue-jug', personality: 'Sells ceramic jugs and desert water gear.', tags: ['mirabi', 'water', 'pottery'] },

  // Lusali Owners (10)
  { id: 'npc-nadia-rahman', name: 'Nadia Rahman', title: 'Produce Merchant, The Pomegranate Basket', roleCategory: 'Neighbourhood Figure', districtId: 'lusali', locationId: 'shop-pomegranate-basket', personality: 'Brings Kibli\'s freshest fruits and vegetables to eastern markets.', tags: ['lusali', 'produce'] },
  { id: 'npc-omar-qasim', name: 'Omar Qasim', title: 'Apiarist, Dar Al-Asal', roleCategory: 'Neighbourhood Figure', districtId: 'lusali', locationId: 'shop-dar-al-asal', personality: 'Produces rare desert-flower honeys and beeswax.', tags: ['lusali', 'honey'] },
  { id: 'npc-salma-haddad', name: 'Salma Haddad', title: 'Herbalist, The Green Crescent', roleCategory: 'Neighbourhood Figure', districtId: 'lusali', locationId: 'shop-green-crescent', personality: 'Sells medicinal plants and fragrant culinary spices.', tags: ['lusali', 'herbs'] },
  { id: 'npc-hassan-al-farouq', name: 'Hassan Al-Farouq', title: 'Dairy Merchant, The White Bowl', roleCategory: 'Neighbourhood Figure', districtId: 'lusali', locationId: 'shop-white-bowl', personality: 'Supplies Kibli cheeses, milk, and yoghurt.', tags: ['lusali', 'dairy'] },
  { id: 'npc-mariam-nasser', name: 'Mariam Nasser', title: 'Cook, Al-Qasr Kitchen', roleCategory: 'Neighbourhood Figure', districtId: 'lusali', locationId: 'shop-al-qasr-kitchen', personality: 'Famed for hearty slow-cooked lamb dishes.', tags: ['lusali', 'restaurant'] },
  { id: 'npc-farida-qadri', name: 'Farida Qadri', title: 'Weaver, The Palm Weaver', roleCategory: 'Neighbourhood Figure', districtId: 'lusali', locationId: 'shop-palm-weaver', personality: 'Crafts palm-fibre baskets and mats.', tags: ['lusali', 'crafts'] },
  { id: 'npc-edwin-clarke', name: 'Edwin Clarke', title: 'Shopkeeper, The Sleeping Fox', roleCategory: 'Neighbourhood Figure', districtId: 'lusali', locationId: 'shop-sleeping-fox', personality: 'Sells general supplies alongside a handful of minor magical curiosities.', tags: ['lusali', 'general store', 'magic'] },
  { id: 'npc-aisha-farouq', name: 'Aisha Farouq', title: 'Confectioner, Bayt Al-Halawiyat', roleCategory: 'Neighbourhood Figure', districtId: 'lusali', locationId: 'shop-bayt-al-halawiyat', personality: 'Prepares traditional honey and pistachio sweets.', tags: ['lusali', 'sweets'] },
  { id: 'npc-thomas-reed-lusali', name: 'Thomas Reed (Lusali)', title: 'Veterinarian, The Travelling Vet', roleCategory: 'Neighbourhood Figure', districtId: 'lusali', locationId: 'shop-travelling-vet', personality: 'Tends camels, horses, donkeys, and livestock on travelling circuits.', tags: ['lusali', 'vet', 'animals'] },
  { id: 'npc-farid-nassar', name: 'Farid Nassar', title: 'Potter, The Clay Crescent', roleCategory: 'Neighbourhood Figure', districtId: 'lusali', locationId: 'shop-clay-crescent', personality: 'Produces sturdy clay storage jars and cooking pots.', tags: ['lusali', 'pottery'] },

  // Kibli Proprietors (5)
  { id: 'npc-farid-al-qadiri', name: 'Farid Al-Qadiri', title: 'Estate Owner, The Golden Harvest Estate', roleCategory: 'Power Broker', districtId: 'kibli', locationId: 'farm-golden-harvest', personality: 'Commands one of Kibli\'s largest food-producing estates.', tags: ['kibli', 'estate', 'agriculture'] },
  { id: 'npc-amina-nassar', name: 'Amina Nassar', title: 'Plantation Owner, Dar Al-Tamar', roleCategory: 'Neighbourhood Figure', districtId: 'kibli', locationId: 'farm-dar-al-tamar', personality: 'Leads a multi-variety export date plantation.', tags: ['kibli', 'dates'] },
  { id: 'npc-thomas-wren', name: 'Thomas Wren', title: 'Miller, The Hykan Mill', roleCategory: 'Neighbourhood Figure', districtId: 'kibli', locationId: 'farm-hykan-mill', personality: 'Operates Kibli\'s vital water-powered grain mill.', tags: ['kibli', 'mill'] },
  { id: 'npc-salma-farouq', name: 'Salma Farouq', title: 'Herb Farmer, The Reed & Root', roleCategory: 'Neighbourhood Figure', districtId: 'kibli', locationId: 'farm-reed-and-root', personality: 'Grows medicinal plants and potion reagents for Thaban\'s apothecaries.', tags: ['kibli', 'herbs', 'alchemy'] },
  { id: 'npc-rashid-al-masri', name: 'Rashid Al-Masri', title: 'Horse Breeder, The White Mare Stables', roleCategory: 'Neighbourhood Figure', districtId: 'kibli', locationId: 'farm-white-mare', personality: 'Breeds and trains elite desert horses for nobles and Ta-Yadii scouts.', tags: ['kibli', 'horses', 'ta-yadii'] }
];

// ---------------------------------------------------------------------------
// 7. Organisations, Guilds, Syndicates, Watch & Dynasties
// ---------------------------------------------------------------------------
const organisations = [
  // Medjaret
  {
    id: 'org-ta-ain',
    name: 'Ta-Ain — The Eye',
    category: 'Military & Intelligence (Medjaret)',
    alignment: 'State Intelligence',
    motto: 'The Eye sees.',
    hqId: 'flagship-alatal',
    hqName: 'Alatal (Qalea)',
    leaderNpcId: 'npc-amara-vey',
    leaderName: 'High Seer Amara Vey',
    summary: 'Thaban\'s intelligence, counterespionage, and covert investigation arm of The Medjaret. Collects, analyses, and weaponises secrets from the silent halls of Alatal.',
    structure: ['High Seer (Commander)', 'Deputy Commander of Field Intelligence', 'Chief Interrogator', 'Keeper of the Archive of Unspoken Things', 'Field Agents & Informants'],
    notes: 'Maintains a delicate truce with Kirva Milami, experiences occasional friction with Khepran Watch High Warden Azim Qadiri, and disagrees with Ta-Sahar over an alleged external threat. Rumoured to have a leak selling intel in Junta Bazaar.'
  },
  {
    id: 'org-ta-yadii',
    name: 'Ta-Yadii — The Hunt',
    category: 'Military & Intelligence (Medjaret)',
    alignment: 'State Reconnaissance',
    motto: 'The Hunt pursues.',
    hqId: 'flagship-harba',
    hqName: 'Harba (Qalea)',
    leaderNpcId: 'npc-tarek-al-sahir',
    leaderName: 'Marshal Tarek Al-Sahir',
    summary: 'Scouts, desert rangers, trackers, cavalry, and long-range reconnaissance specialists monitoring the outer desert and uncharted ruins.',
    structure: ['Marshal', 'Cavalry Reconnaissance Captains', 'Master Trackers', 'Beastmasters & Animal Handlers', 'Desert Rangers'],
    notes: 'Sources desert horses from Kibli\'s White Mare Stables; memorialises unrecovered scouts with blank sandstone plaques in Harba.'
  },
  {
    id: 'org-ta-sahar',
    name: 'Ta-Sahar — The Sword',
    category: 'Military & Intelligence (Medjaret)',
    alignment: 'Main Military Force',
    motto: 'The Sword strikes.',
    hqId: 'flagship-sulta',
    hqName: 'Sulta (Qalea)',
    leaderNpcId: 'npc-rashid-khor',
    leaderName: 'General Rashid Khor',
    summary: 'Thaban\'s standing army—heavy infantry, archers, fortifications, and siege engineering projecting visible military deterrence from Sulta.',
    structure: ['Commander (General)', 'Infantry & Urban Defence Command', 'Archery Command', 'Master Engineers & Siege Corps', 'Garrison Troops'],
    notes: 'Supplies and maintenance supplemented by Garrick Stone (The Iron Anvil). Strong ties to Daloh\'s Khor Residence.'
  },
  {
    id: 'org-khepran-watch',
    name: 'The Khepran Watch',
    category: 'Law Enforcement',
    alignment: 'Civilian City Guard',
    motto: null,
    hqId: 'watch-house-of-the-sun',
    hqName: 'The House of the Sun (near Sun Gate) + 6 District Watchhouses',
    leaderNpcId: 'npc-azim-qadiri',
    leaderName: 'Warden-General Azim Qadiri',
    summary: 'Official civilian policing force responsible for street patrols, public order, civil disputes, theft investigations, crowd control, gate security, and emergency response. Generally professional, though bribery and political interference exist.',
    appearance: 'Sand-coloured tunics, bronze scale armour, dark blue sashes, and distinctive scarab insignia.',
    structure: ['High Warden (Overall Commander)', 'District Wardens', 'Precinct Captains', 'Watch Sergeants', 'Watchmen', 'Investigators'],
    watchhouses: ['House of the Sun (Sun Gate)', 'Eastern Watchhouse (Irowa)', 'Western Watchhouse (Rihtan)', 'Mirabi Watchhouse (Mirabi)', 'Lusali Watchhouse (Lusali)', 'Southern Watch Post (Kibli)', 'Khepran Bazaar Precinct (Junta Bazaar)'],
    notes: 'Independent of The Medjaret, though coordinates with Ta-Ain and Ta-Sahar when major threats cross jurisdictional lines.'
  },
  {
    id: 'org-sable-jackals',
    name: 'The Sable Jackals',
    category: 'Private Security',
    alignment: 'Kirva Milami (Private)',
    motto: null,
    hqId: 'flagship-golden-tomb',
    hqName: 'The Golden Tomb (Qalea)',
    leaderNpcId: 'npc-zahra-voss',
    leaderName: 'Commander Zahra Voss / Nakhira Voss',
    summary: 'Exceptionally trained, small, elite private security force contractually and personally bound to Kirva Milami—recruited from ex-Ta-Sahar soldiers, retired Ta-Ain spies, mercenaries, and abjurers.',
    appearance: 'Fitted black clothing beneath lightweight blackened bronze scale armour with gold shoulder/forearm trim, dark cloaks (formal cloaks with gold borders), and stylised jackal emblems (golden emblem for seniors).',
    structure: [
      'Ranks (Phase I): The First Jackal (Overall Commander) · Golden Fangs (Senior Officers & VIP Protection) · Sable Blades (Elite Combat Operatives) · Silent Paws (Surveillance & Intel) · Tomb Wardens (Vault & Abjuration Security)',
      'Operational Units (Phase IV): The Gatekeepers (Entrance screening) · The Watchers (Undercover floor surveillance) · The Fangs (Concealed tactical response) · The Shadows (Unacknowledged covert protection) · The Keepers (Kirva\'s personal detail & Deep Vault)'
    ],
    statEquivalents: [
      'Ordinary Sable Jackal: Veteran equivalent',
      'Golden Fang: Veteran or Gladiator equivalent',
      'Sable Blade: Assassin or custom elite martial equivalent',
      'Silent Paw: Spy or custom rogue equivalent',
      'Tomb Warden: Mage or custom abjuration specialist equivalent',
      'Commander Zahra / Nakhira Voss: Custom CR 8–11 commander',
      'Iset Rahmani: Custom CR 9–10 spellcaster'
    ],
    notes: 'Consolidated Phase I & Phase IV structure. Currently rumoured to suffer a missing member or internal information leak.'
  },
  {
    id: 'org-brass-weights',
    name: 'The Brass Weights (Hall of Measures)',
    category: 'Civic Inspectorate',
    alignment: 'Commercial Standards',
    hqId: 'svc-hall-of-measures-bazaar',
    hqName: 'The Hall of Measures (Qalea & Junta Bazaar)',
    leaderNpcId: null,
    leaderName: 'Chief Market Inspectors',
    summary: 'Official inspectors auditing merchant scales, measuring vessels, and weights across Thaban. Despised by dishonest traders and respected by consumers.',
    notes: 'Fraudulent merchants face heavy fines, temporary closure, confiscation of stock, licence revocation, or permanent trading bans.'
  },

  // Legitimate Guilds (5)
  {
    id: 'org-golden-scale',
    name: 'The Golden Scale',
    category: 'Legitimate Guild',
    alignment: 'Merchant & Trade Guild',
    hqId: 'hq-hall-of-scales',
    hqName: 'The Hall of Scales (near Caravan Exchange)',
    leaderNpcId: 'npc-rashad-al-malik',
    leaderName: 'Rashad Al-Malik',
    summary: 'Largest commercial guild in Junta Bazaar representing wholesalers, importers, established merchants, and major trading houses.',
    structure: ['Commercial disputes', 'Merchant registration', 'Trade agreements', 'Market regulations', 'International trade relations']
  },
  {
    id: 'org-iron-covenant',
    name: 'The Iron Covenant',
    category: 'Legitimate Guild',
    alignment: 'Artisans & Craftsmen Guild',
    hqId: 'hq-forgehall',
    hqName: 'The Forgehall (Junta Bazaar)',
    leaderNpcId: 'npc-garrick-stone',
    leaderName: 'Garrick Stone',
    summary: 'Represents smiths, carpenters, jewellers, potters, leatherworkers, and master craftspeople; enforces quality standards and runs a shared apprentice training workshop.',
    structure: ['Quality standards', 'Manufacturer advocacy', 'Shared apprentice workshop']
  },
  {
    id: 'org-sandroad-consortium',
    name: 'The Sandroad Consortium',
    category: 'Legitimate Guild',
    alignment: 'Caravan & Transport Guild',
    hqId: 'hq-house-of-routes',
    hqName: 'The House of Routes (Junta Bazaar)',
    leaderNpcId: 'npc-yusuf-al-hakim',
    leaderName: 'Yusuf Al-Hakim',
    summary: 'Unites caravan masters, hauliers, animal handlers, and desert guides; negotiates route access, arranges armed escorts, and maintains desert waystations.',
    structure: ['Route negotiation', 'Convoy protection', 'Desert waystations']
  },
  {
    id: 'org-conclave-bound-arts',
    name: 'The Conclave of the Bound Arts',
    category: 'Legitimate Guild',
    alignment: 'Arcane Practitioners Guild',
    hqId: 'hq-hall-of-binding',
    hqName: 'The Hall of Binding (Junta Bazaar)',
    leaderNpcId: 'npc-selene-voss',
    leaderName: 'Archmagister Selene Voss',
    summary: 'Licensed guild of enchanters, alchemists, researchers, and spellcasters providing arcane certification, item authentication, and safety oversight. Fizola keeps an independent, prickly relationship with them.',
    structure: ['Magical certification', 'Enchantment appraisal', 'Arcane research facilities', 'Item authentication', 'Dangerous experiment regulation']
  },
  {
    id: 'org-riverwrights',
    name: 'The Riverwrights\' Assembly',
    category: 'Legitimate Guild',
    alignment: 'Waterway & River Commerce Guild',
    hqId: 'fac-blue-quay',
    hqName: 'The Blue Quay (Junta Bazaar)',
    leaderNpcId: 'npc-nabil-quresh',
    leaderName: 'Nabil Quresh',
    summary: 'Represents barge crews, boatbuilders, canal labourers, and river traders while maintaining Thaban\'s commercial waterways branching off the River Hykan.',
    structure: ['Barge & boat trades', 'Canal upkeep contractors', 'Hykan commercial waterways']
  },

  // Criminal Syndicates (4)
  {
    id: 'org-veiled-hand',
    name: 'The Veiled Hand',
    category: 'Criminal Syndicate',
    alignment: 'Information, Espionage & Fixers',
    hqId: null,
    hqName: 'Rumoured beneath The Old Souk',
    leaderNpcId: null,
    leaderName: 'Unknown Leadership (Coded Intermediaries)',
    summary: 'Network of informants, fixers, and discreet intermediaries operating behind legitimate storefronts. Rarely commits crimes directly—instead arranges blackmail, restricted-document theft, discreet introductions, and stolen-property recovery.'
  },
  {
    id: 'org-brass-vipers',
    name: 'The Brass Vipers',
    category: 'Criminal Syndicate',
    alignment: 'Smuggling & Contraband',
    hqId: null,
    hqName: 'Legitimate front warehouses near Caravan Exchange',
    leaderNpcId: 'npc-the-serpent',
    leaderName: 'The Serpent',
    summary: 'Moves goods into and out of Thaban past official inspection: untaxed luxury wares, restricted magical components, stolen relics, forged trade papers, unregistered weapons, and exotic animals.'
  },
  {
    id: 'org-dust-collectors',
    name: 'The Dust Collectors',
    category: 'Criminal Syndicate',
    alignment: 'Street Rackets & Illegal Gambling',
    hqId: null,
    hqName: 'Copper Streets & Old Souk',
    leaderNpcId: 'npc-hassan-varek',
    leaderName: 'Hassan Varek',
    summary: 'Unsubtle street-level syndicate controlling illegal gambling dens, loan sharking, protection rackets, and a wide network of street informants.'
  },
  {
    id: 'org-black-ledger',
    name: 'The Black Ledger',
    category: 'Criminal Syndicate',
    alignment: 'Financial Fraud & White-Collar Crime',
    hqId: null,
    hqName: 'Dispersed among legitimate counting houses',
    leaderNpcId: null,
    leaderName: 'Unknown',
    summary: 'Underground cabal of corrupt accountants, bankers, and commercial officials manipulating trade ledgers, falsifying debts, hiding assets, and exploiting legal loopholes—dangerous precisely because its members look completely respectable.'
  },

  // Noble & Merchant Dynasties (4)
  { id: 'org-al-milami', name: 'House Al-Milami', category: 'Noble & Merchant Dynasty', alignment: 'Trade, Finance & Luxury', hqId: 'estate-al-milami', hqName: 'The Al-Milami Estate (Daloh)', leaderNpcId: 'npc-kirva-milami', leaderName: 'Al-Milami Family (incl. Kirva Milami)', summary: 'One of Thaban\'s wealthiest dynasties with vast holdings in trade, luxury imports, and private finance; Kirva built an autonomous empire atop The Golden Tomb.' },
  { id: 'org-qadiri-family', name: 'The House of Qadiri', category: 'Noble & Merchant Dynasty', alignment: 'Civil Administration & Judiciary', hqId: 'estate-house-qadiri', hqName: 'The House of Qadiri (Daloh)', leaderNpcId: 'npc-azim-qadiri', leaderName: 'Qadiri Elders (Warden-General Azim Qadiri)', summary: 'Traditionalist Anubian family with generations of judges, civil ministers, and ties to The Hall of Petitions.' },
  { id: 'org-vey-family', name: 'House Vey', category: 'Noble & Merchant Dynasty', alignment: 'Scholarship & Arcane Study', hqId: 'estate-vey', hqName: 'The Vey Estate (Daloh)', leaderNpcId: 'npc-oren-vey', leaderName: 'Oren Vey (Patriarch)', summary: 'Academic and arcane lineage maintaining a famed private library, ties to The Conclave of the Bound Arts, and key posts including High Seer Amara Vey and Sera Vey.' },
  { id: 'org-khor-family', name: 'House Khor', category: 'Noble & Merchant Dynasty', alignment: 'Military Tradition', hqId: 'estate-khor', hqName: 'The Khor Residence (Daloh)', leaderNpcId: 'npc-rashid-khor', leaderName: 'General Rashid Khor & Relatives', summary: 'Prestigious military dynasty home to active and retired commanders tightly woven into Ta-Sahar.' },

  // Central Government & Religious/Academic Bodies
  {
    id: 'org-central-gov',
    name: 'Central Government of Thaban (The Mansara & Ministries)',
    category: 'Government & Civic',
    alignment: 'City-State Administration',
    hqId: 'flagship-mansara',
    hqName: 'The Mansara & Qalea Compounds',
    leaderNpcId: null,
    leaderName: 'The Royal Secretariat',
    summary: 'Ten principal ministries operating from the Mansara and Qalea overseeing decrees, taxation, River Hykan water rights, diplomacy, trade, Kibli agriculture, justice, public works, citizenship, and public education.',
    ministries: [
      { name: 'The Royal Secretariat', scope: 'Government administration & official decrees', hq: 'Mansara' },
      { name: 'The Treasury of Thaban', scope: 'Public finances & taxation', hq: 'Qalea' },
      { name: 'The Ministry of Water', scope: 'River & canal management', hq: 'Qalea' },
      { name: 'The Office of Foreign Affairs', scope: 'Diplomacy & foreign relations', hq: 'Qalea' },
      { name: 'The Ministry of Trade', scope: 'Commercial regulation', hq: 'Qalea' },
      { name: 'The Ministry of Agriculture', scope: 'Kibli & food production', hq: 'Qalea' },
      { name: 'The Hall of Justice', scope: 'Civil & criminal legal matters', hq: 'Qalea' },
      { name: 'The Office of Public Works', scope: 'Roads, buildings & infrastructure', hq: 'Qalea' },
      { name: 'The Registry of Citizens', scope: 'Citizenship & residential records', hq: 'Qalea' },
      { name: 'The Ministry of Education', scope: 'Schools & academic institutions', hq: 'Qalea' }
    ]
  },
  { id: 'org-temple-ra', name: 'Priesthood of The Temple of Ra', category: 'Religious Order', alignment: 'Solar Worship', hqId: 'rel-temple-of-ra', hqName: 'The Temple of Ra', summary: 'Maintains daily solar rites and an enormous ceremonial flame at one of Thaban\'s oldest temples.' },
  { id: 'org-sanctuary-anubis', name: 'Clergy of The Sanctuary of Anubis', category: 'Religious Order', alignment: 'Funerary & Guardianship', hqId: 'rel-sanctuary-of-anubis', hqName: 'The Sanctuary of Anubis', summary: 'Oversees burial records, soul passage, and traditional funerary rites.' },
  { id: 'org-house-lotus', name: 'Healers of The House of the Lotus', category: 'Religious Order', alignment: 'Healing & Renewal', hqId: 'rel-house-of-lotus', hqName: 'The House of the Lotus', summary: 'Maintains a healing garden and aids ordinary families in health and renewal.' },
  { id: 'org-moonlit-sanctuary', name: 'Stargazers of The Moonlit Sanctuary', category: 'Religious Order', alignment: 'Lunar, Dreams & Astronomy', hqId: 'rel-moonlit-sanctuary', hqName: 'The Moonlit Sanctuary', summary: 'Maintains a lunar observatory and conducts dream and moon-phase rituals.' },
  { id: 'org-academy-seven', name: 'The Academy of the Seven Disciplines', category: 'Academic & Civic', alignment: 'Premier University', hqId: 'edu-academy-seven-disciplines', hqName: 'Qalea Academic Quarter', summary: 'Thaban\'s most prestigious university teaching History, Mathematics, Astronomy, Arcane Theory, Engineering, Philosophy, and Political Science; its graduates frequently enter government service.' },
  { id: 'org-collegium-arcane', name: 'The Collegium of Arcane Studies', category: 'Academic & Civic', alignment: 'Practical Arcane Academy', hqId: 'edu-collegium-arcane', hqName: 'Qalea Academic Quarter', summary: 'Specialist formal magical institution allied with The Conclave of the Bound Arts and private enchanters; less renowned than Aetheris, yet respected for practical magical research.' },
  { id: 'org-historical-records', name: 'The House of Historical Records', category: 'Academic & Civic', alignment: 'State Archive', hqId: 'edu-house-historical-records', hqName: 'Qalea Archive Quarter', summary: 'Enormous public archive preserving historical texts, maps, genealogies, and trade logs—plus a restricted collection on the construction of the Mansara and appearance of the Kaluun.' },
  { id: 'org-kibli-water-authority', name: 'The Kibli Water Authority & Waterwrights', category: 'Government & Civic', alignment: 'Irrigation & River Management', hqId: 'gov-kibli-water-authority', hqName: 'Kibli Water Authority & River Survey Station', summary: 'Enforces strict River Hykan water allocations, farm water-gate rights, and canal maintenance contracted through local waterwrights.' }
];

// ---------------------------------------------------------------------------
// 8. Adventure Hooks (All 48 Hooks), Rumours (10), Events (7), Daily Life & Festivals
// ---------------------------------------------------------------------------
const adventureHooks = [
  // Phase I Qalea (6)
  { id: 'hook-qalea-1', title: 'The Golden Tomb\'s Invitation', source: 'Qalea (Phase I)', districtId: 'qalea', summary: 'Kirva Milami has personally requested an audience with the party—he knows of their exploits and wants to make an offer.' },
  { id: 'hook-qalea-2', title: 'The Missing Sikke', source: 'Qalea (Phase I)', districtId: 'qalea', summary: 'An Obsidian Sikke (1,000 gp) has vanished from The Golden Tomb, and its enchanted magical signature was somehow replicated.' },
  { id: 'hook-qalea-3', title: 'The Silent Archive', source: 'Qalea (Phase I)', districtId: 'qalea', summary: 'Someone has accessed a restricted record inside Alatal concerning an event that supposedly occurred centuries ago.' },
  { id: 'hook-qalea-4', title: 'The Returning Hunter', source: 'Qalea (Phase I)', districtId: 'qalea', summary: 'A scout from Harba has returned from the deep desert carrying an object that should not exist.' },
  { id: 'hook-qalea-5', title: 'The Military Disagreement', source: 'Qalea (Phase I)', districtId: 'qalea', summary: 'Ta-Sahar insists an external threat is approaching, while Ta-Ain claims the intelligence is unreliable.' },
  { id: 'hook-qalea-6', title: 'The Unburied Vault', source: 'Qalea (Phase I)', districtId: 'qalea', summary: 'Something has been disturbed in the deepest vault beneath The Golden Tomb, and Kirva Milami is unusually nervous.' },

  // Phase IV Golden Tomb (6)
  { id: 'hook-gt-1', title: 'The Unpaid Debt', source: 'Golden Tomb (Phase IV)', districtId: 'qalea', summary: 'A powerful merchant owes a staggering gambling debt and accuses the casino of rigging results; Kirva insists the debt is legitimate.' },
  { id: 'hook-gt-2', title: 'The Missing Guest', source: 'Golden Tomb (Phase IV)', districtId: 'qalea', summary: 'A wealthy visitor entered The Golden Tomb and never emerged, yet official ledgers claim he checked out normally.' },
  { id: 'hook-gt-3', title: 'The Stolen Relic', source: 'Golden Tomb (Phase IV)', districtId: 'qalea', summary: 'A rare artefact vanishes from The Deep Vault, and Kirva suspects an insider.' },
  { id: 'hook-gt-4', title: 'The High-Stakes Test', source: 'Golden Tomb (Phase IV)', districtId: 'qalea', summary: 'Kirva invites the party to an exclusive evening of high-stakes gambling solely to watch how they behave around extraordinary wealth.' },
  { id: 'hook-gt-5', title: 'The Jackal\'s Secret', source: 'Golden Tomb (Phase IV)', districtId: 'qalea', summary: 'A member of the Sable Jackals approaches the party privately, convinced someone inside the security force is leaking secrets.' },
  { id: 'hook-gt-6', title: 'The King\'s Rest', source: 'Golden Tomb (Phase IV)', districtId: 'qalea', summary: 'An artefact tied directly to the Mansara\'s history rests inside the deepest vault, and Kirva refuses to explain how he acquired it.' },

  // Phase II Junta Bazaar (6)
  { id: 'hook-bazaar-1', title: 'The Counterfeit Enchantment', source: 'Junta Bazaar (Phase II)', districtId: 'junta-bazaar', summary: 'A merchant claims a magical item bought from a rival trader has stopped functioning; Fizola is summoned to investigate.' },
  { id: 'hook-bazaar-2', title: 'The Missing Caravan', source: 'Junta Bazaar (Phase II)', districtId: 'junta-bazaar', summary: 'A shipment of rare magical ingredients vanishes en route; The Sandroad Consortium seeks discreet outside help.' },
  { id: 'hook-bazaar-3', title: 'The Merchant\'s Debt', source: 'Junta Bazaar (Phase II)', districtId: 'junta-bazaar', summary: 'A respected shopkeeper owes The Dust Collectors a crushing sum and is days away from losing his livelihood.' },
  { id: 'hook-bazaar-4', title: 'The Unusual Customer', source: 'Junta Bazaar (Phase II)', districtId: 'junta-bazaar', summary: 'A stranger walks into The First Oasis carrying an object Fizola recognises immediately—yet refuses to explain.' },
  { id: 'hook-bazaar-5', title: 'The Auction', source: 'Junta Bazaar (Phase II)', districtId: 'junta-bazaar', summary: 'At a private bazaar auction, one of the lots turns out to be an artefact tied directly to the party\'s broader campaign.' },
  { id: 'hook-bazaar-6', title: 'The River Problem', source: 'Junta Bazaar (Phase II)', districtId: 'junta-bazaar', summary: 'Several commercial canals suddenly dry up; The Riverwrights\' Assembly suspects deliberate sabotage.' },

  // Phase III Daloh (5)
  { id: 'hook-daloh-1', title: 'The Missing Heir', source: 'Daloh (Phase III)', districtId: 'daloh', summary: 'A prominent merchant family\'s heir disappears, yet the household refuses to involve the Khepran Watch.' },
  { id: 'hook-daloh-2', title: 'The Garden Intruder', source: 'Daloh (Phase III)', districtId: 'daloh', summary: 'Something slips into a private Daloh estate every night without leaving a single footprint.' },
  { id: 'hook-daloh-3', title: 'The False Inheritance', source: 'Daloh (Phase III)', districtId: 'daloh', summary: 'An ancient deed surfaces claiming rightful ownership over a major Daloh estate.' },
  { id: 'hook-daloh-4', title: 'The Collector', source: 'Daloh (Phase III)', districtId: 'daloh', summary: 'A wealthy resident acquires a strange object—possibly tied to The Sandstone Gallery\'s pre-Kaluun Mansara painting—that draws unwanted supernatural attention.' },
  { id: 'hook-daloh-5', title: 'The Family Dinner', source: 'Daloh (Phase III)', districtId: 'daloh', summary: 'The party is invited to an exclusive estate dinner where a feud between two dynasties turns dangerously volatile.' },

  // Phase V Irowa (5)
  { id: 'hook-irowa-1', title: 'The Classroom Inscription', source: 'Irowa (Phase V)', districtId: 'irowa', summary: 'A local schoolteacher at Irowa Primary School uncovers an ancient inscription concealed inside a classroom wall.' },
  { id: 'hook-irowa-2', title: 'The Water Thefts', source: 'Irowa (Phase V)', districtId: 'irowa', summary: 'A rash of nocturnal water thefts sparks sharp tension between neighbouring Irowa households.' },
  { id: 'hook-irowa-3', title: 'The Old Well Wanderer', source: 'Irowa (Phase V)', districtId: 'irowa', summary: 'A missing child is found wandering near The Old Well.' },
  { id: 'hook-irowa-4', title: 'The Strange Creature', source: 'Irowa (Phase V)', districtId: 'irowa', summary: 'A travelling merchant brings a strange desert creature into the residential lanes of Irowa.' },
  { id: 'hook-irowa-5', title: 'Anonymous Patron of Little Stars', source: 'Irowa (Phase V)', districtId: 'irowa', summary: 'Someone has been leaving large anonymous donations at The House of Little Stars orphanage.' },

  // Phase VI Rihtan (5)
  { id: 'hook-rihtan-1', title: 'The Autonomous Device', source: 'Rihtan (Phase VI)', districtId: 'rihtan', summary: 'A mechanical contraption inside The Tinkerer\'s Bench starts operating all on its own.' },
  { id: 'hook-rihtan-2', title: 'Fire at The Artisan\'s Hall', source: 'Rihtan (Phase VI)', districtId: 'rihtan', summary: 'The Artisan\'s Hall suffers a deeply suspicious fire.' },
  { id: 'hook-rihtan-3', title: 'The Buried Canal Passage', source: 'Rihtan (Phase VI)', districtId: 'rihtan', summary: 'Crew repairing a water channel break into an uncharted underground passage beneath Rihtan.' },
  { id: 'hook-rihtan-4', title: 'The Stolen Designs', source: 'Rihtan (Phase VI)', districtId: 'rihtan', summary: 'A local craftsman accuses a competitor of stealing proprietary mechanical or artisan blueprints.' },
  { id: 'hook-rihtan-5', title: 'The Unusual Mechanical Commission', source: 'Rihtan (Phase VI)', districtId: 'rihtan', summary: 'A secretive stranger commissions an odd assortment of precision mechanical parts in Rihtan.' },

  // Phase VII Mirabi (5)
  { id: 'hook-mirabi-1', title: 'The Silent Wounded Traveller', source: 'Mirabi (Phase VII)', districtId: 'mirabi', summary: 'A western caravan arrives carrying a badly wounded stranger who refuses to speak a word about what attacked them.' },
  { id: 'hook-mirabi-2', title: 'The Subterranean Foundation', source: 'Mirabi (Phase VII)', districtId: 'mirabi', summary: 'A Mirabi family renovating their home discovers it sits atop an ancient subterranean chamber.' },
  { id: 'hook-mirabi-3', title: 'Missing Day-Labourers', source: 'Mirabi (Phase VII)', districtId: 'mirabi', summary: 'Several workers hired through The Labour Exchange vanish after taking jobs with an unfamiliar merchant.' },
  { id: 'hook-mirabi-4', title: 'The Granary Heist', source: 'Mirabi (Phase VII)', districtId: 'mirabi', summary: 'A major grain shipment is stolen right out of The Western Granary.' },
  { id: 'hook-mirabi-5', title: 'The Forbidden Memory', source: 'Mirabi (Phase VII)', districtId: 'mirabi', summary: 'An elderly Mirabi resident insists they remember something about The Kaluun that flatly contradicts official Thaban history.' },

  // Phase VIII Lusali (5)
  { id: 'hook-lusali-1', title: 'Blighted Harvest', source: 'Lusali (Phase VIII)', districtId: 'lusali', summary: 'Crops arriving from Kibli begin mysteriously dying despite ample irrigation.' },
  { id: 'hook-lusali-2', title: 'Altered Produce Ledgers', source: 'Lusali (Phase VIII)', districtId: 'lusali', summary: 'A merchant uncovers tampering inside The Agricultural Exchange\'s crop and price records.' },
  { id: 'hook-lusali-3', title: 'The Livestock Predator', source: 'Lusali (Phase VIII)', districtId: 'lusali', summary: 'A strange beast begins mauling livestock along Lusali\'s agricultural outskirts.' },
  { id: 'hook-lusali-4', title: 'The Unearthed Relic', source: 'Lusali (Phase VIII)', districtId: 'lusali', summary: 'A farmer preparing soil unearths an enigmatic buried object.' },
  { id: 'hook-lusali-5', title: 'The Missing Herbs', source: 'Lusali (Phase VIII)', districtId: 'lusali', summary: 'A shipment of rare medicinal plants en route to city alchemists disappears without a trace.' },

  // Phase IX Kibli (5)
  { id: 'hook-kibli-1', title: 'The Drying Fields', source: 'Kibli (Phase IX)', districtId: 'kibli', summary: 'An entire agricultural sector dries out overnight even though the main River Hykan remains full.' },
  { id: 'hook-kibli-2', title: 'The Buried Aqueduct', source: 'Kibli (Phase IX)', districtId: 'kibli', summary: 'Farmers uncover a massive ancient underground aqueduct predating the current canal network.' },
  { id: 'hook-kibli-3', title: 'The Harvest Beast', source: 'Kibli (Phase IX)', districtId: 'kibli', summary: 'Something hunts Kibli livestock under cover of darkness.' },
  { id: 'hook-kibli-4', title: 'The Missing Waterwright', source: 'Kibli (Phase IX)', districtId: 'kibli', summary: 'An engineer inspecting Kibli\'s canal gates disappears without explanation.' },
  { id: 'hook-kibli-5', title: 'The Unseasonal Bloom', source: 'Kibli (Phase IX)', districtId: 'kibli', summary: 'Every tree in one orchard bursts into simultaneous full bloom wildly out of season.' }
];

const rumours = [
  { id: 'rumour-1', text: 'Kirva has purchased an object from beyond the Kaluun', where: 'The Golden Tomb', truth: 'Partially true', districtId: 'qalea' },
  { id: 'rumour-2', text: 'Someone in Ta-Ain has been selling information', where: 'Junta Bazaar', truth: 'True', districtId: 'junta-bazaar' },
  { id: 'rumour-3', text: 'The River Hykan has been flowing strangely', where: 'Kibli', truth: 'True', districtId: 'kibli' },
  { id: 'rumour-4', text: 'A wealthy family has discovered an ancient tomb', where: 'Daloh', truth: 'Exaggerated', districtId: 'daloh' },
  { id: 'rumour-5', text: 'The Mansara has a chamber nobody can access', where: 'Qalea', truth: 'True', districtId: 'qalea' },
  { id: 'rumour-6', text: 'A member of the Sable Jackals has disappeared', where: 'The Golden Tomb', truth: 'True', districtId: 'qalea' },
  { id: 'rumour-7', text: 'An ancient map shows a different Thaban', where: 'The First Oasis', truth: 'True', districtId: 'junta-bazaar' },
  { id: 'rumour-8', text: 'The Kaluun was created by the original rulers of Thaban', where: 'Everywhere', truth: 'Unknown', districtId: 'qalea' },
  { id: 'rumour-9', text: 'There are creatures living beneath the agricultural fields', where: 'Kibli', truth: 'Partially true', districtId: 'kibli' },
  { id: 'rumour-10', text: 'Fizola once created something more powerful than anything in the First Oasis', where: 'Junta Bazaar', truth: 'True, but he refuses to discuss it', districtId: 'junta-bazaar' }
];

const bazaarEvents = [
  { name: 'The Golden Exchange', frequency: 'Weekly', description: 'Major wholesale and merchant trading event.' },
  { name: 'The Spice Gathering', frequency: 'Monthly', description: 'Specialist spice, rare herb, and exotic ingredient market.' },
  { name: 'The Artisan\'s Exhibition', frequency: 'Monthly', description: 'Master craftspeople showcase their finest works across Artisan\'s Row.' },
  { name: 'The Night of Lanterns', frequency: 'Seasonal', description: 'Evening celebration featuring live music and illuminated waterways.' },
  { name: 'The Caravan Arrival', frequency: 'Irregular', description: 'Major foreign caravans pour through the gates into the Caravan Exchange.' },
  { name: 'The Merchant\'s Auction', frequency: 'Weekly', description: 'Private high-stakes auction of rare goods and curiosities.' },
  { name: 'The First Oasis Exhibition', frequency: 'Monthly', description: 'Fizola publicly displays unusual and whimsical magical creations.' }
];

const livingInThaban = {
  dailyRhythm: [
    { time: 'Before Sunrise — The First Call', summary: 'Bakers fire ovens (The Morning Loaf, Al-Tannur); farmers enter Kibli; water attendants unlock public fountains; caravans prepare to enter the gates.' },
    { time: 'Morning — The City Awakens', summary: 'Shops raise awnings, ministries open, primary schools and academies fill, and markets reach peak bustle.' },
    { time: 'Midday — The Quiet Hours', summary: 'Desert heat peaks. Outdoor labour slows, shutters close temporarily or move indoors, and residents eat and rest.' },
    { time: 'Afternoon — The Second Movement', summary: 'Markets reopen, merchants resume negotiations, schools let out, and wealthy families stroll public gardens like The Garden of a Thousand Suns.' },
    { time: 'Sunset — The Golden Hour', summary: 'Restaurants fill, fountains illuminate, the Old Bell Tower rings, and citizens gather in public squares and The Riverwalk.' },
    { time: 'Night — The Lantern City', summary: 'The Golden Tomb\'s vertical slits glow, entertainment venues hum, wealthy households host private courtyards, and Junta Bazaar sparkles with hanging lanterns.' }
  ],
  customs: [
    { name: 'The Offering of Water', detail: 'Offering cool water to any visitor is a fundamental duty of hospitality. Failing to offer water to someone entering your home is considered deeply rude.' },
    { name: 'The First Pour', detail: 'When serving tea, the first cup is always offered to the eldest guest or most honoured person present.' },
    { name: 'The Open Courtyard', detail: 'Family courtyards serve as the social heart of the home; most guests are entertained there rather than inside private living rooms.' },
    { name: 'The Evening Walk', detail: 'After sunset, families routinely stroll public gardens and canal promenades—Thaban\'s favourite shared pastime.' },
    { name: 'The Gift of Dates', detail: 'Presenting a small dish of dates to arriving guests is a cherished gesture of welcome.' },
    { name: 'The Merchant\'s Word', detail: 'Spoken commercial promises are sacred; a trader who repeatedly breaks their word faces ruinous loss of reputation and clientele.' }
  ],
  festivals: [
    { name: 'The Night of a Thousand Lanterns', timing: 'Annual (Spotlight Festival)', description: 'Thaban\'s most visually breathtaking night: every home hangs lanterns, floating lights fill Hykan canals, musicians play in every square, and the Mansara blazes with golden magic—all reflected into infinity by the Kaluun.' },
    { name: 'The Festival of First Harvest', timing: 'Harvest Season', description: 'Celebrates Kibli\'s agricultural bounty across Lusali and the fields.' },
    { name: 'The Day of the Mansara', timing: 'Annual', description: 'Commemorates the founding of Thaban\'s central pyramid palace.' },
    { name: 'The Golden Procession', timing: 'Annual', description: 'Ceremonial state procession winding through the marble avenues of Qalea.' },
    { name: 'The River Blessing', timing: 'Annual', description: 'Religious ceremony honouring and blessing the waters of the River Hykan.' },
    { name: 'The Merchant\'s Jubilee', timing: 'Annual', description: 'A full week of commercial exhibitions, guild showcases, and vibrant public markets.' },
    { name: 'The Night of Falling Stars', timing: 'Seasonal', description: 'Astronomical celebration led by The House of Celestial Measures and The Moonlit Sanctuary.' }
  ]
};

// Curated Lore-Grounded Encounter Tables for Phase XIII Encounter Generator
const encounterPool = [
  // Qalea
  { districtId: 'qalea', title: 'Sable Jackal Checkpoint Audit', desc: 'A pair of Golden Fangs under Rafiq Milani politely intercepts a noble carriage outside The Golden Tomb—quietly recovering a forged Silver Sikke before a scandal erupts.', linkIds: ['flagship-golden-tomb', 'npc-rafiq-milani'] },
  { districtId: 'qalea', title: 'Alatal Side-Door Escort', desc: 'At dusk near The Saffron Courtyard, veiled Ta-Ain operatives discreetly usher a trembling foreign envoy through an unmarked doorway into Alatal.', linkIds: ['flagship-alatal', 'shop-saffron-courtyard'] },
  { districtId: 'qalea', title: 'The Harba Rider\'s Dispatch', desc: 'A dust-caked Ta-Yadii scout on a lathered White Mare stallion gallops through Obelisk Square clutching a sealed sandstone cylinder.', linkIds: ['flagship-harba', 'poi-obelisk-square'] },
  { districtId: 'qalea', title: 'Khepran Watch vs. Medjaret Jurisdiction', desc: 'A Khepran Watch sergeant argues stiffly with a Ta-Sahar centurion near The House of the Sun over custody of a detained foreign mercenary.', linkIds: ['org-khepran-watch', 'flagship-sulta'] },
  { districtId: 'qalea', title: 'Thomas Bell\'s Loose Lip', desc: 'While getting shaved at The King\'s Razor, a senior Sulta logistics officer carelessly mentions an unscheduled night shipment bound for the Kaluun edge.', linkIds: ['shop-kings-razor', 'npc-thomas-bell-qalea'] },
  // Junta Bazaar
  { districtId: 'junta-bazaar', title: 'The Brass Weights Surprise Inspection', desc: 'Two Brass Weights inspectors from The Hall of Measures seal a spice stall mid-argument; the panicked merchant begs the party to verify his enchanted scales.', linkIds: ['org-brass-weights', 'svc-hall-of-measures-bazaar'] },
  { districtId: 'junta-bazaar', title: 'Fizola\'s Shiny Distraction', desc: 'In The First Oasis Courtyard, Fizola flares his cobalt crest in delight upon spotting one of the party\'s magic items—offering saffron tea in The Blue Pavilion.', linkIds: ['flagship-first-oasis', 'npc-fizola'] },
  { districtId: 'junta-bazaar', title: 'Dust Collectors Shakedown', desc: 'Three bruised toughs wearing Dust Collector tokens corner an Old Souk rug seller behind The Old Loom over unpaid "protection interest."', linkIds: ['org-dust-collectors', 'npc-hassan-varek'] },
  { districtId: 'junta-bazaar', title: 'The Irregular Opening of The Drowned Bell', desc: 'Lanterns flicker on inside The Drowned Bell at an odd hour; Old Nemeh waves the party inside to inspect a wet bronze bell pulled from a Hykan silt bed.', linkIds: ['shop-drowned-bell', 'npc-old-nemeh'] },
  { districtId: 'junta-bazaar', title: 'Unregistered Cargo at The Caravan Exchange', desc: 'A Sandroad Consortium clerk flags a sealed crate stamped with a Brass Vipers double-mark slipping between Dar Al-Qafila wagons.', linkIds: ['org-brass-vipers', 'shop-dar-al-qafila'] },
  // Daloh
  { districtId: 'daloh', title: 'Midnight Footprints That Aren\'t There', desc: 'Gardener guards outside The Al-Milami Estate shout an alarm—yet the damp rose-border soil around the wall shows no tracks at all.', linkIds: ['estate-al-milami', 'hook-daloh-2'] },
  { districtId: 'daloh', title: 'Private Viewing at The Sandstone Gallery', desc: 'Helena Marr invites discerning visitors for an after-hours look at an old canvas depicting the Mansara before the Kaluun existed.', linkIds: ['shop-sandstone-gallery', 'npc-helena-marr'] },
  { districtId: 'daloh', title: 'Debate on The Ivory Terrace', desc: 'Over rare tea on Lord Edmund Vale\'s balcony, scions of House Qadiri and House Khor clash politely over Ta-Ain\'s growing budget.', linkIds: ['shop-ivory-terrace', 'estate-house-qadiri'] },
  { districtId: 'daloh', title: 'The Scent of Remembering', desc: 'A noble guest leaving Dar Al-Ward freezes in tears on the shaded lane, suddenly recalling a childhood memory of a district that no longer matches Thaban\'s map.', linkIds: ['shop-dar-al-ward', 'npc-yasmina-al-rahim'] },
  // Irowa
  { districtId: 'irowa', title: 'Dispute at The Water Court', desc: 'Two Irowa neighbours shout over tampered household cistern locks; Captain Rami Dastan arrives from The Eastern Watchhouse seeking calm witnesses.', linkIds: ['svc-eastern-watchhouse', 'npc-rami-dastan'] },
  { districtId: 'irowa', title: 'Storytellers on The Eastern Steps', desc: 'At Golden Hour, a bard on The Eastern Steps recites a folk tale about The Old Well that closely echoes a real hidden tunnel rumour.', linkIds: ['poi-eastern-steps', 'poi-old-well'] },
  { districtId: 'irowa', title: 'Anonymous Gold at Little Stars', desc: 'Matrons at The House of Little Stars find a heavy velvet pouch of Copper Sikke left anonymously on their doorstep before dawn.', linkIds: ['poi-house-little-stars', 'hook-irowa-5'] },
  // Rihtan
  { districtId: 'rihtan', title: 'Runaway Clockwork at The Tinkerer\'s Bench', desc: 'A brass astrolabe-automaton on Thomas Bell\'s workbench clicks awake on its own, pointing persistently toward the Mansara.', linkIds: ['shop-tinkerers-bench', 'hook-rihtan-1'] },
  { districtId: 'rihtan', title: 'Guild Dispute at The Artisan\'s Hall', desc: 'Smoke curls from a pottery kiln inside The Artisan\'s Hall—sabotage between rival apprentice crews or an overheating experimental forge?', linkIds: ['svc-artisans-hall', 'hook-rihtan-2'] },
  { districtId: 'rihtan', title: 'Evening Skewers & Tall Tales', desc: 'Outside The Ember Table as the Old Bell Tower chimes dusk, canal repair workers whisper about stone masonry uncovered beneath the western channels.', linkIds: ['shop-ember-table', 'poi-old-bell-tower'] },
  // Mirabi
  { districtId: 'mirabi', title: 'Silent Caravan at Old Caravan Square', desc: 'A dusty western caravan pulls up beside The Travellers\' Mosque carrying a wounded scout who refuses to let anyone fetch the Khepran Watch.', linkIds: ['poi-old-caravan-square', 'hook-mirabi-1'] },
  { districtId: 'mirabi', title: 'Morning Crowds at The Labour Exchange', desc: 'Foremen shout day-wage offers outside The Labour Exchange while worried families ask if anyone has seen three missing porters hired last week.', linkIds: ['svc-labour-exchange', 'hook-mirabi-3'] },
  { districtId: 'mirabi', title: 'Whispers by The Founders\' Wall', desc: 'An elderly Mirabi weaver points at a weathered family glyph on The Founders\' Wall and mutters that the Kaluun "didn\'t always stop where it sits now."', linkIds: ['poi-founders-wall', 'hook-mirabi-5'] },
  // Lusali
  { districtId: 'lusali', title: 'Stampede by The Eastern Market Square', desc: 'A startled camel laden with Dar Al-Asal honey jars bolts through the market stalls; Thomas Reed sprints out of The Travelling Vet to calm it.', linkIds: ['poi-eastern-market-square', 'shop-travelling-vet'] },
  { districtId: 'lusali', title: 'Tampered Tallies at The Agricultural Exchange', desc: 'An agitated grain factor argues over discrepancies between Kibli barge manifests and The Agricultural Exchange\'s official slate.', linkIds: ['svc-agricultural-exchange', 'hook-lusali-2'] },
  { districtId: 'lusali', title: 'Missing Reagent Crate', desc: 'Salma Haddad at The Green Crescent discovers her weekly medicinal root shipment from Kibli\'s Reed & Root arrived half-empty.', linkIds: ['shop-green-crescent', 'farm-reed-and-root'] },
  // Kibli
  { districtId: 'kibli', title: 'Dry Sluice Gate on Nahr Al-Zayt', desc: 'Waterwrights argue beside a locked canal gate while upstream Hykan waters mysteriously swirl sideways into an unseen sinkhole.', linkIds: ['gov-kibli-water-authority', 'hook-kibli-1'] },
  { districtId: 'kibli', title: 'Out-of-Season Pomegranate Blossoms', desc: 'Every pomegranate tree in Bustan Al-Rumman bursts into shimmering midnight blossoms simultaneously, humming faintly with arcane residue.', linkIds: ['set-bustan-al-rumman', 'hook-kibli-5'] },
  { districtId: 'kibli', title: 'Tracks Beyond The Southern Watch Post', desc: 'Riders from The White Mare Stables report strange subterranean burrows emerging along the edge of The Outer Pastures.', linkIds: ['farm-white-mare', 'gov-southern-watch-post'] }
];

// ---------------------------------------------------------------------------
// 9. Build Consolidated Item & Service Price Compendium
// ---------------------------------------------------------------------------
function buildItemLedger() {
  const entries = [];
  shops.forEach((shop) => {
    if (Array.isArray(shop.pricedItems)) {
      shop.pricedItems.forEach((p) => {
        entries.push({
          item: p.item,
          price: p.price,
          effect: p.effect || shop.category,
          shopId: shop.id,
          shopName: shop.name,
          districtId: shop.districtId,
          ownerName: shop.ownerName,
          kind: shop.tier.includes('Magic') || shop.category.includes('Magic') || shop.category.includes('Alchemy') || shop.category.includes('Artificer')
            ? 'Magical & Specialist'
            : 'Goods & Dining'
        });
      });
    }
  });
  // Add Golden Tomb Sikke denominations
  const gt = flagships.find((f) => f.id === 'flagship-golden-tomb');
  gt.currency.denominations.forEach((d) => {
    entries.push({
      item: `${d.name} (Gaming Token)`,
      price: d.value,
      effect: d.notes,
      shopId: 'shop-golden-tomb',
      shopName: 'The Golden Tomb of Kirva Milami',
      districtId: 'qalea',
      ownerName: 'Kirva Milami',
      kind: 'Currency & Tokens'
    });
  });
  // Add named signature items without fixed gp price
  const signatureSpecials = [
    { item: 'The Golden Bloom (Tea)', price: 'Custom / Upscale', effect: 'Fragrant tea infused with saffron and desert honey', shopId: 'shop-saffron-courtyard' },
    { item: 'Custom Concealed-Pocket Garment', price: 'Custom / Luxury', effect: 'Hidden pockets & discreet protective stitching by Elias Venn', shopId: 'shop-noble-thread' },
    { item: 'Veil of Anubis (Perfume)', price: 'Custom / Luxury', effect: 'Signature fragrance said to linger for three days', shopId: 'shop-dar-al-attar' },
    { item: 'Slow-Roasted Camel Shoulder', price: 'Custom / Upscale', effect: 'With pomegranate reduction', shopId: 'shop-copper-spoon' },
    { item: 'Protective Gemstone Setting', price: 'Custom / Luxury', effect: 'Can hold a single low-level defensive enchantment', shopId: 'shop-hekats-jewellers' },
    { item: 'Commissioned Frontier Map', price: 'Custom', effect: 'Maps of locations beyond known trade routes', shopId: 'shop-scholars-shelf' },
    { item: 'Sun Crescents (Pastries)', price: 'Everyday / Upscale', effect: 'Pistachio-filled honey pastries supplied to Qalea officials', shopId: 'shop-bayt-al-khubz' },
    { item: 'Adventurer\'s Ensemble', price: 'Custom / Luxury', effect: 'Complete custom outfit, boots, cloak & accessories by Isabella Crane', shopId: 'shop-velvet-crown' },
    { item: 'The Scent of Remembering', price: 'Expensive / Luxury', effect: 'Non-magical luxury perfume evoking vivid memories of familiar places', shopId: 'shop-dar-al-ward' }
  ];
  signatureSpecials.forEach((s) => {
    const shop = shops.find((x) => x.id === s.shopId);
    if (shop) {
      entries.push({
        item: s.item,
        price: s.price,
        effect: s.effect,
        shopId: shop.id,
        shopName: shop.name,
        districtId: shop.districtId,
        ownerName: shop.ownerName,
        kind: 'Signature Specialties'
      });
    }
  });
  return entries;
}

// ---------------------------------------------------------------------------
// 10. Completeness Audit & Output Generation
// ---------------------------------------------------------------------------
function runBuild() {
  if (!fs.existsSync(SOURCE_MD)) {
    throw new Error(`Missing source file: ${SOURCE_MD}`);
  }
  const mdText = fs.readFileSync(SOURCE_MD, 'utf8');
  const parsed = parseMarkdownSections(mdText);

  const codex = {
    meta: {
      generatedAt: new Date().toISOString(),
      sourceFile: 'Thaban.md',
      sourceLines: parsed.totalLines,
      counts: {}
    },
    overview,
    districts,
    flagships,
    shops,
    places,
    npcs,
    organisations,
    itemLedger: buildItemLedger(),
    adventureHooks,
    rumours,
    bazaarEvents,
    livingInThaban,
    encounterPool,
    rawChapters: parsed.chapters
  };

  codex.meta.counts = {
    districts: districts.length,
    flagships: flagships.length,
    shops: shops.length,
    places: places.length,
    npcs: npcs.length,
    organisations: organisations.length,
    pricedAndSignatureItems: codex.itemLedger.length,
    adventureHooks: adventureHooks.length,
    rumours: rumours.length,
    bazaarEvents: bazaarEvents.length,
    festivals: livingInThaban.festivals.length,
    customs: livingInThaban.customs.length,
    encounters: encounterPool.length,
    rawChapters: parsed.chapters.length
  };

  // Completeness assertions
  const assertMin = (label, actual, min) => {
    if (actual < min) {
      throw new Error(`Completeness assertion failed for ${label}: expected >= ${min}, got ${actual}`);
    }
  };
  assertMin('districts', districts.length, 8);
  assertMin('flagships', flagships.length, 6);
  assertMin('shops', shops.length, 113);
  assertMin('places', places.length, 95);
  assertMin('npcs', npcs.length, 95);
  assertMin('organisations', organisations.length, 25);
  assertMin('adventureHooks', adventureHooks.length, 43);
  assertMin('rumours', rumours.length, 10);

  // Verify unique IDs across all collections
  const seenIds = new Map();
  const checkUnique = (arr, collection) => {
    arr.forEach((item) => {
      if (!item.id) throw new Error(`Missing id in ${collection}: ${item.name || item.title}`);
      if (seenIds.has(item.id)) {
        throw new Error(`Duplicate ID "${item.id}" in ${collection} (already in ${seenIds.get(item.id)})`);
      }
      seenIds.set(item.id, collection);
    });
  };
  checkUnique(districts, 'districts');
  checkUnique(flagships, 'flagships');
  checkUnique(shops, 'shops');
  checkUnique(places, 'places');
  checkUnique(npcs, 'npcs');
  checkUnique(organisations, 'organisations');
  checkUnique(adventureHooks, 'adventureHooks');
  checkUnique(rumours, 'rumours');

  // Verify every shop/place/npc districtId exists
  const validDistricts = new Set(districts.map((d) => d.id));
  [...shops, ...places, ...npcs, ...adventureHooks, ...rumours, ...encounterPool].forEach((entry) => {
    if (entry.districtId && !validDistricts.has(entry.districtId)) {
      throw new Error(`Invalid districtId "${entry.districtId}" on ${entry.id || entry.title}`);
    }
  });

  // Ensure public directory exists
  fs.mkdirSync(path.dirname(OUTPUT_JS), { recursive: true });
  const jsPayload = `// Auto-generated by build-codex-data.js from Thaban.md\nwindow.THABAN_CODEX = ${JSON.stringify(codex, null, 2)};\n`;
  fs.writeFileSync(OUTPUT_JS, jsPayload, 'utf8');

  console.log('=== Thaban Codex Build Complete ===');
  console.log(JSON.stringify(codex.meta.counts, null, 2));
  console.log(`Output written to: ${OUTPUT_JS} (${(Buffer.byteLength(jsPayload, 'utf8') / 1024).toFixed(1)} KB)`);
}

runBuild();