// src/pages/admin/AiGuruji.jsx — AI Guruji: phaladesh report preview, and review of the
// classical-rule base (jyotish_rules) that the report is built from.
import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import toast from 'react-hot-toast';
import AdminLayout from './AdminLayout';
import { aiGurujiAPI } from '../../api/index.js';
import DateInput from '../../components/common/DateInput';
import TimePicker from '../../components/common/TimePicker';
import { INDIA_STATES, DEFAULT_STATE_IDX, DEFAULT_DISTRICT, filterDistricts } from '../../data/indiaDistricts.js';
import s from './AiGuruji.module.css';

const DOMAIN_MR = {
  personality: 'स्वभाव', wealth: 'धन', career: 'करिअर', marriage: 'विवाह', children: 'संतती',
  education: 'शिक्षण', health: 'आरोग्य', longevity: 'आयुष्य', family: 'कुटुंब', property: 'घर-मालमत्ता',
  travel: 'प्रवास', spirituality: 'अध्यात्म', general: 'सामान्य',
};
const POLARITY_MR = { shubh: 'शुभ', ashubh: 'अशुभ', mishra: 'मिश्र' };
const STATUS_MR = { pending: 'प्रलंबित', approved: 'मंजूर', rejected: 'नाकारलेले' };

// ── Birth details form ─────────────────────────────────────
function BirthForm({ onSubmit, loading }) {
  const [form, setForm] = useState({
    name: '', dob: '', tob: '', city: DEFAULT_DISTRICT.name,
    lat: String(DEFAULT_DISTRICT.lat), lon: String(DEFAULT_DISTRICT.lon), includePending: true,
  });
  const [stateIdx, setStateIdx] = useState(DEFAULT_STATE_IDX);
  const [query, setQuery] = useState(DEFAULT_DISTRICT.name);
  const [showList, setShowList] = useState(false);
  const [coordLoad, setCoordLoad] = useState(false);
  const boxRef = useRef(null);
  const state = INDIA_STATES[stateIdx];
  const districts = useMemo(() => filterDistricts(state.districts, query), [state, query]);

  useEffect(() => {
    const close = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setShowList(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const pick = useCallback(async (d) => {
    const name = d.name || d.en;
    setQuery(name); setShowList(false);
    if (d.lat && d.lon) { setForm((f) => ({ ...f, city: name, lat: String(d.lat), lon: String(d.lon) })); return; }
    setForm((f) => ({ ...f, city: name, lat: '', lon: '' }));
    setCoordLoad(true);
    try {
      const q = encodeURIComponent(`${d.en} ${state.stateEn} India`);
      const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${q}&format=json&limit=1`);
      const json = await res.json();
      if (json[0]) setForm((f) => ({ ...f, lat: (+json[0].lat).toFixed(4), lon: (+json[0].lon).toFixed(4) }));
      else toast.error('निर्देशांक मिळाले नाहीत; अक्षांश-रेखांश हाताने भरा.');
    } catch { toast.error('निर्देशांक मिळवता आले नाहीत; हाताने भरा.'); }
    finally { setCoordLoad(false); }
  }, [state]);

  const submit = (e) => {
    e.preventDefault();
    if (!form.dob) { toast.error('जन्मतारीख भरा.'); return; }
    if (!form.tob) { toast.error('जन्मवेळ भरा; फलादेशासाठी अचूक वेळ आवश्यक आहे.'); return; }
    if (!form.lat || !form.lon) { toast.error('जन्मस्थळ निवडा.'); return; }
    onSubmit({ name: form.name, dob: form.dob, tob: form.tob, place: form.city, lat: form.lat, lon: form.lon, includePending: form.includePending });
  };

  return (
    <form className={s.card} onSubmit={submit}>
      <div className={s.grid}>
        <label className={s.field}>
          <span>नाव</span>
          <input className={s.input} value={form.name} placeholder="पूर्ण नाव"
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
        </label>
        <label className={s.field}>
          <span>जन्मतारीख *</span>
          <DateInput value={form.dob} onChange={(v) => setForm((f) => ({ ...f, dob: v }))} required />
        </label>
        <label className={s.field}>
          <span>जन्मवेळ *</span>
          <TimePicker value={form.tob} onChange={(v) => setForm((f) => ({ ...f, tob: v }))} />
        </label>
        <label className={s.field}>
          <span>राज्य</span>
          <select className={s.input} value={stateIdx} onChange={(e) => {
            setStateIdx(+e.target.value); setQuery(''); setShowList(true);
            setForm((f) => ({ ...f, city: '', lat: '', lon: '' }));
          }}>
            {INDIA_STATES.map((st, i) => <option key={st.stateEn} value={i}>{st.state} — {st.stateEn}</option>)}
          </select>
        </label>
        <label className={`${s.field} ${s.wide}`}>
          <span>जन्म जिल्हा / गाव *</span>
          <div className={s.combo} ref={boxRef}>
            <input className={s.input} value={query} placeholder="मराठी किंवा English मध्ये टाइप करा" autoComplete="off"
              onChange={(e) => { setQuery(e.target.value); setShowList(true); }}
              onFocus={() => setShowList(true)} />
            {showList && districts.length > 0 && (
              <ul className={s.comboList}>
                {districts.map((d) => (
                  <li key={d.en} onMouseDown={() => pick(d)}>📍 {d.name}{d.name !== d.en && <small> {d.en}</small>}</li>
                ))}
              </ul>
            )}
          </div>
        </label>
        <label className={s.field}>
          <span>अक्षांश (Latitude)</span>
          <input className={s.input} type="number" step="0.0001" value={coordLoad ? '' : form.lat}
            placeholder={coordLoad ? 'मिळवत आहे…' : '20.9333'}
            onChange={(e) => setForm((f) => ({ ...f, lat: e.target.value }))} />
        </label>
        <label className={s.field}>
          <span>रेखांश (Longitude)</span>
          <input className={s.input} type="number" step="0.0001" value={coordLoad ? '' : form.lon}
            placeholder={coordLoad ? 'मिळवत आहे…' : '77.7500'}
            onChange={(e) => setForm((f) => ({ ...f, lon: e.target.value }))} />
        </label>
      </div>
      <label className={s.check}>
        <input type="checkbox" checked={form.includePending}
          onChange={(e) => setForm((f) => ({ ...f, includePending: e.target.checked }))} />
        मंजूर न झालेले (प्रलंबित) नियमही वापरा — फक्त चाचणीसाठी
      </label>
      <button className={s.primary} disabled={loading || coordLoad}>
        {loading ? '⏳ फलादेश तयार होत आहे… (सुमारे १५ सेकंद)' : '🔮 फलादेश तयार करा'}
      </button>
    </form>
  );
}

// ── Report view ────────────────────────────────────────────
function ReportView({ data }) {
  const { report, rules, model, cached, costUsd } = data;
  const byId = useMemo(() => Object.fromEntries(rules.map((r) => [r.id, r])), [rules]);
  return (
    <div className={s.report}>
      <div className={s.meta}>
        <span>मॉडेल: {model}</span>
        <span>{cached ? '♻️ जतन केलेला अहवाल (खर्च ₹0)' : `खर्च ≈ ₹${(costUsd * 85).toFixed(2)}`}</span>
        <span>जुळलेले ग्रंथनियम: {rules.length}</span>
        <button className={s.ghost} onClick={() => window.print()}>🖨️ प्रिंट</button>
      </div>
      <section className={s.saransh}>
        <h3>सारांश</h3>
        <p>{report.saransh}</p>
      </section>
      {report.sections.map((sec) => (
        <section key={sec.key} className={s.section}>
          <h3>{sec.title}</h3>
          <p>{sec.text || '—'}</p>
          {sec.rule_ids.length > 0 && (
            <details className={s.sources}>
              <summary>आधार: {sec.rule_ids.length} ग्रंथनियम</summary>
              <ul>
                {sec.rule_ids.map((id) => byId[id] && (
                  <li key={id}>
                    <b>{byId[id].sandarbh}</b> <span className={s[`pol_${byId[id].prakar}`]}>{POLARITY_MR[byId[id].prakar]}</span>
                    {byId[id].sanvedanshil && <span className={s.sens}>संवेदनशील</span>} — {byId[id].phal}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      ))}
      <section className={s.section}>
        <h3>उपाय</h3>
        <ul>{report.upay.map((u, i) => <li key={i}>{u}</li>)}</ul>
      </section>
      <p className={s.disclaimer}>{report.disclaimer}</p>
    </div>
  );
}

// ── Rule review ────────────────────────────────────────────
function RuleReview() {
  const [filters, setFilters] = useState({ status: 'pending', chapter: '', domain: '', page: 1, limit: 50 });
  const [data, setData] = useState({ rows: [], total: 0, counts: [] });
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(new Set());
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== ''));
      const res = await aiGurujiAPI.rules(params);
      setData({ rows: res.data.data, total: res.data.total, counts: res.data.counts });
      setSelected(new Set());
    } catch { toast.error('नियम मिळवता आले नाहीत.'); }
    finally { setLoading(false); }
  }, [filters]);
  useEffect(() => { load(); }, [load]);

  const setStatus = async (id, status) => {
    try { await aiGurujiAPI.updateRule(id, { status }); toast.success(STATUS_MR[status]); load(); }
    catch { toast.error('बदल जतन झाला नाही.'); }
  };
  const bulk = async (status) => {
    if (!selected.size) return;
    if (!window.confirm(`निवडलेले ${selected.size} नियम "${STATUS_MR[status]}" करायचे?`)) return;
    try { const r = await aiGurujiAPI.bulkStatus([...selected], status); toast.success(`${r.data.updated} नियम ${STATUS_MR[status]}`); load(); }
    catch { toast.error('बदल जतन झाला नाही.'); }
  };
  const saveEffect = async () => {
    try { await aiGurujiAPI.updateRule(editing.id, { effect_mr: editing.text }); toast.success('फल जतन झाले'); setEditing(null); load(); }
    catch { toast.error('जतन झाले नाही.'); }
  };
  const counts = Object.fromEntries(data.counts.map((c) => [c.status, c.n]));
  const pages = Math.max(1, Math.ceil(data.total / filters.limit));
  const allOnPage = data.rows.length > 0 && data.rows.every((r) => selected.has(r.id));

  return (
    <div className={s.card}>
      <div className={s.countRow}>
        {['pending', 'approved', 'rejected'].map((st) => (
          <button key={st} className={`${s.countChip} ${filters.status === st ? s.countActive : ''}`}
            onClick={() => setFilters((f) => ({ ...f, status: st, page: 1 }))}>
            {STATUS_MR[st]}: <b>{counts[st] || 0}</b>
          </button>
        ))}
        <button className={`${s.countChip} ${filters.status === '' ? s.countActive : ''}`}
          onClick={() => setFilters((f) => ({ ...f, status: '', page: 1 }))}>सर्व</button>
      </div>
      <div className={s.filterRow}>
        <label>अध्याय
          <input className={s.input} type="number" min="1" max="28" value={filters.chapter}
            onChange={(e) => setFilters((f) => ({ ...f, chapter: e.target.value, page: 1 }))} placeholder="सर्व" />
        </label>
        <label>विषय
          <select className={s.input} value={filters.domain} onChange={(e) => setFilters((f) => ({ ...f, domain: e.target.value, page: 1 }))}>
            <option value="">सर्व</option>
            {Object.entries(DOMAIN_MR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <div className={s.bulk}>
          <span>निवडलेले: {selected.size}</span>
          <button className={s.approve} disabled={!selected.size} onClick={() => bulk('approved')}>✓ मंजूर</button>
          <button className={s.reject} disabled={!selected.size} onClick={() => bulk('rejected')}>✕ नाकारा</button>
        </div>
      </div>

      {loading ? <p className={s.muted}>⏳ लोड होत आहे…</p> : (
        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead>
              <tr>
                <th><input type="checkbox" checked={allOnPage} onChange={() => setSelected(allOnPage ? new Set() : new Set(data.rows.map((r) => r.id)))} /></th>
                <th>संदर्भ</th><th>अट</th><th>फल (मराठी)</th><th>प्रकार</th><th>स्थिती</th><th></th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.id} className={r.is_sensitive ? s.rowSens : ''}>
                  <td><input type="checkbox" checked={selected.has(r.id)} onChange={() => setSelected((sel) => {
                    const n = new Set(sel); n.has(r.id) ? n.delete(r.id) : n.add(r.id); return n; })} /></td>
                  <td className={s.ref}>#{r.id}<br />अ.{r.chapter ?? '—'}{r.sloka ? ` श्लो.${r.sloka}` : ''}</td>
                  <td>
                    <div>{r.condition_en}</div>
                    <div className={s.tags}>{r.matchable ? r.tags.map((t) => <code key={t}>{t}</code>) : <em className={s.muted}>फक्त संदर्भ (जुळवता येत नाही)</em>}</div>
                  </td>
                  <td className={s.effect}>
                    {editing?.id === r.id ? (
                      <div>
                        <textarea className={s.input} rows={3} value={editing.text} onChange={(e) => setEditing({ id: r.id, text: e.target.value })} />
                        <button className={s.approve} onClick={saveEffect}>जतन</button>
                        <button className={s.ghost} onClick={() => setEditing(null)}>रद्द</button>
                      </div>
                    ) : (
                      <span title="बदलण्यासाठी क्लिक करा" onClick={() => setEditing({ id: r.id, text: r.effect_mr })}>{r.effect_mr} ✎</span>
                    )}
                  </td>
                  <td>
                    <span className={s[`pol_${r.polarity}`]}>{POLARITY_MR[r.polarity]}</span><br />
                    <small>{DOMAIN_MR[r.domain] || r.domain}</small>
                    {r.is_sensitive && <><br /><span className={s.sens}>संवेदनशील</span></>}
                  </td>
                  <td>{STATUS_MR[r.status]}</td>
                  <td className={s.actions}>
                    {r.status !== 'approved' && <button className={s.approve} onClick={() => setStatus(r.id, 'approved')}>✓</button>}
                    {r.status !== 'rejected' && <button className={s.reject} onClick={() => setStatus(r.id, 'rejected')}>✕</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!data.rows.length && <p className={s.muted}>या निवडीत नियम नाहीत.</p>}
        </div>
      )}
      <div className={s.pager}>
        <button className={s.ghost} disabled={filters.page <= 1} onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}>← मागे</button>
        <span>पान {filters.page} / {pages} (एकूण {data.total})</span>
        <button className={s.ghost} disabled={filters.page >= pages} onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}>पुढे →</button>
      </div>
    </div>
  );
}

// ── Page ───────────────────────────────────────────────────
export default function AiGuruji() {
  const [tab, setTab] = useState('report');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const generate = async (birth) => {
    setLoading(true); setResult(null);
    try {
      const res = await aiGurujiAPI.report(birth);
      setResult(res.data.data);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'फलादेश तयार करता आला नाही.');
    } finally { setLoading(false); }
  };

  return (
    <AdminLayout>
      <div className={s.page}>
        <div>
          <h2 className={s.title}>🔮 AI गुरुजी</h2>
          <p className={s.muted}>जन्मकुंडली + फलदीपिकेतील नियम यांवर आधारित फलादेश. ग्रहस्थिती आपले इंजिन काढते; AI फक्त अर्थ सांगतो.</p>
        </div>
        <div className={s.tabs}>
          <button className={`${s.tab} ${tab === 'report' ? s.tabActive : ''}`} onClick={() => setTab('report')}>📜 फलादेश</button>
          <button className={`${s.tab} ${tab === 'rules' ? s.tabActive : ''}`} onClick={() => setTab('rules')}>📚 ग्रंथनियम तपासणी</button>
        </div>
        {tab === 'report' && (
          <>
            <BirthForm onSubmit={generate} loading={loading} />
            {result && <ReportView data={result} />}
          </>
        )}
        {tab === 'rules' && <RuleReview />}
      </div>
    </AdminLayout>
  );
}
