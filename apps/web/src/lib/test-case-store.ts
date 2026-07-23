import {
  type TestCase,
  type TestCaseCreateInput,
  type TestCaseParentUpdateInput,
  type TestCaseUpdateInput
} from "@tcm/contracts";
import { apiRequest } from "./api-client";

export async function listTestCases(projectId: string, repositoryId?: string): Promise<TestCase[]> {
  const query = repositoryId ? `?repositoryId=${encodeURIComponent(repositoryId)}` : "";
  return apiRequest<TestCase[]>(`/projects/${projectId}/test-cases${query}`);
}

export async function createTestCase(
  projectId: string,
  repositoryId: string,
  input: TestCaseCreateInput
): Promise<TestCase> {
  return apiRequest<TestCase>(
    `/projects/${projectId}/test-cases?repositoryId=${encodeURIComponent(repositoryId)}`,
    {
      method: "POST",
      body: JSON.stringify(input)
    }
  );
}

export async function updateTestCaseParent(
  projectId: string,
  repositoryId: string,
  testCaseId: string,
  input: TestCaseParentUpdateInput
): Promise<TestCase> {
  return apiRequest<TestCase>(
    `/projects/${projectId}/test-cases/${testCaseId}/parent?repositoryId=${encodeURIComponent(repositoryId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input)
    }
  );
}

export async function updateTestCase(
  projectId: string,
  repositoryId: string,
  testCaseId: string,
  input: TestCaseUpdateInput
): Promise<TestCase> {
  return apiRequest<TestCase>(
    `/projects/${projectId}/test-cases/${testCaseId}?repositoryId=${encodeURIComponent(repositoryId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input)
    }
  );
}

export async function deleteTestCase(
  projectId: string,
  repositoryId: string,
  testCaseId: string
): Promise<TestCase[]> {
  return apiRequest<TestCase[]>(
    `/projects/${projectId}/test-cases/${testCaseId}?repositoryId=${encodeURIComponent(repositoryId)}`,
    {
      method: "DELETE"
    }
  );
}
