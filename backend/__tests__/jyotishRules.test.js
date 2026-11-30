'use strict';
const { isValidTag, normalizeTag, matchRules } = require('../src/services/jyotishRules');
const { analyzeBirth } = require('../src/services/kundliAnalysisService');

describe('tag vocabulary', () => {
  test('accepts the tags the analysis service emits', () => {
    const { analysis } = analyzeBirth({ name: 't', dob: '2001-05-01', tob: '22:10', place: 'x', lat: 20.93, lon: 77.75 }, new Date('2026-11-30T06:00:00Z'));
    const bad = analysis.tags.filter((t) => !isValidTag(t));
    expect(bad).toEqual([]);
  });

  test('rejects malformed tags', () => {
    expect(isValidTag('planet:sun:house:13')).toBe(false);
    expect(isValidTag('planet:pluto:house:1')).toBe(false);
    expect(isValidTag('yoga:unknown')).toBe(false);
    expect(isValidTag('lord:7:house:8')).toBe(true);
    expect(isValidTag('moon:waxing')).toBe(true);
  });

  test('normalises conjunction order and case', () => {
    expect(normalizeTag('CONJ:Mercury:Sun')).toBe('conj:sun:mercury');
  });
});

describe('matchRules', () => {
  const rules = [
    { id: 1, matchable: true, tags: ['planet:sun:house:10'] },
    { id: 2, matchable: true, tags: ['planet:sun:house:10', 'planet:sun:dignity:exalted'] },
    { id: 3, matchable: false, tags: [] },
    { id: 4, matchable: true, tags: ['planet:moon:house:4'] },
  ];
  test('a rule matches only when all its tags are present', () => {
    const m = matchRules(rules, ['planet:sun:house:10', 'planet:moon:house:2']);
    expect(m.map((r) => r.id)).toEqual([1]);
    const m2 = matchRules(rules, ['planet:sun:house:10', 'planet:sun:dignity:exalted']);
    expect(m2.map((r) => r.id)).toEqual([1, 2]);
  });
});
