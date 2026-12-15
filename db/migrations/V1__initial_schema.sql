-- Travelling kings: initial Postgres schema.
-- Mirrors etl/schema.sql (SQLite) but with proper types and CHECK constraints that
-- enforce the core principle: never store invented precision.
--
-- Coordinates are plain columns (latitude, longitude, uncertainty_radius_km). PostGIS can
-- be added in a later migration, e.g. a generated geography column from latitude/longitude,
-- without changing existing columns.

CREATE TABLE dynasty (
  dynasty_id integer PRIMARY KEY,
  name       text UNIQUE NOT NULL
);

CREATE TABLE ruler (
  ruler_id        text PRIMARY KEY,
  name            text NOT NULL,
  role            text,                  -- as written in the source data, e.g. 'kung', 'jarl', 'hertig'
  is_formal_ruler boolean NOT NULL,
  dynasty_id      integer REFERENCES dynasty,
  reign_start     integer,               -- year
  reign_end       integer,               -- year
  note            text,
  CHECK (reign_start IS NULL OR reign_end IS NULL OR reign_start <= reign_end)
);

CREATE TABLE place (
  place_id              integer PRIMARY KEY,
  name                  text UNIQUE NOT NULL,  -- normalised name as in the CSV files
  -- Display point, not a claimed exact location. How reliable it is is given by
  -- level, identification and uncertainty_radius_km.
  latitude              double precision CHECK (latitude BETWEEN -90 AND 90),
  longitude             double precision CHECK (longitude BETWEEN -180 AND 180),
  is_identified         boolean NOT NULL,      -- true if a display point exists
  level                 text NOT NULL CHECK (level IN ('place', 'parish', 'hundred', 'province', 'unidentified')),
  identification        text NOT NULL CHECK (identification IN ('certain', 'probable', 'guess', 'unidentified')),
  uncertainty_radius_km double precision CHECK (uncertainty_radius_km >= 0),
  comment               text,
  review_reason         text,                  -- why the place needs review (NULL = done)
  CHECK ((latitude IS NULL) = (longitude IS NULL)),
  CHECK (is_identified = (latitude IS NOT NULL))
);

CREATE TABLE charter (
  charter_id             integer PRIMARY KEY,
  sdhk_id                integer UNIQUE,       -- NULL for charters known only from the book
  -- A date is always a range: earliest and latest possible day, plus precision.
  -- A charter dated only to a year covers the whole year, never a single day.
  date_from              date NOT NULL,
  date_to                date NOT NULL,
  date_precision         text NOT NULL CHECK (date_precision IN ('day', 'month', 'year', 'range')),
  place_id               integer REFERENCES place,
  place_source_text      text,                 -- how the place is attested, free text from the CSV
  place_evidence         text NOT NULL CHECK (place_evidence IN ('in_charter', 'inferred', 'book_only', 'missing')),
  place_certainty        text NOT NULL CHECK (place_certainty IN ('high', 'medium', 'low', 'missing')),
  coordinate_certainty   text NOT NULL CHECK (coordinate_certainty IN ('high', 'medium', 'low', 'missing')),
  certainty_source_text  text,                 -- original certainty text from the CSV
  recipient_and_content  text,
  note                   text,
  CHECK (date_from <= date_to),
  CHECK (date_precision <> 'day' OR date_from = date_to)
);

-- A charter can have several issuers (e.g. Valdemar and Birger jarl)
CREATE TABLE charter_issuer (
  charter_id integer REFERENCES charter ON DELETE CASCADE,
  ruler_id   text REFERENCES ruler,
  PRIMARY KEY (charter_id, ruler_id)
);

-- Sources per charter: SDHK, Strömberg's book, possibly more later
CREATE TABLE charter_source (
  charter_id  integer REFERENCES charter ON DELETE CASCADE,
  source      text NOT NULL,                -- 'SDHK', 'Strömberg'
  status      text NOT NULL CHECK (status IN ('yes', 'no', 'unknown')),
  detail      text,
  source_file text NOT NULL,                -- the CSV file the row came from
  PRIMARY KEY (charter_id, source, source_file)
);

-- SDHK metadata (the whole corpus, without charter text) for future matching.
-- The date fields are the source's raw text (YYYYMMDD, sometimes without a leading zero
-- for years before 1000) and are not interpreted here.
CREATE TABLE sdhk_record (
  sdhk_id        integer PRIMARY KEY,
  language       text,
  date_text      text,
  date_from_text text,
  date_to_text   text,
  place_name     text
);

CREATE INDEX charter_dates ON charter (date_from, date_to);
CREATE INDEX charter_place ON charter (place_id);
CREATE INDEX charter_issuer_ruler ON charter_issuer (ruler_id);

-- One row per charter and issuer
CREATE VIEW itinerary AS
SELECT c.charter_id, c.sdhk_id, c.date_from, c.date_to, c.date_precision,
       r.ruler_id, r.name AS ruler_name, r.role, d.name AS dynasty_name,
       p.name AS place_name, p.latitude, p.longitude, p.level AS place_level,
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
