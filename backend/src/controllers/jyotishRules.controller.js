'use strict';
// Admin review of the jyotish rule base (jyotish_rules), and a preview of which rules a
// given birth chart matches. Rules stay 'pending' until a guruji approves them.
const pool = require('../config/db');
const { analyzeBirth } = require('../services/kundliAnalysisService');
const { matchRules } = require('../services/jyotishRules');

const STATUSES = ['pending', 'approved', 'rejected'];
const parseRow = (r) => ({ ...r, tags: typeof r.tags === 'string' ? JSON.parse(r.tags) : r.tags, matchable: !!r.matchable, is_sensitive: !!r.is_sensitive });

// GET /api/admin/jyotish-rules?status=&source=&chapter=&domain=&page=&limit=
exports.list = async (req, res) => {
  try {
    const where = [];
    const args = [];
    if (req.query.status && STATUSES.includes(req.query.status)) { where.push('status = ?'); args.push(req.query.status); }
    if (req.query.source) { where.push('source = ?'); args.push(String(req.query.source)); }
    if (req.query.chapter) { where.push('chapter = ?'); args.push(Number(req.query.chapter)); }
    if (req.query.domain) { where.push('domain = ?'); args.push(String(req.query.domain)); }
    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 200);
    const page = Math.max(Number(req.query.page) || 1, 1);
    const sqlWhere = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) total FROM jyotish_rules ${sqlWhere}`, args);
    const [rows] = await pool.query(
      `SELECT * FROM jyotish_rules ${sqlWhere} ORDER BY source, chapter, CAST(sloka AS UNSIGNED), id LIMIT ? OFFSET ?`,
      [...args, limit, (page - 1) * limit]);
    const [counts] = await pool.query('SELECT status, COUNT(*) n FROM jyotish_rules GROUP BY status');
    res.json({ success: true, data: rows.map(parseRow), total, page, limit, counts });
  } catch (err) {
    console.error('jyotishRules.list error:', err);
    res.status(500).json({ success: false, message: 'नियम मिळवता आले नाहीत.' });
  }
};

// PATCH /api/admin/jyotish-rules/:id  { status?, effect_mr? }
exports.update = async (req, res) => {
  try {
    const sets = [];
    const args = [];
    if (req.body.status !== undefined) {
      if (!STATUSES.includes(req.body.status)) return res.status(400).json({ success: false, message: 'स्थिती चुकीची आहे.' });
      sets.push('status = ?'); args.push(req.body.status);
    }
    if (req.body.effect_mr !== undefined) {
      const e = String(req.body.effect_mr).trim();
      if (!e || e.length > 2000) return res.status(400).json({ success: false, message: 'फल मजकूर रिकामा किंवा खूप मोठा आहे.' });
      sets.push('effect_mr = ?'); args.push(e);
    }
    if (!sets.length) return res.status(400).json({ success: false, message: 'काहीही बदल दिलेला नाही.' });
    const [r] = await pool.query(`UPDATE jyotish_rules SET ${sets.join(', ')} WHERE id = ?`, [...args, Number(req.params.id)]);
    if (!r.affectedRows) return res.status(404).json({ success: false, message: 'नियम सापडला नाही.' });
    res.json({ success: true });
  } catch (err) {
    console.error('jyotishRules.update error:', err);
    res.status(500).json({ success: false, message: 'बदल जतन करता आला नाही.' });
  }
};

// POST /api/admin/jyotish-rules/bulk  { ids: number[], status }
exports.bulkUpdate = async (req, res) => {
  try {
    const { ids, status } = req.body;
    if (!STATUSES.includes(status)) return res.status(400).json({ success: false, message: 'स्थिती चुकीची आहे.' });
    const list = Array.isArray(ids) ? ids.map(Number).filter(Number.isInteger).slice(0, 500) : [];
    if (!list.length) return res.status(400).json({ success: false, message: 'नियम निवडलेले नाहीत.' });
    const [r] = await pool.query('UPDATE jyotish_rules SET status = ? WHERE id IN (?)', [status, list]);
    res.json({ success: true, updated: r.affectedRows });
  } catch (err) {
    console.error('jyotishRules.bulkUpdate error:', err);
    res.status(500).json({ success: false, message: 'बदल जतन करता आला नाही.' });
  }
};

// POST /api/admin/jyotish-rules/match  { name, dob, tob, place, lat, lon, tz?, includePending? }
exports.matchForBirth = async (req, res) => {
  try {
    const { name, dob, tob, place, lat, lon, tz, includePending } = req.body;
    if (!dob || lat == null || lon == null || !/^\d{4}-\d{2}-\d{2}$/.test(dob))
      return res.status(400).json({ success: false, message: 'जन्मतारीख (YYYY-MM-DD) आणि जन्मस्थळ आवश्यक आहे.' });
    const { analysis } = analyzeBirth({ name: name || '-', dob, tob: tob || '12:00', place, lat: +lat, lon: +lon, tz: tz == null ? 330 : Number(tz) });
    const [rows] = await pool.query(
      `SELECT * FROM jyotish_rules WHERE matchable = 1 AND status IN (${includePending ? "'approved','pending'" : "'approved'"})`);
    const matched = matchRules(rows.map(parseRow), analysis.tags);
    res.json({ success: true, data: { tags: analysis.tags, matched } });
  } catch (err) {
    console.error('jyotishRules.matchForBirth error:', err);
    res.status(500).json({ success: false, message: 'नियम जुळवता आले नाहीत.' });
  }
};
