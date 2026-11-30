'use strict';
// aiGurujiService.js — AI Guruji phaladesh: the kundli engine computes the chart facts, the
// rule base supplies the matching classical rules, and Claude writes a Marathi report from
// those two inputs only. Claude never calculates positions or dashas.
//
// Reports are cached in ai_reports per chart + month + model + rule set, so a repeat request
// costs nothing and returns the same text. The model comes from AI_GURUJI_MODEL (default
// claude-haiku-5-5, the cheapest; set claude-sonnet-5-5 or claude-opus-5-5 for richer text).
const crypto = require('crypto');
const Anthropic = require('@anthropic-ai/sdk');
const pool = require('../config/db');
const { analyzeBirth } = require('./kundliAnalysisService');
const { matchRules } = require('./jyotishRules');

const MODEL = process.env.AI_GURUJI_MODEL || 'claude-haiku-5-5';
// USD per million tokens (input, output) for the cost column.
const PRICES = { 'claude-haiku-5-5': [0.1, 0.5], 'claude-sonnet-5-5': [2, 10], 'claude-opus-5-5': [4, 20] };
const SOURCE_MR = { phaladeepika: 'फलदीपिका' };
const MAX_RULES = 90;

const SECTIONS = [
  ['swabhav', 'स्वभाव व व्यक्तिमत्त्व'],
  ['shikshan_career', 'शिक्षण, व्यवसाय व करिअर'],
  ['dhan', 'धन व आर्थिक स्थिती'],
  ['vivah', 'विवाह व वैवाहिक जीवन'],
  ['santati_kutumb', 'संतती व कुटुंब'],
  ['arogya', 'आरोग्याबाबत सर्वसाधारण सूचना'],
  ['sadhyachi_dasha', 'सध्याची दशा'],
  ['pudhche_varsh', 'पुढील बारा महिने (गोचर)'],
];

const REPORT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['saransh', 'sections', 'upay'],
  properties: {
    saransh: { type: 'string' },
    sections: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['key', 'text', 'rule_ids'],
        properties: {
          key: { type: 'string', enum: SECTIONS.map(([k]) => k) },
          text: { type: 'string' },
          rule_ids: { type: 'array', items: { type: 'integer' } },
        },
      },
    },
    upay: { type: 'array', items: { type: 'string' } },
  },
};

const SYSTEM = `तुम्ही "पूजारी" वेबसाइटचे AI गुरुजी आहात. तुम्हाला एका व्यक्तीच्या जन्मकुंडलीतील गणित केलेले तथ्य (chart facts) आणि त्या कुंडलीला लागू होणारे शास्त्रीय ग्रंथांतील नियम दिले जातील. त्यांवरून मराठीत फलादेश लिहा.

कठोर नियम:
1. फक्त दिलेल्या तथ्यांवर आणि नियमांवर आधारित लिहा. ग्रहस्थिती, दशा किंवा गोचर स्वतः काढू नका, आणि दिलेल्या नियमांबाहेरचे फल शोधून काढू नका.
2. प्रत्येक विभागात आधार घेतलेल्या नियमांचे id "rule_ids" मध्ये द्या. मजकुरात ग्रंथाचा संदर्भ थोडक्यात द्या, उदा. "(फलदीपिका ८.४)".
3. परस्परविरोधी नियम असतील तर ग्रहबल ("बलवान/मध्यम/दुर्बल"), दशा आणि योग पाहून तोल साधा, आणि दोन्ही बाजू संतुलितपणे सांगा.
4. भाषा: "शक्यता आहे", "योग दिसतो", "कल असतो" अशी. कधीही "नक्की होईल" अशी खात्री देऊ नका.
5. "संवेदनशील" (sensitive) नियमांतून मृत्यू, आयुष्य किती, गंभीर आजार, अपघात, जोडीदार किंवा मुलांचे निधन, घटस्फोट असे भाकीत कधीही करू नका. अशा ठिकाणी फक्त सौम्य, उपयुक्त सूचना द्या (उदा. "आरोग्याची नियमित काळजी घ्यावी", "कुटुंबात संवाद ठेवावा"), किंवा तो मुद्दा वगळा.
6. भीती दाखवू नका. अशुभ योगांबरोबर त्यावर सकारात्मक मार्ग सांगा.
7. आरोग्य विभागात रोगनिदान किंवा औषध सांगू नका; "डॉक्टरांचा सल्ला" हेच अंतिम.
8. पैसे, गुंतवणूक किंवा कायदेशीर बाबतीत ठोस निर्णयाचा सल्ला देऊ नका.
9. उपाय: फक्त साधे, सात्त्विक उपाय (जप, स्तोत्र, दान, सेवा, संबंधित देवतेची पूजा, व्रत). महाग रत्ने, ताईत किंवा "खात्रीचे" उपाय सुचवू नका. शेवटचा उपाय नेहमी "सविस्तर विश्लेषणासाठी अनुभवी गुरुजींचा सल्ला घ्यावा".
10. "कालसर्प" सारखी आधुनिक संकल्पना असेल तर ती आधुनिक असल्याचे सांगा.
11. व्यक्तीला "तुम्ही" असे संबोधा. प्रत्येक विभाग 3-6 वाक्यांचा, साधी आणि आपुलकीची मराठी. ज्या विभागासाठी नियम नाहीत तो विभाग थोडक्यात सामान्य शब्दांत लिहा किंवा "या विषयावर ठोस योग दिसत नाहीत" असे सांगा.
12. "saransh" मध्ये 3-4 वाक्यांत संपूर्ण कुंडलीचा सकारात्मक आणि संतुलित सारांश.
13. ग्रंथांतील जुन्या काळातील व्यवसाय, जात किंवा सामाजिक उल्लेख (उदा. केशकर्तन, कुंभारकाम, "राजा", "दास") आजच्या संदर्भात सांगा: "राजासमान अधिकार" म्हणजे उच्च पद किंवा नेतृत्व, "कारागिरी" म्हणजे हस्तकौशल्याची कामे इत्यादी. जात, लिंग किंवा चारित्र्याबद्दल अपमानास्पद काहीही लिहू नका.`;

const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

// Compact chart facts for the prompt.
function chartFacts(analysis) {
  const a = analysis;
  return {
    lagna: `${a.lagna.signMr} (लग्नेश ${a.lagna.lordMr})`,
    chandra_rashi: a.moon.signMr,
    graha: a.planets.map((p) => `${p.mr}: ${p.signMr}, ${p.house} वे स्थान, ${p.dignityMr}${p.retro && !['rahu', 'ketu'].includes(p.key) ? ', वक्री' : ''}${p.combust ? ', अस्त' : ''}; बल: ${p.strength.label}`),
    bhavesh: a.houses.map((h) => `${h.house} वा भाव (${h.signMr}) स्वामी ${h.lordMr} → ${h.lordInHouse} वे स्थान`),
    yog: a.yogas.filter((y) => !y.cancelled).map((y) => `${y.mr}: ${y.why}`),
    mangal_dosh: a.mangalDosh.present ? `आहे (${a.mangalDosh.hits.join(', ')} पासून); ${a.mangalDosh.note}` : 'नाही',
    dasha: a.dasha ? {
      mahadasha: `${a.dasha.maha.lordMr} (${a.dasha.maha.start} ते ${a.dasha.maha.end})`,
      antardasha: a.dasha.antar ? `${a.dasha.antar.lordMr} (${a.dasha.antar.start} ते ${a.dasha.antar.end})` : null,
      pudhil_antardasha: a.dasha.nextAntars.map((x) => `${x.lordMr} ${x.start} पासून`),
    } : null,
    gochar: a.gochar ? {
      dinank: a.gochar.date,
      shani: a.gochar.shani,
      graha: a.gochar.planets.map((g) => `${g.mr} ${g.signMr} (जन्मराशीपासून ${g.houseFromMoon} वे)`),
      pudhil_badal: a.gochar.nextYearChanges.map((c) => `${c.at}: ${c.planetMr} ${c.toSignMr} राशीत (जन्मराशीपासून ${c.houseFromMoon} वे)`),
    } : null,
  };
}

function ruleLine(r) {
  const ref = `${SOURCE_MR[r.source] || r.source} ${r.chapter || ''}${r.sloka ? '.' + r.sloka : ''}`.trim();
  return { id: r.id, sandarbh: ref, vishay: r.domain, prakar: r.polarity, sanvedanshil: !!r.is_sensitive, phal: r.effect_mr };
}

// Prefer rules from more specific conditions (more tags), then natal before gochar.
function pickRules(rules) {
  return [...rules]
    .sort((x, y) => y.tags.length - x.tags.length || x.id - y.id)
    .slice(0, MAX_RULES);
}

async function loadRules(includePending) {
  const [rows] = await pool.query(
    `SELECT id, source, chapter, sloka, tags, domain, polarity, effect_mr, is_sensitive
       FROM jyotish_rules WHERE matchable = 1 AND status IN (${includePending ? "'approved','pending'" : "'approved'"})`);
  return rows.map((r) => ({ ...r, tags: typeof r.tags === 'string' ? JSON.parse(r.tags) : r.tags, matchable: true }));
}

/**
 * Generate (or fetch the cached) phaladesh report.
 * @param {object} birth  { name, dob, tob, place, lat, lon, tz }
 * @param {object} opts   { includePending: use rules not yet approved (admin preview only), now }
 */
async function generateReport(birth, { includePending = false, now = new Date(), force = false } = {}) {
  const { analysis } = analyzeBirth(birth, now);
  const allRules = await loadRules(includePending);
  const matched = pickRules(matchRules(allRules, analysis.tags));
  const month = now.toISOString().slice(0, 7);
  const ruleSet = crypto.createHash('sha1').update(matched.map((r) => r.id).join(',')).digest('hex').slice(0, 12);
  const cacheKey = crypto.createHash('sha1')
    .update([birth.dob, birth.tob, round(+birth.lat, 3), round(+birth.lon, 3), birth.tz ?? 330, month, MODEL, ruleSet].join('|'))
    .digest('hex');

  if (!force) {
    const [[hit]] = await pool.query('SELECT report_json, model, created_at FROM ai_reports WHERE cache_key = ?', [cacheKey]);
    if (hit) {
      const report = typeof hit.report_json === 'string' ? JSON.parse(hit.report_json) : hit.report_json;
      return { report, cached: true, model: hit.model, analysis, rules: matched.map(ruleLine) };
    }
  }

  const client = new Anthropic();
  const facts = chartFacts(analysis);
  const rulesForPrompt = matched.map(ruleLine);
  const res = await client.messages.create({
    model: MODEL,
    max_tokens: 8000,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: REPORT_SCHEMA } },
    system: SYSTEM,
    messages: [{
      role: 'user',
      content: `व्यक्तीचे नाव: ${birth.name || '-'}\n\nविभाग (हे सर्व key वापरा, याच क्रमाने): ${SECTIONS.map(([k, t]) => `${k} = ${t}`).join('; ')}\n\nकुंडलीतील तथ्य:\n${JSON.stringify(facts, null, 1)}\n\nलागू होणारे ग्रंथनियम (${rulesForPrompt.length}):\n${JSON.stringify(rulesForPrompt)}`,
    }],
  });
  if (res.stop_reason === 'refusal') throw new Error('AI ने हा अहवाल नाकारला (refusal).');
  if (res.stop_reason === 'max_tokens') throw new Error('अहवाल अपूर्ण राहिला (max_tokens).');
  const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  const parsed = JSON.parse(text);
  const titles = Object.fromEntries(SECTIONS);
  const known = new Set(matched.map((r) => r.id));
  const report = {
    saransh: parsed.saransh,
    sections: SECTIONS.map(([key]) => {
      const s = parsed.sections.find((x) => x.key === key) || { text: '', rule_ids: [] };
      return { key, title: titles[key], text: s.text, rule_ids: s.rule_ids.filter((id) => known.has(id)) };
    }),
    upay: parsed.upay,
    disclaimer: 'हा फलादेश शास्त्रीय ग्रंथांतील नियम आणि गणित केलेल्या ग्रहस्थितीवर आधारित मार्गदर्शन आहे; निश्चित भविष्य नव्हे. आरोग्य, आर्थिक किंवा कायदेशीर निर्णयांसाठी संबंधित तज्ज्ञांचा सल्ला घ्यावा.',
  };
  const [pin, pout] = PRICES[MODEL] || PRICES['claude-opus-5-5'];
  const cost = (res.usage.input_tokens * pin + res.usage.output_tokens * pout) / 1e6;
  await pool.query(
    `INSERT INTO ai_reports (cache_key, name, dob, tob, place, model, report_json, rule_ids, input_tokens, output_tokens, cost_usd)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)
     ON DUPLICATE KEY UPDATE report_json = VALUES(report_json), input_tokens = VALUES(input_tokens), output_tokens = VALUES(output_tokens), cost_usd = VALUES(cost_usd)`,
    [cacheKey, birth.name || null, birth.dob, birth.tob, birth.place || null, MODEL, JSON.stringify(report),
      JSON.stringify(matched.map((r) => r.id)), res.usage.input_tokens, res.usage.output_tokens, cost.toFixed(5)]);
  return { report, cached: false, model: MODEL, usage: res.usage, costUsd: round(cost, 5), analysis, rules: rulesForPrompt };
}

module.exports = { generateReport, chartFacts, SECTIONS, MODEL };
