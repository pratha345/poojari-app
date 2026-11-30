-- ai_reports: AI Guruji phaladesh reports, cached per chart and month so the same chart
-- gets the same report (and no second API call) until the month's gochar changes.
CREATE TABLE IF NOT EXISTS ai_reports (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  cache_key      CHAR(40)     NOT NULL,          -- sha1(dob|tob|lat|lon|tz|YYYY-MM|model|rule set)
  name           VARCHAR(120) NULL,
  dob            DATE         NOT NULL,
  tob            VARCHAR(5)   NOT NULL,
  place          VARCHAR(160) NULL,
  model          VARCHAR(64)  NOT NULL,
  report_json    JSON         NOT NULL,
  rule_ids       JSON         NOT NULL,          -- rules given to the model
  input_tokens   INT          NOT NULL DEFAULT 0,
  output_tokens  INT          NOT NULL DEFAULT 0,
  cost_usd       DECIMAL(10,5) NOT NULL DEFAULT 0,
  created_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_ai_reports_cache (cache_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
