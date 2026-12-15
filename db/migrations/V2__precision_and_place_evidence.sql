-- 1. 'month' and 'year' precision must cover exactly that month or year, in the same way
--    as 'day' already requires date_from = date_to.
-- 2. New place evidence 'sdhk_place_field': the place comes from SDHK's place field
--    (metadata), not from the charter text. Such charters were previously classified 'missing'.

ALTER TABLE charter ADD CONSTRAINT charter_month_precision_check CHECK (
  date_precision <> 'month'
  OR (date_from = date_trunc('month', date_from)::date
      AND date_to = (date_trunc('month', date_from) + interval '1 month - 1 day')::date));

ALTER TABLE charter ADD CONSTRAINT charter_year_precision_check CHECK (
  date_precision <> 'year'
  OR (date_from = date_trunc('year', date_from)::date
      AND date_to = (date_trunc('year', date_from) + interval '1 year - 1 day')::date));

ALTER TABLE charter DROP CONSTRAINT charter_place_evidence_check;
ALTER TABLE charter ADD CONSTRAINT charter_place_evidence_check CHECK (
  place_evidence IN ('in_charter', 'sdhk_place_field', 'inferred', 'book_only', 'missing'));
