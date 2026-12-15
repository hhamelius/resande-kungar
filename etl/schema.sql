-- Travelling kings: data model (SQLite), built by build_database.py.
-- Constraints (CHECK/NOT NULL) mirror db/migrations/ so that errors in the CSV files are
-- caught already when building. Exception: place.place_type, place.location_precision and place.identification are set in
-- a second pass in the build script and therefore cannot be NOT NULL here; Postgres requires them.
CREATE TABLE dynasty (
  dynasty_id INTEGER PRIMARY KEY,
  name       TEXT UNIQUE NOT NULL
);
CREATE TABLE ruler (
  ruler_id        TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  role            TEXT,
  is_formal_ruler INTEGER NOT NULL CHECK (is_formal_ruler IN (0, 1)),
  dynasty_id      INTEGER REFERENCES dynasty,
  reign_start     INTEGER,
  reign_end       INTEGER,
  note            TEXT
);
CREATE TABLE place (
  place_id              INTEGER PRIMARY KEY,
  name                  TEXT UNIQUE NOT NULL,
  latitude              REAL,              -- display point, not an exact location
  longitude             REAL,
  is_identified         INTEGER NOT NULL CHECK (is_identified IN (0, 1)),
  place_type            TEXT CHECK (place_type IN ('place','parish','hundred','province')),
  location_precision    TEXT CHECK (location_precision IN ('place','parish','hundred','province','area','unknown')),
  identification        TEXT CHECK (identification IN ('certain','probable','guess','unidentified')),
  uncertainty_radius_km REAL,
  comment               TEXT,
  review_reason         TEXT,
  -- The precision is never finer than the type (see db/migrations/V3).
  CHECK (location_precision IN ('area','unknown')
         OR instr('place parish hundred province', location_precision)
            >= instr('place parish hundred province', place_type)),
  CHECK ((location_precision = 'unknown') = (identification = 'unidentified')),
  CHECK (location_precision <> 'unknown' OR is_identified = 0)
);
CREATE TABLE charter (
  charter_id            INTEGER PRIMARY KEY,
  sdhk_id               INTEGER UNIQUE,
  date_from             TEXT NOT NULL,     -- ISO date, earliest possible
  date_to               TEXT NOT NULL,     -- ISO date, latest possible
  date_precision        TEXT NOT NULL CHECK (date_precision IN ('day','month','year','range')),
  place_id              INTEGER REFERENCES place,
  place_source_text     TEXT,
  place_evidence        TEXT NOT NULL CHECK (place_evidence IN ('in_charter','sdhk_place_field','inferred','book_only','missing')),
  place_certainty       TEXT NOT NULL CHECK (place_certainty IN ('high','medium','low','missing')),
  coordinate_certainty  TEXT NOT NULL CHECK (coordinate_certainty IN ('high','medium','low','missing')),
  certainty_source_text TEXT,
  recipient_and_content TEXT,
  note                  TEXT,
  CHECK (date_from <= date_to),
  CHECK (date_precision <> 'day' OR date_from = date_to),
  CHECK (date_precision <> 'month' OR (date_from = date(date_from, 'start of month')
         AND date_to = date(date_from, 'start of month', '+1 month', '-1 day'))),
  CHECK (date_precision <> 'year' OR (date_from = date(date_from, 'start of year')
         AND date_to = date(date_from, 'start of year', '+1 year', '-1 day')))
);
CREATE TABLE charter_issuer (
  charter_id INTEGER REFERENCES charter,
  ruler_id   TEXT REFERENCES ruler,
  PRIMARY KEY (charter_id, ruler_id)
);
CREATE TABLE charter_source (
  charter_id  INTEGER REFERENCES charter,
  source      TEXT NOT NULL,
  status      TEXT NOT NULL CHECK (status IN ('yes','no','unknown')),
  detail      TEXT,
  source_file TEXT NOT NULL,
  PRIMARY KEY (charter_id, source, source_file)
);
CREATE TABLE sdhk_record (
  sdhk_id INTEGER PRIMARY KEY, language TEXT, date_text TEXT,
  date_from_text TEXT, date_to_text TEXT, place_name TEXT
);
CREATE INDEX charter_dates ON charter(date_from, date_to);
CREATE INDEX charter_place ON charter(place_id);

CREATE VIEW itinerary AS
SELECT c.charter_id, c.sdhk_id, c.date_from, c.date_to, c.date_precision,
       r.ruler_id, r.name AS ruler_name, r.role, d.name AS dynasty_name,
       p.name AS place_name, p.latitude, p.longitude, p.place_type,
       p.location_precision AS place_location_precision,
       p.identification AS place_identification, p.uncertainty_radius_km,
       p.review_reason AS place_review_reason, c.place_evidence, c.place_certainty,
       c.coordinate_certainty,
       (SELECT s.status FROM charter_source s
         WHERE s.charter_id = c.charter_id AND s.source = 'Strömberg'
         ORDER BY CASE s.status WHEN 'yes' THEN 0 WHEN 'no' THEN 1 ELSE 2 END
         LIMIT 1) AS in_stromberg,
       c.recipient_and_content, c.note
FROM charter c
JOIN charter_issuer ci USING (charter_id)
JOIN ruler r USING (ruler_id)
LEFT JOIN dynasty d USING (dynasty_id)
LEFT JOIN place p USING (place_id);
