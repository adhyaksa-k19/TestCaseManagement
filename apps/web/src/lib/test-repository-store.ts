import { type TestRepository, type TestRepositoryCreateInput } from "@tcm/contracts";
import { apiRequest } from "./api-client";

export async function listTestRepositories(projectId: string): Promise<TestRepository[]> {
  return apiRequest<TestRepository[]>(`/projects/${projectId}/test-repositories`);
}

export async function createTestRepository(
  projectId: string,
  input: TestRepositoryCreateInput
): Promise<TestRepository> {
  return apiRequest<TestRepository>(`/projects/${projectId}/test-repositories`, {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export async function updateTestRepository(
  projectId: string,
  repositoryId: string,
  input: TestRepositoryCreateInput
): Promise<TestRepository> {
  return apiRequest<TestRepository>(`/projects/${projectId}/test-repositories/${repositoryId}`, {
    method: "PATCH",
    body: JSON.stringify(input)
  });
}

export async function deleteTestRepository(
  projectId: string,
  repositoryId: string
): Promise<TestRepository[]> {
  return apiRequest<TestRepository[]>(`/projects/${projectId}/test-repositories/${repositoryId}`, {
    method: "DELETE"
  });
}
