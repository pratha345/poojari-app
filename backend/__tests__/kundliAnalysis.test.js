'use strict';
const { analyzeChart, analyzeBirth, dignity, antardashas } = require('../src/services/kundliAnalysisService');

// Sidereal longitudes in degrees (0 = 0° Mesha). Mesha lagna.
const CHART_A = {
  sun: 10,       // Mesha 10°   exalted, house 1
  moon: 185,     // Tula 5°     house 7
  mars: 298,     // Makara 28°  exalted, house 10 -> Ruchaka
  mercury: 20,   // Mesha 20°   10° from Sun -> combust
  jupiter: 95,   // Karka 5°    exalted, house 4 -> Hamsa; 10th from Moon -> Gajakesari
  venus: 340,    // Meena 10°   exalted, house 12
  saturn: 190,   // Tula 10°    exalted, house 7 -> Shasha
  rahu: 60,
  ketu: 240,
};
const chart = (sid, lagnaSign = 0, extra = {}) => analyzeChart({ sid, lagnaSign, withGochar: false, ...extra });
const ids = (a) => a.yogas.filter((y) => !y.cancelled).map((y) => y.id);

describe('dignity', () => {
  test('exaltation, debilitation, moolatrikona and own sign', () => {
    expect(dignity('sun', 0, 10)).toBe('exalted');
    expect(dignity('sun', 6, 10)).toBe('debilitated');
    expect(dignity('sun', 4, 10)).toBe('moolatrikona');
    expect(dignity('sun', 4, 25)).toBe('own');
    expect(dignity('moon', 1, 2)).toBe('exalted');
    expect(dignity('saturn', 0, 5)).toBe('debilitated');
    expect(dignity('jupiter', 2, 5)).toBe('enemy');     // Mithuna, lord Mercury
    expect(dignity('venus', 2, 5)).toBe('friend');      // Mithuna, lord Mercury
    expect(dignity('rahu', 2, 5)).toBe('node');
  });
});

describe('houses, lords and planets', () => {
  const a = chart(CHART_A);
  const P = Object.fromEntries(a.planets.map((p) => [p.key, p]));

  test('whole-sign houses from lagna', () => {
    expect(P.sun.house).toBe(1);
    expect(P.jupiter.house).toBe(4);
    expect(P.saturn.house).toBe(7);
    expect(P.mars.house).toBe(10);
    expect(P.venus.house).toBe(12);
  });

  test('house lords and where they sit', () => {
    expect(a.houses[0]).toMatchObject({ house: 1, lord: 'mars', lordInHouse: 10 });
    expect(a.houses[4]).toMatchObject({ house: 5, lord: 'sun', lordInHouse: 1 });
    expect(a.houses[9]).toMatchObject({ house: 10, lord: 'saturn', lordInHouse: 7 });
  });

  test('combustion and aspects', () => {
    expect(P.mercury.combust).toBe(true);
    expect(P.venus.combust).toBe(false);
    // Saturn in 7 aspects 9, 1 and 4; Mars in 10 aspects 1, 4 and 5.
    expect(a.houses[0].aspectedBy).toEqual(expect.arrayContaining(['saturn', 'mars']));
    expect(a.houses[3].aspectedBy).toEqual(expect.arrayContaining(['saturn', 'mars']));
  });

  test('conjunction and aspect tags', () => {
    expect(a.tags).toEqual(expect.arrayContaining([
      'conj:sun:mercury', 'conj:moon:saturn', 'aspect:saturn:house:1', 'aspect:saturn:planet:sun', 'aspect:mars:planet:jupiter',
    ]));
    expect(a.tags).not.toContain('conj:sun:moon');
    // Seven planets in Mesha, Tula, Makara, Karka, Meena: five signs -> Pasha yoga.
    expect(a.tags).toContain('sankhya:5');
  });

  test('strength label explains itself', () => {
    expect(P.sun.strength.label).toBe('बलवान');
    expect(P.mercury.strength.reasons).toContain('अस्त');
  });
});

describe('yogas', () => {
  const a = chart(CHART_A);

  test('Gajakesari and the pancha mahapurusha yogas', () => {
    expect(ids(a)).toEqual(expect.arrayContaining(['gajakesari', 'ruchaka', 'hamsa', 'shasha']));
    expect(ids(a)).not.toContain('malavya'); // Venus exalted but in house 12, not a kendra
  });

  test('raja yoga from the 5th lord and 10th lord in mutual aspect', () => {
    const ry = a.yogas.filter((y) => y.id === 'rajayoga');
    expect(ry.some((y) => y.planets.includes('sun') && y.planets.includes('saturn') && y.relation === 'परस्पर दृष्टी')).toBe(true);
  });

  test('no kaal sarp when planets straddle the nodes', () => {
    expect(ids(a)).not.toContain('kaalsarp');
  });

  test('kaal sarp when all seven planets lie between Rahu and Ketu', () => {
    const k = chart({ ...CHART_A, sun: 70, moon: 80, mars: 100, mercury: 75, jupiter: 120, venus: 150, saturn: 200, rahu: 60, ketu: 240 });
    const y = k.yogas.find((x) => x.id === 'kaalsarp');
    expect(y).toBeTruthy();
    expect(y.modern).toBe(true);
  });

  test('viparita raja yoga: 6th lord in the 8th', () => {
    // Mesha lagna: 6th lord is Mercury; put it in Vrishchika (house 8).
    const v = chart({ ...CHART_A, mercury: 215 });
    expect(ids(v)).toContain('viparita_harsha');
  });

  test('neecha bhanga when the debilitation-sign lord is in a kendra', () => {
    // Saturn debilitated in Mesha (house 1); Mesha's lord Mars is in house 10.
    const n = chart({ ...CHART_A, saturn: 5 });
    expect(n.planets.find((p) => p.key === 'saturn').dignity).toBe('debilitated');
    expect(ids(n)).toContain('neechabhanga');
  });
});

describe('mangal dosh', () => {
  test('counted from lagna, Moon and Venus', () => {
    const a = chart(CHART_A);
    expect(a.mangalDosh.from).toEqual({ lagna: 10, moon: 4, venus: 11 });
    expect(a.mangalDosh.present).toBe(true);
    expect(a.mangalDosh.hits).toEqual(['moon']);
  });
});

describe('dasha', () => {
  test('antardashas split the mahadasha in Vimshottari proportion', () => {
    const ad = antardashas('शनि', '2000-01-01');
    expect(ad[0]).toMatchObject({ lord: 'saturn', years: 3.008 });
    expect(ad[1].lord).toBe('mercury');
    expect(ad.reduce((s, x) => s + x.years, 0)).toBeCloseTo(19, 2);
    // 19 years of 365.25 days, the same year length janamPatrikaService uses for mahadashas.
    expect(ad[8].end).toBe('2018-12-31');
  });
});

describe('real chart (verified reference: Amravati 2001-05-01 22:10)', () => {
  const now = new Date('2026-11-30T06:00:00Z');
  const { analysis: a } = analyzeBirth({ name: 't', dob: '2001-05-01', tob: '22:10', place: 'Amravati', lat: 20.93, lon: 77.75 }, now);
  const P = Object.fromEntries(a.planets.map((p) => [p.key, p]));

  test('lagna, Moon and planet positions', () => {
    expect(a.lagna.signMr).toBe('धनु');
    expect(a.moon.signMr).toBe('सिंह');
    expect(P.sun).toMatchObject({ signMr: 'मेष', house: 5, dignity: 'exalted' });
    expect(P.jupiter.signMr).toBe('वृषभ');
    expect(P.saturn.signMr).toBe('वृषभ');
  });

  test('running dasha in Nov 2026 is Shukra mahadasha', () => {
    expect(a.dasha.maha.lord).toBe('venus');
    expect(a.dasha.antar).toBeTruthy();
    expect(new Date(a.dasha.antar.start) <= now && now < new Date(a.dasha.antar.end)).toBe(true);
  });

  test('gochar and tags are produced', () => {
    expect(a.gochar.planets).toHaveLength(9);
    expect(a.tags).toEqual(expect.arrayContaining(['lagna:sign:8', 'planet:sun:dignity:exalted', 'dasha:maha:venus']));
  });
});
