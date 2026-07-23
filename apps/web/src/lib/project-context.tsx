import { createContext, useContext } from "react";
import { type Project } from "./project-store";

type ProjectContextValue = {
  projects: Project[];
  selectedProject: Project | null;
  selectedProjectId: string;
  setProjects: (projects: Project[]) => void;
  setSelectedProjectId: (projectId: string) => void;
};

export const ProjectContext = createContext<ProjectContextValue | null>(null);

export function useProject() {
  const context = useContext(ProjectContext);

  if (!context) {
    throw new Error("useProject must be used inside ProjectContext.Provider");
  }

  return context;
}
