// Turns the blog's simple HTML (h2/h3/p/ul/ol/li/table/blockquote) into blocks the app can
// render with <Text>, so no WebView or native module is needed.
export type Block =
  | { type: 'h2' | 'h3' | 'p' | 'quote'; text: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'table'; rows: string[][] };

const ENTITIES: Record<string, string> = { '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&rarr;': '→' };

export function cleanText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z#0-9]+;/gi, (e) => ENTITIES[e] ?? ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s+/g, '\n')
    .trim();
}

export function htmlToBlocks(html: string): Block[] {
  const blocks: Block[] = [];
  const re = /<(h2|h3|p|ul|ol|table|blockquote)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const tag = m[1].toLowerCase();
    const inner = m[2];
    if (tag === 'ul' || tag === 'ol') {
      const items = [...inner.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map((x) => cleanText(x[1])).filter(Boolean);
      if (items.length) blocks.push({ type: 'list', ordered: tag === 'ol', items });
    } else if (tag === 'table') {
      const rows = [...inner.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)]
        .map((r) => [...r[1].matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((c) => cleanText(c[1])))
        .filter((r) => r.length);
      if (rows.length) blocks.push({ type: 'table', rows });
    } else {
      const text = cleanText(inner);
      if (text) blocks.push({ type: tag === 'blockquote' ? 'quote' : (tag as 'h2' | 'h3' | 'p'), text });
    }
  }
  if (!blocks.length) {
    const text = cleanText(html);
    if (text) blocks.push({ type: 'p', text });
  }
  return blocks;
}
