-- A place has level 'unidentified' if and only if its identification is 'unidentified',
-- and an unidentified place has no display point. A guessed place keeps its point and
-- gets a real level (decided by the owner 2026-12-15).
ALTER TABLE place
  ADD CONSTRAINT place_level_matches_identification_check
    CHECK ((level = 'unidentified') = (identification = 'unidentified')),
  ADD CONSTRAINT place_unidentified_has_no_point_check
    CHECK (level <> 'unidentified' OR NOT is_identified);
