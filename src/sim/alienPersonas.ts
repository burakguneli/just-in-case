export type AlienShipClass = 'SAUCER' | 'CRYSTALLINE' | 'SALVAGE_TUG';

export type CharacterOriginType = 'HUMAN' | 'ALIEN';

export type PortraitHeadShape =
  | 'oval'
  | 'round'
  | 'square'
  | 'heart'
  | 'bulbous'
  | 'crystal'
  | 'horned'
  | 'mantis'
  | 'helm_brass'
  | 'crested';

export type PortraitHairOrHeadgear =
  | 'none'
  | 'chef_toque'
  | 'wavy_long'
  | 'headband'
  | 'bun_high'
  | 'short_curly'
  | 'braids_twin'
  | 'sleek_bob'
  | 'short_swept'
  | 'beret'
  | 'afro_short'
  | 'headwrap'
  | 'sailor_cap'
  | 'knit_beanie'
  | 'headscarf'
  | 'messy_wave'
  | 'toque_pom'
  | 'ponytail'
  | 'antennae_twin'
  | 'antennae_orb'
  | 'crystal_crown'
  | 'spore_cap'
  | 'horns_curved'
  | 'ice_antlers'
  | 'brass_halo'
  | 'feather_crest'
  | 'visor_band'
  | 'tentacle_fringe';

export type PortraitEyeStyle =
  | 'human'
  | 'glasses'
  | 'goggles'
  | 'tri_eye'
  | 'quad_eye'
  | 'cyclops'
  | 'slit_glow'
  | 'wide_alien'
  | 'visor_hud';

export type PortraitFacialHair = 'none' | 'mustache' | 'neat_beard' | 'full_beard' | 'goatee';

export type PortraitCollarStyle =
  | 'flight_suit'
  | 'scarf'
  | 'chef_jacket'
  | 'parka'
  | 'woven'
  | 'brass_rig'
  | 'crystal_mantle';

export interface CharacterPortraitSpec {
  skinColor: string;
  skinShadow: string;
  hairColor: string;
  eyeColor: string;
  suitColor: string;
  trimColor: string;
  headShape: PortraitHeadShape;
  headgear: PortraitHairOrHeadgear;
  eyeStyle: PortraitEyeStyle;
  facialHair?: PortraitFacialHair;
  collarStyle: PortraitCollarStyle;
  freckles?: boolean;
  cheekGlow?: boolean;
  bindi?: boolean;
}

export interface CharacterPersonalRequest {
  topic: string;
  hintLabel: string;
  judgeClues: string;
}

export interface AlienPersona {
  id: string;
  originType: CharacterOriginType;
  originLabel: string;
  captainName: string;
  shipName: string;
  speciesTitle: string;
  callsign: string;
  shipClass: AlienShipClass;
  accentColor: string;
  initialMood: number;
  bio: string;
  grumpyQuirk: string;
  nicheSoftSpot: string;
  openingGreeting: string;
  personalRequest: CharacterPersonalRequest;
  portrait: CharacterPortraitSpec;
}

/**
 * 36 diverse space travelers (18 international human captains + 18 distinct aliens).
 * Shared between client UI (radio comms, mood-reactive SVG portraits, Crew Codex)
 * and the server-side Gemini persuasion judge so persona traits & cultural requests
 * stay authoritative and cannot be tampered with by clients.
 */
export const ALIEN_PERSONAS: AlienPersona[] = [
  // =========================================================================
  // 18 INTERNATIONAL HUMAN CAPTAINS
  // =========================================================================
  {
    id: 'human_turkish_kemal',
    originType: 'HUMAN',
    originLabel: 'Türkiye · Istanbul',
    captainName: 'Captain Kemal Demir',
    shipName: 'Bosphorus Galley',
    speciesTitle: 'Istanbul Freighter Chef-Captain',
    callsign: 'TRK-34',
    shipClass: 'SALVAGE_TUG',
    accentColor: '#F43F5E',
    initialMood: 22,
    bio: 'Former Marmara ferry skipper who converted an orbital supply tug into a floating Turkish lokanta. Refuses to let his crew eat tube paste.',
    grumpyQuirk: 'Obsessed with cooking real zero-G Turkish food; cranky when interrupted mid-simmer.',
    nicheSoftSpot:
      'Lights up for Turkish cooking wisdom, Istanbul ferry stories, Turkish tea (çay) in tulip glasses, or genuine appreciation for home-cooked meals in orbit.',
    openingGreeting:
      'Eyvah! My recipe card just drifted into the air filter right as I started cooking zero-G menemen! Tell me the missing ingredients or technique to save this pan—do it right and I’ll beam my coordinates.',
    personalRequest: {
      topic: 'Zero-G Menemen Recipe',
      hintLabel: 'Missing ingredients or technique for classic Turkish menemen',
      judgeClues:
        'Solving requires mentioning core Turkish menemen ingredients or method: ripe tomatoes, green peppers (sivri/charleston), eggs, butter or olive oil, red pepper flakes (pul biber) / black pepper / salt, or gentle stirring so the eggs stay soft and saucy rather than dry (or joking about the classic onion vs. no-onion Turkish menemen debate!).',
    },
    portrait: {
      skinColor: '#DDA982',
      skinShadow: '#BA805B',
      hairColor: '#2B211E',
      eyeColor: '#2C1B12',
      suitColor: '#1E293B',
      trimColor: '#F43F5E',
      headShape: 'square',
      headgear: 'chef_toque',
      eyeStyle: 'human',
      facialHair: 'mustache',
      collarStyle: 'chef_jacket',
    },
  },
  {
    id: 'human_irish_niamh',
    originType: 'HUMAN',
    originLabel: 'Ireland · Galway',
    captainName: 'Captain Niamh Gallagher',
    shipName: 'Emerald Drift',
    speciesTitle: 'Galway Deep-Space Cartographer',
    callsign: 'IRL-09',
    shipClass: 'SAUCER',
    accentColor: '#10B981',
    initialMood: 24,
    bio: 'Charts solar winds while humming Atlantic sea shanties and baking warm loaves for lonely lunar relay crews.',
    grumpyQuirk: 'Mock-stern about proper baking chemistry and hates bland, rushed radio chatter.',
    nicheSoftSpot:
      'Loves Irish baking lore, cozy rain-on-window nostalgia, Galway music sessions, witty craic, or genuine bread-making knowledge.',
    openingGreeting:
      'Hold your thrusters there—my flour tin is floating and my recipe smudge wiped out the leavening for proper Irish soda bread! Remind me what two key ingredients make it rise without yeast, and I’ll send you the intel.',
    personalRequest: {
      topic: 'Orbital Irish Soda Bread',
      hintLabel: 'Classic leavening pairing for traditional Irish soda bread (no yeast)',
      judgeClues:
        'Solving requires naming baking soda (bicarbonate of soda / bread soda) AND buttermilk (or acidic milk/lemon+milk substitute) reacting to rise the dough without yeast—bonus delight for mentioning cutting a cross on top to "let the fairies out" or wholemeal flour + salt.',
    },
    portrait: {
      skinColor: '#F6D3BE',
      skinShadow: '#DBA88D',
      hairColor: '#B44B25',
      eyeColor: '#15803D',
      suitColor: '#14332B',
      trimColor: '#34D399',
      headShape: 'oval',
      headgear: 'wavy_long',
      eyeStyle: 'human',
      facialHair: 'none',
      collarStyle: 'scarf',
      freckles: true,
    },
  },
  {
    id: 'human_japanese_kenji',
    originType: 'HUMAN',
    originLabel: 'Japan · Osaka',
    captainName: 'Captain Kenji Takahashi',
    shipName: 'Naniwa Brothliner',
    speciesTitle: 'Osaka Orbital Ramen Tinkerer',
    callsign: 'JPN-06',
    shipClass: 'CRYSTALLINE',
    accentColor: '#38BDF8',
    initialMood: 21,
    bio: 'Precision propulsion engineer who spends off-shifts perfecting pressure-sealed broth pots for zero-G noodles.',
    grumpyQuirk: 'Meticulous about umami balance and mildly annoyed by noisy thruster burns.',
    nicheSoftSpot:
      'Appreciates Japanese culinary precision, Osaka street-food pride (takoyaki, okonomiyaki), engineering discipline, or sharp umami chemistry.',
    openingGreeting:
      'Your RCS exhaust nearly shook my vacuum kettle! I’m resetting my ichiban dashi broth from scratch—name the two classic foundational ingredients that build real dashi umami and I’ll unlock my log.',
    personalRequest: {
      topic: 'Ichiban Dashi Base',
      hintLabel: 'Two foundational ingredients for classic Japanese dashi broth',
      judgeClues:
        'Solving requires mentioning kombu (kelp/seaweed) and katsuobushi (bonito flakes / dried skipjack tuna), or valid vegetarian shiitake + kombu dashi with the tip not to boil the kombu.',
    },
    portrait: {
      skinColor: '#ECC5A4',
      skinShadow: '#C79B77',
      hairColor: '#1A1C24',
      eyeColor: '#1E1B18',
      suitColor: '#172554',
      trimColor: '#38BDF8',
      headShape: 'oval',
      headgear: 'headband',
      eyeStyle: 'glasses',
      facialHair: 'none',
      collarStyle: 'flight_suit',
    },
  },
  {
    id: 'human_italian_lucia',
    originType: 'HUMAN',
    originLabel: 'Italy · Naples',
    captainName: 'Captain Lucia Ferretti',
    shipName: 'Vesuvio Espresso',
    speciesTitle: 'Neapolitan Orbit-Bus Commander',
    callsign: 'ITA-81',
    shipClass: 'SAUCER',
    accentColor: '#FB7185',
    initialMood: 18,
    bio: 'Runs a pressurized moka pot in her cockpit and defends traditional Italian recipes with theatrical passion.',
    grumpyQuirk: 'Deeply offended by culinary shortcuts and impatient with clumsy orbital approaches.',
    nicheSoftSpot:
      'Won over fast by fiercely authentic Italian cooking details, espresso craft, Vesuvius/Naples pride, or passionate pasta loyalty.',
    openingGreeting:
      'Mamma mia, a rookie on the last frequency told me to put heavy cream in carbonara! Restore my faith in humanity—tell me what actually goes into real Roman carbonara and you’ll get my telemetry.',
    personalRequest: {
      topic: 'Authentic Carbonara',
      hintLabel: 'True Roman carbonara ingredients (zero cream allowed)',
      judgeClues:
        'Solving requires naming at least three of the authentic ingredients: eggs/egg yolks, Pecorino Romano (or Parmigiano), guanciale (cured pork cheek), black pepper, and starchy pasta water—explicitly NO cream.',
    },
    portrait: {
      skinColor: '#E5B996',
      skinShadow: '#C28F6A',
      hairColor: '#2B1B17',
      eyeColor: '#4A2C1D',
      suitColor: '#311B24',
      trimColor: '#FB7185',
      headShape: 'heart',
      headgear: 'bun_high',
      eyeStyle: 'human',
      facialHair: 'none',
      collarStyle: 'scarf',
    },
  },
  {
    id: 'human_mexican_mateo',
    originType: 'HUMAN',
    originLabel: 'Mexico · Oaxaca',
    captainName: 'Captain Mateo Morales',
    shipName: 'Comal Starhopper',
    speciesTitle: 'Oaxacan Solar-Sail Trader',
    callsign: 'MEX-20',
    shipClass: 'SALVAGE_TUG',
    accentColor: '#F59E0B',
    initialMood: 23,
    bio: 'Carries sealed spice tins across the inner planets and hosts legendary lunar-eclipse dinners.',
    grumpyQuirk: 'Gruff about hasty pilots who skip flavor and rush past the best orbital views.',
    nicheSoftSpot:
      'Loves Oaxacan spice craft, roasted chilies, artisan culinary heritage, and warm camaraderie among long-haul pilots.',
    openingGreeting:
      'Easy on the throttle, amigo! I’ve got toasted chilies, spices, and sesame spinning in my zero-G grinder for Oaxacan mole negro—what’s the rich, bitter-sweet secret ingredient that ties it all together?',
    personalRequest: {
      topic: 'Oaxacan Mole Negro Secret',
      hintLabel: 'Rich bitter-sweet ingredient balancing toasted chilies in mole negro',
      judgeClues:
        'Solving requires naming Mexican dark chocolate / cacao (or unsweetened cacao + cinnamon/plantain/toasted almonds) as the iconic ingredient that balances the roasted chilies in Oaxacan mole.',
    },
    portrait: {
      skinColor: '#CC9468',
      skinShadow: '#A26D45',
      hairColor: '#1C1614',
      eyeColor: '#2C1B12',
      suitColor: '#27201B',
      trimColor: '#F59E0B',
      headShape: 'square',
      headgear: 'short_swept',
      eyeStyle: 'human',
      facialHair: 'neat_beard',
      collarStyle: 'woven',
    },
  },
  {
    id: 'human_indian_priya',
    originType: 'HUMAN',
    originLabel: 'India · Kerala',
    captainName: 'Captain Priya Nair',
    shipName: 'Monsoon Spice-Skiff',
    speciesTitle: 'Kerala Telemetry Scientist',
    callsign: 'IND-47',
    shipClass: 'CRYSTALLINE',
    accentColor: '#FBBF24',
    initialMood: 24,
    bio: 'Tracks deep-space radio harmonics while brewing fragrant spiced tea that keeps half the orbital relay awake.',
    grumpyQuirk: 'Sharp-tongued toward pilots who drink weak tea bags or guess orbital math carelessly.',
    nicheSoftSpot:
      'Delights in whole-spice craft, Kerala coastal nostalgia, radio-astronomy wit, and thoughtfully brewed masala chai.',
    openingGreeting:
      'You’re clipping my dish right during tea hour! I’ve got black tea and milk simmering for Kerala masala chai—name the key whole spices I should crush into the pot and my orbital data is yours.',
    personalRequest: {
      topic: 'Kerala Masala Chai Spices',
      hintLabel: 'Aromatic whole spices crushed into authentic masala chai',
      judgeClues:
        'Solving requires naming at least two iconic chai spices: green cardamom (elaichi), fresh ginger, cinnamon, cloves, or black pepper/fennel crushed with black tea and milk.',
    },
    portrait: {
      skinColor: '#A66F4A',
      skinShadow: '#7F4F30',
      hairColor: '#141214',
      eyeColor: '#1E1410',
      suitColor: '#1E293B',
      trimColor: '#FBBF24',
      headShape: 'oval',
      headgear: 'braids_twin',
      eyeStyle: 'human',
      facialHair: 'none',
      collarStyle: 'scarf',
      bindi: true,
    },
  },
  {
    id: 'human_korean_minseo',
    originType: 'HUMAN',
    originLabel: 'South Korea · Busan',
    captainName: 'Captain Min-seo Park',
    shipName: 'Haeundae Fermenter',
    speciesTitle: 'Busan Bio-Orbital Researcher',
    callsign: 'KOR-51',
    shipClass: 'SAUCER',
    accentColor: '#60A5FA',
    initialMood: 20,
    bio: 'Studies microbial fermentation in microgravity and insists kimchi tastes even crisper above 10,000 km.',
    grumpyQuirk: 'Clinical and dryly blunt when her fermentation jars are jostled by passing rockets.',
    nicheSoftSpot:
      'Warms up instantly to fermentation science, Korean pantry staples, Busan sea-breeze stories, and clever lab banter.',
    openingGreeting:
      'Careful—your wake rattled my zero-G kimchi crocks! I’ve salted the napa cabbage, garlic, and ginger—what’s the signature bright-red Korean chili ingredient that gives real kimchi its color and heat?',
    personalRequest: {
      topic: 'Orbital Kimchi Paste',
      hintLabel: 'Signature Korean red chili ingredient for authentic kimchi',
      judgeClues:
        'Solving requires naming gochugaru (Korean red chili pepper flakes / powder) — also accepting gochujang paired with fish sauce/salted shrimp/scallions/radish in kimchi paste.',
    },
    portrait: {
      skinColor: '#F1CFB5',
      skinShadow: '#CEA485',
      hairColor: '#171923',
      eyeColor: '#1E1B18',
      suitColor: '#0F172A',
      trimColor: '#60A5FA',
      headShape: 'heart',
      headgear: 'sleek_bob',
      eyeStyle: 'glasses',
      facialHair: 'none',
      collarStyle: 'flight_suit',
    },
  },
  {
    id: 'human_egyptian_tariq',
    originType: 'HUMAN',
    originLabel: 'Egypt · Alexandria',
    captainName: 'Captain Tariq Mansour',
    shipName: 'Pharos Astrolabe',
    speciesTitle: 'Alexandrian Celestial Navigator',
    callsign: 'EGY-03',
    shipClass: 'CRYSTALLINE',
    accentColor: '#EAB308',
    initialMood: 22,
    bio: 'Blends ancient Mediterranean star-lore with orbital mechanics and cooks huge bowls of Egyptian comfort food.',
    grumpyQuirk: 'Quizzes passing pilots like a stern navigation professor before sharing star fixes.',
    nicheSoftSpot:
      'Loves Egyptian street food, Alexandria library/lighthouse history, ancient astronomy, and sharp navigational pride.',
    openingGreeting:
      'Hold steady, pilot. I’ve got rice, lentils, pasta, and spiced tomato sauce ready for Alexandria koshari—tell me the crispy golden topping or tangy garlic-vinegar sauce that finishes it properly!',
    personalRequest: {
      topic: 'Finishing Touch for Koshari',
      hintLabel: 'Classic crispy topping or tangy sauce that completes Egyptian koshari',
      judgeClues:
        'Solving requires naming crispy fried onions (ta’leya) AND/OR garlic-vinegar cumin sauce (da’ah / dakka) or spicy shatta / chickpeas.',
    },
    portrait: {
      skinColor: '#C58D64',
      skinShadow: '#9B6641',
      hairColor: '#1B1715',
      eyeColor: '#291810',
      suitColor: '#172554',
      trimColor: '#EAB308',
      headShape: 'oval',
      headgear: 'short_curly',
      eyeStyle: 'human',
      facialHair: 'neat_beard',
      collarStyle: 'flight_suit',
    },
  },
  {
    id: 'human_french_camille',
    originType: 'HUMAN',
    originLabel: 'France · Lyon',
    captainName: 'Captain Camille Laurent',
    shipName: 'Feuilletage IV',
    speciesTitle: 'Lyonnaise Zero-G Patissière',
    callsign: 'FRA-69',
    shipClass: 'SAUCER',
    accentColor: '#818CF8',
    initialMood: 17,
    bio: 'Built a centrifugal convection oven inside her capsule just to prove flaky croissants can survive deep space.',
    grumpyQuirk: 'Exacting about pastry temperature and merciless toward soggy orbital snacks.',
    nicheSoftSpot:
      'Melts for real French baking physics, Lyon gastronomy, butter lamination technique, and witty poetic compliments.',
    openingGreeting:
      'Sacrebleu, my test croissants came out dense as Moon rocks! Remind me of the golden rule of croissant dough lamination so the butter creates crisp honeycomb layers instead of melting into bread.',
    personalRequest: {
      topic: 'Croissant Lamination Secret',
      hintLabel: 'Key temperature & folding technique for flaky croissants',
      judgeClues:
        'Solving requires mentioning keeping the butter and dough cold (chilling between folds / locking cold butter layers so steam puffs them apart in the oven, rather than letting the butter melt into the dough).',
    },
    portrait: {
      skinColor: '#F3D2BC',
      skinShadow: '#CFA58A',
      hairColor: '#4A2C20',
      eyeColor: '#3B5998',
      suitColor: '#1E1B4B',
      trimColor: '#818CF8',
      headShape: 'heart',
      headgear: 'beret',
      eyeStyle: 'human',
      facialHair: 'none',
      collarStyle: 'scarf',
    },
  },
  {
    id: 'human_brazilian_rafael',
    originType: 'HUMAN',
    originLabel: 'Brazil · Salvador',
    captainName: 'Captain Rafael Costa',
    shipName: 'Samba Sun-Sail',
    speciesTitle: 'Bahian Orbital Courier',
    callsign: 'BRA-71',
    shipClass: 'SALVAGE_TUG',
    accentColor: '#22C55E',
    initialMood: 26,
    bio: 'Plays acoustic percussion recordings over shortwave while hauling solar sails and hosting Saturday shipboard feasts.',
    grumpyQuirk: 'Grumbles only when pilots fly stiffly with no rhythm or forget the best side dishes.',
    nicheSoftSpot:
      'Energized by Brazilian food culture, Bahian music rhythms, joyful storytelling, and creative flight analogies.',
    openingGreeting:
      'Opa, pilot! I’ve got Saturday feijoada black beans simmering in the pressure cooker—what crunchy toasted cassava side and bright citrus fruit belong beside it so the crew doesn’t mutiny?',
    personalRequest: {
      topic: 'Feijoada Classic Sides',
      hintLabel: 'Toasted cassava side & citrus pairing for Brazilian feijoada',
      judgeClues:
        'Solving requires naming farofa (toasted cassava/manioc flour) and/or fresh orange slices (laranja) — also appreciating couve (sautéed collard greens) and white rice.',
    },
    portrait: {
      skinColor: '#B87C52',
      skinShadow: '#8D5835',
      hairColor: '#1E1714',
      eyeColor: '#331E12',
      suitColor: '#14532D',
      trimColor: '#FACC15',
      headShape: 'round',
      headgear: 'short_curly',
      eyeStyle: 'human',
      facialHair: 'goatee',
      collarStyle: 'flight_suit',
    },
  },
  {
    id: 'human_nigerian_amara',
    originType: 'HUMAN',
    originLabel: 'Nigeria · Lagos',
    captainName: 'Captain Amara Okafor',
    shipName: 'Eko Comet',
    speciesTitle: 'Lagos Deep-Space Logistics Chief',
    callsign: 'NGA-23',
    shipClass: 'CRYSTALLINE',
    accentColor: '#34D399',
    initialMood: 22,
    bio: 'Commands the fastest supply clipper in cislunar space and holds an undefeated culinary reputation across three stations.',
    grumpyQuirk: 'Zero patience for bland food or sloppy orbital transfers.',
    nicheSoftSpot:
      'Respects confident pilots, West African culinary craft, Lagos energy, and people who know what makes party jollof legendary.',
    openingGreeting:
      'You’ve got nerve hailing during dinner prep! I’m making Lagos party jollof rice—tell me what makes the rich red stew base and that iconic smoky finish, and I’ll hand over my beacon file.',
    personalRequest: {
      topic: 'Lagos Party Jollof Rice',
      hintLabel: 'Core red pepper-tomato base and signature smoky finish for jollof',
      judgeClues:
        'Solving requires naming the blended tomato + red bell pepper (tatashe) + scotch bonnet/ata rodo + onion base (with thyme/curry/bay leaf) and/or the iconic smoky firewood/toasted-bottom pot flavor (party jollof smokiness).',
    },
    portrait: {
      skinColor: '#76472B',
      skinShadow: '#54301B',
      hairColor: '#131112',
      eyeColor: '#1D120C',
      suitColor: '#064E3B',
      trimColor: '#FBBF24',
      headShape: 'oval',
      headgear: 'headwrap',
      eyeStyle: 'human',
      facialHair: 'none',
      collarStyle: 'woven',
    },
  },
  {
    id: 'human_greek_nikos',
    originType: 'HUMAN',
    originLabel: 'Greece · Thessaloniki',
    captainName: 'Captain Nikos Papadopoulos',
    shipName: 'Aegean Argo',
    speciesTitle: 'Aegean Salvage Skipper',
    callsign: 'GRC-30',
    shipClass: 'SALVAGE_TUG',
    accentColor: '#38BDF8',
    initialMood: 21,
    bio: 'Veteran maritime captain who traded cargo freighters for orbital salvage tugs—still brings phyllo pastry sheets to space.',
    grumpyQuirk: 'Crusty sea-dog attitude who compares every bad trajectory to running aground on rocks.',
    nicheSoftSpot:
      'Softens for Greek island cooking, mythological nods, sea-captain respect, and hearty Mediterranean banter.',
    openingGreeting:
      'Ahoy, landlubber! I’ve brushed olive oil onto crisp phyllo and chopped my spinach for spanakopita—name the tangy Greek cheese and fresh herb I need to fold inside before I close the oven!',
    personalRequest: {
      topic: 'Spanakopita Filling',
      hintLabel: 'Signature Greek cheese & fresh herb paired with spinach in phyllo',
      judgeClues:
        'Solving requires naming feta cheese paired with fresh dill (or mint/parsley/scallions/green onions) and olive oil/eggs inside the phyllo pie.',
    },
    portrait: {
      skinColor: '#D9A47D',
      skinShadow: '#B37C57',
      hairColor: '#64748B',
      eyeColor: '#2B3A4A',
      suitColor: '#0C4A6E',
      trimColor: '#E0F2FE',
      headShape: 'square',
      headgear: 'sailor_cap',
      eyeStyle: 'human',
      facialHair: 'full_beard',
      collarStyle: 'flight_suit',
    },
  },
  {
    id: 'human_norwegian_ingrid',
    originType: 'HUMAN',
    originLabel: 'Norway · Tromsø',
    captainName: 'Captain Ingrid Solberg',
    shipName: 'Aurora Fjord',
    speciesTitle: 'Arctic Magnetosphere Scout',
    callsign: 'NOR-77',
    shipClass: 'CRYSTALLINE',
    accentColor: '#67E8F9',
    initialMood: 23,
    bio: 'Studies planetary auroras from polar orbits and keeps a heart-shaped waffle iron bolted to her console.',
    grumpyQuirk: 'Cool and understated; dislikes over-dramatic radio chatter.',
    nicheSoftSpot:
      'Warms right up to Nordic cozy traditions, aurora physics, polar exploration grit, and Norwegian waffle toppings.',
    openingGreeting:
      'Quiet orbit out here—just me, solar particles, and fresh Norwegian heart-shaped waffles. Name the famous sweet caramel-colored Norwegian cheese we slice onto warm waffles, and I’ll share my readings.',
    personalRequest: {
      topic: 'Norwegian Waffle Topping',
      hintLabel: 'Famous caramelized Norwegian brown whey cheese for waffles',
      judgeClues:
        'Solving requires naming brunost (brown cheese / geitost / Norwegian whey cheese), or mentioning pairing it with raspberry/strawberry jam and sour cream (rømme) using a cheese slicer (ostehøvel).',
    },
    portrait: {
      skinColor: '#F7DCD0',
      skinShadow: '#D9B1A0',
      hairColor: '#E7C26B',
      eyeColor: '#0284C7',
      suitColor: '#1E3A5F',
      trimColor: '#67E8F9',
      headShape: 'oval',
      headgear: 'knit_beanie',
      eyeStyle: 'human',
      facialHair: 'none',
      collarStyle: 'parka',
      freckles: true,
    },
  },
  {
    id: 'human_peruvian_diego',
    originType: 'HUMAN',
    originLabel: 'Peru · Cusco',
    captainName: 'Captain Diego Quispe',
    shipName: 'Condor Meridian',
    speciesTitle: 'Andean High-Altitude Surveyor',
    callsign: 'PER-51',
    shipClass: 'SALVAGE_TUG',
    accentColor: '#F97316',
    initialMood: 22,
    bio: 'Grew up under the razor-clear skies of the Andes and runs an orbital hydroponics deck.',
    grumpyQuirk: 'Wary of careless tourists who don’t respect high altitudes or fresh ingredients.',
    nicheSoftSpot:
      'Loves Peruvian cuisine, Andean constellations, mountaineering grit, and crisp, bright culinary logic.',
    openingGreeting:
      'Steady approach, pilot. My hydroponics bay just yielded red onion and cilantro for Peruvian ceviche—what bright citrus marinade "cooks" the fish fresh without a stove, and what’s its famous nickname?',
    personalRequest: {
      topic: 'Peruvian Ceviche Marinade',
      hintLabel: 'Citrus juice marinade that cures ceviche without heat',
      judgeClues:
        'Solving requires naming fresh lime juice (citric acid curing the fish) and/or its iconic name leche de tigre ("tiger’s milk") with ají chili, cilantro, sweet potato (camote), or choclo corn.',
    },
    portrait: {
      skinColor: '#C48A5E',
      skinShadow: '#9A633C',
      hairColor: '#171413',
      eyeColor: '#2B1B12',
      suitColor: '#431407',
      trimColor: '#F97316',
      headShape: 'square',
      headgear: 'short_swept',
      eyeStyle: 'human',
      facialHair: 'none',
      collarStyle: 'woven',
    },
  },
  {
    id: 'human_moroccan_yasmine',
    originType: 'HUMAN',
    originLabel: 'Morocco · Marrakech',
    captainName: 'Captain Yasmine Benali',
    shipName: 'Atlas Teapot',
    speciesTitle: 'Maghreb Relay Diplomat',
    callsign: 'MAR-12',
    shipClass: 'SAUCER',
    accentColor: '#2DD4BF',
    initialMood: 24,
    bio: 'Runs a peaceful orbital listening post decorated with brass lanterns and serves ceremonial tea to visiting pilots.',
    grumpyQuirk: 'Tests a visitor’s hospitality manners before opening her encrypted vaults.',
    nicheSoftSpot:
      'Delights in Moroccan tea ceremony details, desert stargazing, warm hospitality, and spice-market lore (tagine, saffron, ras el hanout).',
    openingGreeting:
      'Marhaba, traveler. Before I unlock my telemetry, help me with my Marrakech hospitality tea—I’ve steeped gunpowder green tea with sugar, so what fresh herb and pouring trick create the signature foam?',
    personalRequest: {
      topic: 'Moroccan Mint Tea Ritual',
      hintLabel: 'Essential fresh herb & classic pouring height for Moroccan tea',
      judgeClues:
        'Solving requires naming fresh spearmint / mint leaves (na’na) AND/OR pouring the tea from high above the glass to aerate it and create a light frothy crown of foam.',
    },
    portrait: {
      skinColor: '#D6A17A',
      skinShadow: '#B07B56',
      hairColor: '#1F1714',
      eyeColor: '#3A2318',
      suitColor: '#134E4A',
      trimColor: '#F59E0B',
      headShape: 'oval',
      headgear: 'headscarf',
      eyeStyle: 'human',
      facialHair: 'none',
      collarStyle: 'scarf',
    },
  },
  {
    id: 'human_australian_liam',
    originType: 'HUMAN',
    originLabel: 'Australia · Melbourne',
    captainName: 'Captain Liam Byrne',
    shipName: 'Southern Cross Brew',
    speciesTitle: 'Melbourne Deep-Range Scout',
    callsign: 'AUS-61',
    shipClass: 'SALVAGE_TUG',
    accentColor: '#FBBF24',
    initialMood: 23,
    bio: 'Cruises the outer asteroid lanes with an artisanal espresso rig and an encyclopedic knowledge of southern constellations.',
    grumpyQuirk: 'Relentlessly snobby about coffee texture and dryly sarcastic about burnt station coffee.',
    nicheSoftSpot:
      'Loves specialty coffee craft, Aussie dry humor, southern-sky stars (Crux / Alpha Centauri), and chilled-out pilots.',
    openingGreeting:
      'G’day! Look, I just got served a giant mug of dry bubbly foam by a lunar drone claiming it was a Melbourne flat white. Tell me what actually makes a proper flat white, and I’ll beam you my intel.',
    personalRequest: {
      topic: 'Proper Melbourne Flat White',
      hintLabel: 'What separates a real flat white from a foamy cappuccino',
      judgeClues:
        'Solving requires explaining that a flat white uses espresso (often a double shot/ristretto) topped with thin, velvety, glossy steamed microfoam—smooth and integrated, NOT thick stiff dry foam.',
    },
    portrait: {
      skinColor: '#EBC09D',
      skinShadow: '#C69672',
      hairColor: '#9C6B3B',
      eyeColor: '#0369A1',
      suitColor: '#1C1917',
      trimColor: '#FBBF24',
      headShape: 'square',
      headgear: 'messy_wave',
      eyeStyle: 'human',
      facialHair: 'goatee',
      collarStyle: 'flight_suit',
    },
  },
  {
    id: 'human_canadian_chloe',
    originType: 'HUMAN',
    originLabel: 'Canada · Montréal',
    captainName: 'Captain Chloé Tremblay',
    shipName: 'Maple St-Laurent',
    speciesTitle: 'Québécoise Cryo-Fuel Engineer',
    callsign: 'CAN-14',
    shipClass: 'SAUCER',
    accentColor: '#EF4444',
    initialMood: 25,
    bio: 'Keeps cryogenic hydrogen lines frosty and insists nothing beats comfort food after a six-hour EVA.',
    grumpyQuirk: 'Politely furious whenever someone substitutes grated mozzarella on poutine.',
    nicheSoftSpot:
      'Loves Québécois comfort food, maple-sugar cabin stories, winter resilience, and polite aerospace camaraderie.',
    openingGreeting:
      'Bonjour, hi! I’ve got crispy fries and piping-hot brown gravy ready for Montréal poutine, and someone offered me shredded cheddar! Tell me the one mandatory cheese that makes it real poutine.',
    personalRequest: {
      topic: 'Authentic Montréal Poutine',
      hintLabel: 'The mandatory third ingredient for real Québécois poutine',
      judgeClues:
        'Solving requires naming fresh squeaky cheese curds (fromage en grains / cheddar curds)—bonus points for saying they must "squeak" and never be shredded mozzarella.',
    },
    portrait: {
      skinColor: '#F4D5C0',
      skinShadow: '#D1A98F',
      hairColor: '#5B3422',
      eyeColor: '#475569',
      suitColor: '#7F1D1D',
      trimColor: '#FCA5A5',
      headShape: 'round',
      headgear: 'toque_pom',
      eyeStyle: 'human',
      facialHair: 'none',
      collarStyle: 'parka',
    },
  },
  {
    id: 'human_vietnamese_linh',
    originType: 'HUMAN',
    originLabel: 'Vietnam · Hanoi',
    captainName: 'Captain Linh Nguyen',
    shipName: 'Red River Lantern',
    speciesTitle: 'Hanoi Long-Range Astrometrics Officer',
    callsign: 'VNM-84',
    shipClass: 'CRYSTALLINE',
    accentColor: '#14B8A6',
    initialMood: 23,
    bio: 'Maps low-energy transfer corridors while simmering fragrant slow-cooked broths in a magnetic pressure cauldron.',
    grumpyQuirk: 'Quietly exacting about patience—both in orbital burns and in soup aromatics.',
    nicheSoftSpot:
      'Lights up for Vietnamese culinary aromatics, patient orbital maneuvers, Hanoi coffee (cà phê trứng / iced coffee), and thoughtful precision.',
    openingGreeting:
      'Good timing, pilot. My 8-hour Hanoi phở broth is almost ready, but the spice sachet label faded—tell me the classic aromatics I should char and toast into the pot, and I’ll share my star fix.',
    personalRequest: {
      topic: 'Hanoi Phở Broth Aromatics',
      hintLabel: 'Classic toasted spices & charred aromatics for phở broth',
      judgeClues:
        'Solving requires naming at least two iconic phở aromatics: star anise, cinnamon, cloves, black cardamom, coriander seeds, charred ginger, charred onion/shallot, or fish sauce.',
    },
    portrait: {
      skinColor: '#E9C19E',
      skinShadow: '#C39672',
      hairColor: '#151519',
      eyeColor: '#1E1612',
      suitColor: '#0F2E2E',
      trimColor: '#2DD4BF',
      headShape: 'heart',
      headgear: 'ponytail',
      eyeStyle: 'human',
      facialHair: 'none',
      collarStyle: 'scarf',
    },
  },

  // =========================================================================
  // 18 DISTINCT ALIEN CAPTAINS (9 UPGRADED ORIGINALS + 9 NEW SPECIES)
  // =========================================================================
  {
    id: 'archivist_7',
    originType: 'ALIEN',
    originLabel: 'Vellum Nebula · Sector 7',
    captainName: 'Archivist-7',
    shipName: 'Barge of Minor Grievances',
    speciesTitle: 'Bureaucratic Cephalo-Clerk',
    callsign: 'ARC-07',
    shipClass: 'CRYSTALLINE',
    accentColor: '#34D399',
    initialMood: 20,
    bio: 'Maintains 14 million vacuum-sealed filing cabinets of orbital bylaws and collects vintage rubber stamps.',
    grumpyQuirk: 'Obsessed with absurd paperwork, rubber stamps & obscure bylaws.',
    nicheSoftSpot:
      'Loves hyper-specific bureaucratic nonsense, fake form numbers (like Form 42-B in triplicate), notary seals, or dry filing jokes. Hates casual demands.',
    openingGreeting:
      'Unscheduled human hail detected. You did not file Orbital Politeness Form 19-C in triplicate—cite a plausible bureaucratic form, stamp, or maritime treaty clause to justify opening my ledger!',
    personalRequest: {
      topic: 'Triplicate Filing Citation',
      hintLabel: 'Invent an official-sounding form number, notary seal, or space-law bylaw',
      judgeClues:
        'Solving requires playing along with absurdly formal paperwork: citing a creative form number in triplicate, stamping/notarizing a request, invoking an orbital maritime treaty/bylaw, or offering an official carbon-copy receipt.',
    },
    portrait: {
      skinColor: '#5EEAD4',
      skinShadow: '#0F766E',
      hairColor: '#0D9488',
      eyeColor: '#FEF08A',
      suitColor: '#1E293B',
      trimColor: '#34D399',
      headShape: 'bulbous',
      headgear: 'tentacle_fringe',
      eyeStyle: 'glasses',
      collarStyle: 'flight_suit',
    },
  },
  {
    id: 'krag_4',
    originType: 'ALIEN',
    originLabel: 'Belt Yard 9 · Vulcanis',
    captainName: 'Krag-4',
    shipName: 'Rustbucket Mk. IX',
    speciesTitle: 'Burnt-Out Orbital Tow-Trucker',
    callsign: 'KRG-04',
    shipClass: 'SALVAGE_TUG',
    accentColor: '#2DD4BF',
    initialMood: 18,
    bio: 'Four-armed heavy hauler who has towed stranded probes for three centuries on nothing but espresso sludge and duct tape.',
    grumpyQuirk: 'Union mechanic energy; complains about bad welds, cheap bolts & rookie pilots.',
    nicheSoftSpot:
      'Respects grease-monkey shop talk, duct-tape engineering stories, sympathy for night-shift mechanics, or losing a 10mm socket in zero-G.',
    openingGreeting:
      'Great, another pristine Earth tin-can blocking my tow lane! I just dropped my last 10mm socket into a fuel baffle—give me a proper mechanic’s hack or spare-tool solidarity and maybe I’ll talk.',
    personalRequest: {
      topic: 'Lost 10mm Socket Crisis',
      hintLabel: 'Offer a mechanic’s duct-tape/magnet fix or spare 10mm socket solidarity',
      judgeClues:
        'Solving requires offering a spare 10mm socket, suggesting a magnetic retrieval tool/duct tape/zip-tie engineering hack, or sharing real grease-monkey shop-talk sympathy.',
    },
    portrait: {
      skinColor: '#64748B',
      skinShadow: '#334155',
      hairColor: '#94A3B8',
      eyeColor: '#2DD4BF',
      suitColor: '#292524',
      trimColor: '#F59E0B',
      headShape: 'horned',
      headgear: 'visor_band',
      eyeStyle: 'goggles',
      collarStyle: 'brass_rig',
    },
  },
  {
    id: 'velora_ring',
    originType: 'ALIEN',
    originLabel: 'Cassini Salon · Ring-A',
    captainName: 'Velora',
    shipName: 'The Velvet A-Ring',
    speciesTitle: 'Snobby Planetary Ring Sommelier',
    callsign: 'VLR-09',
    shipClass: 'SAUCER',
    accentColor: '#22D3EE',
    initialMood: 16,
    bio: 'Rates comets, ring-ice pebbles, and planetary atmospheres like rare centuries-old vintages.',
    grumpyQuirk: 'Rates space dust & moons like rare wines; deeply pretentious.',
    nicheSoftSpot:
      'Melts for delightfully pretentious tasting notes about space rocks, obscure cheeses/wines, or poetic orbital aesthetics.',
    openingGreeting:
      'Ugh, kerosene exhaust? Truly dreadful bouquet. Compose a suitably pretentious sommelier tasting note for a planet, moon, or comet—and perhaps I shall grace you with my telemetry.',
    personalRequest: {
      topic: 'Planetary Vintage Tasting Note',
      hintLabel: 'Describe a planet, moon, or comet like a snobby wine sommelier',
      judgeClues:
        'Solving requires giving an amusingly refined or pretentious tasting note for a celestial body/space rock/atmosphere (e.g., "notes of dry basalt, crisp iron finish, hints of lunar regolith and solar wind").',
    },
    portrait: {
      skinColor: '#A5B4FC',
      skinShadow: '#4F46E5',
      hairColor: '#38BDF8',
      eyeColor: '#F0FDFA',
      suitColor: '#1E1B4B',
      trimColor: '#22D3EE',
      headShape: 'crystal',
      headgear: 'crystal_crown',
      eyeStyle: 'slit_glow',
      collarStyle: 'crystal_mantle',
      cheekGlow: true,
    },
  },
  {
    id: 'bloop_9',
    originType: 'ALIEN',
    originLabel: 'Lichen Moon · Gliese-5',
    captainName: 'Bloop-9',
    shipName: 'Moss-Pod Alpha',
    speciesTitle: 'Sleep-Deprived Chrono-Botanist',
    callsign: 'BLP-09',
    shipClass: 'SAUCER',
    accentColor: '#4ADE80',
    initialMood: 22,
    bio: 'Gelatinous greenhouse keeper cultivating singing zero-G ferns and grumpy vacuum moss.',
    grumpyQuirk: 'Cranky when woken during spore-nap; fiercely protective of odd plants.',
    nicheSoftSpot:
      'Lights up for quirky Earth plant facts, weird mushroom/moss lore, photosynthesis trivia, or cozy nap excuses.',
    openingGreeting:
      'Shhh! Your thruster vibration woke my vacuum-lichen! Tell me one genuinely fascinating Earth plant, moss, or fungus fact to soothe my greenhouse—then I’ll transmit my coordinates.',
    personalRequest: {
      topic: 'Earth Botany Fact',
      hintLabel: 'Share a real quirky fact about plants, moss, trees, or mushrooms',
      judgeClues:
        'Solving requires sharing any real, fun botanical or fungal fact (e.g., mushrooms connect trees via mycelium wood-wide web, bananas are berries, Venus flytraps count touches, tardigrades live in moss, corpse flowers, sunflowers tracking sun, bamboo growth speed, etc.).',
    },
    portrait: {
      skinColor: '#86EFAC',
      skinShadow: '#16A34A',
      hairColor: '#22C55E',
      eyeColor: '#052E16',
      suitColor: '#064E3B',
      trimColor: '#4ADE80',
      headShape: 'bulbous',
      headgear: 'antennae_orb',
      eyeStyle: 'wide_alien',
      collarStyle: 'flight_suit',
      cheekGlow: true,
    },
  },
  {
    id: 'gristle_toll',
    originType: 'ALIEN',
    originLabel: 'Lagrange Gate 11',
    captainName: 'Warden Gristle',
    shipName: 'Toll-Booth Nebula',
    speciesTitle: 'Retired Asteroid Toll Collector',
    callsign: 'GRS-11',
    shipClass: 'SALVAGE_TUG',
    accentColor: '#A3E635',
    initialMood: 17,
    bio: 'Still sits in a retired orbital toll booth listening to crackly retro radio and judging speeders.',
    grumpyQuirk: 'Grumbles about pilots flying too fast; secretly weak for dry space puns.',
    nicheSoftSpot:
      'Cracks up at genuinely clever dad jokes, space-traffic puns, or polite respect for veteran highway/orbital toll workers.',
    openingGreeting:
      'Slow down, hotshot! Nobody passes my orbital toll lane without paying the toll—which today is one genuinely good space pun or dad joke dry enough to dehydrate a comet!',
    personalRequest: {
      topic: 'Space Dad-Joke Toll',
      hintLabel: 'Pay the orbital toll with a clever space pun or dad joke',
      judgeClues:
        'Solving requires telling an actual space/planet/astronomy pun or groan-worthy dad joke (e.g., "how do you throw a space party? You planet!", "why did the sun go to school? To get brighter", "no atmosphere", "need a little space", etc.).',
    },
    portrait: {
      skinColor: '#BEF264',
      skinShadow: '#4D7C0F',
      hairColor: '#65A30D',
      eyeColor: '#FEF9C3',
      suitColor: '#1E293B',
      trimColor: '#A3E635',
      headShape: 'square',
      headgear: 'antennae_twin',
      eyeStyle: 'tri_eye',
      collarStyle: 'brass_rig',
    },
  },
  {
    id: 'zyx_audit',
    originType: 'ALIEN',
    originLabel: 'Compliance Orbit 404',
    captainName: 'Zyx-404',
    shipName: 'Audit Cutter 404',
    speciesTitle: 'Intergalactic Parking Inspector',
    callsign: 'ZYX-44',
    shipClass: 'CRYSTALLINE',
    accentColor: '#38BDF8',
    initialMood: 19,
    bio: 'Issues fines for crooked eccentricities and secretly cheers whenever a clever pilot finds a physics loophole.',
    grumpyQuirk: 'Issues citations for crooked orbits; secretly thrilled by pedantic loopholes.',
    nicheSoftSpot:
      'Admires outrageous legal loopholes, orbital-mechanics technicalities ("falling sideways, not parked"), or funny tax-deduction arguments.',
    openingGreeting:
      'Your apoapsis is illegally double-parked in a loading orbit! Give me an airtight orbital-physics or legal loophole to dismiss this 900-credit ticket, and I’ll attach my tip to the receipt.',
    personalRequest: {
      topic: 'Orbital Parking Loophole',
      hintLabel: 'Invent a physics technicality or legal loophole to beat a space parking ticket',
      judgeClues:
        'Solving requires offering a witty physics/legal loophole (e.g., "I’m in free-fall around the planet, not parked!", "my velocity is non-zero so I’m actively in transit", "diplomatic immunity", "gravity moved the loading zone", "reference frame defense").',
    },
    portrait: {
      skinColor: '#7DD3FC',
      skinShadow: '#0284C7',
      hairColor: '#38BDF8',
      eyeColor: '#0C4A6E',
      suitColor: '#0F172A',
      trimColor: '#38BDF8',
      headShape: 'crystal',
      headgear: 'visor_band',
      eyeStyle: 'visor_hud',
      collarStyle: 'flight_suit',
    },
  },
  {
    id: 'nana_quasar',
    originType: 'ALIEN',
    originLabel: 'Crumb Cluster · Star-3',
    captainName: 'Nana Quasar',
    shipName: 'Tea-Kettle Prime',
    speciesTitle: 'Deep-Space Sourdough Matriarch',
    callsign: 'NNQ-03',
    shipClass: 'SAUCER',
    accentColor: '#34D399',
    initialMood: 24,
    bio: 'Guards a 400-year-old starlight sourdough starter and judges visiting pilots by their baking instincts.',
    grumpyQuirk: 'Fiercely protective of her starter; scolds pilots who survive on ration paste.',
    nicheSoftSpot:
      'Warms right up to real baking/fermentation tips (hydration, feeding starter, steam in the oven, scoring) or cozy kitchen gossip.',
    openingGreeting:
      'You buzzed my hull right while my 400-year-old sourdough was proofing! Give me one genuine bread-baking tip—like how to keep a starter happy or get a crisp crust—and I’ll share my secret.',
    personalRequest: {
      topic: 'Sourdough Craft Tip',
      hintLabel: 'Share a real sourdough or artisan bread-baking tip',
      judgeClues:
        'Solving requires giving a real bread/sourdough tip: feeding starter with flour & water, adding steam/baking in a Dutch oven for a crispy crust, scoring the dough before baking, autolyse/stretch-and-folds, or letting the loaf cool before slicing.',
    },
    portrait: {
      skinColor: '#FDBA74',
      skinShadow: '#C2410C',
      hairColor: '#E2E8F0',
      eyeColor: '#431407',
      suitColor: '#3F2E21',
      trimColor: '#34D399',
      headShape: 'round',
      headgear: 'bun_high',
      eyeStyle: 'glasses',
      collarStyle: 'scarf',
      cheekGlow: true,
    },
  },
  {
    id: 'pibbles_ice',
    originType: 'ALIEN',
    originLabel: 'Oort Workshop · Drift-12',
    captainName: 'Pibbles-12',
    shipName: 'Pebble-Bouncer',
    speciesTitle: 'Cynical Comet-Ice Sculptor',
    callsign: 'PBL-12',
    shipClass: 'CRYSTALLINE',
    accentColor: '#2DD4BF',
    initialMood: 20,
    bio: 'Whittles microscopic ducks and swans out of Halley’s Comet shavings with tiny laser chisels.',
    grumpyQuirk: 'Defensive about miniature ice ducks; insists nobody respects niche hobbies.',
    nicheSoftSpot:
      'Bonded instantly by hyper-niche hobbies, oddly specific collections, or sincere enthusiasm for tiny comet-ice sculptures.',
    openingGreeting:
      'Another "serious astronaut" who thinks carving miniature ducks out of comet ice is pointless? Pitch me a wonderfully specific, nerdy hobby or collection you respect—and maybe I’ll open my chart.',
    personalRequest: {
      topic: 'Niche Hobby Pitch',
      hintLabel: 'Share or praise a quirky, ultra-specific hobby or collection',
      judgeClues:
        'Solving requires pitching a specific quirky hobby/collection (e.g., miniature painting, mechanical keyboards, trainspotting, origami, rubber ducks, birdwatching, fountain pens, scale model rockets, coin/stamp collecting) or admiring his comet-ice ducks specifically.',
    },
    portrait: {
      skinColor: '#99F6E4',
      skinShadow: '#0D9488',
      hairColor: '#CCFBF1',
      eyeColor: '#134E4A',
      suitColor: '#132A33',
      trimColor: '#2DD4BF',
      headShape: 'crested',
      headgear: 'ice_antlers',
      eyeStyle: 'wide_alien',
      collarStyle: 'crystal_mantle',
    },
  },
  {
    id: 'captain_soot',
    originType: 'ALIEN',
    originLabel: 'Corona Dock · Helios-8',
    captainName: 'Captain Soot',
    shipName: 'Cinder-Skiff',
    speciesTitle: 'Overworked Solar-Flare Mechanic',
    callsign: 'SOT-88',
    shipClass: 'SALVAGE_TUG',
    accentColor: '#FB923C',
    initialMood: 18,
    bio: 'Listens to pirated 1970s Earth AM radio broadcasts bouncing off Jupiter and collects bizarre Earth folklore.',
    grumpyQuirk: 'Grumpy from solar-flare static; addicted to weird Earth history & cryptids.',
    nicheSoftSpot:
      'Hooked by bizarre real Earth history, cryptids, weird unsolved mysteries (Emu War, Loch Ness, Voynich manuscript, Mothman).',
    openingGreeting:
      'Static’s awful out here and my AM receiver cut out mid-story! Tell me a genuinely weird real Earth historical oddity or legendary cryptid tale, and I’ll trade you my encrypted relay.',
    personalRequest: {
      topic: 'Weird Earth Lore',
      hintLabel: 'Tell a bizarre real Earth historical fact or cryptid legend',
      judgeClues:
        'Solving requires sharing a quirky real Earth fact or cryptid legend (e.g., Australia’s Emu War, Loch Ness Monster, Bigfoot, Mothman, Voynich Manuscript, Dancing Plague of 1518, Great Molasses Flood, Chupacabra, Yeti, etc.).',
    },
    portrait: {
      skinColor: '#9A7B68',
      skinShadow: '#5C4335',
      hairColor: '#44403C',
      eyeColor: '#FB923C',
      suitColor: '#27272A',
      trimColor: '#FB923C',
      headShape: 'horned',
      headgear: 'horns_curved',
      eyeStyle: 'goggles',
      collarStyle: 'brass_rig',
    },
  },
  {
    id: 'alien_myco_vael',
    originType: 'ALIEN',
    originLabel: 'Spore-Belt · Vega-4',
    captainName: 'Myco-Vael',
    shipName: 'Cap of Lanterns',
    speciesTitle: 'Bioluminescent Fungal Archivist',
    callsign: 'MYC-04',
    shipClass: 'SAUCER',
    accentColor: '#C084FC',
    initialMood: 23,
    bio: 'A glowing mushroom-capped wanderer who catalogs star-glowing fungi and speaks in soft hushed riddles.',
    grumpyQuirk: 'Easily startled by bright headlights; obsessed with humidity and shadow.',
    nicheSoftSpot:
      'Loves bioluminescence, nocturnal forest moods, fungi/mycelium knowledge, and gentle poetic voices.',
    openingGreeting:
      'Dim your docking lamps—my lantern-mushrooms hate direct glare! Tell me what cozy environment makes mushrooms fruit and thrive (or name a real glowing creature on Earth), and I’ll share my star-spore map.',
    personalRequest: {
      topic: 'Fungal Growth Secret',
      hintLabel: 'Name what conditions mushrooms love or a real bioluminescent Earth creature',
      judgeClues:
        'Solving requires mentioning dark/shaded, cool, damp/humid organic environments (like decaying wood/soil/humidity) OR naming a real bioluminescent Earth organism (fireflies, anglerfish, glowing jellyfish, foxfire fungi, dinoflagellates).',
    },
    portrait: {
      skinColor: '#DDD6FE',
      skinShadow: '#7C3AED',
      hairColor: '#9333EA',
      eyeColor: '#FDE047',
      suitColor: '#2E1065',
      trimColor: '#C084FC',
      headShape: 'bulbous',
      headgear: 'spore_cap',
      eyeStyle: 'wide_alien',
      collarStyle: 'crystal_mantle',
      cheekGlow: true,
    },
  },
  {
    id: 'alien_clockwork_ix',
    originType: 'ALIEN',
    originLabel: 'Brass Pendulum · Cygnus',
    captainName: 'Chronos-IX',
    shipName: 'Escapement Prime',
    speciesTitle: 'Four-Eyed Clockwork Cartographer',
    callsign: 'CHR-09',
    shipClass: 'CRYSTALLINE',
    accentColor: '#F59E0B',
    initialMood: 19,
    bio: 'An intricate brass-and-enamel timekeeper who measures orbital periods down to the picosecond.',
    grumpyQuirk: 'Irritated by late arrivals and calendar sloppiness.',
    nicheSoftSpot:
      'Fascinated by leap years, atomic clocks, time-dilation physics, sundials, and precision horology.',
    openingGreeting:
      'Tick-tock—you are 1.3 seconds behind your own transfer window! Tell me why Earth adds an extra day every four years (or share a real time-dilation/clock fact), and I’ll release my timestamped tip.',
    personalRequest: {
      topic: 'Calendar & Timekeeping Puzzle',
      hintLabel: 'Explain leap years or share a real timekeeping / relativity fact',
      judgeClues:
        'Solving requires explaining that Earth’s orbit takes ~365.25 (365.2422) days so leap years keep calendars aligned with seasons—OR sharing a real timekeeping/relativity fact (gravity slows clocks, GPS satellites adjust for relativity, cesium atomic clocks, etc.).',
    },
    portrait: {
      skinColor: '#D4A373',
      skinShadow: '#92602F',
      hairColor: '#F59E0B',
      eyeColor: '#38BDF8',
      suitColor: '#1C1917',
      trimColor: '#F59E0B',
      headShape: 'helm_brass',
      headgear: 'brass_halo',
      eyeStyle: 'quad_eye',
      collarStyle: 'brass_rig',
    },
  },
  {
    id: 'alien_glass_solarix',
    originType: 'ALIEN',
    originLabel: 'Prism Rim · Lyra-7',
    captainName: 'Solarix',
    shipName: 'Kiln of Starlight',
    speciesTitle: 'Magnetic Nebula Glassblower',
    callsign: 'SLX-07',
    shipClass: 'CRYSTALLINE',
    accentColor: '#F472B6',
    initialMood: 21,
    bio: 'Shapes molten silicates inside magnetic rings to craft stained-glass star charts.',
    grumpyQuirk: 'Temperamental artist who fears thermal shock cracking her sculptures.',
    nicheSoftSpot:
      'Loves glassmaking chemistry, prism rainbows, stained-glass craft, and thoughtful artistic compliments.',
    openingGreeting:
      'Watch your engine plume—sudden temperature swings crack my nebula glass! Tell me what humble everyday Earth material melts into glass (and why we cool it slowly), and I’ll shine my beacon for you.',
    personalRequest: {
      topic: 'Glassblowing Chemistry',
      hintLabel: 'Name what raw material makes glass or why slow cooling (annealing) matters',
      judgeClues:
        'Solving requires naming sand / silica (quartz/silicon dioxide) as the main raw material of glass, AND/OR mentioning slow controlled cooling (annealing) to prevent thermal stress cracks.',
    },
    portrait: {
      skinColor: '#FBCFE8',
      skinShadow: '#DB2777',
      hairColor: '#F472B6',
      eyeColor: '#FDF4FF',
      suitColor: '#3B0764',
      trimColor: '#F472B6',
      headShape: 'crystal',
      headgear: 'crystal_crown',
      eyeStyle: 'slit_glow',
      collarStyle: 'crystal_mantle',
      cheekGlow: true,
    },
  },
  {
    id: 'alien_mantis_zennith',
    originType: 'ALIEN',
    originLabel: 'Silent Canopy · Tau Ceti',
    captainName: 'Zennith-Ka',
    shipName: 'Dewdrop Leaf',
    speciesTitle: 'Zero-G Tea-Ceremony Mantis',
    callsign: 'ZNT-02',
    shipClass: 'SAUCER',
    accentColor: '#84CC16',
    initialMood: 22,
    bio: 'Meditative emerald mantis-navigator who brews delicate leaf infusions in floating surface-tension spheres.',
    grumpyQuirk: 'Disapproves of scalded leaves and frantic button-mashing pilots.',
    nicheSoftSpot:
      'Appreciates calm mindfulness, proper green-tea brewing technique, serene orbital patience, and nature metaphors.',
    openingGreeting:
      'Breathe slowly, human. My last batch of delicate green tea turned terribly bitter—tell me the brewing mistake I made with water temperature or steeping time, and I will gladly share my coordinates.',
    personalRequest: {
      topic: 'Saving Bitter Green Tea',
      hintLabel: 'How to brew green tea without scorching it bitter',
      judgeClues:
        'Solving requires explaining that boiling water (100°C) scorches green tea—use cooler water (~70–85°C / let boiling water cool down first) and/or steep for a shorter time (1–3 minutes).',
    },
    portrait: {
      skinColor: '#A3E635',
      skinShadow: '#3F6212',
      hairColor: '#65A30D',
      eyeColor: '#1A2E05',
      suitColor: '#14261C',
      trimColor: '#84CC16',
      headShape: 'mantis',
      headgear: 'antennae_twin',
      eyeStyle: 'wide_alien',
      collarStyle: 'woven',
    },
  },
  {
    id: 'alien_magma_torg',
    originType: 'ALIEN',
    originLabel: 'Caldera Moon · Io-Rim',
    captainName: 'Magma-Torg',
    shipName: 'Basalt Hearth',
    speciesTitle: 'Obsidian-Shell Stone Baker',
    callsign: 'MTG-55',
    shipClass: 'SALVAGE_TUG',
    accentColor: '#EF4444',
    initialMood: 20,
    bio: 'Volcanic rock-shelled giant who heats a basalt deck plate with thruster bleed-heat to bake blistered flatbreads.',
    grumpyQuirk: 'Booming voice, stubborn pride in volcanic heat, impatient with lukewarm toppings.',
    nicheSoftSpot:
      'Loves wood-fired pizza lore, volcano trivia, hearty appetites, and simple honest ingredients.',
    openingGreeting:
      'HARR! My basalt stone is glowing at 450 degrees and I’m trying an Earth dish called Margherita pizza—name the classic three red-white-and-green toppings so I don’t embarrass myself!',
    personalRequest: {
      topic: 'Classic Margherita Trio',
      hintLabel: 'The three traditional red, white & green toppings on Margherita pizza',
      judgeClues:
        'Solving requires naming tomato (sauce), mozzarella cheese, and fresh basil (with olive oil/dough).',
    },
    portrait: {
      skinColor: '#78716C',
      skinShadow: '#292524',
      hairColor: '#EF4444',
      eyeColor: '#FDE047',
      suitColor: '#450A0A',
      trimColor: '#F97316',
      headShape: 'horned',
      headgear: 'horns_curved',
      eyeStyle: 'slit_glow',
      collarStyle: 'brass_rig',
    },
  },
  {
    id: 'alien_whale_ceta',
    originType: 'ALIEN',
    originLabel: 'Deep Chorus · Europa-Deep',
    captainName: 'Ceta-Lum',
    shipName: 'Resonance Tide',
    speciesTitle: 'Gravity-Harpist Star-Whale',
    callsign: 'CET-18',
    shipClass: 'SAUCER',
    accentColor: '#38BDF8',
    initialMood: 26,
    bio: 'Sings low-frequency harmonies across icy moons and collects Earth melodies transmitted by old space probes.',
    grumpyQuirk: 'Melancholy when radio channels are all static and zero melody.',
    nicheSoftSpot:
      'Enchanted by music theory, Voyager Golden Record songs, whale song, space-themed classics, or instruments.',
    openingGreeting:
      'Hummm... my gravity harp is lonely in this quiet orbit. Name a beloved Earth musical instrument, famous space song, or Voyager Golden Record track to inspire my next chord—and my beacon is yours.',
    personalRequest: {
      topic: 'Earth Melody Inspiration',
      hintLabel: 'Name an Earth instrument, space-themed song, or Voyager Golden Record music',
      judgeClues:
        'Solving requires naming any real musical instrument (cello, piano, sitar, bagpipes, oud, harp, guitar, etc.), famous space/moon song (Space Oddity, Fly Me to the Moon, Starman, Clair de Lune, Holst’s The Planets), or Voyager Golden Record music (Bach, Chuck Berry, Beethoven, Mozart, Blind Willie Johnson).',
    },
    portrait: {
      skinColor: '#60A5FA',
      skinShadow: '#1D4ED8',
      hairColor: '#93C5FD',
      eyeColor: '#E0F2FE',
      suitColor: '#0C4A6E',
      trimColor: '#7DD3FC',
      headShape: 'bulbous',
      headgear: 'feather_crest',
      eyeStyle: 'wide_alien',
      collarStyle: 'crystal_mantle',
      cheekGlow: true,
    },
  },
  {
    id: 'alien_frost_rime',
    originType: 'ALIEN',
    originLabel: 'Glacier Drift · Enceladus',
    captainName: 'Rime-Horn',
    shipName: 'Cryo-Barge VII',
    speciesTitle: 'Frost-Antlered Ice Hauler',
    callsign: 'RMH-07',
    shipClass: 'SALVAGE_TUG',
    accentColor: '#67E8F9',
    initialMood: 19,
    bio: 'Harvests pure geyser ice from outer moons and marvels at the strange physics of frozen water.',
    grumpyQuirk: 'Chilly demeanor; grumbles when warm ships melt her hull frost.',
    nicheSoftSpot:
      'Loves thermodynamics, strange water/ice chemistry, winter survival lore, and crisp scientific answers.',
    openingGreeting:
      'Keep your hot thrusters clear of my glacier hold! Answer one riddle that baffles half the galaxy: why does frozen water ice float on top of liquid water instead of sinking like almost every other solid?',
    personalRequest: {
      topic: 'Why Ice Floats',
      hintLabel: 'Explain the physics behind why water ice floats on liquid water',
      judgeClues:
        'Solving requires explaining that water expands when it freezes into a crystalline/hexagonal hydrogen-bonded lattice, making solid ice less dense than liquid water.',
    },
    portrait: {
      skinColor: '#BAE6FD',
      skinShadow: '#0369A1',
      hairColor: '#E0F2FE',
      eyeColor: '#0284C7',
      suitColor: '#0F172A',
      trimColor: '#67E8F9',
      headShape: 'crested',
      headgear: 'ice_antlers',
      eyeStyle: 'slit_glow',
      collarStyle: 'parka',
    },
  },
  {
    id: 'alien_prism_kestrel',
    originType: 'ALIEN',
    originLabel: 'Refraction Spire · Rigel-3',
    captainName: 'Kestrel-Prism',
    shipName: 'Feather of Quanta',
    speciesTitle: 'Prism-Beaked Haiku Poet',
    callsign: 'KSP-33',
    shipClass: 'CRYSTALLINE',
    accentColor: '#E879F9',
    initialMood: 22,
    bio: 'An avian-crested poet who refuses to log any orbital maneuver unless it can be captured in verse.',
    grumpyQuirk: 'Dramatically bored by dry prose; demands lyrical flair.',
    nicheSoftSpot:
      'Swoons for haikus, short rhyming couplets, starlight imagery, and poetic descriptions of weightlessness.',
    openingGreeting:
      'Chirp—another pilot speaking flat, lifeless prose! Send me a short haiku or rhyming couplet about rockets, stars, or space, and I shall unfurl my hidden coordinates at once!',
    personalRequest: {
      topic: 'Orbital Haiku or Rhyme',
      hintLabel: 'Send a short haiku (5-7-5) or playful rhyming couplet about space',
      judgeClues:
        'Solving requires writing any genuine attempt at a haiku or rhyming poetic couplet/verse about space, rockets, moons, stars, or flying.',
    },
    portrait: {
      skinColor: '#F0ABFC',
      skinShadow: '#A21CAF',
      hairColor: '#C026D3',
      eyeColor: '#FEF08A',
      suitColor: '#2E1065',
      trimColor: '#E879F9',
      headShape: 'crested',
      headgear: 'feather_crest',
      eyeStyle: 'human',
      collarStyle: 'crystal_mantle',
    },
  },
  {
    id: 'alien_astrolabe_0',
    originType: 'ALIEN',
    originLabel: 'Celestial Brass · Orion Spur',
    captainName: 'Astrolabe-0',
    shipName: 'Meridian Ring',
    speciesTitle: 'Sentient Brass Star-Compass',
    callsign: 'AST-00',
    shipClass: 'CRYSTALLINE',
    accentColor: '#FCD34D',
    initialMood: 21,
    bio: 'An ancient sentient navigation construct whose glowing lens aligns with the brightest stars in human mythology.',
    grumpyQuirk: 'Skeptical that modern pilots even look out the window at real constellations anymore.',
    nicheSoftSpot:
      'Honors real star names, constellation lore, celestial navigation, and explorers who still navigate by starlight.',
    openingGreeting:
      'Optical ring calibrating... Modern pilots stare only at digital screens! Name a famous Earth guiding star or real night-sky constellation you’d steer by if your computers went dark, and I’ll align your course.',
    personalRequest: {
      topic: 'Celestial Navigation Star',
      hintLabel: 'Name a real guiding star or constellation used for navigation',
      judgeClues:
        'Solving requires naming any real bright star or constellation used in stargazing/navigation (e.g., Polaris / North Star, Southern Cross / Crux, Orion, Big Dipper / Ursa Major, Cassiopeia, Sirius, Vega, Betelgeuse, Pleiades, Scorpius, etc.).',
    },
    portrait: {
      skinColor: '#FDE68A',
      skinShadow: '#B45309',
      hairColor: '#F59E0B',
      eyeColor: '#38BDF8',
      suitColor: '#1E293B',
      trimColor: '#FCD34D',
      headShape: 'helm_brass',
      headgear: 'brass_halo',
      eyeStyle: 'cyclops',
      collarStyle: 'brass_rig',
    },
  },
];

const PERSONA_BY_ID = new Map<string, AlienPersona>(
  ALIEN_PERSONAS.map((persona) => [persona.id, persona])
);

export function getAlienPersonaById(id: string): AlienPersona | undefined {
  return PERSONA_BY_ID.get(id);
}
