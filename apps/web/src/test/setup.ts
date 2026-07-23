import "@testing-library/jest-dom/vitest";
import {
  sampleProjects,
  sampleTestCases,
  sampleTestRepositories,
  type TestScenario,
  type TestSuite
} from "@tcm/contracts";
import { vi } from "vitest";

const sampleTestSuites: TestSuite[] = [
  {
    id: "core-platform-main-auth",
    repositoryId: "core-platform-main",
    code: "AUTH",
    name: "Authentication",
    sortOrder: 0,
    updatedAt: "2026-07-18T00:00:00.000Z"
  },
  {
    id: "core-platform-main-project",
    repositoryId: "core-platform-main",
    code: "PROJ",
    name: "Project",
    sortOrder: 1,
    updatedAt: "2026-07-18T00:00:00.000Z"
  }
];

const sampleTestScenarios: TestScenario[] = [];

globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
  const url = String(input);

  if (url.endsWith("/projects")) {
    return Response.json(sampleProjects);
  }

  if (url.includes("/test-suites")) {
    return Response.json(sampleTestSuites.filter((suite) => url.includes(suite.repositoryId)));
  }

  if (url.includes("/test-scenarios")) {
    return Response.json(sampleTestScenarios.filter((scenario) => url.includes(scenario.repositoryId)));
  }

  if (url.includes("/test-repositories")) {
    return Response.json(sampleTestRepositories.filter((repository) => url.includes(repository.projectId)));
  }

  if (url.includes("/test-cases")) {
    return Response.json(sampleTestCases);
  }

  return Response.json({}, { status: 404 });
});
