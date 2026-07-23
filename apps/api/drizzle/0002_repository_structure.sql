CREATE TABLE IF NOT EXISTS test_suites (
  id varchar(80) PRIMARY KEY,
  repository_id varchar(80) NOT NULL REFERENCES test_repositories(id) ON DELETE CASCADE,
  code varchar(32) NOT NULL,
  name varchar(160) NOT NULL,
  parent_suite_id varchar(80),
  updated_at timestamp with time zone NOT NULL
);

CREATE TABLE IF NOT EXISTS test_scenarios (
  id varchar(80) PRIMARY KEY,
  repository_id varchar(80) NOT NULL REFERENCES test_repositories(id) ON DELETE CASCADE,
  code varchar(32) NOT NULL,
  name varchar(160) NOT NULL,
  parent_type varchar(20),
  parent_id varchar(80),
  updated_at timestamp with time zone NOT NULL
);

ALTER TABLE test_cases ADD COLUMN IF NOT EXISTS parent_type varchar(20);
ALTER TABLE test_cases ADD COLUMN IF NOT EXISTS parent_id varchar(80);

CREATE INDEX IF NOT EXISTS test_suites_repository_id_idx ON test_suites(repository_id);
CREATE INDEX IF NOT EXISTS test_scenarios_repository_id_idx ON test_scenarios(repository_id);
CREATE INDEX IF NOT EXISTS test_cases_parent_idx ON test_cases(parent_type, parent_id);
