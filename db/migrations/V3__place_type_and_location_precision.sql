-- The place's level is split in two (decided by the owner 2026-12-15):
--   place_type          what the place name refers to: a place (farm, village, castle,
--                       strait ...), a parish, a hundred (härad) or a province (landskap).
--   location_precision  the smallest area the place is known to lie in: place, parish,
--                       hundred, province, area (not an administrative unit; its size is
--                       uncertainty_radius_km) or unknown.
-- The precision is never finer than the type, and 'unknown' goes with identification
-- 'unidentified' and no display point. Existing rows are filled from the old level, so
-- the migration also runs on a loaded database; etl/load_postgres.py then replaces them
-- with the curated values from places.csv.
DROP VIEW itinerary;

ALTER TABLE place
  ADD COLUMN place_type text,
  ADD COLUMN location_precision text;

UPDATE place SET
  place_type = CASE WHEN level = 'unidentified' THEN 'place' ELSE level END,
  location_precision = CASE
    WHEN level <> 'unidentified' THEN level
    WHEN identification = 'unidentified' THEN 'unknown'
    ELSE 'area'  -- a guessed place without a known unit, e.g. Påtorp
  END;

ALTER TABLE place
  DROP COLUMN level,
  ALTER COLUMN place_type SET NOT NULL,
  ALTER COLUMN location_precision SET NOT NULL,
  ADD CONSTRAINT place_place_type_check
    CHECK (place_type IN ('place', 'parish', 'hundred', 'province')),
  ADD CONSTRAINT place_location_precision_check
    CHECK (location_precision IN ('place', 'parish', 'hundred', 'province', 'area', 'unknown')),
  ADD CONSTRAINT place_precision_not_finer_than_type_check CHECK (
    location_precision IN ('area', 'unknown')
    OR array_position(ARRAY['place', 'parish', 'hundred', 'province'], location_precision)
       >= array_position(ARRAY['place', 'parish', 'hundred', 'province'], place_type)),
  ADD CONSTRAINT place_unknown_precision_check CHECK (
    (location_precision = 'unknown') = (identification = 'unidentified')
    AND (location_precision <> 'unknown' OR NOT is_identified));

-- One row per charter and issuer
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
