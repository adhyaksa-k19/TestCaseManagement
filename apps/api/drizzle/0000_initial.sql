CREATE TABLE IF NOT EXISTS projects (
  id varchar(80) PRIMARY KEY,
  code varchar(12) NOT NULL UNIQUE,
  name varchar(160) NOT NULL,
  product varchar(160) NOT NULL,
  corporate varchar(160) NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS test_repositories (
  id varchar(80) PRIMARY KEY,
  project_id varchar(80) NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name varchar(160) NOT NULL,
  description text,
  purpose varchar(120),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS test_cases (
  id varchar(32) PRIMARY KEY,
  project_id varchar(80) NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  repository_id varchar(80) NOT NULL REFERENCES test_repositories(id) ON DELETE CASCADE,
  parent_type varchar(20),
  parent_id varchar(80),
  title text NOT NULL,
  module varchar(120) NOT NULL,
  owner varchar(120) NOT NULL,
  priority varchar(20) NOT NULL,
  status varchar(20) NOT NULL,
  tags jsonb NOT NULL DEFAULT '[]'::jsonb,
  preconditions text,
  steps jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamp with time zone NOT NULL
);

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

CREATE INDEX IF NOT EXISTS test_repositories_project_id_idx ON test_repositories(project_id);
CREATE INDEX IF NOT EXISTS test_cases_project_id_idx ON test_cases(project_id);
CREATE INDEX IF NOT EXISTS test_cases_repository_id_idx ON test_cases(repository_id);
CREATE INDEX IF NOT EXISTS test_suites_repository_id_idx ON test_suites(repository_id);
CREATE INDEX IF NOT EXISTS test_scenarios_repository_id_idx ON test_scenarios(repository_id);
CREATE INDEX IF NOT EXISTS test_cases_parent_idx ON test_cases(parent_type, parent_id);
