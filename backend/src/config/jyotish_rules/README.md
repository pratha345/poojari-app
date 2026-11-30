# Jyotish rule sources

Rules in `jyotish_rules` come from these files. Re-import any time (no API calls):

    python rules_txt_to_json.py phaladeepika/ch09.txt /tmp/rules/ch09.json
    node ../extract_jyotish_rules.js --source phaladeepika --import-dir /tmp/rules

- `phaladeepika/ch*.txt` — rules written by hand from Phaladeepika (Mantreswara), one per line:
  `chapter|sloka|page|condition_en|tag1,tag2 (or -reason)|domain|polarity|sensitive(0/1)|effect_mr`.
  Effects are paraphrased in Marathi, not copied from the 1937 translation.
- `phaladeepika/phaladeepika_*.json` — rules extracted earlier with the Claude API (pages 37-97 and 118-128),
  already in the `--import-dir` format.
- Page numbers refer to the scanned 1937 edition (V. Subrahmanya Sastri), PDF page index.

Left out on purpose: navamsha/trimsamsha rules (not computed yet), rules about women's character,
death timing (ch. 17), and other wording that would be hurtful.
