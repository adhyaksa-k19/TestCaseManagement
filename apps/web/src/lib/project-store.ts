import { type Project, type ProjectCreateInput } from "@tcm/contracts";
import { apiRequest } from "./api-client";

export type { Project, ProjectCreateInput };

export const projectStorageKey = "tcm.selectedProjectId";

export const defaultProjects: Project[] = [];

export const defaultProjectId = "";

export function listProjects() {
  return apiRequest<Project[]>("/projects");
}

export function createProject(project: ProjectCreateInput) {
  return apiRequest<Project>("/projects", {
    method: "POST",
    body: JSON.stringify(project)
  });
}

export function updateProject(project: Project) {
  return apiRequest<Project>(`/projects/${project.id}`, {
    method: "PUT",
    body: JSON.stringify(project)
  });
}

export function deleteProject(projectId: string) {
  return apiRequest<Project[]>(`/projects/${projectId}`, {
    method: "DELETE"
  });
}

export function findProject(projectId: string, projects = defaultProjects) {
  return projects.find((project) => project.id === projectId) ?? projects[0] ?? null;
}

export function createProjectCode(name: string) {
  return (
    name
      .trim()
      .replace(/[^a-zA-Z0-9\s]/g, "")
      .split(/\s+/)
      .map((part) => part[0])
      .join("")
      .slice(0, 6)
      .toUpperCase() || "PRJ"
  );
}
