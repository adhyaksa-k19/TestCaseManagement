CREATE TABLE IF NOT EXISTS test_repositories (
  id varchar(80) PRIMARY KEY,
  project_id varchar(80) NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name varchar(160) NOT NULL,
  description text,
  purpose varchar(120),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

INSERT INTO test_repositories (id, project_id, name, description, purpose, created_at, updated_at)
SELECT
  left(projects.id, 75) || '-main',
  projects.id,
  'Main Repository',
  'Default repository untuk test case yang sudah ada.',
  'baseline',
  now(),
  now()
FROM projects
WHERE NOT EXISTS (
  SELECT 1
  FROM test_repositories
  WHERE test_repositories.project_id = projects.id
);

ALTER TABLE test_cases ADD COLUMN IF NOT EXISTS repository_id varchar(80);

UPDATE test_cases
SET repository_id = left(project_id, 75) || '-main'
WHERE repository_id IS NULL;

ALTER TABLE test_cases ALTER COLUMN repository_id SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'test_cases_repository_id_test_repositories_id_fk'
  ) THEN
    ALTER TABLE test_cases
      ADD CONSTRAINT test_cases_repository_id_test_repositories_id_fk
      FOREIGN KEY (repository_id) REFERENCES test_repositories(id) ON DELETE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS test_repositories_project_id_idx ON test_repositories(project_id);
CREATE INDEX IF NOT EXISTS test_cases_repository_id_idx ON test_cases(repository_id);
