ALTER TABLE test_suites ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0;
ALTER TABLE test_scenarios ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0;
ALTER TABLE test_cases ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS test_suites_sort_idx ON test_suites(repository_id, parent_suite_id, sort_order);
CREATE INDEX IF NOT EXISTS test_scenarios_sort_idx ON test_scenarios(repository_id, parent_type, parent_id, sort_order);
CREATE INDEX IF NOT EXISTS test_cases_sort_idx ON test_cases(repository_id, parent_type, parent_id, sort_order);
