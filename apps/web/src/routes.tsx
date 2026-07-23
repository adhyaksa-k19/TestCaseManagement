import { QueryClient, useQuery } from "@tanstack/react-query";
import { Link, Outlet, createRootRouteWithContext, createRoute } from "@tanstack/react-router";
import {
  Activity,
  Building2,
  ChevronDown,
  ClipboardCheck,
  FolderCog,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Sun,
  UserCircle
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { ProjectContext } from "./lib/project-context";
import { defaultProjectId, findProject, listProjects, projectStorageKey, type Project } from "./lib/project-store";
import { cn } from "./lib/utils";
import { DashboardPage } from "./screens/dashboard-page";
import { ManageProjectsPage } from "./screens/manage-projects-page";
import { ManageTestRepositoriesPage } from "./screens/manage-test-repositories-page";
import { TestCasesPage } from "./screens/test-cases-page";

type RouterContext = {
  queryClient: QueryClient;
};

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: RootLayout
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: DashboardPage
});

const testCasesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/test-cases",
  validateSearch: (search: Record<string, unknown>): { repositoryId?: string } => ({
    repositoryId: typeof search.repositoryId === "string" ? search.repositoryId : undefined
  }),
  component: TestCasesPage
});

const projectsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/projects",
  component: ManageProjectsPage
});

const testRepositoriesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/test-repositories",
  component: ManageTestRepositoriesPage
});

export const routeTree = rootRoute.addChildren([
  indexRoute,
  testCasesRoute,
  projectsRoute,
  testRepositoriesRoute
]);

const sidebarStorageKey = "tcm.sidebarCollapsed";
const themeStorageKey = "tcm.theme";
type ThemeMode = "light" | "dark";

function RootLayout() {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(sidebarStorageKey) === "true";
  });
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    if (typeof window === "undefined") return "light";
    return window.localStorage.getItem(themeStorageKey) === "dark" ? "dark" : "light";
  });
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState(() => {
    if (typeof window === "undefined") return defaultProjectId;
    return window.localStorage.getItem(projectStorageKey) ?? defaultProjectId;
  });
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const selectedProject = findProject(selectedProjectId, projects);
  const projectsQuery = useQuery({
    queryKey: ["projects"],
    queryFn: listProjects
  });

  useEffect(() => {
    window.localStorage.setItem(sidebarStorageKey, String(isSidebarCollapsed));
  }, [isSidebarCollapsed]);

  useEffect(() => {
    document.documentElement.dataset.theme = themeMode;
    window.localStorage.setItem(themeStorageKey, themeMode);
  }, [themeMode]);

  useEffect(() => {
    window.localStorage.setItem(projectStorageKey, selectedProjectId);
  }, [selectedProjectId]);

  useEffect(() => {
    if (projectsQuery.data) {
      setProjects(projectsQuery.data);
    }
  }, [projectsQuery.data]);

  useEffect(() => {
    if (projects.length === 0) return;
    if (!projects.some((project) => project.id === selectedProjectId)) {
      setSelectedProjectId(projects[0]?.id ?? defaultProjectId);
    }
  }, [projects, selectedProjectId]);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (!profileMenuRef.current?.contains(event.target as Node)) {
        setIsProfileMenuOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  return (
    <ProjectContext.Provider
      value={{ projects, selectedProject, selectedProjectId, setProjects, setSelectedProjectId }}
    >
      <div className="min-h-screen bg-background text-foreground">
      <aside
        className={cn(
          "group fixed inset-y-0 left-0 hidden border-r bg-sidebar px-3 py-5 transition-[width] duration-200 lg:block",
          isSidebarCollapsed ? "w-20" : "w-64"
        )}
      >
        <button
          aria-label={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="absolute -right-3 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md border border-border bg-card text-muted-foreground opacity-0 shadow-sm transition hover:text-foreground group-hover:opacity-100"
          title={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          type="button"
          onClick={() => setIsSidebarCollapsed((current) => !current)}
        >
          {isSidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
        </button>

        <div className={cn("flex items-center gap-3 px-1", isSidebarCollapsed && "justify-center")}>
          <div className="grid size-10 place-items-center rounded-md bg-primary text-primary-foreground">
            <ClipboardCheck size={20} />
          </div>
          <div className={cn("min-w-0 transition-opacity", isSidebarCollapsed && "hidden")}>
            <p className="text-sm font-semibold">Testcase</p>
            <p className="text-xs text-muted-foreground">Management</p>
          </div>
        </div>
        <ProjectSelector
          collapsed={isSidebarCollapsed}
          projects={projects}
          selectedProjectId={selectedProjectId}
          onProjectChange={setSelectedProjectId}
        />
        <nav className="mt-4 space-y-1">
          <SidebarLink collapsed={isSidebarCollapsed} icon={<LayoutDashboard size={18} />} label="Dashboard" to="/" />
          <SidebarLink
            collapsed={isSidebarCollapsed}
            icon={<FolderKanban size={18} />}
            label="Manage Project"
            to="/projects"
          />
          <SidebarLink
            collapsed={isSidebarCollapsed}
            icon={<Activity size={18} />}
            label="Test Repository"
            to="/test-cases"
          />
          <SidebarLink
            collapsed={isSidebarCollapsed}
            icon={<FolderCog size={18} />}
            label="Manage repositories"
            to="/test-repositories"
          />
        </nav>
      </aside>
      <main className={cn("transition-[padding] duration-200", isSidebarCollapsed ? "lg:pl-20" : "lg:pl-64")}>
        <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur">
          <div className="flex h-16 items-center justify-end gap-3 px-4 sm:px-6 lg:px-8">
            <button
              aria-label={themeMode === "dark" ? "Switch to light mode" : "Switch to night mode"}
              className="grid size-10 place-items-center rounded-md border border-border bg-card text-muted-foreground transition hover:bg-muted hover:text-foreground"
              title={themeMode === "dark" ? "Light mode" : "Night mode"}
              type="button"
              onClick={() => setThemeMode((current) => (current === "dark" ? "light" : "dark"))}
            >
              {themeMode === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            <div className="relative" ref={profileMenuRef}>
              <button
                aria-expanded={isProfileMenuOpen}
                aria-haspopup="menu"
                className="flex h-10 items-center gap-2 rounded-md border border-border bg-card px-2.5 text-sm transition hover:bg-muted"
                type="button"
                onClick={() => setIsProfileMenuOpen((current) => !current)}
              >
                <UserCircle className="text-muted-foreground" size={22} />
                <span className="hidden font-medium sm:inline">QA User</span>
                <ChevronDown className="text-muted-foreground" size={16} />
              </button>

              {isProfileMenuOpen ? (
                <div
                  className="absolute right-0 mt-2 w-48 overflow-hidden rounded-md border border-border bg-card py-1 shadow-lg"
                  role="menu"
                >
                  <button className="profile-menu-item" role="menuitem" type="button">
                    <Settings size={16} />
                    Setting user
                  </button>
                  <button className="profile-menu-item text-danger" role="menuitem" type="button">
                    <LogOut size={16} />
                    Log out
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>
        <div className="px-4 py-5 sm:px-6 lg:px-8">
          <Outlet />
        </div>
      </main>
    </div>
    </ProjectContext.Provider>
  );
}

function ProjectSelector({
  collapsed,
  onProjectChange,
  projects,
  selectedProjectId
}: {
  collapsed: boolean;
  onProjectChange: (projectId: string) => void;
  projects: Project[];
  selectedProjectId: string;
}) {
  const selectedProject = findProject(selectedProjectId, projects);

  if (collapsed) {
    return (
      <div className="mt-8 flex justify-center">
        <div
          className="grid size-10 place-items-center rounded-md border border-border bg-card text-muted-foreground"
          title={selectedProject ? `${selectedProject.name} - ${selectedProject.product}` : "No project selected"}
        >
          <Building2 size={18} />
        </div>
      </div>
    );
  }

  return (
    <div className="mt-8 rounded-md border border-border bg-card p-3">
      <div className="flex items-center gap-2 text-xs font-medium uppercase text-muted-foreground">
        <Building2 size={14} />
        Project
      </div>
      <select
        aria-label="Select project"
        className="mt-2 h-10 w-full rounded-md border border-border bg-background px-3 text-sm outline-none focus:border-primary"
        value={selectedProjectId}
        onChange={(event) => onProjectChange(event.target.value)}
      >
        {projects.map((project) => (
          <option key={project.id} value={project.id}>
            {project.name}
          </option>
        ))}
      </select>
      <p className="mt-2 truncate text-xs text-muted-foreground">
        {selectedProject?.product ?? "No project available"}
      </p>
    </div>
  );
}

function SidebarLink({
  collapsed,
  icon,
  label,
  to
}: {
  collapsed: boolean;
  icon: ReactNode;
  label: string;
  to: "/" | "/test-cases" | "/projects" | "/test-repositories";
}) {
  return (
    <Link
      className={cn("nav-link", collapsed && "justify-center px-0")}
      activeProps={{ className: cn("nav-link active", collapsed && "justify-center px-0") }}
      title={collapsed ? label : undefined}
      to={to}
    >
      {icon}
      <span className={cn("truncate", collapsed && "sr-only")}>{label}</span>
    </Link>
  );
}
