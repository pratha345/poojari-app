# compact rule lines -> JSON for --import-dir
# line: ch|sloka|page|condition_en|tag1,tag2 (or -reason)|domain|polarity|sensitive(0/1)|effect_mr
import sys, json, io
src, out = sys.argv[1], sys.argv[2]
rules = []
for ln in io.open(src, encoding='utf-8'):
    ln = ln.strip()
    if not ln or ln.startswith('#'): continue
    ch, sl, pg, cond, tags, dom, pol, sen, eff = [x.strip() for x in ln.split('|')]
    unm = None
    if tags.startswith('-'):
        unm, tl = tags[1:].strip() or 'not expressible', []
    else:
        tl = [t.strip() for t in tags.split(',') if t.strip()]
    rules.append(dict(chapter=int(ch) if ch else None, sloka=sl or None, page=int(pg) if pg else None,
                      condition_en=cond, tags=tl, unmatched_reason=unm, domain=dom, polarity=pol,
                      effect_mr=eff, sensitive=sen == '1'))
json.dump({'rules': rules}, io.open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(len(rules), 'rules ->', out)
