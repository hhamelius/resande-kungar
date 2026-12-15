-- The place's level is split in two (decided by the owner 2026-12-15):
--   place_type          what the place name refers to: a place (farm, village, castle,
--                       strait ...), a parish, a hundred (härad) or a province (landskap).
--   location_precision  the smallest area the place is known to lie in: place, parish,
--                       hundred, province, area (not an administrative unit; its size is
--                       uncertainty_radius_km) or unknown.
-- The precision is never finer than the type, and 'unknown' goes with identification
-- 'unidentified' and no display point. The data is reloaded by etl/load_postgres.py;
-- a database that still holds old rows must be recreated (docker compose down -v).
DROP VIEW itinerary;

ALTER TABLE place DROP COLUMN level;
ALTER TABLE place
  ADD COLUMN place_type text NOT NULL
    CHECK (place_type IN ('place', 'parish', 'hundred', 'province')),
  ADD COLUMN location_precision text NOT NULL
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
