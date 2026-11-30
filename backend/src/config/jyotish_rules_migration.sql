-- jyotish_rules: condition -> effect rules extracted from classical jyotish texts
-- (Phaladeepika first), matched against the tags that kundliAnalysisService emits.
-- A rule matches a chart when every tag in `tags` is present. Rules whose condition
-- cannot be written in tags have matchable = 0 and are kept only as reference text.
-- New rules start as 'pending' until a guruji approves them.
CREATE TABLE IF NOT EXISTS jyotish_rules (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  source        VARCHAR(64)  NOT NULL,             -- e.g. 'phaladeepika'
  chapter       INT          NULL,
  sloka         VARCHAR(32)  NULL,
  page          INT          NULL,                 -- page of the source scan
  condition_en  TEXT         NOT NULL,             -- the condition, briefly, in English
  tags          JSON         NOT NULL,             -- AND-list of kundli tags
  matchable     TINYINT(1)   NOT NULL DEFAULT 1,
  domain        VARCHAR(32)  NOT NULL,             -- personality, wealth, career, marriage, ...
  polarity      VARCHAR(16)  NOT NULL,             -- shubh, ashubh, mishra
  effect_mr     TEXT         NOT NULL,             -- effect in Marathi, own words
  is_sensitive  TINYINT(1)   NOT NULL DEFAULT 0,   -- death, disease, widowhood, etc.
  status        ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  dedupe_key    CHAR(40)     NOT NULL,             -- sha1(source|chapter|sloka|sorted tags|condition)
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_jyotish_rules_dedupe (dedupe_key),
  KEY idx_jyotish_rules_source (source, chapter),
  KEY idx_jyotish_rules_status (status, matchable)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
