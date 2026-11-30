'use strict';
// AI Guruji phaladesh report. Admin-only for now: it may use rules still pending review
// (includePending) so gurujis can judge the output before rules are approved.
const Anthropic = require('@anthropic-ai/sdk');
const { generateReport } = require('../services/aiGurujiService');

// POST /api/admin/ai-guruji/report  { name, dob, tob, place, lat, lon, tz?, includePending?, force? }
exports.report = async (req, res) => {
  try {
    const { name, dob, tob, place, lat, lon, tz, includePending, force } = req.body;
    if (!dob || lat == null || lon == null || !/^\d{4}-\d{2}-\d{2}$/.test(dob) || (tob && !/^\d{1,2}:\d{2}$/.test(tob)))
      return res.status(400).json({ success: false, message: 'जन्मतारीख (YYYY-MM-DD), वेळ (HH:MM) आणि जन्मस्थळ आवश्यक आहे.' });
    const tzMin = tz == null ? 330 : Number(tz);
    if (!Number.isFinite(tzMin) || Math.abs(tzMin) > 840)
      return res.status(400).json({ success: false, message: 'टाइमझोन चुकीचा आहे.' });
    const out = await generateReport(
      { name: name ? String(name).slice(0, 120) : '', dob, tob: tob || '12:00', place: place ? String(place).slice(0, 160) : '', lat: +lat, lon: +lon, tz: tzMin },
      { includePending: includePending !== false, force: !!force });
    res.json({ success: true, data: { report: out.report, cached: out.cached, model: out.model, costUsd: out.costUsd ?? 0, rules: out.rules } });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) {
      return res.status(429).json({ success: false, message: 'AI सेवा सध्या व्यस्त आहे; थोड्या वेळाने प्रयत्न करा.' });
    }
    if (err instanceof Anthropic.AuthenticationError) {
      console.error('aiGuruji: Anthropic API key invalid');
      return res.status(503).json({ success: false, message: 'AI सेवा सध्या उपलब्ध नाही.' });
    }
    console.error('aiGuruji.report error:', err.message);
    res.status(500).json({ success: false, message: 'फलादेश तयार करता आला नाही.' });
  }
};
