import {
  type RepositoryStructureReorderInput,
  type TestCase,
  type TestScenario,
  type TestScenarioCreateInput,
  type TestScenarioParentUpdateInput,
  type TestScenarioUpdateInput,
  type TestSuite,
  type TestSuiteCreateInput,
  type TestSuiteParentUpdateInput,
  type TestSuiteUpdateInput
} from "@tcm/contracts";
import { apiRequest } from "./api-client";

export async function listTestSuites(repositoryId: string): Promise<TestSuite[]> {
  return apiRequest<TestSuite[]>(`/test-repositories/${repositoryId}/test-suites`);
}

export async function createTestSuite(repositoryId: string, input: TestSuiteCreateInput): Promise<TestSuite> {
  return apiRequest<TestSuite>(`/test-repositories/${repositoryId}/test-suites`, {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export async function updateTestSuiteParent(
  repositoryId: string,
  suiteId: string,
  input: TestSuiteParentUpdateInput
): Promise<TestSuite> {
  return apiRequest<TestSuite>(`/test-repositories/${repositoryId}/test-suites/${suiteId}/parent`, {
    method: "PATCH",
    body: JSON.stringify(input)
  });
}

export async function updateTestSuite(
  repositoryId: string,
  suiteId: string,
  input: TestSuiteUpdateInput
): Promise<TestSuite> {
  return apiRequest<TestSuite>(`/test-repositories/${repositoryId}/test-suites/${suiteId}`, {
    method: "PATCH",
    body: JSON.stringify(input)
  });
}

export async function deleteTestSuite(repositoryId: string, suiteId: string): Promise<TestSuite[]> {
  return apiRequest<TestSuite[]>(`/test-repositories/${repositoryId}/test-suites/${suiteId}`, {
    method: "DELETE"
  });
}

export async function listTestScenarios(repositoryId: string): Promise<TestScenario[]> {
  return apiRequest<TestScenario[]>(`/test-repositories/${repositoryId}/test-scenarios`);
}

export async function createTestScenario(
  repositoryId: string,
  input: TestScenarioCreateInput
): Promise<TestScenario> {
  return apiRequest<TestScenario>(`/test-repositories/${repositoryId}/test-scenarios`, {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export async function updateTestScenarioParent(
  repositoryId: string,
  scenarioId: string,
  input: TestScenarioParentUpdateInput
): Promise<TestScenario> {
  return apiRequest<TestScenario>(`/test-repositories/${repositoryId}/test-scenarios/${scenarioId}/parent`, {
    method: "PATCH",
    body: JSON.stringify(input)
  });
}

export async function updateTestScenario(
  repositoryId: string,
  scenarioId: string,
  input: TestScenarioUpdateInput
): Promise<TestScenario> {
  return apiRequest<TestScenario>(`/test-repositories/${repositoryId}/test-scenarios/${scenarioId}`, {
    method: "PATCH",
    body: JSON.stringify(input)
  });
}

export async function deleteTestScenario(repositoryId: string, scenarioId: string): Promise<TestScenario[]> {
  return apiRequest<TestScenario[]>(`/test-repositories/${repositoryId}/test-scenarios/${scenarioId}`, {
    method: "DELETE"
  });
}

export async function reorderRepositoryStructure(
  repositoryId: string,
  input: RepositoryStructureReorderInput
): Promise<{ suites: TestSuite[]; scenarios: TestScenario[]; testCases: TestCase[] }> {
  return apiRequest<{ suites: TestSuite[]; scenarios: TestScenario[]; testCases: TestCase[] }>(
    `/test-repositories/${repositoryId}/structure/reorder`,
    {
      method: "PATCH",
      body: JSON.stringify(input)
    }
  );
}
