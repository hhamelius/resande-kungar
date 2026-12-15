-- Resande kungar: grundschema för Postgres.
-- Motsvarar etl/schema.sql (SQLite) men med riktiga typer och CHECK-villkor som
-- upprätthåller grundprincipen: ingen påhittad precision.
--
-- Koordinater lagras som vanliga kolumner (lat, lon, radie_km). PostGIS kan läggas till
-- i en senare migrering, t.ex. en genererad geography-kolumn från lat/lon, utan att
-- befintliga kolumner behöver ändras.

CREATE TABLE att (
  att_id   integer PRIMARY KEY,
  namn     text UNIQUE NOT NULL
);

CREATE TABLE regent (
  regent_id       text PRIMARY KEY,
  namn            text NOT NULL,
  roll            text,                  -- kung, drottning, jarl, hertig, förmyndare och marsk
  formellt_regent boolean NOT NULL,
  att_id          integer REFERENCES att,
  regering_fran   integer,
  regering_till   integer,
  anmarkning      text,
  CHECK (regering_fran IS NULL OR regering_till IS NULL OR regering_fran <= regering_till)
);

CREATE TABLE ort (
  ort_id          integer PRIMARY KEY,
  namn            text UNIQUE NOT NULL,  -- normaliserat namn som i CSV
  -- Visningspunkt, inte en påstådd exakt plats. Hur säker den är står i niva,
  -- identifiering och radie_km.
  lat             double precision CHECK (lat BETWEEN -90 AND 90),
  lon             double precision CHECK (lon BETWEEN -180 AND 180),
  identifierad    boolean NOT NULL,      -- true om koordinat finns
  niva            text NOT NULL CHECK (niva IN ('plats', 'socken', 'harad', 'landskap', 'oidentifierad')),
  identifiering   text NOT NULL CHECK (identifiering IN ('säker', 'trolig', 'gissning', 'ej identifierad')),
  radie_km        double precision CHECK (radie_km >= 0),  -- ungefärlig osäkerhetsradie runt punkten
  kommentar       text,
  granska         text,                  -- varför orten behöver ses över (NULL = ok)
  CHECK ((lat IS NULL) = (lon IS NULL)),
  CHECK (identifierad = (lat IS NOT NULL))
);

CREATE TABLE brev (
  brev_id         integer PRIMARY KEY,
  sdhk_id         integer UNIQUE,        -- NULL för brev som bara finns i boken
  -- Datum är alltid ett intervall: tidigaste och senaste möjliga dag, plus precision.
  -- Ett brev daterat bara till ett år är hela året, aldrig en enskild dag.
  datum_fran      date NOT NULL,
  datum_till      date NOT NULL,
  datum_precision text NOT NULL CHECK (datum_precision IN ('dag', 'manad', 'ar', 'intervall')),
  ort_id          integer REFERENCES ort,
  ort_kalla       text,                  -- hur orten är belagd, fritext
  ort_belagg      text NOT NULL CHECK (ort_belagg IN ('i_brevet', 'harledd', 'endast_bok', 'saknas')),
  sakerhet_ort    text NOT NULL CHECK (sakerhet_ort IN ('hög', 'medel', 'låg', 'saknas')),
  sakerhet_koord  text NOT NULL CHECK (sakerhet_koord IN ('hög', 'medel', 'låg', 'saknas')),
  sakerhet_text   text,                  -- originaltexten från CSV
  mottagare_innehall text,
  anmarkning      text,
  CHECK (datum_fran <= datum_till),
  CHECK (datum_precision <> 'dag' OR datum_fran = datum_till)
);

-- Ett brev kan ha flera utfärdare (t.ex. Valdemar och Birger jarl)
CREATE TABLE brev_utfardare (
  brev_id   integer REFERENCES brev ON DELETE CASCADE,
  regent_id text REFERENCES regent,
  PRIMARY KEY (brev_id, regent_id)
);

-- Källor/belägg per brev: SDHK, Strömbergs bok, ev. fler senare
CREATE TABLE belagg (
  brev_id   integer REFERENCES brev ON DELETE CASCADE,
  kalla     text NOT NULL,                -- 'SDHK', 'Strömberg'
  status    text NOT NULL CHECK (status IN ('ja', 'nej', 'okänt')),
  detalj    text,
  kallfil   text NOT NULL,                -- vilken CSV raden kom från
  PRIMARY KEY (brev_id, kalla, kallfil)
);

-- SDHK-metadata (hela korpusen, utan brevtext) för framtida koppling.
-- Datumfälten är källans råa text (ÅÅÅÅMMDD, ibland utan inledande nolla för år < 1000)
-- och tolkas inte här.
CREATE TABLE sdhk (
  sdhk_id    integer PRIMARY KEY,
  sprak      text,
  datum      text,
  datum_fran text,
  datum_till text,
  ort        text
);

CREATE INDEX brev_datum ON brev (datum_fran, datum_till);
CREATE INDEX brev_ort ON brev (ort_id);
CREATE INDEX brev_utfardare_regent ON brev_utfardare (regent_id);

-- En rad per brev och utfärdare
CREATE VIEW v_resa AS
SELECT b.brev_id, b.sdhk_id, b.datum_fran, b.datum_till, b.datum_precision,
       r.regent_id, r.namn AS regent, r.roll, a.namn AS att,
       o.namn AS ort, o.lat, o.lon, o.niva AS ort_niva, o.identifiering AS ort_identifiering,
       o.radie_km, o.granska AS ort_granska, b.ort_belagg, b.sakerhet_ort, b.sakerhet_koord,
       (SELECT status FROM belagg
         WHERE brev_id = b.brev_id AND kalla = 'Strömberg'
         ORDER BY CASE status WHEN 'ja' THEN 0 WHEN 'nej' THEN 1 ELSE 2 END
         LIMIT 1) AS stromberg,
       b.mottagare_innehall, b.anmarkning
FROM brev b
JOIN brev_utfardare bu USING (brev_id)
JOIN regent r USING (regent_id)
LEFT JOIN att a USING (att_id)
LEFT JOIN ort o USING (ort_id);
