import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { sampleProjects } from "@tcm/contracts";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProjectContext } from "@/lib/project-context";
import { findProject } from "@/lib/project-store";
import { DashboardPage } from "./dashboard-page";

describe("DashboardPage", () => {
  it("renders test related dashlets without the test case form", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ProjectContext.Provider
          value={{
            projects: sampleProjects,
            selectedProject: findProject(sampleProjects[0].id, sampleProjects),
            selectedProjectId: sampleProjects[0].id,
            setProjects: () => undefined,
            setSelectedProjectId: () => undefined
          }}
        >
          <DashboardPage />
        </ProjectContext.Provider>
      </QueryClientProvider>
    );

    expect(await screen.findByText("Test dashboard")).toBeInTheDocument();
    expect(await screen.findByText("Status breakdown")).toBeInTheDocument();
    expect(await screen.findByText("Priority mix")).toBeInTheDocument();
    expect(screen.queryByText("Create test case")).not.toBeInTheDocument();
  });
});
