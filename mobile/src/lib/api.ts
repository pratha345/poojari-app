// Thin client for the Pujari website API (same backend as pujari.mydashboard.site).
export const SITE = 'https://pujari.mydashboard.site';
export const API = `${SITE}/api`;

export async function getJSON<T>(path: string, params?: Record<string, string | number | undefined>): Promise<T> {
  const qs = params
    ? '?' + Object.entries(params)
        .filter(([, v]) => v !== undefined && v !== '')
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
        .join('&')
    : '';
  const res = await fetch(`${API}${path}${qs}`, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = await res.json();
  if (body && body.success === false) throw new Error(body.message || 'त्रुटी');
  return body.data as T;
}

// Image paths from the API are often relative ("/uploads/...").
export const imageUrl = (u?: string | null) => (!u ? null : u.startsWith('http') ? u : `${SITE}${u}`);

export const todayISO = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export const shiftDate = (iso: string, days: number) => {
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(y, m - 1, d + days);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`;
};

// ── Types (only the fields the app uses) ───────────────────
export type Timing = { start: string; end: string };
export type Panchang = {
  date: string; var: string; paksha: string; maas: string;
  tithi: { num: number; name: string }; nakshatra: string; yoga: string; karana: string;
  suryaRashi: string; chandraRashi: string; sunrise: string; sunset: string;
  rahuKaal: Timing; gulikaKaal: Timing; yamaganda: Timing; abhijitMuhurat: Timing & { avoid?: boolean };
  festivals: { name: string; icon?: string; type?: string }[];
};
export type BlogPost = { id: number; title: string; slug: string; excerpt: string; category: string; read_time?: number; image_url?: string | null; created_at: string };
export type BlogDetail = { post: BlogPost & { content: string; author_name?: string } };
export type Aarti = { id: number; title: string; slug: string; deity_category: string; occasion?: string };
export type AartiDetail = Aarti & { lyrics: string; meaning?: string | null; source_note?: string | null };
export type Pooja = {
  id: number; name_mr: string; name_en: string; slug: string; short_desc: string; price: string;
  duration_hrs: string; image_url?: string | null; category_name?: string;
};
export type PoojaDetail = Pooja & { description?: string | null; steps?: unknown; samagri?: { name_mr?: string; name?: string; quantity?: string }[] };
