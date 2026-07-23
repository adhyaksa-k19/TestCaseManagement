import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { sampleProjects } from "@tcm/contracts";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProjectContext } from "@/lib/project-context";
import { findProject } from "@/lib/project-store";
import { TestCasesPage } from "./test-cases-page";

describe("TestCasesPage", () => {
  it("renders the test case workspace", async () => {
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
          <TestCasesPage />
        </ProjectContext.Provider>
      </QueryClientProvider>
    );

    expect(await screen.findByText("Test Repository")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Add" })).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Manage repositories" })).toBeInTheDocument();
    expect((await screen.findAllByText("AUTH - Authentication")).length).toBeGreaterThan(0);
    expect((await screen.findAllByText(/AUTH-001 - Login succeeds with valid credentials/)).length).toBeGreaterThan(0);
  });
});
