'use strict';
// extract_jyotish_rules.js — reads page texts of a classical jyotish book and asks Claude to
// pull out its condition -> effect rules as kundli tags (see services/jyotishRules.js), with
// the effect paraphrased in Marathi. Rules land in jyotish_rules as 'pending' for a guruji
// to review; nothing is published by this script.
//
// Usage (from backend/):
//   node src/config/extract_jyotish_rules.js --source phaladeepika --text-dir <dir of p###.txt> \
//        --pages 116-134 [--window 6] [--concurrency 4] [--dry] [--out <dir for raw JSON>]
// The page texts come from the scanned book (kept outside the repo; the 1937 translation is
// only paraphrased here, never stored verbatim).
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Anthropic = require('@anthropic-ai/sdk');
const { isValidTag, normalizeTag, VOCABULARY_DOC } = require('../services/jyotishRules');

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : dflt;
};
const SOURCE = arg('source');
const TEXT_DIR = arg('text-dir');
const [P0, P1] = (arg('pages') || '').split('-').map(Number);
const WINDOW = Number(arg('window', 6));
const CONCURRENCY = Number(arg('concurrency', 4));
const DRY = process.argv.includes('--dry');
const OUT = arg('out');
// --import-dir <dir>: load raw JSON written earlier by --out and insert it; no API calls.
const IMPORT_DIR = arg('import-dir');
if (!SOURCE || (!IMPORT_DIR && (!TEXT_DIR || !P0 || !P1))) {
  console.error('usage: --source <name> (--text-dir <dir> --pages A-B | --import-dir <dir>) [--model id] [--window 6] [--dry] [--out dir]');
  process.exit(1);
}

// Model is chosen per run (--model); prices per million tokens for the cost line.
const MODEL = arg('model', 'claude-opus-5-5');
const PRICES = {
  'claude-opus-5-5': { in: 4, out: 20, cacheRead: 0.2 },
  'claude-sonnet-5-5': { in: 2, out: 10, cacheRead: 0.1 },
  'claude-haiku-5-5': { in: 0.1, out: 0.5, cacheRead: 0.01 },
};
const DOMAINS = ['personality', 'wealth', 'career', 'marriage', 'children', 'education', 'health', 'longevity', 'family', 'property', 'travel', 'spirituality', 'general'];

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['rules'],
  properties: {
    rules: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['chapter', 'sloka', 'page', 'condition_en', 'tags', 'unmatched_reason', 'domain', 'polarity', 'effect_mr', 'sensitive'],
        properties: {
          chapter: { type: ['integer', 'null'] },
          sloka: { type: ['string', 'null'] },
          page: { type: ['integer', 'null'] },
          condition_en: { type: 'string' },
          tags: { type: 'array', items: { type: 'string' } },
          unmatched_reason: { type: ['string', 'null'] },
          domain: { type: 'string', enum: DOMAINS },
          polarity: { type: 'string', enum: ['shubh', 'ashubh', 'mishra'] },
          effect_mr: { type: 'string' },
          sensitive: { type: 'boolean' },
        },
      },
    },
  },
};

const SYSTEM = `You extract astrological rules from scanned pages of a classical Indian astrology (jyotish) text for a rule database. The pages are OCR output: English translation with garbled Sanskrit transliteration, running headers like "Adh. VIII" (adhyaya = chapter, Roman numerals) and "Sloka N" markers. Ignore the garbled Sanskrit, page headers, translator's prefaces, footnotes that are only cross-references, and worked examples.

Extract every natal-chart or dasha rule of the form "if <condition in the birth chart or dasha> then <effect on the person>". One rule per distinct condition; if a sloka lists several placements (e.g. the Sun in each of the 12 houses), produce one rule per placement. Do not invent rules or add knowledge that is not on these pages. Skip rules that are cut off at the edge of the pages (the neighbouring window will catch them).

For each rule:
- chapter: the adhyaya number as an integer (from the nearest "Adh."/"ADHYAYA" heading); null if unclear.
- sloka: the sloka number as written (e.g. "4" or "11-12"); null if not given.
- page: the page marker number ("=== page N ===") where the rule appears.
- condition_en: the condition, briefly, in plain English.
- tags: the condition as tags, strictly in the vocabulary below. ${VOCABULARY_DOC}
- unmatched_reason: null when tags fully express the condition; otherwise why not.
- domain and polarity (shubh = favourable, ashubh = unfavourable, mishra = mixed).
- effect_mr: the effect in natural Marathi (Devanagari), paraphrased in your own words, faithful to the meaning, 1-2 sentences, plain and calm in tone; do not exaggerate and do not soften the meaning away.
- sensitive: true when the effect concerns death or lifespan, serious illness or disability, widowhood, loss of a child or parent, imprisonment, or similar grave matters.`;

const client = new Anthropic();

function pageText(i) {
  const f = path.join(TEXT_DIR, `p${String(i).padStart(3, '0')}.txt`);
  return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').replace(/[ \t]*\n[ \t]*/g, ' ').replace(/\s{2,}/g, ' ').trim() : '';
}

async function extractWindow(start, end) {
  const pages = [];
  for (let i = start; i <= end; i++) pages.push(`=== page ${i} ===\n${pageText(i)}`);
  const res = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
    system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
    messages: [{ role: 'user', content: `Source: ${SOURCE}. Pages ${start}-${end}:\n\n${pages.join('\n\n')}` }],
  });
  if (res.stop_reason === 'refusal') throw new Error(`refusal on pages ${start}-${end}`);
  if (res.stop_reason === 'max_tokens') throw new Error(`max_tokens on pages ${start}-${end}`);
  const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  const parsed = JSON.parse(text);
  if (OUT) fs.writeFileSync(path.join(OUT, `${SOURCE}_${start}-${end}.json`), JSON.stringify({ usage: res.usage, ...parsed }, null, 1));
  return { rules: parsed.rules, usage: res.usage };
}

// Validate tags; a rule with any tag outside the vocabulary becomes non-matchable.
function clean(rule) {
  const tags = [...new Set(rule.tags.map(normalizeTag))].sort();
  const bad = tags.filter((t) => !isValidTag(t));
  const matchable = tags.length > 0 && bad.length === 0;
  const reason = bad.length ? `invalid tags: ${bad.join(', ')}` : rule.unmatched_reason;
  return { ...rule, tags: matchable ? tags : [], matchable, unmatched_reason: matchable ? null : reason };
}

function dedupeKey(r) {
  return crypto.createHash('sha1')
    .update([SOURCE, r.chapter, r.sloka, r.tags.join(','), r.condition_en.toLowerCase().replace(/\W+/g, ' ').trim()].join('|'))
    .digest('hex');
}

async function main() {
  if (OUT) fs.mkdirSync(OUT, { recursive: true });
  const windows = [];
  if (!IMPORT_DIR) for (let s = P0; s <= P1; s += WINDOW - 1) windows.push([s, Math.min(s + WINDOW - 1, P1)]); // 1-page overlap
  const results = [];
  let next = 0;
  const totals = { input: 0, cacheRead: 0, cacheWrite: 0, output: 0 };
  if (IMPORT_DIR) {
    for (const f of fs.readdirSync(IMPORT_DIR).filter((n) => n.endsWith('.json'))) {
      results.push(...JSON.parse(fs.readFileSync(path.join(IMPORT_DIR, f), 'utf8')).rules.map(clean));
    }
  }
  async function worker() {
    while (next < windows.length) {
      const [s, e] = windows[next++];
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          const { rules, usage } = await extractWindow(s, e);
          totals.input += usage.input_tokens; totals.output += usage.output_tokens;
          totals.cacheRead += usage.cache_read_input_tokens || 0; totals.cacheWrite += usage.cache_creation_input_tokens || 0;
          results.push(...rules.map(clean));
          console.log(`pages ${s}-${e}: ${rules.length} rules`);
          break;
        } catch (err) {
          console.error(`pages ${s}-${e} attempt ${attempt}: ${err.message}`);
          if (attempt === 2) console.error(`SKIPPED pages ${s}-${e}`);
        }
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, windows.length) }, worker));

  // Dedupe across overlapping windows: a matchable rule is one per (chapter, tags), and the
  // copy that carries a sloka number wins; other rules by their condition text.
  const groups = new Map();
  for (const r of results) {
    const g = r.matchable ? `${r.chapter}|${r.tags.join(',')}` : `${r.chapter}|${r.condition_en.toLowerCase().replace(/\W+/g, ' ').trim()}`;
    const prev = groups.get(g);
    if (!prev || (!prev.sloka && r.sloka)) groups.set(g, r);
  }
  const rules = [...groups.values()].map((r) => [dedupeKey(r), r]);
  const pr = PRICES[MODEL] || PRICES['claude-opus-5-5'];
  const cost = (totals.input * pr.in + totals.cacheWrite * pr.in * 1.25 + totals.cacheRead * pr.cacheRead + totals.output * pr.out) / 1e6;
  console.log(`\n${rules.length} unique rules (${rules.filter(([, r]) => r.matchable).length} matchable); tokens`, totals, `≈ $${cost.toFixed(2)}`);

  if (DRY) {
    for (const [, r] of rules) console.log(JSON.stringify({ ch: r.chapter, sl: r.sloka, c: r.condition_en, t: r.tags, why: r.unmatched_reason, d: r.domain, p: r.polarity, s: r.sensitive, e: r.effect_mr }));
    return;
  }
  const pool = require('./db');
  let added = 0;
  for (const [key, r] of rules) {
    const [res] = await pool.query(
      `INSERT IGNORE INTO jyotish_rules (source, chapter, sloka, page, condition_en, tags, matchable, domain, polarity, effect_mr, is_sensitive, dedupe_key)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [SOURCE, r.chapter, r.sloka, r.page, r.condition_en, JSON.stringify(r.tags), r.matchable ? 1 : 0, r.domain, r.polarity, r.effect_mr, r.sensitive ? 1 : 0, key]);
    added += res.affectedRows;
  }
  console.log(`inserted ${added} new rules into jyotish_rules (status pending)`);
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
