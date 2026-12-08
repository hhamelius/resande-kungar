-- Resande kungar: datamodell (SQLite)
CREATE TABLE att (
  att_id   INTEGER PRIMARY KEY,
  namn     TEXT UNIQUE NOT NULL
);
CREATE TABLE regent (
  regent_id       TEXT PRIMARY KEY,
  namn            TEXT NOT NULL,
  roll            TEXT,            -- kung, drottning, jarl
  formellt_regent INTEGER,         -- 1/0
  att_id          INTEGER REFERENCES att,
  regering_fran   INTEGER,
  regering_till   INTEGER,
  anmarkning      TEXT
);
CREATE TABLE ort (
  ort_id          INTEGER PRIMARY KEY,
  namn            TEXT UNIQUE NOT NULL,  -- normaliserat namn som i CSV
  lat REAL, lon REAL,                    -- visningspunkt (NULL = ej identifierad). Inte en exakt plats om niva > plats
  identifierad    INTEGER,               -- 1 om koordinat finns
  niva            TEXT,                  -- plats, socken, harad, landskap, oidentifierad
  identifiering   TEXT,                  -- säker, trolig, gissning, ej identifierad
  radie_km        REAL,                  -- ungefärlig osäkerhetsradie runt punkten
  kommentar       TEXT,
  granska         TEXT                   -- varför orten behöver ses över (tom = ok)
);
CREATE TABLE brev (
  brev_id         INTEGER PRIMARY KEY,
  sdhk_id         INTEGER UNIQUE,        -- NULL för brev som bara finns i boken
  datum_fran      TEXT NOT NULL,         -- ISO-datum, tidigaste möjliga
  datum_till      TEXT NOT NULL,         -- ISO-datum, senaste möjliga
  datum_precision TEXT,                  -- dag, manad, ar, intervall
  ort_id          INTEGER REFERENCES ort,
  ort_kalla       TEXT,                  -- hur orten är belagd
  ort_belagg      TEXT,                  -- i_brevet, harledd, endast_bok, saknas
  sakerhet_ort    TEXT,                  -- hög/medel/låg
  sakerhet_koord  TEXT,                  -- hög/medel/låg/saknas
  sakerhet_text   TEXT,                  -- originaltexten från CSV
  mottagare_innehall TEXT,
  anmarkning      TEXT
);
-- Ett brev kan ha flera utfärdare (t.ex. Valdemar och Birger jarl)
CREATE TABLE brev_utfardare (
  brev_id   INTEGER REFERENCES brev,
  regent_id TEXT REFERENCES regent,
  PRIMARY KEY (brev_id, regent_id)
);
-- Källor/belägg per brev: SDHK, Strömbergs bok, ev. fler senare
CREATE TABLE belagg (
  brev_id   INTEGER REFERENCES brev,
  kalla     TEXT,      -- 'SDHK', 'Strömberg'
  status    TEXT,      -- ja / nej / okänt
  detalj    TEXT,
  kallfil   TEXT,      -- vilken CSV raden kom från
  PRIMARY KEY (brev_id, kalla, kallfil)
);
-- SDHK-metadata (hela korpusen, utan brevtext) för framtida koppling
CREATE TABLE sdhk (
  sdhk_id INTEGER PRIMARY KEY, sprak TEXT, datum TEXT,
  datum_fran TEXT, datum_till TEXT, ort TEXT
);
CREATE INDEX brev_datum ON brev(datum_fran, datum_till);
CREATE INDEX brev_ort ON brev(ort_id);

-- Bekväm vy: en rad per brev och utfärdare
CREATE VIEW v_resa AS
SELECT b.brev_id, b.sdhk_id, b.datum_fran, b.datum_till, b.datum_precision,
       r.regent_id, r.namn AS regent, r.roll, a.namn AS att,
       o.namn AS ort, o.lat, o.lon, o.niva AS ort_niva, o.identifiering AS ort_identifiering, o.radie_km, o.granska AS ort_granska, b.ort_belagg, b.sakerhet_ort, b.sakerhet_koord,
       (SELECT status FROM belagg WHERE brev_id=b.brev_id AND kalla='Strömberg'
          ORDER BY CASE status WHEN 'ja' THEN 0 WHEN 'nej' THEN 1 ELSE 2 END LIMIT 1) AS stromberg,
       b.mottagare_innehall, b.anmarkning
FROM brev b
JOIN brev_utfardare bu USING (brev_id)
JOIN regent r USING (regent_id)
LEFT JOIN att a USING (att_id)
LEFT JOIN ort o USING (ort_id);
