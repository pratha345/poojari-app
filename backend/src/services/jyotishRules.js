'use strict';
// jyotishRules.js — the tag vocabulary shared by kundliAnalysisService (which emits tags)
// and the rule base in jyotish_rules (whose rules are AND-lists of tags), plus matching.

const PLANET = '(sun|moon|mars|mercury|jupiter|venus|saturn|rahu|ketu)';
const H = '([1-9]|1[0-2])';                 // house 1-12
const S = '([0-9]|1[01])';                  // sign 0-11 (0 = Mesha)
const DIGNITY = '(exalted|debilitated|moolatrikona|own|friend|neutral|enemy)';
const YOGAS = [
  'gajakesari', 'ruchaka', 'bhadra', 'hamsa', 'malavya', 'shasha', 'sunapha', 'anapha', 'durudhara',
  'kemadruma', 'vesi', 'vasi', 'ubhayachari', 'budhaditya', 'chandra_mangal', 'yogakaraka', 'rajayoga',
  'dhanayoga', 'viparita_harsha', 'viparita_sarala', 'viparita_vimala', 'parivartana', 'neechabhanga', 'kaalsarp',
];

const PATTERNS = [
  `lagna:sign:${S}`,
  `moon:sign:${S}`,
  'moon:nakshatra:([0-9]|1[0-9]|2[0-6])',
  'moon:(waxing|waning)',
  'sankhya:[1-7]',
  `gochar:${PLANET}:from_moon:${H}`,
  `planet:${PLANET}:house:${H}`,
  `planet:${PLANET}:sign:${S}`,
  `planet:${PLANET}:dignity:${DIGNITY}`,
  `planet:${PLANET}:(combust|retro)`,
  `lord:${H}:house:${H}`,
  `conj:${PLANET}:${PLANET}`,
  `aspect:${PLANET}:house:${H}`,
  `aspect:${PLANET}:planet:${PLANET}`,
  `yoga:(${YOGAS.join('|')})`,
  'dosh:mangal',
  `dasha:(maha|antar):${PLANET}`,
  `dasha:(maha|antar):lord_of:${H}`,
  `dasha:maha:in_house:${H}`,
].map((p) => new RegExp(`^${p}$`));

const ORDER = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'];

// Normalise a tag the way kundliAnalysisService writes it (conj pairs in planet order).
function normalizeTag(tag) {
  const t = String(tag).trim().toLowerCase();
  const m = t.match(/^conj:(\w+):(\w+)$/);
  if (m) {
    const [a, b] = [m[1], m[2]].sort((x, y) => ORDER.indexOf(x) - ORDER.indexOf(y));
    return `conj:${a}:${b}`;
  }
  return t;
}

const isValidTag = (tag) => PATTERNS.some((re) => re.test(tag));

// Rules whose every tag is present in the chart's tags.
function matchRules(rules, chartTags) {
  const have = new Set(chartTags);
  return rules.filter((r) => r.matchable && r.tags.length && r.tags.every((t) => have.has(t)));
}

// Prompt text describing the vocabulary (used by the extraction script).
const VOCABULARY_DOC = `Tag vocabulary (all lowercase; houses 1-12 counted from the lagna, whole-sign; signs 0-11 with 0 = Mesha/Aries, 1 = Vrishabha ... 11 = Meena/Pisces; planets: sun, moon, mars, mercury, jupiter, venus, saturn, rahu, ketu):
- planet:<planet>:house:<1-12>            planet placed in that house from the lagna
- planet:<planet>:sign:<0-11>             planet in that sign
- planet:<planet>:dignity:<exalted|debilitated|moolatrikona|own|friend|neutral|enemy>
- planet:<planet>:combust | planet:<planet>:retro
- lord:<H>:house:<N>                      lord of house H placed in house N
- lagna:sign:<0-11> | moon:sign:<0-11> | moon:nakshatra:<0-26> (0 = Ashvini)
- moon:waxing | moon:waning             (shukla / krishna paksha Moon)
- sankhya:<1-7>                          number of signs occupied by the seven planets (sankhya yogas)
- gochar:<planet>:from_moon:<1-12>       today's transit, house counted from the natal Moon sign
- conj:<planetA>:<planetB>                the two planets in the same house
- aspect:<planet>:house:<1-12> | aspect:<planet>:planet:<planet>   (Parashari aspects; Rahu/Ketu have none)
- yoga:<${YOGAS.join('|')}>
- dosh:mangal
- dasha:maha:<planet> | dasha:antar:<planet> | dasha:maha:lord_of:<H> | dasha:antar:lord_of:<H> | dasha:maha:in_house:<H>
A rule's tags are ANDed. Use only these forms. If the condition needs anything else (house counted from the Moon, navamsha, benefic/malefic groups, strength words like "strong", ashtakavarga, "a benefic in the 7th", OR-alternatives, gochar), set tags to [] and give the reason in unmatched_reason — unless an OR can be split into separate rules, which is preferred.`;

module.exports = { isValidTag, normalizeTag, matchRules, VOCABULARY_DOC, YOGAS };
