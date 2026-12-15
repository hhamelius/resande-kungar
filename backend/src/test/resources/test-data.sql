-- Small, hand-made test data that covers the edge cases of the API: Swedish sort order, a ruler
-- without dynasty or reign, places of several types and precisions (one unidentified, one never
-- used), every date precision, a joint charter, a charter without place, equal midpoints in an
-- itinerary, and every way of being (or not being) in Strömberg's book.
-- Loaded after the Flyway migrations from db/migrations.

INSERT INTO dynasty (dynasty_id, name) VALUES
  (1, 'Sverkerska ätten'),
  (2, 'Folkungaätten'),
  (3, 'Erikska ätten');

INSERT INTO ruler (ruler_id, name, role, is_formal_ruler, dynasty_id, reign_start, reign_end, note) VALUES
  ('valdemar_birgersson', 'Valdemar Birgersson', 'kung', true, 2, 1250, 1275, NULL),
  ('unknown_holder', 'Okänd makthavare', NULL, false, NULL, NULL, NULL, 'Testrad utan ätt och regeringstid'),
  ('johan_sverkersson', 'Johan Sverkersson', 'kung', true, 1, 1216, 1222, NULL),
  ('birger_jarl', 'Birger jarl', 'jarl', false, 2, 1248, 1266, 'Inte formell regent');

INSERT INTO place (place_id, name, latitude, longitude, is_identified, identification,
                   uncertainty_radius_km, comment, review_reason, place_type, location_precision) VALUES
  (1, 'Stockholm', 59.325, 18.07, true, 'certain', 1, NULL, NULL, 'place', 'place'),
  (2, 'Öninge', 58.0, 13.0, true, 'guess', 80, 'troligen Västergötland', 'Osäker identifiering', 'place', 'province'),
  (3, 'Okänd ort', NULL, NULL, false, 'unidentified', NULL, NULL, 'Ej identifierad', 'place', 'unknown'),
  (4, 'Aspeboda', 60.5, 15.2, true, 'probable', 5, NULL, NULL, 'parish', 'parish'),
  (5, 'Bjälbo', 58.3, 14.9, true, 'certain', 2, 'Används inte av något brev', NULL, 'place', 'place');

INSERT INTO charter (charter_id, sdhk_id, date_from, date_to, date_precision, place_id, place_source_text,
                     place_evidence, place_certainty, coordinate_certainty, certainty_source_text,
                     recipient_and_content, note) VALUES
  (101, 1001, '1260-06-15', '1260-06-15', 'day',   1, 'i brevet "Datum Stokholm"', 'in_charter', 'high', 'high', 'hög', 'Till Uppsala domkyrka', NULL),
  (102, 1002, '1260-01-01', '1260-12-31', 'year',  2, NULL, 'inferred', 'low', 'low', 'låg', NULL, 'Bara årtal'),
  (103, 1003, '1260-06-01', '1260-06-30', 'month', NULL, NULL, 'missing', 'missing', 'missing', NULL, NULL, NULL),
  (104, 1004, '1260-06-10', '1260-06-20', 'range', 3, NULL, 'sdhk_place_field', 'medium', 'missing', NULL, NULL, NULL),
  (105, 1005, '1260-06-10', '1260-06-20', 'range', 4, NULL, 'in_charter', 'high', 'medium', NULL, NULL, NULL),
  (106, NULL, '1258-03-03', '1258-03-03', 'day',   1, NULL, 'book_only', 'medium', 'high', NULL, 'Gemensamt brev', NULL),
  (107, 1007, '1219-05-05', '1219-05-05', 'day',   4, NULL, 'in_charter', 'high', 'medium', NULL, NULL, NULL),
  (108, 1008, '1265-02-02', '1265-02-02', 'day',   2, NULL, 'in_charter', 'high', 'low', NULL, NULL, NULL);

INSERT INTO charter_issuer (charter_id, ruler_id) VALUES
  (101, 'valdemar_birgersson'),
  (102, 'valdemar_birgersson'),
  (103, 'valdemar_birgersson'),
  (104, 'valdemar_birgersson'),
  (105, 'valdemar_birgersson'),
  (106, 'valdemar_birgersson'),
  (106, 'birger_jarl'),
  (107, 'johan_sverkersson'),
  (108, 'birger_jarl');

INSERT INTO charter_source (charter_id, source, status, detail, source_file) VALUES
  (101, 'SDHK', 'yes', NULL, 'valdemar_birgersson_charters.csv'),
  (101, 'Strömberg', 'yes', 's. 45', 'valdemar_birgersson_charters.csv'),
  (102, 'SDHK', 'yes', NULL, 'valdemar_birgersson_charters.csv'),
  (102, 'Strömberg', 'no', NULL, 'valdemar_birgersson_charters.csv'),
  (103, 'SDHK', 'yes', NULL, 'valdemar_birgersson_charters.csv'),
  (104, 'Strömberg', 'unknown', NULL, 'valdemar_birgersson_charters.csv'),
  (105, 'Strömberg', 'no', NULL, 'additional_charters.csv'),
  (105, 'Strömberg', 'yes', NULL, 'valdemar_birgersson_charters.csv'),
  (106, 'Strömberg', 'yes', 's. 40', 'birger_jarl_charters.csv'),
  (107, 'SDHK', 'yes', NULL, 'johan_sverkersson_charters.csv'),
  (107, 'Strömberg', 'no', NULL, 'johan_sverkersson_charters.csv');
