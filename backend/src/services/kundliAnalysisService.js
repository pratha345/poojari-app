'use strict';
// kundliAnalysisService.js — turns a janam patrika into "chart facts" for phaladesh.
//
// Everything here is deterministic calculation; nothing is predicted. The output is what a
// rule base (and later the AI Guruji) reads: each planet's house, sign, dignity, combustion
// and retrogression; the lords of the twelve houses and where they sit; Parashari aspects;
// classical yogas (with the condition that formed each); Mangal dosh from lagna, Moon and
// Venus; the running maha/antar dasha; and today's gochar with sade sati. Every fact is also
// emitted as a short tag (e.g. "lord:7:house:8", "yoga:gajakesari") for rule matching.
//
// Conventions: whole-sign houses from the sidereal lagna (as in a Marathi kundali), Lahiri
// ayanamsha via janamPatrikaService, mean Rahu/Ketu, aspects of the seven planets only
// (BPHS special aspects for Mars, Jupiter and Saturn; Rahu/Ketu aspects are disputed and
// left out). Where texts disagree the choice is noted beside the rule.

const { generateJanamPatrika, DASHA_LORDS, DASHA_YRS } = require('./janamPatrikaService');
const gochar = require('./gocharService');

const norm = (d) => ((d % 360) + 360) % 360;

const RASHI = ['मेष', 'वृषभ', 'मिथुन', 'कर्क', 'सिंह', 'कन्या', 'तुला', 'वृश्चिक', 'धनु', 'मकर', 'कुंभ', 'मीन'];
const KEYS = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'];
const SEVEN = KEYS.slice(0, 7);
const MR = { sun: 'सूर्य', moon: 'चंद्र', mars: 'मंगळ', mercury: 'बुध', jupiter: 'गुरू', venus: 'शुक्र', saturn: 'शनी', rahu: 'राहू', ketu: 'केतू' };
const GOCHAR_KEY = { sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu' };
// janamPatrikaService's dasha lord names -> keys
const DASHA_KEY = { 'केतू': 'ketu', 'शुक्र': 'venus', 'सूर्य': 'sun', 'चंद्र': 'moon', 'मंगळ': 'mars', 'राहू': 'rahu', 'गुरु': 'jupiter', 'शनि': 'saturn', 'बुध': 'mercury' };

// Lord of each sign (0 = Mesha).
const SIGN_LORD = ['mars', 'venus', 'mercury', 'moon', 'sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'saturn', 'jupiter'];

// Exaltation sign and deepest degree; debilitation is the 7th sign (BPHS ch. 3).
const EXALT = { sun: [0, 10], moon: [1, 3], mars: [9, 28], mercury: [5, 15], jupiter: [3, 5], venus: [11, 27], saturn: [6, 20] };
// Moolatrikona sign and degree range (BPHS ch. 3).
const MOOLA = { sun: [4, 0, 20], moon: [1, 3, 30], mars: [0, 0, 12], mercury: [5, 15, 20], jupiter: [8, 0, 10], venus: [6, 0, 15], saturn: [10, 0, 20] };
// Natural friendship (naisargik maitri, BPHS ch. 3): friends and enemies; the rest are neutral.
const FRIENDS = {
  sun: ['moon', 'mars', 'jupiter'], moon: ['sun', 'mercury'], mars: ['sun', 'moon', 'jupiter'],
  mercury: ['sun', 'venus'], jupiter: ['sun', 'moon', 'mars'], venus: ['mercury', 'saturn'], saturn: ['mercury', 'venus'],
};
const ENEMIES = {
  sun: ['venus', 'saturn'], moon: [], mars: ['mercury'], mercury: ['moon'],
  jupiter: ['mercury', 'venus'], venus: ['sun', 'moon'], saturn: ['sun', 'moon', 'mars'],
};
// Combustion distance from the Sun in degrees (Surya Siddhanta); Mercury and Venus less when retrograde.
const COMBUST = { moon: 12, mars: 17, mercury: 14, jupiter: 11, venus: 10, saturn: 15 };
const COMBUST_RETRO = { mercury: 12, venus: 8 };
// Houses aspected besides the 7th (BPHS ch. 26).
const SPECIAL_ASPECTS = { mars: [4, 8], jupiter: [5, 9], saturn: [3, 10] };

const KENDRA = [1, 4, 7, 10];
const TRIKONA = [1, 5, 9];
const DUSTHANA = [6, 8, 12];

const DIGNITY_MR = {
  exalted: 'उच्च', debilitated: 'नीच', moolatrikona: 'मूलत्रिकोण', own: 'स्वगृही',
  friend: 'मित्रराशीत', neutral: 'सम राशीत', enemy: 'शत्रुराशीत', node: '—',
};

const houseOf = (lagnaSign, sign) => ((sign - lagnaSign + 12) % 12) + 1;
const countFrom = (fromSign, sign) => ((sign - fromSign + 12) % 12) + 1;
const signOfHouse = (lagnaSign, house) => (lagnaSign + house - 1) % 12;

function dignity(key, sign, deg) {
  if (!EXALT[key]) return 'node';
  if (EXALT[key][0] === sign) return 'exalted';
  if ((EXALT[key][0] + 6) % 12 === sign) return 'debilitated';
  const [ms, lo, hi] = MOOLA[key];
  if (ms === sign && deg >= lo && deg < hi) return 'moolatrikona';
  const lord = SIGN_LORD[sign];
  if (lord === key) return 'own';
  if (FRIENDS[key].includes(lord)) return 'friend';
  if (ENEMIES[key].includes(lord)) return 'enemy';
  return 'neutral';
}

// Houses (counted from the planet's own house) that a planet aspects.
function aspectOffsets(key) {
  if (!SEVEN.includes(key)) return [];
  return [7, ...(SPECIAL_ASPECTS[key] || [])];
}
const aspectsHouse = (p, house) => aspectOffsets(p.key).some((o) => ((p.house + o - 2) % 12) + 1 === house);

// ── Planets ────────────────────────────────────────────────
function buildPlanets(sidByKey, lagnaSign, retroByKey) {
  const sunLon = sidByKey.sun;
  return KEYS.map((key) => {
    const lon = sidByKey[key];
    const sign = Math.floor(lon / 30);
    const deg = +(lon % 30).toFixed(2);
    const retro = key === 'rahu' || key === 'ketu' ? true : !!retroByKey[key];
    let combust = false;
    if (COMBUST[key]) {
      let d = Math.abs(lon - sunLon);
      if (d > 180) d = 360 - d;
      const limit = retro && COMBUST_RETRO[key] ? COMBUST_RETRO[key] : COMBUST[key];
      combust = d < limit;
    }
    const dig = dignity(key, sign, deg);
    const house = houseOf(lagnaSign, sign);
    return {
      key, mr: MR[key], lon: +lon.toFixed(4), sign, signMr: RASHI[sign], deg, house,
      dignity: dig, dignityMr: DIGNITY_MR[dig], retro, combust,
      houseType: [KENDRA.includes(house) && 'केंद्र', TRIKONA.includes(house) && 'त्रिकोण', DUSTHANA.includes(house) && 'दुःस्थान']
        .filter(Boolean),
    };
  });
}

// A rough, explained strength label — not shadbala. Used only to weigh conflicting rules.
function strengthOf(p) {
  if (p.dignity === 'node') return { label: '—', reasons: [] };
  let s = 0;
  const reasons = [];
  const add = (n, why) => { s += n; reasons.push(why); };
  if (p.dignity === 'exalted') add(2, 'उच्च');
  else if (p.dignity === 'moolatrikona' || p.dignity === 'own') add(1.5, p.dignityMr);
  else if (p.dignity === 'friend') add(0.5, 'मित्रराशीत');
  else if (p.dignity === 'enemy') add(-0.5, 'शत्रुराशीत');
  else if (p.dignity === 'debilitated') add(-2, 'नीच');
  if (KENDRA.includes(p.house) || TRIKONA.includes(p.house)) add(0.5, 'केंद्र/त्रिकोणात');
  if (DUSTHANA.includes(p.house)) add(-0.5, 'दुःस्थानात');
  if (p.combust) add(-1, 'अस्त');
  const label = s >= 1.5 ? 'बलवान' : s <= -1 ? 'दुर्बल' : 'मध्यम';
  return { label, reasons };
}

// ── Houses and lords ───────────────────────────────────────
function buildHouses(lagnaSign, planets) {
  const at = (k) => planets.find((p) => p.key === k);
  return Array.from({ length: 12 }, (_, i) => {
    const house = i + 1;
    const sign = signOfHouse(lagnaSign, house);
    const lord = SIGN_LORD[sign];
    const lp = at(lord);
    return {
      house, sign, signMr: RASHI[sign], lord, lordMr: MR[lord], lordInHouse: lp.house,
      occupants: planets.filter((p) => p.house === house).map((p) => p.key),
      aspectedBy: planets.filter((p) => aspectsHouse(p, house)).map((p) => p.key),
    };
  });
}

// ── Yogas ──────────────────────────────────────────────────
function findYogas(planets, houses, lagnaSign) {
  const P = Object.fromEntries(planets.map((p) => [p.key, p]));
  const moonSign = P.moon.sign;
  const sunSign = P.sun.sign;
  const lordOf = (h) => houses[h - 1].lord;
  const yogas = [];
  const push = (id, mr, why, extra = {}) => yogas.push({ id, mr, why, ...extra });

  // Gajakesari: Jupiter in a kendra from the Moon.
  const jFromMoon = countFrom(moonSign, P.jupiter.sign);
  if (KENDRA.includes(jFromMoon)) {
    push('gajakesari', 'गजकेसरी योग', `गुरू चंद्रापासून ${jFromMoon} व्या (केंद्र) स्थानी`);
  }

  // Pancha mahapurusha: Mars/Mercury/Jupiter/Venus/Saturn in own or exaltation sign and in a kendra.
  const MAHAPURUSHA = { mars: ['ruchaka', 'रुचक'], mercury: ['bhadra', 'भद्र'], jupiter: ['hamsa', 'हंस'], venus: ['malavya', 'मालव्य'], saturn: ['shasha', 'शश'] };
  for (const [k, [id, mr]] of Object.entries(MAHAPURUSHA)) {
    const p = P[k];
    if (['own', 'moolatrikona', 'exalted'].includes(p.dignity) && KENDRA.includes(p.house)) {
      push(id, `${mr} योग (पंचमहापुरुष)`, `${p.mr} ${p.dignityMr} आणि ${p.house} व्या (केंद्र) स्थानी`);
    }
  }

  // Lunar yogas from planets (other than Sun, Rahu, Ketu) in the 2nd/12th from the Moon (BPHS ch. 37).
  const lunarPlanets = ['mars', 'mercury', 'jupiter', 'venus', 'saturn'];
  const in2 = lunarPlanets.filter((k) => countFrom(moonSign, P[k].sign) === 2);
  const in12 = lunarPlanets.filter((k) => countFrom(moonSign, P[k].sign) === 12);
  if (in2.length && in12.length) push('durudhara', 'दुरुधरा योग', `चंद्रापासून २ ऱ्या (${in2.map((k) => MR[k]).join(', ')}) आणि १२ व्या (${in12.map((k) => MR[k]).join(', ')}) स्थानी ग्रह`);
  else if (in2.length) push('sunapha', 'सुनफा योग', `चंद्रापासून २ ऱ्या स्थानी ${in2.map((k) => MR[k]).join(', ')}`);
  else if (in12.length) push('anapha', 'अनफा योग', `चंद्रापासून १२ व्या स्थानी ${in12.map((k) => MR[k]).join(', ')}`);
  else {
    // Kemadruma; cancelled (one common rule) when a planet stands in a kendra from the Moon.
    const kendraFromMoon = lunarPlanets.filter((k) => KENDRA.includes(countFrom(moonSign, P[k].sign)) && countFrom(moonSign, P[k].sign) !== 1);
    push('kemadruma', 'केमद्रुम योग', 'चंद्राच्या दोन्ही बाजूंच्या (२ आणि १२) स्थानी ग्रह नाही', {
      cancelled: kendraFromMoon.length > 0,
      cancelNote: kendraFromMoon.length ? `भंग: चंद्रापासून केंद्रात ${kendraFromMoon.map((k) => MR[k]).join(', ')}` : '',
    });
  }

  // Solar yogas: planets other than Moon, Rahu, Ketu in the 2nd/12th from the Sun.
  const solarPlanets = ['mars', 'mercury', 'jupiter', 'venus', 'saturn'];
  const s2 = solarPlanets.filter((k) => countFrom(sunSign, P[k].sign) === 2);
  const s12 = solarPlanets.filter((k) => countFrom(sunSign, P[k].sign) === 12);
  if (s2.length && s12.length) push('ubhayachari', 'उभयचरी योग', 'सूर्याच्या दोन्ही बाजूंना ग्रह');
  else if (s2.length) push('vesi', 'वेशी योग', `सूर्यापासून २ ऱ्या स्थानी ${s2.map((k) => MR[k]).join(', ')}`);
  else if (s12.length) push('vasi', 'वाशी योग', `सूर्यापासून १२ व्या स्थानी ${s12.map((k) => MR[k]).join(', ')}`);

  if (P.sun.house === P.mercury.house) push('budhaditya', 'बुधादित्य योग', `सूर्य-बुध ${P.sun.house} व्या स्थानी एकत्र`, { common: true });
  if (P.moon.house === P.mars.house) push('chandra_mangal', 'चंद्र-मंगळ योग', `चंद्र-मंगळ ${P.moon.house} व्या स्थानी एकत्र`);

  // Associations between two planets: conjunction, sign exchange, or mutual aspect.
  function association(a, b) {
    if (a === b) return null;
    const pa = P[a], pb = P[b];
    if (pa.house === pb.house) return 'युती';
    if (SIGN_LORD[pa.sign] === b && SIGN_LORD[pb.sign] === a) return 'परिवर्तन';
    if (aspectsHouse(pa, pb.house) && aspectsHouse(pb, pa.house)) return 'परस्पर दृष्टी';
    return null;
  }

  // Yogakaraka: one planet ruling both a kendra (4/7/10) and a trikona (5/9).
  for (const k of SEVEN) {
    const owned = houses.filter((h) => h.lord === k).map((h) => h.house);
    if (owned.some((h) => [4, 7, 10].includes(h)) && owned.some((h) => [5, 9].includes(h))) {
      push('yogakaraka', `${MR[k]} योगकारक`, `${MR[k]} ${owned.join(' व ')} व्या भावांचा स्वामी (केंद्र + त्रिकोण)`, { planet: k });
    }
  }

  // Parashari raja yoga: a kendra lord associated with a trikona lord.
  const seen = new Set();
  for (const kh of KENDRA) {
    for (const th of TRIKONA) {
      if (kh === th) continue;
      const a = lordOf(kh), b = lordOf(th);
      const rel = association(a, b);
      const key = [a, b].sort().join('-');
      if (rel && !seen.has(key)) {
        seen.add(key);
        push('rajayoga', 'राजयोग (केंद्र-त्रिकोण संबंध)', `${kh} व्या भावाचा स्वामी ${MR[a]} आणि ${th} व्या भावाचा स्वामी ${MR[b]} यांचा ${rel}`, { planets: [a, b], relation: rel });
      }
    }
  }

  // Dhana yoga: lords of 2/11 associated with lords of 1/5/9.
  const dseen = new Set();
  for (const wh of [2, 11]) {
    for (const th of [1, 5, 9]) {
      const a = lordOf(wh), b = lordOf(th);
      const rel = association(a, b);
      const key = [a, b].sort().join('-');
      if (rel && !dseen.has(key)) {
        dseen.add(key);
        push('dhanayoga', 'धनयोग', `${wh} व्या भावाचा स्वामी ${MR[a]} आणि ${th} व्या भावाचा स्वामी ${MR[b]} यांचा ${rel}`, { planets: [a, b], relation: rel });
      }
    }
  }

  // Viparita raja yoga: lords of 6/8/12 placed in 6/8/12.
  const VIPARITA = { 6: ['harsha', 'हर्ष'], 8: ['sarala', 'सरल'], 12: ['vimala', 'विमल'] };
  for (const h of DUSTHANA) {
    const l = P[lordOf(h)];
    if (DUSTHANA.includes(l.house) && l.house !== h) {
      push(`viparita_${VIPARITA[h][0]}`, `विपरीत राजयोग (${VIPARITA[h][1]})`, `${h} व्या भावाचा स्वामी ${l.mr} ${l.house} व्या स्थानी`);
    }
  }

  // Sign exchange (parivartana) between any two of the seven planets.
  for (let i = 0; i < SEVEN.length; i++) {
    for (let j = i + 1; j < SEVEN.length; j++) {
      const a = P[SEVEN[i]], b = P[SEVEN[j]];
      if (SIGN_LORD[a.sign] === b.key && SIGN_LORD[b.sign] === a.key) {
        push('parivartana', 'परिवर्तन योग', `${a.mr} (${a.house} व्या स्थानी) आणि ${b.mr} (${b.house} व्या स्थानी) यांची राशी-अदलाबदल`, { planets: [a.key, b.key] });
      }
    }
  }

  // Neecha bhanga (Phaladeepika ch. 7, the two commonest conditions): the lord of the
  // debilitation sign, or the lord of the exaltation sign, is in a kendra from lagna or Moon.
  for (const k of SEVEN) {
    const p = P[k];
    if (p.dignity !== 'debilitated') continue;
    const l1 = P[SIGN_LORD[p.sign]];
    const l2 = P[SIGN_LORD[EXALT[k][0]]];
    const inKendra = (q) => KENDRA.includes(q.house) || KENDRA.includes(countFrom(moonSign, q.sign));
    const by = [l1, l2].filter((q) => q.key !== k && inKendra(q));
    if (by.length) push('neechabhanga', `${p.mr} नीचभंग`, `${p.mr} नीच, पण ${by.map((q) => q.mr).join(' व ')} लग्न किंवा चंद्रापासून केंद्रात`, { planet: k });
  }

  // Kaal sarp (a modern idea, not in BPHS/Phaladeepika): all seven planets on one side of the nodes.
  const rahu = P.rahu.lon;
  const side = SEVEN.map((k) => norm(P[k].lon - rahu) < 180);
  if (side.every(Boolean) || side.every((x) => !x)) {
    push('kaalsarp', 'कालसर्प (आधुनिक संकल्पना)', 'सर्व सात ग्रह राहू-केतूंच्या एकाच बाजूला', { modern: true });
  }
  return yogas;
}

// Mangal dosh counted from lagna, Moon and Venus (the commonly used three references).
function mangalDosh(P) {
  const DOSH_HOUSES = [1, 2, 4, 7, 8, 12];
  const from = {
    lagna: P.mars.house,
    moon: countFrom(P.moon.sign, P.mars.sign),
    venus: countFrom(P.venus.sign, P.mars.sign),
  };
  const hits = Object.entries(from).filter(([, h]) => DOSH_HOUSES.includes(h)).map(([k]) => k);
  return {
    present: hits.length > 0,
    from, hits,
    note: 'परिहाराचे नियम (उदा. मंगळ स्वगृही/उच्च, दोघांच्या कुंडलीत दोष) प्रदेश आणि ग्रंथानुसार बदलतात; निर्णय गुरुजींकडून.',
  };
}

// ── Dasha ──────────────────────────────────────────────────
const MS_PER_YR = 365.25 * 24 * 3600 * 1000;
const iso = (d) => d.toISOString().slice(0, 10);

// Antardashas inside one mahadasha: same Vimshottari order starting from the maha lord,
// each lasting maha_years × antar_years / 120.
function antardashas(mahaLordMr, mahaStart) {
  const start = DASHA_LORDS.indexOf(mahaLordMr);
  const mahaYrs = DASHA_YRS[start];
  let t = new Date(mahaStart).getTime();
  return Array.from({ length: 9 }, (_, i) => {
    const idx = (start + i) % 9;
    const yrs = (mahaYrs * DASHA_YRS[idx]) / 120;
    const s = new Date(t);
    t += yrs * MS_PER_YR;
    return { lord: DASHA_KEY[DASHA_LORDS[idx]], lordMr: DASHA_LORDS[idx], years: +yrs.toFixed(3), start: iso(s), end: iso(new Date(t)) };
  });
}

function dashaNow(sequence, now) {
  // The patrika lists only the first nine mahadashas; extend to cover a long life.
  const seq = [...sequence];
  while (new Date(seq[seq.length - 1].end) <= now) {
    const last = seq[seq.length - 9];
    const s = new Date(seq[seq.length - 1].end);
    seq.push({ lord: last.lord, years: last.years, start: iso(s), end: iso(new Date(s.getTime() + last.years * MS_PER_YR)) });
  }
  const mi = seq.findIndex((d) => new Date(d.start) <= now && now < new Date(d.end));
  if (mi < 0) return null;
  const maha = seq[mi];
  const antars = antardashas(maha.lord, maha.start);
  const ai = antars.findIndex((a) => new Date(a.start) <= now && now < new Date(a.end));
  return {
    maha: { lord: DASHA_KEY[maha.lord], lordMr: maha.lord, start: maha.start, end: maha.end },
    antar: antars[ai] || null,
    nextAntars: antars.slice(ai + 1, ai + 4),
    nextMaha: seq[mi + 1] ? { lord: DASHA_KEY[seq[mi + 1].lord], lordMr: seq[mi + 1].lord, start: seq[mi + 1].start } : null,
  };
}

// ── Gochar (today) ─────────────────────────────────────────
function gocharNow(now, natal) {
  const rows = gochar.positions(now, natal.moonSign);
  const yearAhead = new Date(now.getTime() + 365 * 86400000);
  const slow = ['Jupiter', 'Saturn', 'Rahu'];
  const changes = slow.flatMap((k) => gochar.ingresses(k, now, yearAhead).map((c) => ({
    planet: k.toLowerCase(), planetMr: gochar.PLANETS[k].mr, at: iso(c.at), toSign: c.to, toSignMr: RASHI[c.to],
    houseFromMoon: countFrom(natal.moonSign, c.to), houseFromLagna: houseOf(natal.lagnaSign, c.to),
  })));
  const sat = rows.find((r) => r.key === 'Saturn');
  return {
    date: iso(now),
    planets: rows.map((r) => ({
      key: r.key.toLowerCase(), mr: r.mr, sign: r.rashi, signMr: r.rashiMr, retro: r.retro,
      houseFromMoon: r.house, houseFromLagna: houseOf(natal.lagnaSign, r.rashi), goodFromMoon: r.good,
    })),
    shani: gochar.shaniStatus(natal.moonSign, sat.rashi) || null,
    nextYearChanges: changes.sort((a, b) => a.at.localeCompare(b.at)),
  };
}

// ── Tags for rule matching ─────────────────────────────────
function buildTags({ lagnaSign, planets, houses, yogas, dosh, dasha, moonNak }) {
  const moonP = planets.find((p) => p.key === 'moon');
  const sunP = planets.find((p) => p.key === 'sun');
  // Waxing (shukla) while the Moon is less than 180° ahead of the Sun.
  const waxing = norm(moonP.lon - sunP.lon) < 180;
  // Sankhya yogas (Phaladeepika 6.39): how many signs the seven planets occupy.
  const sankhya = new Set(planets.filter((p) => SEVEN.includes(p.key)).map((p) => p.sign)).size;
  const t = [`lagna:sign:${lagnaSign}`, `moon:sign:${moonP.sign}`, `moon:nakshatra:${moonNak}`, waxing ? 'moon:waxing' : 'moon:waning', `sankhya:${sankhya}`];
  for (const p of planets) {
    t.push(`planet:${p.key}:house:${p.house}`, `planet:${p.key}:sign:${p.sign}`);
    if (p.dignity !== 'node') t.push(`planet:${p.key}:dignity:${p.dignity}`);
    if (p.combust) t.push(`planet:${p.key}:combust`);
    if (p.retro && !['rahu', 'ketu'].includes(p.key)) t.push(`planet:${p.key}:retro`);
  }
  for (const h of houses) t.push(`lord:${h.house}:house:${h.lordInHouse}`);
  // Conjunctions (same house), as "conj:a:b" with the pair in KEYS order.
  for (let i = 0; i < planets.length; i++) {
    for (let j = i + 1; j < planets.length; j++) {
      if (planets[i].house === planets[j].house) t.push(`conj:${planets[i].key}:${planets[j].key}`);
    }
  }
  // Aspects of the seven planets on houses, and on other planets.
  for (const p of planets) {
    for (const h of houses) {
      if (aspectsHouse(p, h.house)) {
        t.push(`aspect:${p.key}:house:${h.house}`);
        for (const q of planets) if (q.key !== p.key && q.house === h.house) t.push(`aspect:${p.key}:planet:${q.key}`);
      }
    }
  }
  for (const y of yogas) if (!y.cancelled) t.push(`yoga:${y.id}`);
  if (dosh.present) t.push('dosh:mangal');
  if (dasha) {
    const owns = (k) => houses.filter((h) => h.lord === k).map((h) => h.house);
    t.push(`dasha:maha:${dasha.maha.lord}`);
    for (const h of owns(dasha.maha.lord)) t.push(`dasha:maha:lord_of:${h}`);
    const mp = planets.find((p) => p.key === dasha.maha.lord);
    t.push(`dasha:maha:in_house:${mp.house}`);
    if (dasha.antar) {
      t.push(`dasha:antar:${dasha.antar.lord}`);
      for (const h of owns(dasha.antar.lord)) t.push(`dasha:antar:lord_of:${h}`);
    }
  }
  return [...new Set(t)];
}

// ── Public API ─────────────────────────────────────────────
function analyzePatrika(patrika, now = new Date()) {
  const ayan = patrika.ayanamsha;
  const sid = {};
  for (const p of patrika.planets) sid[p.key] = norm(p.tropical - ayan);
  const birth = new Date(patrika.birthUtc);
  const retro = {};
  for (const k of ['mars', 'mercury', 'jupiter', 'venus', 'saturn']) retro[k] = gochar.speed(GOCHAR_KEY[k], birth) < 0;
  const lagnaSign = patrika.lagna.rashiIdx;
  return analyzeChart({ sid, retro, lagnaSign, lagnaDeg: patrika.lagna.degree, dashaSequence: patrika.dasha.sequence, now });
}

// Pure core, separated so tests can feed exact longitudes.
function analyzeChart({ sid, retro = {}, lagnaSign, lagnaDeg = 0, dashaSequence = null, now = new Date(), withGochar = true }) {
  const planets = buildPlanets(sid, lagnaSign, retro).map((p) => ({ ...p, strength: strengthOf(p) }));
  const houses = buildHouses(lagnaSign, planets);
  const yogas = findYogas(planets, houses, lagnaSign);
  const P = Object.fromEntries(planets.map((p) => [p.key, p]));
  const dosh = mangalDosh(P);
  const dasha = dashaSequence ? dashaNow(dashaSequence, now) : null;
  const moonNak = Math.floor(sid.moon / (360 / 27));
  const natal = { lagnaSign, moonSign: P.moon.sign };
  const gocharNowData = withGochar ? gocharNow(now, natal) : null;
  const tags = buildTags({ lagnaSign, planets, houses, yogas, dosh, dasha, moonNak });
  // Today's transits counted from the natal Moon sign (Phaladeepika ch. 26 judges gochar from the Moon).
  if (gocharNowData) {
    for (const g of gocharNowData.planets) tags.push(`gochar:${g.key}:from_moon:${g.houseFromMoon}`);
  }
  return {
    lagna: { sign: lagnaSign, signMr: RASHI[lagnaSign], deg: lagnaDeg, lord: SIGN_LORD[lagnaSign], lordMr: MR[SIGN_LORD[lagnaSign]] },
    moon: { sign: P.moon.sign, signMr: RASHI[P.moon.sign], nakshatra: moonNak },
    planets, houses, yogas, mangalDosh: dosh, dasha,
    gochar: gocharNowData,
    tags,
    method: 'संपूर्ण-राशी भाव (लग्न राशीपासून), लाहिरी अयनांश, मध्यम राहू-केतू; बल हा केवळ अंदाज, षड्बल नव्हे.',
  };
}

function analyzeBirth({ name, dob, tob, place, lat, lon, tz = 330 }, now = new Date()) {
  const patrika = generateJanamPatrika({ name, dob, tob, place, lat, lon, tz });
  return { patrika, analysis: analyzePatrika(patrika, now) };
}

module.exports = {
  analyzeBirth, analyzePatrika, analyzeChart,
  // exported for tests
  dignity, antardashas, SIGN_LORD,
};
