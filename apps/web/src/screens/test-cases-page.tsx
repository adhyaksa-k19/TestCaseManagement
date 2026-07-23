import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  type TestCase,
  type TestCaseCreateInput,
  type TestCaseUpdateInput,
  type TestScenario,
  type TestScenarioCreateInput,
  type TestScenarioUpdateInput,
  type TestSuite,
  type TestSuiteCreateInput,
  type TestSuiteUpdateInput
} from "@tcm/contracts";
import {
  ChevronRight,
  Download,
  Filter,
  FileText,
  FolderCog,
  GripVertical,
  Layers3,
  ListTree,
  Loader2,
  Pencil,
  Plus,
  Search,
  Table2,
  Trash2,
  Upload,
  X
} from "lucide-react";
import { type ChangeEvent, type FormEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx-js-style";
import { TestCaseForm } from "@/components/test-case-form";
import { ParentTreeSelect, type ParentTreeOption } from "@/components/parent-tree-select";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { useProject } from "@/lib/project-context";
import { createTestCase, deleteTestCase, listTestCases, updateTestCase } from "@/lib/test-case-store";
import {
  createTestScenario,
  createTestSuite,
  deleteTestScenario,
  deleteTestSuite,
  listTestScenarios,
  listTestSuites,
  reorderRepositoryStructure,
  updateTestScenario,
  updateTestSuite,
} from "@/lib/repository-structure-store";
import { listTestRepositories } from "@/lib/test-repository-store";
import { cn } from "@/lib/utils";

type AddTab = "suite" | "scenario" | "case";
type GridViewMode = "tree" | "table";
type StructureKind = "suite" | "scenario" | "case";
type DropPosition = "before" | "inside" | "after";
type DropTarget = { type: "main" } | { type: "item"; payload: DragPayload; position: DropPosition };
type DragPayload = { kind: StructureKind; id: string };
type EditingItem =
  | { kind: "suite"; item: TestSuite }
  | { kind: "scenario"; item: TestScenario }
  | { kind: "case"; item: TestCase };
type PendingDeleteItem = { payload: DragPayload; label: string };
type StructureEntry =
  | { kind: "suite"; id: string; item: TestSuite }
  | { kind: "scenario"; id: string; item: TestScenario }
  | { kind: "case"; id: string; item: TestCase };
type StructureCounts = {
  suites: number;
  scenarios: number;
  cases: number;
};
type QuickAddTarget = {
  parentKey: string;
  index: number;
};
type GridFilters = {
  status: "" | TestCase["status"];
  suiteId: string;
  scenarioId: string;
};
type ImportPreviewStatus = "new" | "update" | "unchanged";
type ImportPreviewItem = {
  key: string;
  type: "Suite" | "Scenario" | "Test case" | "Step";
  status: ImportPreviewStatus;
  code: string;
  name: string;
  parent: string;
  detail: string;
};
type ParsedImportSuite = {
  id: string;
  code: string;
  name: string;
};
type ParsedImportScenario = {
  id: string;
  code: string;
  name: string;
  suiteId: string;
  suiteCode: string;
};
type ParsedImportCase = {
  id: string;
  title: string;
  suiteId: string;
  suiteCode: string;
  scenarioId: string;
  scenarioCode: string;
  module: string;
  priority: TestCase["priority"];
  status: TestCase["status"];
  owner: string;
  tags: string[];
  preconditions: string;
  steps: Array<{ id: string; action: string; dataUsed: string; expectedResult: string }>;
};
type ParsedImportWorkbook = {
  suites: ParsedImportSuite[];
  scenarios: ParsedImportScenario[];
  testCases: ParsedImportCase[];
};
type ImportProgress = { value: number; label: string };
type ImportMutationInput = {
  projectId: string;
  repositoryId: string;
  workbook: ParsedImportWorkbook;
  suites: TestSuite[];
  scenarios: TestScenario[];
  testCases: TestCase[];
};
type ReorderPayloadItem = {
  kind: StructureKind;
  id: string;
  parentSuiteId?: string;
  parentType?: "suite" | "scenario";
  parentId?: string;
  sortOrder: number;
};
type ParentOverride = {
  parentSuiteId?: string;
  parentType?: "suite" | "scenario";
  parentId?: string;
};

const emptySuiteForm: TestSuiteCreateInput = {
  code: "",
  name: "",
  parentSuiteId: undefined
};

const emptyScenarioForm: TestScenarioCreateInput = {
  code: "",
  name: "",
  parentType: undefined,
  parentId: undefined
};

function getRepositoryIdFromLocation() {
  if (typeof window === "undefined") return "";
  return new URLSearchParams(window.location.search).get("repositoryId") ?? "";
}

export function TestCasesPage() {
  const queryClient = useQueryClient();
  const { selectedProject, selectedProjectId } = useProject();
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedRepositoryId, setSelectedRepositoryId] = useState(() => getRepositoryIdFromLocation());
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<AddTab>("suite");
  const [suiteForm, setSuiteForm] = useState<TestSuiteCreateInput>(emptySuiteForm);
  const [scenarioForm, setScenarioForm] = useState<TestScenarioCreateInput>(emptyScenarioForm);
  const [initialCaseParentSelection, setInitialCaseParentSelection] = useState("");
  const [editingItem, setEditingItem] = useState<EditingItem | null>(null);
  const [pendingDeleteItem, setPendingDeleteItem] = useState<PendingDeleteItem | null>(null);
  const [quickAddTarget, setQuickAddTarget] = useState<QuickAddTarget | null>(null);
  const [parentOverrides, setParentOverrides] = useState<Record<string, ParentOverride>>({});
  const [sortOverrides, setSortOverrides] = useState<Record<string, number>>({});
  const [searchText, setSearchText] = useState("");
  const [gridViewMode, setGridViewMode] = useState<GridViewMode>("tree");
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [gridFilters, setGridFilters] = useState<GridFilters>({ status: "", suiteId: "", scenarioId: "" });
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importPreviewItems, setImportPreviewItems] = useState<ImportPreviewItem[]>([]);
  const [parsedImportWorkbook, setParsedImportWorkbook] = useState<ParsedImportWorkbook | null>(null);
  const [importError, setImportError] = useState("");
  const [importProgress, setImportProgress] = useState<ImportProgress | null>(null);

  const repositoriesQuery = useQuery({
    queryKey: ["test-repositories", selectedProjectId],
    queryFn: () => listTestRepositories(selectedProjectId),
    enabled: Boolean(selectedProjectId)
  });
  const repositories = repositoriesQuery.data ?? [];

  useEffect(() => {
    if (repositories.length === 0) {
      selectRepository("");
      return;
    }

    if (!repositories.some((repository) => repository.id === selectedRepositoryId)) {
      selectRepository(repositories[0].id);
    }
  }, [repositories, selectedRepositoryId]);

  const selectedRepository = useMemo(
    () => repositories.find((repository) => repository.id === selectedRepositoryId) ?? null,
    [repositories, selectedRepositoryId]
  );

  const suitesQuery = useQuery({
    queryKey: ["test-suites", selectedRepositoryId],
    queryFn: () => listTestSuites(selectedRepositoryId),
    enabled: Boolean(selectedRepositoryId)
  });
  const scenariosQuery = useQuery({
    queryKey: ["test-scenarios", selectedRepositoryId],
    queryFn: () => listTestScenarios(selectedRepositoryId),
    enabled: Boolean(selectedRepositoryId)
  });
  const testCasesQuery = useQuery({
    queryKey: ["test-cases", selectedProjectId, selectedRepositoryId],
    queryFn: () => listTestCases(selectedProjectId, selectedRepositoryId),
    enabled: Boolean(selectedProjectId && selectedRepositoryId)
  });

  const suites = suitesQuery.data ?? [];
  const scenarios = scenariosQuery.data ?? [];
  const testCases = testCasesQuery.data ?? [];
  const effectiveSuites = useMemo(
    () =>
      suites.map((suite) => ({
        ...suite,
        parentSuiteId: parentOverrides[`suite:${suite.id}`]?.parentSuiteId ?? suite.parentSuiteId,
        sortOrder: sortOverrides[`suite:${suite.id}`] ?? suite.sortOrder
      })),
    [parentOverrides, sortOverrides, suites]
  );
  const effectiveScenarios = useMemo(
    () =>
      scenarios.map((scenario) => {
        const override = parentOverrides[`scenario:${scenario.id}`];
        return override
          ? {
              ...scenario,
              parentType: override.parentType,
              parentId: override.parentId,
              sortOrder: sortOverrides[`scenario:${scenario.id}`] ?? scenario.sortOrder
            }
          : { ...scenario, sortOrder: sortOverrides[`scenario:${scenario.id}`] ?? scenario.sortOrder };
      }),
    [parentOverrides, scenarios, sortOverrides]
  );
  const effectiveTestCases = useMemo(
    () =>
      testCases.map((testCase) => {
        const override = parentOverrides[`case:${testCase.id}`];
        return override
          ? {
              ...testCase,
              parentType: override.parentType,
              parentId: override.parentId,
              sortOrder: sortOverrides[`case:${testCase.id}`] ?? testCase.sortOrder
            }
          : { ...testCase, sortOrder: sortOverrides[`case:${testCase.id}`] ?? testCase.sortOrder };
      }),
    [parentOverrides, sortOverrides, testCases]
  );
  const suiteOptions = useMemo(() => buildSuiteOptions(effectiveSuites), [effectiveSuites]);
  const scenarioParentOptions = useMemo(
    () => buildParentTreeOptions(effectiveSuites, effectiveScenarios),
    [effectiveScenarios, effectiveSuites]
  );
  const testCaseParentOptions = scenarioParentOptions;
  const displayCaseIds = useMemo(
    () => buildDisplayCaseIds(effectiveSuites, effectiveScenarios, effectiveTestCases),
    [effectiveScenarios, effectiveSuites, effectiveTestCases]
  );
  const scenarioOptions = useMemo(() => buildScenarioFilterOptions(effectiveScenarios), [effectiveScenarios]);
  const filteredTestCases = useMemo(
    () => filterTestCases(effectiveTestCases, effectiveSuites, effectiveScenarios, gridFilters),
    [effectiveScenarios, effectiveSuites, effectiveTestCases, gridFilters]
  );
  const activeFilterCount = [gridFilters.status, gridFilters.suiteId, gridFilters.scenarioId].filter(Boolean).length;

  useEffect(() => {
    setParentOverrides({});
    setSortOverrides({});
    setSearchText("");
    setGridFilters({ status: "", suiteId: "", scenarioId: "" });
    setIsFilterOpen(false);
  }, [selectedRepositoryId]);

  function invalidateStructureQueries() {
    queryClient.invalidateQueries({ queryKey: ["test-suites", selectedRepositoryId] });
    queryClient.invalidateQueries({ queryKey: ["test-scenarios", selectedRepositoryId] });
    queryClient.invalidateQueries({ queryKey: ["test-cases", selectedProjectId, selectedRepositoryId] });
  }

  function selectRepository(repositoryId: string) {
    setSelectedRepositoryId(repositoryId);

    if (typeof window === "undefined") return;

    const url = new URL(window.location.href);
    if (repositoryId) {
      url.searchParams.set("repositoryId", repositoryId);
    } else {
      url.searchParams.delete("repositoryId");
    }
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }

  async function refreshStructureQueries(projectId = selectedProjectId, repositoryId = selectedRepositoryId) {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["test-suites", repositoryId] }),
      queryClient.invalidateQueries({ queryKey: ["test-scenarios", repositoryId] }),
      queryClient.invalidateQueries({ queryKey: ["test-cases", projectId, repositoryId] })
    ]);
    await Promise.all([
      queryClient.refetchQueries({ queryKey: ["test-suites", repositoryId], type: "active" }),
      queryClient.refetchQueries({ queryKey: ["test-scenarios", repositoryId], type: "active" }),
      queryClient.refetchQueries({ queryKey: ["test-cases", projectId, repositoryId], type: "active" })
    ]);
  }

  function clearImportTemporaryState() {
    setImportFile(null);
    setImportPreviewItems([]);
    setParsedImportWorkbook(null);
    setImportError("");
    setImportProgress(null);
  }

  const createSuiteMutation = useMutation({
    mutationFn: (input: TestSuiteCreateInput) => createTestSuite(selectedRepositoryId, input),
    onSuccess: () => {
      setSuiteForm(emptySuiteForm);
      queryClient.invalidateQueries({ queryKey: ["test-suites", selectedRepositoryId] });
    }
  });
  const createScenarioMutation = useMutation({
    mutationFn: (input: TestScenarioCreateInput) => createTestScenario(selectedRepositoryId, input),
    onSuccess: () => {
      setScenarioForm(emptyScenarioForm);
      queryClient.invalidateQueries({ queryKey: ["test-scenarios", selectedRepositoryId] });
    }
  });
  const createTestCaseMutation = useMutation({
    mutationFn: (input: TestCaseCreateInput) => createTestCase(selectedProjectId, selectedRepositoryId, input),
    onSuccess: () => {
      setIsAddModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ["test-cases", selectedProjectId, selectedRepositoryId] });
    }
  });
  const duplicateTestCaseMutation = useMutation({
    mutationFn: (input: TestCaseCreateInput) => createTestCase(selectedProjectId, selectedRepositoryId, input),
    onSuccess: () => {
      setEditingItem(null);
      setIsAddModalOpen(false);
      invalidateStructureQueries();
    }
  });
  const updateSuiteMutation = useMutation({
    mutationFn: ({ suiteId, input }: { suiteId: string; input: TestSuiteUpdateInput }) =>
      updateTestSuite(selectedRepositoryId, suiteId, input),
    onSuccess: () => {
      setEditingItem(null);
      setIsAddModalOpen(false);
      invalidateStructureQueries();
    }
  });
  const updateScenarioMutation = useMutation({
    mutationFn: ({ scenarioId, input }: { scenarioId: string; input: TestScenarioUpdateInput }) =>
      updateTestScenario(selectedRepositoryId, scenarioId, input),
    onSuccess: () => {
      setEditingItem(null);
      setIsAddModalOpen(false);
      invalidateStructureQueries();
    }
  });
  const updateTestCaseMutation = useMutation({
    mutationFn: ({ testCaseId, input }: { testCaseId: string; input: TestCaseUpdateInput }) =>
      updateTestCase(selectedProjectId, selectedRepositoryId, testCaseId, input),
    onSuccess: () => {
      setEditingItem(null);
      setIsAddModalOpen(false);
      invalidateStructureQueries();
    }
  });
  const deleteItemMutation = useMutation({
    mutationFn: async (payload: DragPayload) => {
      if (payload.kind === "suite") {
        await deleteTestSuite(selectedRepositoryId, payload.id);
        return;
      }
      if (payload.kind === "scenario") {
        await deleteTestScenario(selectedRepositoryId, payload.id);
        return;
      }
      await deleteTestCase(selectedProjectId, selectedRepositoryId, payload.id);
    },
    onSuccess: () => {
      setPendingDeleteItem(null);
      invalidateStructureQueries();
    }
  });
  const reorderMutation = useMutation({
    mutationFn: (items: ReorderPayloadItem[]) =>
      reorderRepositoryStructure(selectedRepositoryId, { items }),
    onSuccess: (data) => {
      queryClient.setQueryData(["test-suites", selectedRepositoryId], data.suites);
      queryClient.setQueryData(["test-scenarios", selectedRepositoryId], data.scenarios);
      queryClient.setQueryData(["test-cases", selectedProjectId, selectedRepositoryId], data.testCases);
      setParentOverrides({});
      setSortOverrides({});
      invalidateStructureQueries();
    },
    onError: () => {
      setParentOverrides({});
      setSortOverrides({});
    }
  });
  const quickAddTestCaseMutation = useMutation({
    mutationFn: async ({ parentKey, title, index }: QuickAddTarget & { title: string }) => {
      const parent = parentFromKey(parentKey);
      const created = await createTestCase(selectedProjectId, selectedRepositoryId, {
        title,
        module: "",
        owner: "",
        priority: "medium",
        status: "draft",
        tags: [],
        steps: [],
        parentType: parent.type === "main" ? undefined : parent.type,
        parentId: parent.type === "main" ? undefined : parent.id
      });
      const reorder = buildInsertCaseReorderPayload(
        effectiveSuites,
        effectiveScenarios,
        [...effectiveTestCases, created],
        created,
        parentKey,
        index
      );
      return reorderRepositoryStructure(selectedRepositoryId, { items: reorder.items });
    },
    onSuccess: (data) => {
      setQuickAddTarget(null);
      queryClient.setQueryData(["test-suites", selectedRepositoryId], data.suites);
      queryClient.setQueryData(["test-scenarios", selectedRepositoryId], data.scenarios);
      queryClient.setQueryData(["test-cases", selectedProjectId, selectedRepositoryId], data.testCases);
      setParentOverrides({});
      setSortOverrides({});
      invalidateStructureQueries();
    },
    onError: () => {
      setQuickAddTarget(null);
      invalidateStructureQueries();
    }
  });
  const importRepositoryMutation = useMutation({
    mutationFn: async ({ projectId, repositoryId, workbook, suites, scenarios, testCases }: ImportMutationInput) => {
      setImportProgress({ value: 5, label: "Preparing import..." });
      return applyImportedWorkbook(
        projectId,
        repositoryId,
        workbook,
        suites,
        scenarios,
        testCases,
        setImportProgress
      );
    },
    onSuccess: async (data, variables) => {
      queryClient.setQueryData(["test-suites", variables.repositoryId], data.suites);
      queryClient.setQueryData(["test-scenarios", variables.repositoryId], data.scenarios);
      queryClient.setQueryData(["test-cases", variables.projectId, variables.repositoryId], data.testCases);
      setParentOverrides({});
      setSortOverrides({});
      setSearchText("");
      setGridFilters({ status: "", suiteId: "", scenarioId: "" });
      setIsFilterOpen(false);
      setImportProgress({ value: 98, label: "Refreshing repository grid..." });
      await refreshStructureQueries(variables.projectId, variables.repositoryId);
      setIsImportModalOpen(false);
      clearImportTemporaryState();
      setImportProgress(null);
    },
    onError: (error) => {
      setImportError(error instanceof Error ? error.message : "Import gagal diproses.");
      setImportProgress(null);
    }
  });

  function handleCreateSuite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = {
      code: suiteForm.code.trim().toUpperCase(),
      name: suiteForm.name.trim(),
      parentSuiteId: suiteForm.parentSuiteId || undefined
    };
    if (!input.code || !input.name) return;
    if (editingItem?.kind === "suite") {
      updateSuiteMutation.mutate({ suiteId: editingItem.item.id, input });
      return;
    }
    createSuiteMutation.mutate(input);
  }

  function handleCreateScenario(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = {
      code: scenarioForm.code.trim().toUpperCase(),
      name: scenarioForm.name.trim(),
      parentType: scenarioForm.parentType,
      parentId: scenarioForm.parentId
    };
    if (!input.code || !input.name) return;
    if (editingItem?.kind === "scenario") {
      updateScenarioMutation.mutate({ scenarioId: editingItem.item.id, input });
      return;
    }
    createScenarioMutation.mutate(input);
  }

  function handleMoveItem(payload: DragPayload, target: DropTarget) {
    const reorder = buildReorderPayload(effectiveSuites, effectiveScenarios, effectiveTestCases, payload, target);
    if (!reorder) return;

    setParentOverrides(reorder.parentOverrides);
    setSortOverrides(reorder.sortOverrides);
    reorderMutation.mutate(reorder.items);
  }

  function handleQuickAddCase(title: string) {
    if (!quickAddTarget) return;
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return;
    quickAddTestCaseMutation.mutate({ ...quickAddTarget, title: trimmedTitle });
  }

  function handleExportRepository() {
    if (!selectedRepository) return;
    exportRepositoryToExcel(
      selectedRepository.id,
      effectiveSuites,
      effectiveScenarios,
      effectiveTestCases,
      displayCaseIds
    );
  }

  function openImportModal() {
    setImportFile(null);
    setImportPreviewItems([]);
    setParsedImportWorkbook(null);
    setImportError("");
    setIsImportModalOpen(true);
  }

  function closeImportModal() {
    if (importRepositoryMutation.isPending) return;
    setIsImportModalOpen(false);
    clearImportTemporaryState();
  }

  function handleImportRepository(event: ChangeEvent<HTMLInputElement>) {
    setImportError("");
    setImportPreviewItems([]);
    setParsedImportWorkbook(null);
    setImportFile(event.target.files?.[0] ?? null);
    event.target.value = "";
  }

  async function processImportFile() {
    if (!importFile) return;
    try {
      const buffer = await importFile.arrayBuffer();
      const parsed = parseRepositoryImportWorkbook(buffer);
      setParsedImportWorkbook(parsed);
      setImportPreviewItems(
        buildImportPreview(parsed, effectiveSuites, effectiveScenarios, effectiveTestCases)
      );
      setImportError("");
    } catch (error) {
      setParsedImportWorkbook(null);
      setImportPreviewItems([]);
      setImportError(error instanceof Error ? error.message : "Failed to process import file.");
    }
  }

  function openAddModal(tab: AddTab = "suite") {
    setEditingItem(null);
    setSuiteForm(emptySuiteForm);
    setScenarioForm(emptyScenarioForm);
    setActiveTab(tab);
    setInitialCaseParentSelection("");
    setIsAddModalOpen(true);
  }

  function closeItemModal() {
    setEditingItem(null);
    setSuiteForm(emptySuiteForm);
    setScenarioForm(emptyScenarioForm);
    setInitialCaseParentSelection("");
    setIsAddModalOpen(false);
  }

  function handleEditItem(payload: DragPayload) {
    if (payload.kind === "suite") {
      const suite = effectiveSuites.find((item) => item.id === payload.id);
      if (!suite) return;
      setEditingItem({ kind: "suite", item: suite });
      setSuiteForm({
        code: suite.code,
        name: suite.name,
        parentSuiteId: suite.parentSuiteId
      });
      setActiveTab("suite");
      setIsAddModalOpen(true);
      return;
    }

    if (payload.kind === "scenario") {
      const scenario = effectiveScenarios.find((item) => item.id === payload.id);
      if (!scenario) return;
      setEditingItem({ kind: "scenario", item: scenario });
      setScenarioForm({
        code: scenario.code,
        name: scenario.name,
        parentType: scenario.parentType,
        parentId: scenario.parentId
      });
      setActiveTab("scenario");
      setIsAddModalOpen(true);
      return;
    }

    const testCase = effectiveTestCases.find((item) => item.id === payload.id);
    if (!testCase) return;
    setEditingItem({ kind: "case", item: testCase });
    setInitialCaseParentSelection(testCase.parentType && testCase.parentId ? `${testCase.parentType}:${testCase.parentId}` : "");
    setActiveTab("case");
    setIsAddModalOpen(true);
  }

  function handleRequestDelete(payload: DragPayload, label: string) {
    setPendingDeleteItem({ payload, label });
  }

  function handleAddChild(payload: DragPayload) {
    if (payload.kind === "suite") {
      setScenarioForm((current) => ({
        ...current,
        parentType: "suite",
        parentId: payload.id
      }));
      setInitialCaseParentSelection("");
      setActiveTab("scenario");
      setEditingItem(null);
      setIsAddModalOpen(true);
      return;
    }

    if (payload.kind === "scenario") {
      setInitialCaseParentSelection(`scenario:${payload.id}`);
      setActiveTab("case");
      setEditingItem(null);
      setIsAddModalOpen(true);
    }
  }

  return (
    <div className="grid h-[calc(100vh-6.5rem)] min-h-0 gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
      <TestStructurePanel
        displayCaseIds={displayCaseIds}
        scenarios={effectiveScenarios}
        suites={effectiveSuites}
        testCases={effectiveTestCases}
      />

      <div className="min-h-0 min-w-0">
        <section className="flex h-full min-h-0 flex-col gap-4">
          <div className="flex flex-col gap-3 border-b border-border pb-4 xl:flex-row xl:items-end xl:justify-between">
            <div className="grid min-w-0 gap-3 lg:grid-cols-[minmax(220px,300px)_minmax(260px,420px)] lg:items-end">
              <div>
                <p className="text-xs font-semibold uppercase text-primary">{selectedProject?.product ?? "MVP Web"}</p>
                <h1 className="mt-1 text-2xl font-semibold tracking-normal">Test Repository</h1>
              </div>
              <Field label="Repository">
                <Select
                  aria-label="Select test repository"
                  disabled={repositories.length === 0}
                  value={selectedRepositoryId}
                  onChange={(event) => selectRepository(event.target.value)}
                >
                  {repositories.map((repository) => (
                    <option key={repository.id} value={repository.id}>
                      {repository.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <div className="flex flex-wrap items-center gap-2 xl:justify-end">
              {selectedRepository?.purpose ? (
                <span className="rounded bg-muted px-2 py-1 text-xs font-medium text-primary">
                  {selectedRepository.purpose}
                </span>
              ) : null}
              <a
                className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 text-sm font-medium text-foreground transition hover:bg-muted"
                href="/test-repositories"
              >
                <FolderCog size={16} />
                Manage repositories
              </a>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-base font-semibold">Test Case Repository Grid</h2>
              <div className="inline-flex rounded-md border border-border bg-card p-1">
                <button
                  className={cn(
                    "inline-flex h-8 items-center gap-1 rounded px-2 text-xs font-medium text-muted-foreground transition hover:text-foreground",
                    gridViewMode === "tree" && "bg-muted text-foreground"
                  )}
                  type="button"
                  onClick={() => setGridViewMode("tree")}
                >
                  <ListTree size={14} />
                  Tree
                </button>
                <button
                  className={cn(
                    "inline-flex h-8 items-center gap-1 rounded px-2 text-xs font-medium text-muted-foreground transition hover:text-foreground",
                    gridViewMode === "table" && "bg-muted text-foreground"
                  )}
                  type="button"
                  onClick={() => setGridViewMode("table")}
                >
                  <Table2 size={14} />
                  Table
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">{filteredTestCases.length} test cases</span>
              <button
                aria-label="Export repository"
                className="grid size-10 place-items-center rounded-md border border-border bg-card text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!selectedRepository}
                title="Export repository"
                type="button"
                onClick={handleExportRepository}
              >
                <Download size={17} />
              </button>
              <button
                aria-label="Import repository"
                className="grid size-10 place-items-center rounded-md border border-border bg-card text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!selectedRepository}
                title="Import repository"
                type="button"
                onClick={openImportModal}
              >
                <Upload size={17} />
              </button>
              <button
                className={cn(
                  "relative grid size-10 place-items-center rounded-md border border-border bg-card text-muted-foreground transition hover:bg-muted hover:text-foreground",
                  isFilterOpen && "border-primary/60 text-foreground"
                )}
                type="button"
                onClick={() => setIsFilterOpen((current) => !current)}
              >
                <Filter size={17} />
                {activeFilterCount > 0 ? (
                  <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
                    {activeFilterCount}
                  </span>
                ) : null}
              </button>
              <Button disabled={!selectedRepositoryId} type="button" onClick={() => openAddModal()}>
                <Plus size={16} />
                Add
              </Button>
            </div>
          </div>
          {isFilterOpen ? (
            <div className="grid gap-3 rounded-md border border-border bg-card p-3 md:grid-cols-3">
              <Field label="Status">
                <Select
                  value={gridFilters.status}
                  onChange={(event) =>
                    setGridFilters((current) => ({ ...current, status: event.target.value as GridFilters["status"] }))
                  }
                >
                  <option value="">All status</option>
                  <option value="draft">Draft</option>
                  <option value="ready">Ready</option>
                  <option value="blocked">Blocked</option>
                  <option value="passed">Passed</option>
                  <option value="failed">Failed</option>
                </Select>
              </Field>
              <Field label="Suite">
                <Select
                  value={gridFilters.suiteId}
                  onChange={(event) => setGridFilters((current) => ({ ...current, suiteId: event.target.value }))}
                >
                  <option value="">All suites</option>
                  {suiteOptions.map((suite) => (
                    <option key={suite.id} value={suite.id}>
                      {" ".repeat(suite.depth * 2)}
                      {suite.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Scenario">
                <Select
                  value={gridFilters.scenarioId}
                  onChange={(event) => setGridFilters((current) => ({ ...current, scenarioId: event.target.value }))}
                >
                  <option value="">All scenarios</option>
                  {scenarioOptions.map((scenario) => (
                    <option key={scenario.id} value={scenario.id}>
                      {scenario.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          ) : null}
          <div className="relative max-w-lg">
            <Search className="pointer-events-none absolute left-3 top-2.5 text-muted-foreground" size={18} />
            <Input
              className="w-full pl-10"
              placeholder="Search suite, scenario, or test case"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
            />
          </div>
          <div className="min-h-0 flex-1">
            {gridViewMode === "tree" ? (
              <StructureGrid
                filterText={searchText}
                scenarios={effectiveScenarios}
                displayCaseIds={displayCaseIds}
                suites={effectiveSuites}
                testCases={filteredTestCases}
                hasActiveFilters={activeFilterCount > 0}
                onAddChild={handleAddChild}
                onEditItem={handleEditItem}
                onMoveItem={handleMoveItem}
                onQuickAddCase={(target) => setQuickAddTarget(target)}
                onRequestDelete={handleRequestDelete}
                quickAddTarget={quickAddTarget}
                quickAddSubmitting={quickAddTestCaseMutation.isPending}
                onCancelQuickAdd={() => setQuickAddTarget(null)}
                onSubmitQuickAdd={handleQuickAddCase}
              />
            ) : (
              <RepositoryTableGrid
                displayCaseIds={displayCaseIds}
                filterText={searchText}
                scenarios={effectiveScenarios}
                suites={effectiveSuites}
                testCases={filteredTestCases}
                onEditItem={handleEditItem}
                onRequestDelete={handleRequestDelete}
              />
            )}
          </div>
        </section>
      </div>

      {isAddModalOpen ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 px-4 py-6">
          <div className="flex h-[min(860px,92vh)] w-full max-w-6xl flex-col overflow-hidden rounded-md border border-border bg-card shadow-xl">
            <div className="flex shrink-0 items-center justify-between border-b border-border px-6 py-5">
              <div className="flex items-center gap-2">
                <ListTree size={18} />
                <h2 className="text-base font-semibold">{editingItem ? "Edit repository item" : "Add repository item"}</h2>
              </div>
              <button
                aria-label="Close modal"
                className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                type="button"
                onClick={closeItemModal}
              >
                <X size={18} />
              </button>
            </div>
            <div className="shrink-0 border-b border-border px-6 pt-4">
              <div className="flex flex-wrap gap-2">
                <TabButton
                  active={activeTab === "suite"}
                  disabled={Boolean(editingItem && editingItem.kind !== "suite")}
                  icon={<Layers3 size={16} />}
                  onClick={() => setActiveTab("suite")}
                >
                  Test suite
                </TabButton>
                <TabButton
                  active={activeTab === "scenario"}
                  disabled={Boolean(editingItem && editingItem.kind !== "scenario")}
                  icon={<ListTree size={16} />}
                  onClick={() => setActiveTab("scenario")}
                >
                  Test scenario
                </TabButton>
                <TabButton
                  active={activeTab === "case"}
                  disabled={Boolean(editingItem && editingItem.kind !== "case")}
                  icon={<Plus size={16} />}
                  onClick={() => setActiveTab("case")}
                >
                  Test case
                </TabButton>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-6">
              {activeTab === "suite" ? (
                <form className="grid min-h-[560px] content-start gap-5" onSubmit={handleCreateSuite}>
                  <div className="grid gap-3 sm:grid-cols-[0.8fr_1.2fr]">
                    <Field label="Code">
                      <Input
                        value={suiteForm.code}
                        onChange={(event) =>
                          setSuiteForm((current) => ({ ...current, code: event.target.value.toUpperCase() }))
                        }
                      />
                    </Field>
                    <Field label="Name">
                      <Input
                        value={suiteForm.name}
                        onChange={(event) => setSuiteForm((current) => ({ ...current, name: event.target.value }))}
                      />
                    </Field>
                  </div>
                  <Field label="Parent">
                    <ParentTreeSelect
                      options={suiteOptions}
                      value={suiteForm.parentSuiteId ?? ""}
                      onChange={(value) =>
                        setSuiteForm((current) => ({ ...current, parentSuiteId: value || undefined }))
                      }
                    />
                  </Field>
                  <Button
                    className="w-full sm:w-fit"
                    disabled={createSuiteMutation.isPending || updateSuiteMutation.isPending}
                    type="submit"
                  >
                    {editingItem?.kind === "suite" ? <Pencil size={16} /> : <Plus size={16} />}
                    {editingItem?.kind === "suite" ? "Save test suite" : "Create test suite"}
                  </Button>
                </form>
              ) : null}

              {activeTab === "scenario" ? (
                <form className="grid min-h-[560px] content-start gap-5" onSubmit={handleCreateScenario}>
                  <div className="grid gap-3 sm:grid-cols-[0.8fr_1.2fr]">
                    <Field label="Code">
                      <Input
                        value={scenarioForm.code}
                        onChange={(event) =>
                          setScenarioForm((current) => ({ ...current, code: event.target.value.toUpperCase() }))
                        }
                      />
                    </Field>
                    <Field label="Name">
                      <Input
                        value={scenarioForm.name}
                        onChange={(event) =>
                          setScenarioForm((current) => ({ ...current, name: event.target.value }))
                        }
                      />
                    </Field>
                  </div>
                  <Field label="Parent">
                    <ParentTreeSelect
                      options={scenarioParentOptions}
                      value={scenarioForm.parentType && scenarioForm.parentId ? `${scenarioForm.parentType}:${scenarioForm.parentId}` : ""}
                      onChange={(value) => {
                        const [parentType, parentId] = value.split(":");
                        setScenarioForm((current) => ({
                          ...current,
                          parentType: parentType === "suite" || parentType === "scenario" ? parentType : undefined,
                          parentId: parentId || undefined
                        }));
                      }}
                    />
                  </Field>
                  <Button
                    className="w-full sm:w-fit"
                    disabled={createScenarioMutation.isPending || updateScenarioMutation.isPending}
                    type="submit"
                  >
                    {editingItem?.kind === "scenario" ? <Pencil size={16} /> : <Plus size={16} />}
                    {editingItem?.kind === "scenario" ? "Save test scenario" : "Create test scenario"}
                  </Button>
                </form>
              ) : null}

              {activeTab === "case" ? (
                <TestCaseForm
                  initialValues={editingItem?.kind === "case" ? editingItem.item : undefined}
                  initialParentSelection={initialCaseParentSelection}
                  isDuplicating={duplicateTestCaseMutation.isPending}
                  isSubmitting={createTestCaseMutation.isPending || updateTestCaseMutation.isPending}
                  parentOptions={testCaseParentOptions}
                  duplicateLabel="Duplicate test case"
                  submitLabel={editingItem?.kind === "case" ? "Save test case" : "Create test case"}
                  onDuplicate={
                    editingItem?.kind === "case" ? (input) => duplicateTestCaseMutation.mutate(input) : undefined
                  }
                  onSubmit={(input) =>
                    editingItem?.kind === "case"
                      ? updateTestCaseMutation.mutate({ testCaseId: editingItem.item.id, input })
                      : createTestCaseMutation.mutate(input)
                  }
                />
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {isImportModalOpen ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 px-4 py-6">
          <div className="relative flex h-[min(760px,88vh)] w-full max-w-6xl flex-col overflow-hidden rounded-md border border-border bg-card shadow-xl">
            {importProgress ? (
              <div className="absolute inset-0 z-20 grid place-items-center bg-card/85 px-6 backdrop-blur-sm">
                <div className="grid w-full max-w-md gap-4 rounded-md border border-border bg-background p-6 text-center shadow-xl">
                  <div className="mx-auto grid size-12 place-items-center rounded-md bg-primary/15 text-primary">
                    <Loader2 className="animate-spin" size={24} />
                  </div>
                  <div className="grid gap-1">
                    <p className="text-base font-semibold">Importing repository items</p>
                    <p className="text-sm text-muted-foreground">{importProgress.label}</p>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${Math.max(4, Math.min(100, importProgress.value))}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">{Math.round(importProgress.value)}%</p>
                </div>
              </div>
            ) : null}
            <div className="flex shrink-0 items-center justify-between border-b border-border px-6 py-5">
              <div className="flex items-center gap-2">
                <Upload size={18} />
                <h2 className="text-base font-semibold">Import repository items</h2>
              </div>
              <button
                aria-label="Close import modal"
                className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                type="button"
                onClick={closeImportModal}
              >
                <X size={18} />
              </button>
            </div>
            <div className="grid shrink-0 gap-3 border-b border-border p-5 lg:grid-cols-[1fr_auto_auto] lg:items-end">
              <Field label="Excel file">
                <button
                  className="flex h-10 w-full items-center justify-between gap-3 rounded-md border border-border bg-background px-3 text-left text-sm text-foreground transition hover:bg-muted"
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                >
                  <span className="truncate">{importFile?.name ?? "Browse .xlsx file"}</span>
                  <Upload className="shrink-0 text-muted-foreground" size={16} />
                </button>
              </Field>
              <input
                ref={importInputRef}
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="hidden"
                type="file"
                onChange={handleImportRepository}
              />
              <Button disabled={!importFile || importRepositoryMutation.isPending} type="button" variant="secondary" onClick={processImportFile}>
                Process
              </Button>
              <Button
                disabled={!parsedImportWorkbook || importPreviewItems.length === 0 || importRepositoryMutation.isPending}
                type="button"
                onClick={() =>
                  parsedImportWorkbook &&
                  importRepositoryMutation.mutate({
                    projectId: selectedProjectId,
                    repositoryId: selectedRepositoryId,
                    workbook: parsedImportWorkbook,
                    suites: effectiveSuites,
                    scenarios: effectiveScenarios,
                    testCases: effectiveTestCases
                  })
                }
              >
                <Upload size={16} />
                {importRepositoryMutation.isPending ? "Importing..." : "Import"}
              </Button>
              {importError ? <p className="text-sm text-danger lg:col-span-3">{importError}</p> : null}
            </div>
            <div className="min-h-0 flex-1 overflow-auto p-5">
              <div className="overflow-hidden rounded-md border border-border">
                <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                  <thead className="bg-muted text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Type</th>
                      <th className="px-4 py-3 font-semibold">Code / ID</th>
                      <th className="px-4 py-3 font-semibold">Name</th>
                      <th className="px-4 py-3 font-semibold">Parent</th>
                      <th className="px-4 py-3 font-semibold">Detail</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importPreviewItems.map((item) => (
                      <tr className="border-t border-border" key={item.key}>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              "rounded px-2 py-1 text-xs font-semibold capitalize",
                              item.status === "new" && "bg-[#e9f7e9] text-[#2f6f3e]",
                              item.status === "update" && "bg-[#fff4d6] text-warning",
                              item.status === "unchanged" && "bg-muted text-muted-foreground"
                            )}
                          >
                            {item.status}
                          </span>
                        </td>
                        <td className="px-4 py-3">{item.type}</td>
                        <td className="px-4 py-3 font-medium">{item.code}</td>
                        <td className="px-4 py-3">{item.name}</td>
                        <td className="px-4 py-3 text-muted-foreground">{item.parent}</td>
                        <td className="px-4 py-3 text-muted-foreground">{item.detail}</td>
                      </tr>
                    ))}
                    {importPreviewItems.length === 0 ? (
                      <tr>
                        <td className="px-4 py-12 text-center text-muted-foreground" colSpan={6}>
                          Belum ada preview. Browse file lalu klik Process.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {pendingDeleteItem ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 px-4">
          <div className="w-full max-w-md rounded-md border border-border bg-card shadow-xl">
            <div className="flex items-center gap-2 border-b border-border px-5 py-4">
              <Trash2 className="text-danger" size={18} />
              <h2 className="text-base font-semibold">Delete item</h2>
            </div>
            <div className="grid gap-4 p-5">
              <p className="text-sm text-muted-foreground">
                Item <span className="font-medium text-foreground">{pendingDeleteItem.label}</span> akan dihapus dari
                repository ini.
              </p>
              <div className="flex justify-end gap-2">
                <Button
                  disabled={deleteItemMutation.isPending}
                  type="button"
                  variant="secondary"
                  onClick={() => setPendingDeleteItem(null)}
                >
                  Cancel
                </Button>
                <Button
                  disabled={deleteItemMutation.isPending}
                  type="button"
                  variant="danger"
                  onClick={() => deleteItemMutation.mutate(pendingDeleteItem.payload)}
                >
                  <Trash2 size={16} />
                  {deleteItemMutation.isPending ? "Deleting..." : "Delete"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function StructureGrid({
  displayCaseIds,
  filterText,
  hasActiveFilters,
  onAddChild,
  onCancelQuickAdd,
  onEditItem,
  onMoveItem,
  onQuickAddCase,
  onRequestDelete,
  onSubmitQuickAdd,
  quickAddSubmitting,
  quickAddTarget,
  scenarios,
  suites,
  testCases
}: {
  displayCaseIds: Map<string, string>;
  filterText: string;
  hasActiveFilters: boolean;
  onAddChild: (payload: DragPayload) => void;
  onCancelQuickAdd: () => void;
  onEditItem: (payload: DragPayload) => void;
  onMoveItem: (payload: DragPayload, target: DropTarget) => void;
  onQuickAddCase: (target: QuickAddTarget) => void;
  onRequestDelete: (payload: DragPayload, label: string) => void;
  onSubmitQuickAdd: (title: string) => void;
  quickAddSubmitting: boolean;
  quickAddTarget: QuickAddTarget | null;
  scenarios: TestScenario[];
  suites: TestSuite[];
  testCases: TestCase[];
}) {
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
  const normalizedFilter = filterText.trim().toLowerCase();
  const suiteChildrenByParent = new Map<string, TestSuite[]>();
  const scenarioChildrenBySuite = new Map<string, TestScenario[]>();
  const scenarioChildrenByScenario = new Map<string, TestScenario[]>();
  const casesByParent = new Map<string, TestCase[]>();

  for (const suite of suites) {
    const parentId = suite.parentSuiteId ?? "main";
    suiteChildrenByParent.set(parentId, [...(suiteChildrenByParent.get(parentId) ?? []), suite]);
  }

  for (const scenario of scenarios) {
    if (scenario.parentType === "scenario" && scenario.parentId) {
      scenarioChildrenByScenario.set(scenario.parentId, [
        ...(scenarioChildrenByScenario.get(scenario.parentId) ?? []),
        scenario
      ]);
    } else if (scenario.parentType === "suite" && scenario.parentId) {
      scenarioChildrenBySuite.set(scenario.parentId, [
        ...(scenarioChildrenBySuite.get(scenario.parentId) ?? []),
        scenario
      ]);
    } else {
      scenarioChildrenByScenario.set("main", [...(scenarioChildrenByScenario.get("main") ?? []), scenario]);
    }
  }

  for (const testCase of testCases) {
    const parentKey = getCaseParentKey(testCase);
    casesByParent.set(parentKey, [...(casesByParent.get(parentKey) ?? []), testCase]);
  }

  function matchesText(value: string) {
    return !normalizedFilter || value.toLowerCase().includes(normalizedFilter);
  }

  function isExpanded(nodeId: string) {
    return !collapsedIds.has(nodeId);
  }

  function toggleNode(nodeId: string) {
    setCollapsedIds((current) => {
      const next = new Set(current);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  }

  function scenarioHasMatch(scenario: TestScenario): boolean {
    const hasChildMatch =
      sortByCode(scenarioChildrenByScenario.get(scenario.id) ?? []).some(scenarioHasMatch) ||
      sortByTitle(casesByParent.get(`scenario:${scenario.id}`) ?? []).some((testCase) =>
        matchesText(`${testCase.id} ${testCase.title} ${testCase.module} ${testCase.owner}`)
      );
    if (hasActiveFilters && !normalizedFilter) return hasChildMatch;
    return (
      matchesText(`${scenario.code} ${scenario.name}`) ||
      hasChildMatch
    );
  }

  function suiteHasMatch(suite: TestSuite): boolean {
    const hasChildMatch =
      sortByCode(suiteChildrenByParent.get(suite.id) ?? []).some(suiteHasMatch) ||
      sortByCode(scenarioChildrenBySuite.get(suite.id) ?? []).some(scenarioHasMatch) ||
      sortByTitle(casesByParent.get(`suite:${suite.id}`) ?? []).some((testCase) =>
        matchesText(`${testCase.id} ${testCase.title} ${testCase.module} ${testCase.owner}`)
      );
    if (hasActiveFilters && !normalizedFilter) return hasChildMatch;
    return (
      matchesText(`${suite.code} ${suite.name}`) ||
      hasChildMatch
    );
  }

  function getScenarioCounts(scenarioId: string): StructureCounts {
    const childScenarios = scenarioChildrenByScenario.get(scenarioId) ?? [];
    const directCases = casesByParent.get(`scenario:${scenarioId}`)?.length ?? 0;

    return childScenarios.reduce(
      (total, scenario) => {
        const childCounts = getScenarioCounts(scenario.id);
        return {
          suites: total.suites,
          scenarios: total.scenarios + 1 + childCounts.scenarios,
          cases: total.cases + childCounts.cases
        };
      },
      { suites: 0, scenarios: 0, cases: directCases }
    );
  }

  function getSuiteCounts(suiteId: string): StructureCounts {
    const childSuites = suiteChildrenByParent.get(suiteId) ?? [];
    const childScenarios = scenarioChildrenBySuite.get(suiteId) ?? [];
    const directCases = casesByParent.get(`suite:${suiteId}`)?.length ?? 0;
    const suiteCounts = childSuites.reduce(
      (total, suite) => {
        const childCounts = getSuiteCounts(suite.id);
        return {
          suites: total.suites + 1 + childCounts.suites,
          scenarios: total.scenarios + childCounts.scenarios,
          cases: total.cases + childCounts.cases
        };
      },
      { suites: 0, scenarios: 0, cases: 0 }
    );
    const scenarioCounts = childScenarios.reduce(
      (total, scenario) => {
        const childCounts = getScenarioCounts(scenario.id);
        return {
          suites: total.suites,
          scenarios: total.scenarios + 1 + childCounts.scenarios,
          cases: total.cases + childCounts.cases
        };
      },
      { suites: 0, scenarios: 0, cases: 0 }
    );

    return {
      suites: suiteCounts.suites,
      scenarios: suiteCounts.scenarios + scenarioCounts.scenarios,
      cases: directCases + suiteCounts.cases + scenarioCounts.cases
    };
  }

  function getChildEntries(parentKey: string): StructureEntry[] {
    const suiteEntries =
      parentKey === "main" || parentKey.startsWith("suite:")
        ? (suiteChildrenByParent.get(parentKey === "main" ? "main" : parentKey.replace("suite:", "")) ?? []).map(
            (item) => ({ kind: "suite" as const, id: item.id, item })
          )
        : [];
    const scenarioEntries =
      parentKey === "main"
        ? (scenarioChildrenByScenario.get("main") ?? []).map((item) => ({ kind: "scenario" as const, id: item.id, item }))
        : parentKey.startsWith("suite:")
          ? (scenarioChildrenBySuite.get(parentKey.replace("suite:", "")) ?? []).map((item) => ({
              kind: "scenario" as const,
              id: item.id,
              item
            }))
          : (scenarioChildrenByScenario.get(parentKey.replace("scenario:", "")) ?? []).map((item) => ({
              kind: "scenario" as const,
              id: item.id,
              item
            }));
    const caseEntries = (casesByParent.get(parentKey) ?? []).map((item) => ({
      kind: "case" as const,
      id: item.id,
      item
    }));

    return sortEntries([...suiteEntries, ...scenarioEntries, ...caseEntries]);
  }

  function entryHasMatch(entry: StructureEntry) {
    if (entry.kind === "suite") return suiteHasMatch(entry.item);
    if (entry.kind === "scenario") return scenarioHasMatch(entry.item);
    return matchesText(`${entry.item.id} ${entry.item.title} ${entry.item.module} ${entry.item.owner}`);
  }

  function renderEntry(entry: StructureEntry, depth: number): ReactNode[] {
    if (entry.kind === "suite") return renderSuite(entry.item, depth);
    if (entry.kind === "scenario") return renderScenario(entry.item, depth);
    const testCase = entry.item;
    if (!entryHasMatch(entry)) return [];
    return [
      <StructureCard
        depth={depth}
        icon={<FileText size={16} />}
        key={testCase.id}
        label={`${displayCaseIds.get(testCase.id) ?? testCase.id} - ${testCase.title}`}
        payload={{ kind: "case", id: testCase.id }}
        sublabel={`${testCase.module} - ${testCase.status} - ${testCase.owner}`}
        targetPayload={{ kind: "case", id: testCase.id }}
        onAddChild={onAddChild}
        onEditItem={onEditItem}
        onMoveItem={onMoveItem}
        onRequestDelete={onRequestDelete}
      />
    ];
  }

  function renderEntries(parentKey: string, entries: StructureEntry[], depth: number) {
    const nodes: ReactNode[] = [];
    let caseIndex = 0;

    entries.forEach((entry) => {
      if (entry.kind === "case") {
        nodes.push(renderQuickAddSlot(parentKey, caseIndex, depth));
        nodes.push(...renderEntry(entry, depth));
        caseIndex += 1;
        return;
      }

      nodes.push(...renderEntry(entry, depth));
    });

    nodes.push(renderQuickAddSlot(parentKey, caseIndex, depth));
    return nodes;
  }

  function renderQuickAddSlot(parentKey: string, index: number, depth: number) {
    const isActive = quickAddTarget?.parentKey === parentKey && quickAddTarget.index === index;
    const key = `quick-add:${parentKey}:${index}`;

    return (
      <QuickAddCaseSlot
        active={isActive}
        depth={depth}
        disabled={quickAddSubmitting}
        key={key}
        onCancel={onCancelQuickAdd}
        onOpen={() => onQuickAddCase({ parentKey, index })}
        onSubmit={onSubmitQuickAdd}
      />
    );
  }

  function renderScenario(scenario: TestScenario, depth: number): ReactNode[] {
    if (!scenarioHasMatch(scenario)) return [];
    const childEntries = getChildEntries(`scenario:${scenario.id}`);
    const hasChildren = childEntries.length > 0;
    const expanded = isExpanded(scenario.id);
    const label = `${scenario.code} - ${scenario.name}`;

    return [
      <StructureCard
        depth={depth}
        expanded={expanded}
        hasChildren={hasChildren}
        icon={<ListTree size={16} />}
        key={scenario.id}
        label={label}
        contentCounts={getScenarioCounts(scenario.id)}
        onToggle={() => toggleNode(scenario.id)}
        payload={{ kind: "scenario", id: scenario.id }}
        targetPayload={{ kind: "scenario", id: scenario.id }}
        type="Scenario"
        onAddChild={onAddChild}
        onEditItem={onEditItem}
        onMoveItem={onMoveItem}
        onRequestDelete={onRequestDelete}
      />,
      ...(expanded || normalizedFilter ? renderEntries(`scenario:${scenario.id}`, childEntries, depth + 1) : [])
    ];
  }

  function renderSuite(suite: TestSuite, depth: number): ReactNode[] {
    if (!suiteHasMatch(suite)) return [];
    const childEntries = getChildEntries(`suite:${suite.id}`);
    const hasChildren = childEntries.length > 0;
    const expanded = isExpanded(suite.id);
    const label = `${suite.code} - ${suite.name}`;

    return [
      <StructureCard
        depth={depth}
        expanded={expanded}
        hasChildren={hasChildren}
        icon={<Layers3 size={16} />}
        key={suite.id}
        label={label}
        contentCounts={getSuiteCounts(suite.id)}
        onToggle={() => toggleNode(suite.id)}
        payload={{ kind: "suite", id: suite.id }}
        targetPayload={{ kind: "suite", id: suite.id }}
        type="Suite"
        onAddChild={onAddChild}
        onEditItem={onEditItem}
        onMoveItem={onMoveItem}
        onRequestDelete={onRequestDelete}
      />,
      ...(expanded || normalizedFilter ? renderEntries(`suite:${suite.id}`, childEntries, depth + 1) : [])
    ];
  }

  const rootEntries = getChildEntries("main");
  const hasResults = rootEntries.some(entryHasMatch);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-md border border-border bg-card">
      <StructureDropZone target={{ type: "main" }} onMoveItem={onMoveItem}>
        <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-3 py-2 text-sm">
          <ListTree className="text-muted-foreground" size={16} />
          <span className="font-medium">Main</span>
          <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">Root</span>
        </div>
      </StructureDropZone>
      <div className="min-h-0 flex-1 overflow-auto p-3">
        {hasResults ? (
          <div className="grid min-w-max gap-2">{renderEntries("main", rootEntries, 0)}</div>
        ) : (
          <div className="rounded-md border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
            Belum ada item yang cocok.
          </div>
        )}
      </div>
    </div>
  );
}

function StructureCard({
  contentCounts,
  depth,
  expanded = true,
  hasChildren = false,
  icon,
  label,
  onAddChild,
  onEditItem,
  onMoveItem,
  onRequestDelete,
  onToggle,
  payload,
  sublabel,
  targetPayload,
  type
}: {
  contentCounts?: StructureCounts;
  depth: number;
  expanded?: boolean;
  hasChildren?: boolean;
  icon: ReactNode;
  label: string;
  onAddChild: (payload: DragPayload) => void;
  onEditItem: (payload: DragPayload) => void;
  onMoveItem: (payload: DragPayload, target: DropTarget) => void;
  onRequestDelete: (payload: DragPayload, label: string) => void;
  onToggle?: () => void;
  payload: DragPayload;
  sublabel?: string;
  targetPayload?: DragPayload;
  type?: string;
}) {
  const childActionLabel =
    payload.kind === "suite" ? "Add scenario" : payload.kind === "scenario" ? "Add test case" : "";
  const countBadges = contentCounts ? formatStructureCounts(contentCounts, payload.kind) : [];
  const content = (
    <div
      className="flex min-h-16 items-center gap-3 rounded-md border border-border bg-background px-3 py-2 shadow-sm transition hover:border-primary/70"
    >
      <span
        aria-label={`Drag ${label}`}
        className="grid size-7 shrink-0 cursor-grab place-items-center rounded text-muted-foreground transition hover:bg-muted active:cursor-grabbing"
        draggable
        role="button"
        tabIndex={0}
        onDragStart={(event) => {
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("application/json", JSON.stringify(payload));
        }}
      >
        <GripVertical size={16} />
      </span>
      <button
        aria-label={`${expanded ? "Collapse" : "Expand"} ${label}`}
        className="grid size-6 shrink-0 place-items-center rounded text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-30"
        disabled={!hasChildren}
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onToggle?.();
        }}
      >
        {hasChildren ? <ChevronRight className={cn("transition", expanded && "rotate-90")} size={15} /> : null}
      </button>
      <span className="grid size-8 shrink-0 place-items-center rounded border border-border bg-card text-muted-foreground">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate font-medium">{label}</span>
          {type ? (
            <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
              {type}
            </span>
          ) : null}
        </span>
        {sublabel ? <span className="block truncate text-xs text-muted-foreground">{sublabel}</span> : null}
      </span>
      {countBadges.length > 0 ? (
        <span className="hidden shrink-0 flex-wrap justify-end gap-1 xl:flex">
          {countBadges.map((badge) => (
            <span
              className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground"
              key={badge}
            >
              {badge}
            </span>
          ))}
        </span>
      ) : null}
      <div className="ml-auto grid shrink-0 justify-items-end gap-1" onPointerDown={(event) => event.stopPropagation()}>
        <div className="flex items-center gap-1">
          <button
            aria-label={`Edit ${label}`}
            className="grid size-7 place-items-center rounded border border-border text-muted-foreground transition hover:border-primary/60 hover:text-foreground"
            type="button"
            onClick={() => onEditItem(payload)}
          >
            <Pencil size={14} />
          </button>
          <button
            aria-label={`Delete ${label}`}
            className="grid size-7 place-items-center rounded border border-border text-muted-foreground transition hover:border-danger/60 hover:text-danger"
            type="button"
            onClick={() => onRequestDelete(payload, label)}
          >
            <Trash2 size={14} />
          </button>
        </div>
        {childActionLabel ? (
          <button
            className="inline-flex h-7 items-center gap-1 rounded border border-border px-2 text-xs font-medium text-muted-foreground transition hover:border-primary/60 hover:text-foreground"
            type="button"
            onClick={() => onAddChild(payload)}
          >
            <Plus size={13} />
            {childActionLabel}
          </button>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className="relative" style={{ paddingLeft: `${depth * 26}px` }}>
      {depth > 0 ? (
        <span
          aria-hidden="true"
          className="absolute bottom-0 top-0 border-l border-border"
          style={{ left: `${depth * 26 - 13}px` }}
        />
      ) : null}
      {depth > 0 ? (
        <span
          aria-hidden="true"
          className="absolute top-6 w-4 border-t border-border"
          style={{ left: `${depth * 26 - 13}px` }}
        />
      ) : null}
      {targetPayload ? (
        <StructureDropZone targetPayload={targetPayload} onMoveItem={onMoveItem}>
          {content}
        </StructureDropZone>
      ) : (
        content
      )}
    </div>
  );
}

function QuickAddCaseSlot({
  active,
  depth,
  disabled,
  onCancel,
  onOpen,
  onSubmit
}: {
  active: boolean;
  depth: number;
  disabled: boolean;
  onCancel: () => void;
  onOpen: () => void;
  onSubmit: (title: string) => void;
}) {
  const [title, setTitle] = useState("");

  useEffect(() => {
    if (active) setTitle("");
  }, [active]);

  if (active) {
    return (
      <form
        className="relative py-1"
        style={{ paddingLeft: `${depth * 26}px` }}
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit(title);
        }}
      >
        {depth > 0 ? (
          <span
            aria-hidden="true"
            className="absolute bottom-0 top-0 border-l border-border"
            style={{ left: `${depth * 26 - 13}px` }}
          />
        ) : null}
        <div className="flex items-center gap-2 rounded-md border border-primary/60 bg-background px-3 py-2 shadow-sm">
          <Plus className="shrink-0 text-primary" size={16} />
          <Input
            autoFocus
            disabled={disabled}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") onCancel();
            }}
          />
          <Button disabled={disabled || !title.trim()} type="submit">
            Save
          </Button>
          <Button disabled={disabled} type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="group relative flex h-4 items-center" style={{ paddingLeft: `${depth * 26}px` }}>
      {depth > 0 ? (
        <span
          aria-hidden="true"
          className="absolute bottom-0 top-0 border-l border-border"
          style={{ left: `${depth * 26 - 13}px` }}
        />
      ) : null}
      <span className="h-px flex-1 rounded bg-transparent transition group-hover:bg-sky-400/70" />
      <button
        aria-label="Quick add test case"
        className="absolute left-1/2 top-1/2 grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-border bg-card text-muted-foreground opacity-0 shadow-sm transition hover:border-primary/60 hover:text-foreground group-hover:opacity-100"
        type="button"
        onClick={onOpen}
      >
        <Plus size={15} />
      </button>
    </div>
  );
}

function StructureDropZone({
  children,
  onMoveItem,
  target,
  targetPayload
}: {
  children: ReactNode;
  onMoveItem: (payload: DragPayload, target: DropTarget) => void;
  target?: DropTarget;
  targetPayload?: DragPayload;
}) {
  const [dropPosition, setDropPosition] = useState<DropPosition | null>(null);

  return (
    <div
      className="relative"
      onDragEnter={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
      onDragLeave={(event) => {
        event.stopPropagation();
        const nextTarget = event.relatedTarget;
        if (nextTarget instanceof Node && event.currentTarget.contains(nextTarget)) return;
        setDropPosition(null);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = "move";
        if (targetPayload) {
          const bounds = event.currentTarget.getBoundingClientRect();
          const relativeY = event.clientY - bounds.top;
          const edgeSize = Math.max(12, bounds.height * 0.28);
          if (relativeY < edgeSize) {
            setDropPosition("before");
          } else if (relativeY > bounds.height - edgeSize) {
            setDropPosition("after");
          } else {
            setDropPosition("inside");
          }
        } else {
          setDropPosition("after");
        }
      }}
      onDrop={(event) => {
        event.preventDefault();
        event.stopPropagation();
        const resolvedTarget = targetPayload
          ? { type: "item" as const, payload: targetPayload, position: dropPosition ?? "after" }
          : target;
        setDropPosition(null);
        const payload = parseDragPayload(event.dataTransfer.getData("application/json"));
        if (payload && resolvedTarget) {
          onMoveItem(payload, resolvedTarget);
        }
      }}
    >
      {children}
      {dropPosition && dropPosition !== "inside" ? (
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-x-0 z-10 h-0.5 rounded-full bg-sky-400 shadow-[0_0_0_1px_rgba(56,189,248,0.2)]",
            dropPosition === "before" ? "-top-1" : "-bottom-1"
          )}
        />
      ) : null}
      {dropPosition === "inside" ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 rounded-md border border-sky-400/80 bg-sky-400/5"
        />
      ) : null}
    </div>
  );
}

function RepositoryTableGrid({
  displayCaseIds,
  filterText,
  onEditItem,
  onRequestDelete,
  scenarios,
  suites,
  testCases
}: {
  displayCaseIds: Map<string, string>;
  filterText: string;
  onEditItem: (payload: DragPayload) => void;
  onRequestDelete: (payload: DragPayload, label: string) => void;
  scenarios: TestScenario[];
  suites: TestSuite[];
  testCases: TestCase[];
}) {
  const normalizedFilter = filterText.trim().toLowerCase();
  const rows = sortByTitle(testCases.filter((testCase) => {
    if (!normalizedFilter) return true;
    const location = getCaseLocationLabel(testCase, suites, scenarios);
    return `${displayCaseIds.get(testCase.id) ?? testCase.id} ${testCase.title} ${testCase.module} ${testCase.owner} ${testCase.status} ${location}`
      .toLowerCase()
      .includes(normalizedFilter);
  }));
  const suiteChildrenByParent = new Map<string, TestSuite[]>();
  const scenarioChildrenBySuite = new Map<string, TestScenario[]>();
  const scenarioChildrenByScenario = new Map<string, TestScenario[]>();
  const casesByParent = new Map<string, TestCase[]>();

  for (const suite of suites) {
    const parentId = suite.parentSuiteId ?? "main";
    suiteChildrenByParent.set(parentId, [...(suiteChildrenByParent.get(parentId) ?? []), suite]);
  }

  for (const scenario of scenarios) {
    if (scenario.parentType === "scenario" && scenario.parentId) {
      scenarioChildrenByScenario.set(scenario.parentId, [
        ...(scenarioChildrenByScenario.get(scenario.parentId) ?? []),
        scenario
      ]);
    } else if (scenario.parentType === "suite" && scenario.parentId) {
      scenarioChildrenBySuite.set(scenario.parentId, [
        ...(scenarioChildrenBySuite.get(scenario.parentId) ?? []),
        scenario
      ]);
    } else {
      scenarioChildrenByScenario.set("main", [...(scenarioChildrenByScenario.get("main") ?? []), scenario]);
    }
  }

  for (const testCase of rows) {
    const parentKey = getCaseParentKey(testCase);
    casesByParent.set(parentKey, [...(casesByParent.get(parentKey) ?? []), testCase]);
  }

  function renderCaseRow(testCase: TestCase, keyPrefix = "case") {
    const label = `${displayCaseIds.get(testCase.id) ?? testCase.id} - ${testCase.title}`;
    return (
      <tr className="border-t border-border" key={`${keyPrefix}-${testCase.id}`}>
        <td className="whitespace-nowrap px-4 py-3 font-medium">{displayCaseIds.get(testCase.id) ?? testCase.id}</td>
        <td className="min-w-[260px] px-4 py-3">
          <p className="font-medium">{testCase.title}</p>
          <p className="text-xs text-muted-foreground">{testCase.tags.join(", ") || "No tags"}</p>
        </td>
        <td className="min-w-[220px] px-4 py-3 text-muted-foreground">
          {getCaseLocationLabel(testCase, suites, scenarios)}
        </td>
        <td className="px-4 py-3">{testCase.module || "-"}</td>
        <td className="px-4 py-3 capitalize">{testCase.priority}</td>
        <td className="px-4 py-3">
          <span className="rounded bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
            {testCase.status}
          </span>
        </td>
        <td className="px-4 py-3">{testCase.owner || "-"}</td>
        <td className="px-4 py-3">
          <div className="flex justify-end gap-1">
            <button
              aria-label={`Edit ${label}`}
              className="grid size-8 place-items-center rounded border border-border text-muted-foreground transition hover:border-primary/60 hover:text-foreground"
              type="button"
              onClick={() => onEditItem({ kind: "case", id: testCase.id })}
            >
              <Pencil size={15} />
            </button>
            <button
              aria-label={`Delete ${label}`}
              className="grid size-8 place-items-center rounded border border-border text-muted-foreground transition hover:border-danger/60 hover:text-danger"
              type="button"
              onClick={() => onRequestDelete({ kind: "case", id: testCase.id }, label)}
            >
              <Trash2 size={15} />
            </button>
          </div>
        </td>
      </tr>
    );
  }

  function renderGroupHeader(kind: "suite" | "scenario" | "main", label: string, depth: number, count: number) {
    const Icon = kind === "suite" ? Layers3 : kind === "scenario" ? ListTree : FileText;
    const badge = kind === "main" ? "Main" : kind === "suite" ? "Suite" : "Scenario";

    return (
      <tr className="border-t border-border bg-muted/40" key={`${kind}-${label}`}>
        <td className="px-4 py-2" colSpan={8}>
          <div className="flex items-center gap-2" style={{ paddingLeft: `${depth * 18}px` }}>
            <Icon className="text-muted-foreground" size={15} />
            <span className="font-medium">{label}</span>
            <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
              {badge}
            </span>
            <span className="ml-auto text-xs text-muted-foreground">{count} test cases</span>
          </div>
        </td>
      </tr>
    );
  }

  function getScenarioCaseCount(scenarioId: string): number {
    return (
      (casesByParent.get(`scenario:${scenarioId}`)?.length ?? 0) +
      sortByCode(scenarioChildrenByScenario.get(scenarioId) ?? []).reduce(
        (total, child) => total + getScenarioCaseCount(child.id),
        0
      )
    );
  }

  function getSuiteCaseCount(suiteId: string): number {
    return (
      (casesByParent.get(`suite:${suiteId}`)?.length ?? 0) +
      sortByCode(suiteChildrenByParent.get(suiteId) ?? []).reduce(
        (total, child) => total + getSuiteCaseCount(child.id),
        0
      ) +
      sortByCode(scenarioChildrenBySuite.get(suiteId) ?? []).reduce(
        (total, scenario) => total + getScenarioCaseCount(scenario.id),
        0
      )
    );
  }

  function renderScenarioGroup(scenario: TestScenario, depth: number): ReactNode[] {
    const directCases = sortByTitle(casesByParent.get(`scenario:${scenario.id}`) ?? []);
    const childNodes = sortByCode(scenarioChildrenByScenario.get(scenario.id) ?? []).flatMap((child) =>
      renderScenarioGroup(child, depth + 1)
    );
    if (directCases.length === 0 && childNodes.length === 0) return [];

    return [
      renderGroupHeader("scenario", `${scenario.code} - ${scenario.name}`, depth, getScenarioCaseCount(scenario.id)),
      ...directCases.map((testCase) => renderCaseRow(testCase, `scenario-${scenario.id}`)),
      ...childNodes
    ];
  }

  function renderSuiteGroup(suite: TestSuite, depth: number): ReactNode[] {
    const directCases = sortByTitle(casesByParent.get(`suite:${suite.id}`) ?? []);
    const suiteNodes = sortByCode(suiteChildrenByParent.get(suite.id) ?? []).flatMap((child) =>
      renderSuiteGroup(child, depth + 1)
    );
    const scenarioNodes = sortByCode(scenarioChildrenBySuite.get(suite.id) ?? []).flatMap((scenario) =>
      renderScenarioGroup(scenario, depth + 1)
    );
    const childNodes = [...suiteNodes, ...scenarioNodes];
    if (directCases.length === 0 && childNodes.length === 0) return [];

    return [
      renderGroupHeader("suite", `${suite.code} - ${suite.name}`, depth, getSuiteCaseCount(suite.id)),
      ...directCases.map((testCase) => renderCaseRow(testCase, `suite-${suite.id}`)),
      ...childNodes
    ];
  }

  const tableRows = [
    ...sortByCode(suiteChildrenByParent.get("main") ?? []).flatMap((suite) => renderSuiteGroup(suite, 0)),
    ...sortByCode(scenarioChildrenByScenario.get("main") ?? []).flatMap((scenario) => renderScenarioGroup(scenario, 0)),
    ...((casesByParent.get("main") ?? []).length > 0
      ? [
          renderGroupHeader("main", "Main", 0, casesByParent.get("main")?.length ?? 0),
          ...sortByTitle(casesByParent.get("main") ?? []).map((testCase) => renderCaseRow(testCase, "main"))
        ]
      : [])
  ];

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-md border border-border bg-card">
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full min-w-[980px] border-collapse text-left text-sm">
          <thead className="sticky top-0 z-10 bg-muted text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-semibold">ID</th>
              <th className="px-4 py-3 font-semibold">Title</th>
              <th className="px-4 py-3 font-semibold">Suite / Scenario</th>
              <th className="px-4 py-3 font-semibold">Module</th>
              <th className="px-4 py-3 font-semibold">Priority</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Owner</th>
              <th className="px-4 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {tableRows}
            {tableRows.length === 0 ? (
              <tr>
                <td className="px-4 py-10 text-center text-muted-foreground" colSpan={8}>
                  Belum ada test case yang cocok.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function TestStructurePanel({
  displayCaseIds,
  scenarios,
  suites,
  testCases
}: {
  displayCaseIds: Map<string, string>;
  scenarios: TestScenario[];
  suites: TestSuite[];
  testCases: TestCase[];
}) {
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
  const suiteChildrenByParent = new Map<string, TestSuite[]>();
  const scenarioChildrenBySuite = new Map<string, TestScenario[]>();
  const scenarioChildrenByScenario = new Map<string, TestScenario[]>();
  const casesByParent = new Map<string, TestCase[]>();
  const knownParentIds = new Set<string>(["main"]);

  for (const suite of suites) {
    knownParentIds.add(suite.id);
    const parentId = suite.parentSuiteId ?? "main";
    suiteChildrenByParent.set(parentId, [...(suiteChildrenByParent.get(parentId) ?? []), suite]);
  }

  for (const scenario of scenarios) {
    knownParentIds.add(scenario.id);
    if (scenario.parentType === "scenario" && scenario.parentId) {
      scenarioChildrenByScenario.set(scenario.parentId, [
        ...(scenarioChildrenByScenario.get(scenario.parentId) ?? []),
        scenario
      ]);
    } else if (scenario.parentType === "suite" && scenario.parentId) {
      scenarioChildrenBySuite.set(scenario.parentId, [
        ...(scenarioChildrenBySuite.get(scenario.parentId) ?? []),
        scenario
      ]);
    } else {
      scenarioChildrenByScenario.set("main", [...(scenarioChildrenByScenario.get("main") ?? []), scenario]);
    }
  }

  for (const testCase of testCases) {
    const parentKey = getCaseParentKey(testCase);
    casesByParent.set(parentKey, [...(casesByParent.get(parentKey) ?? []), testCase]);
  }

  const orphanCases = testCases.filter((testCase) => testCase.parentId && !knownParentIds.has(testCase.parentId));
  const hasStructure = suites.length > 0 || scenarios.length > 0 || testCases.length > 0;
  const rootSuites = sortByCode(suiteChildrenByParent.get("main") ?? []);
  const rootScenarios = sortByCode(scenarioChildrenByScenario.get("main") ?? []);
  const rootCases = sortByTitle(casesByParent.get("main") ?? []);
  const isRootExpanded = isExpanded("main");
  const hasRootChildren = rootSuites.length > 0 || rootScenarios.length > 0 || rootCases.length > 0 || orphanCases.length > 0;

  function isExpanded(nodeId: string) {
    return !collapsedIds.has(nodeId);
  }

  function toggleNode(nodeId: string) {
    setCollapsedIds((current) => {
      const next = new Set(current);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  }

  function renderScenario(scenario: TestScenario, depth: number): ReactNode[] {
    const childScenarios = sortByCode(scenarioChildrenByScenario.get(scenario.id) ?? []);
    const childCases = sortByTitle(casesByParent.get(`scenario:${scenario.id}`) ?? []);
    const hasChildren = childScenarios.length > 0 || childCases.length > 0;
    const expanded = isExpanded(scenario.id);

    return [
      <StructureRow
        depth={depth}
        expanded={expanded}
        hasChildren={hasChildren}
        icon={<ListTree size={15} />}
        key={scenario.id}
        label={`${scenario.code} - ${scenario.name}`}
        onToggle={() => toggleNode(scenario.id)}
        type="Scenario"
      />,
      ...(expanded
        ? [
            ...childScenarios.flatMap((child) => renderScenario(child, depth + 1)),
            ...childCases.map((testCase) => (
              <StructureRow
                depth={depth + 1}
                icon={<FileText size={15} />}
                key={testCase.id}
                label={`${displayCaseIds.get(testCase.id) ?? testCase.id} - ${testCase.title}`}
              />
            ))
          ]
        : [])
    ];
  }

  function renderSuite(suite: TestSuite, depth: number): ReactNode[] {
    const childSuites = sortByCode(suiteChildrenByParent.get(suite.id) ?? []);
    const childScenarios = sortByCode(scenarioChildrenBySuite.get(suite.id) ?? []);
    const childCases = sortByTitle(casesByParent.get(`suite:${suite.id}`) ?? []);
    const hasChildren = childSuites.length > 0 || childScenarios.length > 0 || childCases.length > 0;
    const expanded = isExpanded(suite.id);

    return [
      <StructureRow
        depth={depth}
        expanded={expanded}
        hasChildren={hasChildren}
        icon={<Layers3 size={15} />}
        key={suite.id}
        label={`${suite.code} - ${suite.name}`}
        onToggle={() => toggleNode(suite.id)}
        type="Suite"
      />,
      ...(expanded
        ? [
            ...childSuites.flatMap((child) => renderSuite(child, depth + 1)),
            ...childScenarios.flatMap((scenario) => renderScenario(scenario, depth + 1)),
            ...childCases.map((testCase) => (
              <StructureRow
                depth={depth + 1}
                icon={<FileText size={15} />}
                key={testCase.id}
                label={`${displayCaseIds.get(testCase.id) ?? testCase.id} - ${testCase.title}`}
              />
            ))
          ]
        : [])
    ];
  }

  return (
    <aside className="flex min-h-0 flex-col rounded-md border border-border bg-card">
      <div className="shrink-0 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <ListTree className="text-primary" size={18} />
          <h2 className="text-sm font-semibold">Test structure</h2>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">Susunan suite, scenario, dan case.</p>
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-2">
        {hasStructure ? (
          <div className="min-w-max">
            <StructureRow
              depth={0}
              expanded={isRootExpanded}
              hasChildren={hasRootChildren}
              icon={<ListTree size={15} />}
              label="Main"
              onToggle={() => toggleNode("main")}
            />
            {isRootExpanded ? (
              <>
                {rootSuites.flatMap((suite) => renderSuite(suite, 1))}
                {rootScenarios.flatMap((scenario) => renderScenario(scenario, 1))}
                {rootCases.map((testCase) => (
                  <StructureRow
                    depth={1}
                    icon={<FileText size={15} />}
                    key={testCase.id}
                    label={`${displayCaseIds.get(testCase.id) ?? testCase.id} - ${testCase.title}`}
                  />
                ))}
                {orphanCases.length > 0 ? (
                  <>
                    <StructureRow
                      depth={1}
                      expanded={isExpanded("unmapped")}
                      hasChildren
                      icon={<ListTree size={15} />}
                      label="Unmapped"
                      onToggle={() => toggleNode("unmapped")}
                    />
                    {isExpanded("unmapped")
                      ? sortByTitle(orphanCases).map((testCase) => (
                          <StructureRow
                            depth={2}
                            icon={<FileText size={15} />}
                            key={`orphan-${testCase.id}`}
                            label={`${displayCaseIds.get(testCase.id) ?? testCase.id} - ${testCase.title}`}
                          />
                        ))
                      : null}
                  </>
                ) : null}
              </>
            ) : null}
          </div>
        ) : (
          <div className="rounded-md border border-dashed border-border px-3 py-8 text-center text-sm text-muted-foreground">
            Belum ada struktur.
          </div>
        )}
      </div>
    </aside>
  );
}

function StructureRow({
  depth,
  expanded = true,
  hasChildren = false,
  icon,
  label,
  onToggle,
  type
}: {
  depth: number;
  expanded?: boolean;
  hasChildren?: boolean;
  icon: ReactNode;
  label: string;
  onToggle?: () => void;
  type?: string;
}) {
  const content = (
    <>
      {Array.from({ length: depth }, (_, index) => (
        <span
          aria-hidden="true"
          className="absolute top-0 h-full border-l border-border"
          key={index}
          style={{ left: `${(index + 1) * 20 - 6}px` }}
        />
      ))}
      {depth > 0 ? (
        <span
          aria-hidden="true"
          className="absolute top-1/2 w-3 border-t border-border"
          style={{ left: `${depth * 20 - 6}px` }}
        />
      ) : null}
      <span className="grid size-5 shrink-0 place-items-center text-muted-foreground">
        {hasChildren ? (
          <ChevronRight className={cn("transition", expanded && "rotate-90")} size={14} />
        ) : null}
      </span>
      <span className="grid size-6 shrink-0 place-items-center rounded border border-border bg-background text-muted-foreground">
        {icon}
      </span>
      <span className="flex min-w-max flex-1 items-center gap-2">
        <span className="whitespace-nowrap font-medium">{label}</span>
        {type ? (
          <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
            {type}
          </span>
        ) : null}
      </span>
    </>
  );

  const className = "relative flex h-9 min-w-max items-center gap-2 rounded px-2 pr-4 text-left text-sm hover:bg-muted";
  const style = { paddingLeft: `${depth * 20 + 8}px` };

  if (hasChildren && onToggle) {
    return (
      <button className={className} style={style} type="button" onClick={onToggle}>
        {content}
      </button>
    );
  }

  return (
    <div className={className} style={style}>
      {content}
    </div>
  );
}

function TabButton({
  active,
  children,
  disabled = false,
  icon,
  onClick
}: {
  active: boolean;
  children: string;
  disabled?: boolean;
  icon: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      className={cn(
        "inline-flex h-10 items-center gap-2 rounded-t-md border border-b-0 border-transparent px-4 text-sm font-medium text-muted-foreground",
        active && "border-border bg-card text-foreground",
        disabled && "cursor-not-allowed opacity-40"
      )}
      disabled={disabled}
      type="button"
      onClick={onClick}
    >
      {icon}
      {children}
    </button>
  );
}

function buildSuiteOptions(suites: TestSuite[]): ParentTreeOption[] {
  const childrenByParent = new Map<string, TestSuite[]>();
  for (const suite of suites) {
    const parentId = suite.parentSuiteId ?? "main";
    childrenByParent.set(parentId, [...(childrenByParent.get(parentId) ?? []), suite]);
  }

  function visit(parentId: string, depth: number): ParentTreeOption[] {
    return sortByCode(childrenByParent.get(parentId) ?? []).flatMap((suite) => [
      {
        id: suite.id,
        value: suite.id,
        label: `${suite.code} - ${suite.name}`,
        code: suite.code,
        type: "suite",
        depth
      },
      ...visit(suite.id, depth + 1)
    ]);
  }

  return visit("main", 0);
}

function buildParentTreeOptions(suites: TestSuite[], scenarios: TestScenario[]): ParentTreeOption[] {
  const suiteChildrenByParent = new Map<string, TestSuite[]>();
  const scenarioChildrenBySuite = new Map<string, TestScenario[]>();
  const scenarioChildrenByScenario = new Map<string, TestScenario[]>();

  for (const suite of suites) {
    const parentId = suite.parentSuiteId ?? "main";
    suiteChildrenByParent.set(parentId, [...(suiteChildrenByParent.get(parentId) ?? []), suite]);
  }

  for (const scenario of scenarios) {
    if (scenario.parentType === "scenario" && scenario.parentId) {
      scenarioChildrenByScenario.set(scenario.parentId, [
        ...(scenarioChildrenByScenario.get(scenario.parentId) ?? []),
        scenario
      ]);
    } else if (scenario.parentType === "suite" && scenario.parentId) {
      scenarioChildrenBySuite.set(scenario.parentId, [
        ...(scenarioChildrenBySuite.get(scenario.parentId) ?? []),
        scenario
      ]);
    }
  }

  function visitScenario(scenario: TestScenario, depth: number): ParentTreeOption[] {
    return [
      {
        id: scenario.id,
        value: `scenario:${scenario.id}`,
        label: `${scenario.code} - ${scenario.name}`,
        code: scenario.code,
        type: "scenario",
        depth
      },
      ...sortByCode(scenarioChildrenByScenario.get(scenario.id) ?? []).flatMap((child) =>
        visitScenario(child, depth + 1)
      )
    ];
  }

  function visitSuite(suite: TestSuite, depth: number): ParentTreeOption[] {
    return [
      {
        id: suite.id,
        value: `suite:${suite.id}`,
        label: `${suite.code} - ${suite.name}`,
        code: suite.code,
        type: "suite",
        depth
      },
      ...sortByCode(suiteChildrenByParent.get(suite.id) ?? []).flatMap((child) => visitSuite(child, depth + 1)),
      ...sortByCode(scenarioChildrenBySuite.get(suite.id) ?? []).flatMap((scenario) =>
        visitScenario(scenario, depth + 1)
      )
    ];
  }

  return [
    ...sortByCode(suiteChildrenByParent.get("main") ?? []).flatMap((suite) => visitSuite(suite, 0)),
    ...sortByCode(
      scenarios.filter((scenario) => !scenario.parentType || !scenario.parentId)
    ).flatMap((scenario) => visitScenario(scenario, 0))
  ];
}

function buildScenarioFilterOptions(scenarios: TestScenario[]) {
  return sortByCode(scenarios).map((scenario) => ({
    id: scenario.id,
    label: `${scenario.code} - ${scenario.name}`
  }));
}

function filterTestCases(
  testCases: TestCase[],
  suites: TestSuite[],
  scenarios: TestScenario[],
  filters: GridFilters
) {
  return testCases.filter((testCase) => {
    if (filters.status && testCase.status !== filters.status) return false;
    if (filters.suiteId && !isCaseUnderSuite(testCase, filters.suiteId, suites, scenarios)) return false;
    if (filters.scenarioId && !isCaseUnderScenario(testCase, filters.scenarioId, scenarios)) return false;
    return true;
  });
}

function isCaseUnderSuite(testCase: TestCase, suiteId: string, suites: TestSuite[], scenarios: TestScenario[]) {
  if (testCase.parentType === "suite") return isSuiteOrDescendant(testCase.parentId, suiteId, suites);
  if (testCase.parentType === "scenario" && testCase.parentId) {
    const scenario = new Map(scenarios.map((item) => [item.id, item])).get(testCase.parentId);
    if (!scenario) return false;
    if (scenario.parentType === "suite") return isSuiteOrDescendant(scenario.parentId, suiteId, suites);
    if (scenario.parentType === "scenario" && scenario.parentId) {
      return isSuiteOrDescendant(getScenarioSuiteAncestorId(scenario.parentId, scenarios), suiteId, suites);
    }
  }
  return false;
}

function isCaseUnderScenario(testCase: TestCase, scenarioId: string, scenarios: TestScenario[]) {
  if (testCase.parentType !== "scenario" || !testCase.parentId) return false;
  if (testCase.parentId === scenarioId) return true;
  const scenarioById = new Map(scenarios.map((scenario) => [scenario.id, scenario]));
  let current = scenarioById.get(testCase.parentId);
  while (current?.parentType === "scenario" && current.parentId) {
    if (current.parentId === scenarioId) return true;
    current = scenarioById.get(current.parentId);
  }
  return false;
}

function isSuiteOrDescendant(candidateSuiteId: string | undefined, ancestorSuiteId: string, suites: TestSuite[]) {
  if (!candidateSuiteId) return false;
  if (candidateSuiteId === ancestorSuiteId) return true;
  const suiteById = new Map(suites.map((suite) => [suite.id, suite]));
  let current = suiteById.get(candidateSuiteId);
  while (current?.parentSuiteId) {
    if (current.parentSuiteId === ancestorSuiteId) return true;
    current = suiteById.get(current.parentSuiteId);
  }
  return false;
}

function getScenarioSuiteAncestorId(scenarioId: string, scenarios: TestScenario[]) {
  const scenarioById = new Map(scenarios.map((scenario) => [scenario.id, scenario]));
  let current = scenarioById.get(scenarioId);
  while (current) {
    if (current.parentType === "suite") return current.parentId;
    current = current.parentType === "scenario" && current.parentId ? scenarioById.get(current.parentId) : undefined;
  }
  return undefined;
}

function getCaseLocationLabel(testCase: TestCase, suites: TestSuite[], scenarios: TestScenario[]) {
  if (!testCase.parentType || !testCase.parentId) return "Main";
  if (testCase.parentType === "suite") return suiteCodePath(testCase.parentId, suites).join(" / ") || "Main";
  return scenarioCodePath(testCase.parentId, suites, scenarios).join(" / ") || "Main";
}

function parseRepositoryImportWorkbook(buffer: ArrayBuffer): ParsedImportWorkbook {
  const workbook = XLSX.read(buffer, { type: "array" });
  const suiteMap = new Map<string, ParsedImportSuite>();
  const scenarioMap = new Map<string, ParsedImportScenario>();
  const caseMap = new Map<string, ParsedImportCase>();

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
    let carry: Record<string, string> = {};

    for (const row of rows) {
      const normalized = fillImportRow(row, carry);
      carry = normalized;
      if (!normalized["Suite Code"] && !normalized["Suite Name"]) continue;

      const suiteKey = normalized["Suite ID"] || normalized["Suite Code"];
      if (suiteKey && !suiteMap.has(suiteKey)) {
        suiteMap.set(suiteKey, {
          id: normalized["Suite ID"],
          code: normalized["Suite Code"],
          name: normalized["Suite Name"]
        });
      }

      const scenarioKey = normalized["Scenario ID"] || normalized["Scenario Code"];
      if (scenarioKey && !scenarioMap.has(scenarioKey)) {
        scenarioMap.set(scenarioKey, {
          id: normalized["Scenario ID"],
          code: normalized["Scenario Code"],
          name: normalized["Scenario Name"],
          suiteId: normalized["Suite ID"],
          suiteCode: normalized["Suite Code"]
        });
      }

      const caseKey = normalized["Test Case ID"] || `${suiteKey}:${scenarioKey}:${normalized["Test Case Title"]}`;
      if (!normalized["Test Case Title"] && !normalized.Action && !normalized["Expected Result"]) continue;

      const testCase =
        caseMap.get(caseKey) ??
        {
          id: normalized["Test Case ID"],
          title: normalized["Test Case Title"],
          suiteId: normalized["Suite ID"],
          suiteCode: normalized["Suite Code"],
          scenarioId: normalized["Scenario ID"],
          scenarioCode: normalized["Scenario Code"],
          module: normalized.Module,
          priority: normalizePriority(normalized.Priority),
          status: normalizeStatus(normalized.Status),
          owner: normalized.Owner,
          tags: splitTags(normalized.Tags),
          preconditions: normalized.Preconditions,
          steps: []
        };

      if (normalized.Action || normalized["Data Used"] || normalized["Expected Result"]) {
        testCase.steps.push({
          id: `step-${testCase.steps.length + 1}`,
          action: normalized.Action,
          dataUsed: normalized["Data Used"],
          expectedResult: normalized["Expected Result"]
        });
      }
      caseMap.set(caseKey, testCase);
    }
  }

  if (suiteMap.size === 0) {
    throw new Error("File tidak memiliki data suite yang bisa diproses.");
  }

  return {
    suites: [...suiteMap.values()],
    scenarios: [...scenarioMap.values()],
    testCases: [...caseMap.values()]
  };
}

function fillImportRow(row: Record<string, unknown>, carry: Record<string, string>) {
  const fillDownKeys = [
    "Suite ID",
    "Suite Code",
    "Suite Name",
    "Scenario ID",
    "Scenario Code",
    "Scenario Name",
    "Test Case ID",
    "Test Case Title",
    "Module",
    "Priority",
    "Status",
    "Owner",
    "Tags",
    "Preconditions"
  ];
  const result: Record<string, string> = { ...carry };

  for (const key of [...fillDownKeys, "Step No", "Action", "Data Used", "Expected Result"]) {
    const value = cellString(row[key]);
    if (fillDownKeys.includes(key)) {
      result[key] = value || carry[key] || "";
    } else {
      result[key] = value;
    }
  }

  return result;
}

function buildImportPreview(
  workbook: ParsedImportWorkbook,
  suites: TestSuite[],
  scenarios: TestScenario[],
  testCases: TestCase[]
): ImportPreviewItem[] {
  const items: ImportPreviewItem[] = [];
  const suiteMatcher = createSuiteMatcher(suites);
  const scenarioMatcher = createScenarioMatcher(scenarios);
  const testCaseById = new Map(testCases.map((testCase) => [testCase.id, testCase]));

  for (const suite of workbook.suites) {
    const existing = suiteMatcher(suite);
    const status: ImportPreviewStatus = existing
      ? existing.code !== suite.code || existing.name !== suite.name
        ? "update"
        : "unchanged"
      : "new";
    items.push({
      key: `suite:${suite.id || suite.code}`,
      type: "Suite",
      status,
      code: suite.id || suite.code,
      name: `${suite.code} - ${suite.name}`,
      parent: "Main",
      detail: existing ? "Matched existing suite" : "Will create suite"
    });
  }

  for (const scenario of workbook.scenarios) {
    const existing = scenarioMatcher(scenario);
    const status: ImportPreviewStatus = existing
      ? existing.code !== scenario.code || existing.name !== scenario.name
        ? "update"
        : "unchanged"
      : "new";
    items.push({
      key: `scenario:${scenario.id || scenario.code}`,
      type: "Scenario",
      status,
      code: scenario.id || scenario.code,
      name: `${scenario.code} - ${scenario.name}`,
      parent: scenario.suiteCode,
      detail: existing ? "Matched existing scenario" : "Will create scenario"
    });
  }

  for (const testCase of workbook.testCases) {
    const existing = testCaseById.get(testCase.id);
    const changed =
      existing &&
      (existing.title !== testCase.title ||
        existing.module !== testCase.module ||
        existing.owner !== testCase.owner ||
        existing.priority !== testCase.priority ||
        existing.status !== testCase.status ||
        existing.preconditions !== testCase.preconditions ||
        existing.tags.join(",") !== testCase.tags.join(","));
    items.push({
      key: `case:${testCase.id || testCase.title}`,
      type: "Test case",
      status: existing ? (changed ? "update" : "unchanged") : "new",
      code: testCase.id,
      name: testCase.title,
      parent: testCase.scenarioCode || testCase.suiteCode,
      detail: existing ? "Matched existing test case" : "Will create test case"
    });

    testCase.steps.forEach((step, index) => {
      const existingStep = existing?.steps[index];
      const stepChanged =
        existingStep &&
        (existingStep.action !== step.action ||
          (existingStep.dataUsed ?? "") !== step.dataUsed ||
          existingStep.expectedResult !== step.expectedResult);
      items.push({
        key: `step:${testCase.id || testCase.title}:${index}`,
        type: "Step",
        status: existingStep ? (stepChanged ? "update" : "unchanged") : "new",
        code: `Step ${index + 1}`,
        name: step.action || "-",
        parent: testCase.id || testCase.title,
        detail: step.expectedResult || "-"
      });
    });
  }

  return items;
}

async function applyImportedWorkbook(
  projectId: string,
  repositoryId: string,
  workbook: ParsedImportWorkbook,
  suites: TestSuite[],
  scenarios: TestScenario[],
  testCases: TestCase[],
  onProgress?: (progress: ImportProgress) => void
) {
  const suiteMatcher = createSuiteMatcher(suites);
  const scenarioMatcher = createScenarioMatcher(scenarios);
  const suiteByImportKey = new Map<string, TestSuite>();
  const scenarioByImportKey = new Map<string, TestScenario>();
  const currentSuites = [...suites];
  const currentScenarios = [...scenarios];
  const currentCases = [...testCases];
  const totalWork = Math.max(1, workbook.suites.length + workbook.scenarios.length + workbook.testCases.length + 1);
  let completedWork = 0;
  const reportProgress = (label: string) => {
    completedWork += 1;
    onProgress?.({
      value: Math.min(95, 5 + (completedWork / totalWork) * 90),
      label
    });
  };

  for (const [index, suite] of workbook.suites.entries()) {
    const existing = suiteMatcher(suite) ?? currentSuites.find((item) => item.code === suite.code);
    const input = { code: suite.code, name: suite.name, parentSuiteId: undefined };
    const saved = existing
      ? await updateTestSuite(repositoryId, existing.id, input)
      : await createTestSuite(repositoryId, input);
    suiteByImportKey.set(suite.id || suite.code, saved);
    if (!currentSuites.some((item) => item.id === saved.id)) currentSuites.push(saved);
    reportProgress(`Importing suites ${index + 1}/${workbook.suites.length}`);
  }

  for (const [index, scenario] of workbook.scenarios.entries()) {
    const parentSuite = suiteByImportKey.get(scenario.suiteId || scenario.suiteCode);
    const existing = scenarioMatcher(scenario) ?? currentScenarios.find((item) => item.code === scenario.code);
    const input = {
      code: scenario.code,
      name: scenario.name,
      parentType: parentSuite ? ("suite" as const) : undefined,
      parentId: parentSuite?.id
    };
    const saved = existing
      ? await updateTestScenario(repositoryId, existing.id, input)
      : await createTestScenario(repositoryId, input);
    scenarioByImportKey.set(scenario.id || scenario.code, saved);
    if (!currentScenarios.some((item) => item.id === saved.id)) currentScenarios.push(saved);
    reportProgress(`Importing scenarios ${index + 1}/${workbook.scenarios.length}`);
  }

  for (const [index, testCase] of workbook.testCases.entries()) {
    const existing = currentCases.find((item) => item.id === testCase.id);
    const parentScenario = scenarioByImportKey.get(testCase.scenarioId || testCase.scenarioCode);
    const parentSuite = suiteByImportKey.get(testCase.suiteId || testCase.suiteCode);
    const parentType = parentScenario ? ("scenario" as const) : parentSuite ? ("suite" as const) : undefined;
    const parentId = parentScenario?.id ?? parentSuite?.id;
    const input = {
      title: testCase.title,
      module: testCase.module,
      owner: testCase.owner,
      priority: testCase.priority,
      status: testCase.status,
      tags: testCase.tags,
      preconditions: testCase.preconditions,
      steps: existing ? mergeImportedSteps(existing.steps, testCase.steps) : testCase.steps,
      parentType,
      parentId
    };

    const saved = existing
      ? await updateTestCase(projectId, repositoryId, existing.id, input)
      : await createTestCase(projectId, repositoryId, input);
    if (!currentCases.some((item) => item.id === saved.id)) currentCases.push(saved);
    reportProgress(`Importing test cases ${index + 1}/${workbook.testCases.length}`);
  }

  onProgress?.({ value: 94, label: "Rebuilding structure and test case IDs..." });
  const latestSuites = await listTestSuites(repositoryId);
  const latestScenarios = await listTestScenarios(repositoryId);
  const latestTestCases = await listTestCases(projectId, repositoryId);
  const result = await reorderRepositoryStructure(repositoryId, {
    items: [
      ...latestSuites.map((suite) => ({
        kind: "suite" as const,
        id: suite.id,
        parentSuiteId: suite.parentSuiteId,
        sortOrder: suite.sortOrder
      })),
      ...latestScenarios.map((scenario) => ({
        kind: "scenario" as const,
        id: scenario.id,
        parentType: scenario.parentType,
        parentId: scenario.parentId,
        sortOrder: scenario.sortOrder
      })),
      ...latestTestCases.map((testCase) => ({
        kind: "case" as const,
        id: testCase.id,
        parentType: testCase.parentType,
        parentId: testCase.parentId,
        sortOrder: testCase.sortOrder
      }))
    ]
  });
  reportProgress("Import saved. Preparing refreshed grid...");
  return result;
}

function createSuiteMatcher(suites: TestSuite[]) {
  return (suite: ParsedImportSuite) =>
    suites.find((item) => item.id === suite.id) ??
    suites.find((item) => item.code.toUpperCase() === suite.code.toUpperCase());
}

function createScenarioMatcher(scenarios: TestScenario[]) {
  return (scenario: ParsedImportScenario) =>
    scenarios.find((item) => item.id === scenario.id) ??
    scenarios.find((item) => item.code.toUpperCase() === scenario.code.toUpperCase());
}

function mergeImportedSteps(existingSteps: TestCase["steps"], importedSteps: ParsedImportCase["steps"]) {
  const merged = existingSteps.map((step) => ({ ...step, dataUsed: step.dataUsed ?? "" }));
  importedSteps.forEach((step, index) => {
    merged[index] = {
      id: merged[index]?.id ?? step.id,
      action: step.action,
      dataUsed: step.dataUsed,
      expectedResult: step.expectedResult
    };
  });
  return merged;
}

function cellString(value: unknown) {
  return String(value ?? "").trim();
}

function splitTags(value: string) {
  return value
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

function normalizePriority(value: string): TestCase["priority"] {
  const normalized = value.toLowerCase();
  if (normalized === "low" || normalized === "medium" || normalized === "high" || normalized === "critical") {
    return normalized;
  }
  return "medium";
}

function normalizeStatus(value: string): TestCase["status"] {
  const normalized = value.toLowerCase();
  if (
    normalized === "draft" ||
    normalized === "ready" ||
    normalized === "blocked" ||
    normalized === "passed" ||
    normalized === "failed"
  ) {
    return normalized;
  }
  return "draft";
}

function exportRepositoryToExcel(
  repositoryId: string,
  suites: TestSuite[],
  scenarios: TestScenario[],
  testCases: TestCase[],
  displayCaseIds: Map<string, string>
) {
  const workbook = XLSX.utils.book_new();
  const suitesForSheets = sortByCode(suites);
  const usedSheetNames = new Set<string>();

  for (const suite of suitesForSheets) {
    const sheetName = uniqueSheetName(`${suite.code} ${suite.name}`, usedSheetNames);
    const { merges, rows } = buildSuiteExportRows(suite, suites, scenarios, testCases, displayCaseIds);
    const worksheet = XLSX.utils.json_to_sheet(rows.length ? rows : [emptyExportRow(suite)]);
    if (merges.length > 0) worksheet["!merges"] = merges;
    applyExportWorksheetFormatting(worksheet, rows.length ? rows : [emptyExportRow(suite)]);
    worksheet["!cols"] = [
      { wch: 22 },
      { wch: 28 },
      { wch: 22 },
      { wch: 30 },
      { wch: 22 },
      { wch: 36 },
      { wch: 18 },
      { wch: 16 },
      { wch: 14 },
      { wch: 14 },
      { wch: 24 },
      { wch: 28 },
      { wch: 36 },
      { wch: 10 },
      { wch: 36 },
      { wch: 36 },
      { wch: 36 },
      { wch: 36 }
    ];
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  }

  if (suitesForSheets.length === 0) {
    const worksheet = XLSX.utils.json_to_sheet([{ Note: "No suite available in this repository." }]);
    XLSX.utils.book_append_sheet(workbook, worksheet, "Repository");
  }

  XLSX.writeFile(workbook, `${repositoryId}-test-repository.xlsx`, { compression: true });
}

function applyExportWorksheetFormatting(worksheet: XLSX.WorkSheet, rows: Array<Record<string, string | number>>) {
  const wrappedColumnIndexes = [13, 15, 16, 17];
  const range = XLSX.utils.decode_range(worksheet["!ref"] ?? "A1:A1");

  for (let rowIndex = range.s.r; rowIndex <= range.e.r; rowIndex += 1) {
    for (let colIndex = range.s.c; colIndex <= range.e.c; colIndex += 1) {
      const cellAddress = XLSX.utils.encode_cell({ r: rowIndex, c: colIndex });
      const cell = worksheet[cellAddress];
      if (!cell) continue;
      const shouldWrap = wrappedColumnIndexes.includes(colIndex);
      cell.s = {
        ...(cell.s ?? {}),
        alignment: {
          ...(cell.s?.alignment ?? {}),
          vertical: "top",
          wrapText: shouldWrap
        },
        ...(rowIndex === 0
          ? {
              font: { bold: true },
              fill: { fgColor: { rgb: "E7EDF3" } }
            }
          : {})
      };
    }
  }

  worksheet["!rows"] = [
    { hpt: 22 },
    ...rows.map((row) => ({
      hpt: Math.max(
        22,
        Math.max(
          lineCount(row.Preconditions),
          lineCount(row.Action),
          lineCount(row["Data Used"]),
          lineCount(row["Expected Result"])
        ) * 18
      )
    }))
  ];
}

function lineCount(value: unknown) {
  return String(value ?? "").split(/\r\n|\r|\n/).length;
}

function buildSuiteExportRows(
  suite: TestSuite,
  suites: TestSuite[],
  scenarios: TestScenario[],
  testCases: TestCase[],
  displayCaseIds: Map<string, string>
) {
  const rows: Array<Record<string, string | number>> = [];
  const merges: XLSX.Range[] = [];
  const suiteIds = new Set([suite.id, ...getDescendantSuiteIds(suite.id, suites)]);
  const scenarioById = new Map(scenarios.map((scenario) => [scenario.id, scenario]));
  const matchingCases = sortByTitle(
    testCases.filter((testCase) => isCaseUnderSuite(testCase, suite.id, suites, scenarios))
  );

  for (const testCase of matchingCases) {
    const rowStart = rows.length + 1;
    const scenario = testCase.parentType === "scenario" && testCase.parentId ? scenarioById.get(testCase.parentId) : undefined;
    const ownerSuiteId =
      testCase.parentType === "suite"
        ? testCase.parentId
        : scenario
          ? getScenarioSuiteAncestorId(scenario.id, scenarios)
          : undefined;
    const ownerSuite = ownerSuiteId && suiteIds.has(ownerSuiteId) ? suites.find((item) => item.id === ownerSuiteId) : suite;
    const steps = testCase.steps.length
      ? testCase.steps
      : [{ id: "", action: "", dataUsed: "", expectedResult: "" }];

    steps.forEach((step, stepIndex) => {
      rows.push({
        "Suite ID": ownerSuite?.id ?? suite.id,
        "Suite Code": ownerSuite?.code ?? suite.code,
        "Suite Name": ownerSuite?.name ?? suite.name,
        "Scenario ID": scenario?.id ?? "",
        "Scenario Code": scenario?.code ?? "",
        "Scenario Name": scenario?.name ?? "",
        "Test Case ID": displayCaseIds.get(testCase.id) ?? testCase.id,
        "Test Case Title": testCase.title,
        Module: testCase.module,
        Priority: testCase.priority,
        Status: testCase.status,
        Owner: testCase.owner,
        Tags: testCase.tags.join(", "),
        Preconditions: testCase.preconditions ?? "",
        "Step No": step.id || step.action || step.dataUsed || step.expectedResult ? stepIndex + 1 : "",
        Action: step.action,
        "Data Used": step.dataUsed ?? "",
        "Expected Result": step.expectedResult
      });
    });

    if (steps.length > 1) {
      addRowMerges(merges, rowStart, rowStart + steps.length - 1, 0, 13);
    }
  }

  return { merges, rows };
}

function addRowMerges(merges: XLSX.Range[], rowStart: number, rowEnd: number, colStart: number, colEnd: number) {
  for (let col = colStart; col <= colEnd; col += 1) {
    merges.push({ s: { r: rowStart, c: col }, e: { r: rowEnd, c: col } });
  }
}

function emptyExportRow(suite: TestSuite) {
  return {
    "Suite ID": suite.id,
    "Suite Code": suite.code,
    "Suite Name": suite.name,
    "Scenario ID": "",
    "Scenario Code": "",
    "Scenario Name": "",
    "Test Case ID": "",
    "Test Case Title": "",
    Module: "",
    Priority: "",
    Status: "",
    Owner: "",
    Tags: "",
    Preconditions: "",
    "Step No": "",
    Action: "",
    "Data Used": "",
    "Expected Result": ""
  };
}

function getDescendantSuiteIds(suiteId: string, suites: TestSuite[]) {
  const childrenByParent = new Map<string, TestSuite[]>();
  for (const suite of suites) {
    if (!suite.parentSuiteId) continue;
    childrenByParent.set(suite.parentSuiteId, [...(childrenByParent.get(suite.parentSuiteId) ?? []), suite]);
  }

  function visit(parentId: string): string[] {
    return sortByCode(childrenByParent.get(parentId) ?? []).flatMap((suite) => [suite.id, ...visit(suite.id)]);
  }

  return visit(suiteId);
}

function uniqueSheetName(value: string, usedNames: Set<string>) {
  const base = (value || "Suite")
    .replace(/[\\/?*[\]:]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 31) || "Suite";
  let candidate = base;
  let index = 2;

  while (usedNames.has(candidate)) {
    const suffix = ` ${index}`;
    candidate = `${base.slice(0, 31 - suffix.length)}${suffix}`;
    index += 1;
  }

  usedNames.add(candidate);
  return candidate;
}

function buildDisplayCaseIds(suites: TestSuite[], scenarios: TestScenario[], testCases: TestCase[]) {
  const entriesByParent = new Map<string, StructureEntry[]>();
  const displayIds = new Map<string, string>();

  for (const suite of suites) {
    const parentKey = suite.parentSuiteId ? `suite:${suite.parentSuiteId}` : "main";
    entriesByParent.set(parentKey, [...(entriesByParent.get(parentKey) ?? []), { kind: "suite", id: suite.id, item: suite }]);
  }
  for (const scenario of scenarios) {
    const parentKey = scenario.parentType && scenario.parentId ? `${scenario.parentType}:${scenario.parentId}` : "main";
    entriesByParent.set(parentKey, [
      ...(entriesByParent.get(parentKey) ?? []),
      { kind: "scenario", id: scenario.id, item: scenario }
    ]);
  }
  for (const testCase of testCases) {
    const parentKey = testCase.parentType && testCase.parentId ? `${testCase.parentType}:${testCase.parentId}` : "main";
    entriesByParent.set(parentKey, [
      ...(entriesByParent.get(parentKey) ?? []),
      { kind: "case", id: testCase.id, item: testCase }
    ]);
  }

  const prefixCounts = new Map<string, number>();

  function visit(parentKey: string) {
    for (const entry of sortEntries(entriesByParent.get(parentKey) ?? [])) {
      if (entry.kind === "case") {
        const prefix = buildCasePrefix(entry.item, suites, scenarios);
        const nextNumber = (prefixCounts.get(prefix) ?? 0) + 1;
        prefixCounts.set(prefix, nextNumber);
        displayIds.set(entry.item.id, `${prefix}-${String(nextNumber).padStart(3, "0")}`);
      } else {
        visit(`${entry.kind}:${entry.id}`);
      }
    }
  }

  visit("main");
  return displayIds;
}

function buildCasePrefix(testCase: TestCase, suites: TestSuite[], scenarios: TestScenario[]) {
  if (!testCase.parentType || !testCase.parentId) return "TC";
  if (testCase.parentType === "suite") return suiteCodePath(testCase.parentId, suites).join("-") || "TC";
  return scenarioCodePath(testCase.parentId, suites, scenarios).join("-") || "TC";
}

function scenarioCodePath(scenarioId: string, suites: TestSuite[], scenarios: TestScenario[]) {
  const scenarioById = new Map(scenarios.map((scenario) => [scenario.id, scenario]));
  const codes: string[] = [];
  let current = scenarioById.get(scenarioId);
  while (current) {
    codes.unshift(cleanDisplayCode(current.code));
    if (current.parentType === "scenario" && current.parentId) {
      current = scenarioById.get(current.parentId);
    } else {
      if (current.parentType === "suite" && current.parentId) codes.unshift(...suiteCodePath(current.parentId, suites));
      current = undefined;
    }
  }
  return codes;
}

function suiteCodePath(suiteId: string, suites: TestSuite[]) {
  const suiteById = new Map(suites.map((suite) => [suite.id, suite]));
  const codes: string[] = [];
  let current = suiteById.get(suiteId);
  while (current) {
    codes.unshift(cleanDisplayCode(current.code));
    current = current.parentSuiteId ? suiteById.get(current.parentSuiteId) : undefined;
  }
  return codes;
}

function cleanDisplayCode(value: string) {
  return value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function formatStructureCounts(counts: StructureCounts, kind: StructureKind) {
  if (kind === "suite") {
    return [`${counts.suites} suite`, `${counts.scenarios} scenario`, `${counts.cases} case`];
  }
  if (kind === "scenario") {
    return [`${counts.scenarios} scenario`, `${counts.cases} case`];
  }
  return [];
}

function sortByCode<TItem extends { code: string; name: string; sortOrder?: number }>(items: TItem[]) {
  return [...items].sort(
    (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || `${a.code} ${a.name}`.localeCompare(`${b.code} ${b.name}`)
  );
}

function sortByTitle(testCases: TestCase[]) {
  return [...testCases].sort(
    (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || `${a.id} ${a.title}`.localeCompare(`${b.id} ${b.title}`)
  );
}

function sortEntries(entries: StructureEntry[]) {
  return [...entries].sort(
    (a, b) =>
      getSortOrder(a.item) - getSortOrder(b.item) ||
      structureKindRank(a.kind) - structureKindRank(b.kind) ||
      getLabel(a).localeCompare(getLabel(b))
  );
}

function structureKindRank(kind: StructureKind) {
  if (kind === "suite") return 0;
  if (kind === "scenario") return 1;
  return 2;
}

function parseDragPayload(value: string): DragPayload | null {
  try {
    const parsed = JSON.parse(value) as Partial<DragPayload>;
    if (
      typeof parsed.id === "string" &&
      (parsed.kind === "suite" || parsed.kind === "scenario" || parsed.kind === "case")
    ) {
      return { kind: parsed.kind, id: parsed.id };
    }
  } catch {
    return null;
  }

  return null;
}

function buildReorderPayload(
  suites: TestSuite[],
  scenarios: TestScenario[],
  testCases: TestCase[],
  payload: DragPayload,
  target: DropTarget
) {
  const allItems = [
    ...suites.map((item) => ({ kind: "suite" as const, id: item.id, item })),
    ...scenarios.map((item) => ({ kind: "scenario" as const, id: item.id, item })),
    ...testCases.map((item) => ({ kind: "case" as const, id: item.id, item }))
  ];
  const movingKey = payloadKey(payload);
  const targetKey = target.type === "item" ? payloadKey(target.payload) : "";
  if (movingKey === targetKey) return null;

  const parentKeyByItem = new Map(allItems.map((entry) => [payloadKey(entry), getParentKey(entry.kind, entry.item)]));
  let nextParentKey = "main";
  if (target.type === "item") {
    nextParentKey = target.position === "inside" ? targetKey : parentKeyByItem.get(targetKey) ?? "main";
  }
  if (!canMoveToParent(payload, nextParentKey, suites, scenarios)) return null;
  if (
    payload.kind === "suite" &&
    nextParentKey.startsWith("suite:") &&
    (nextParentKey === `suite:${payload.id}` || isSuiteDescendant(nextParentKey.replace("suite:", ""), payload.id, suites))
  ) {
    return null;
  }
  if (
    payload.kind === "scenario" &&
    nextParentKey.startsWith("scenario:") &&
    (nextParentKey === `scenario:${payload.id}` ||
      isScenarioDescendant(nextParentKey.replace("scenario:", ""), payload.id, scenarios))
  ) {
    return null;
  }

  const grouped = new Map<string, typeof allItems>();
  for (const entry of allItems) {
    const key = payloadKey(entry);
    const parentKey = key === movingKey ? nextParentKey : parentKeyByItem.get(key) ?? "main";
    grouped.set(parentKey, [...(grouped.get(parentKey) ?? []), entry]);
  }

  for (const [parentKey, entries] of grouped) {
    grouped.set(
      parentKey,
      entries
        .filter((entry) => payloadKey(entry) !== movingKey)
        .sort(
          (a, b) =>
            getSortOrder(a.item) - getSortOrder(b.item) ||
            structureKindRank(a.kind) - structureKindRank(b.kind) ||
            getLabel(a).localeCompare(getLabel(b))
        )
    );
  }

  const movingEntry = allItems.find((entry) => payloadKey(entry) === movingKey);
  if (!movingEntry) return null;
  const siblings = grouped.get(nextParentKey) ?? [];
  const insertIndex =
    target.type === "item" && target.position !== "inside"
      ? Math.max(
          0,
          siblings.findIndex((entry) => payloadKey(entry) === targetKey) + (target.position === "after" ? 1 : 0)
        )
      : siblings.length;
  siblings.splice(insertIndex < 0 ? siblings.length : insertIndex, 0, movingEntry);
  grouped.set(nextParentKey, siblings);

  const parentOverrides: Record<string, ParentOverride> = {};
  const sortOverrides: Record<string, number> = {};
  const items: ReorderPayloadItem[] = [];

  for (const [parentKey, entries] of grouped) {
    entries.forEach((entry, sortOrder) => {
      const parent = parentFromKey(parentKey);
      const key = payloadKey(entry);
      sortOverrides[key] = sortOrder;
      if (entry.kind === "suite") {
        parentOverrides[key] = { parentSuiteId: parent.type === "suite" ? parent.id : undefined };
        items.push({ kind: entry.kind, id: entry.id, parentSuiteId: parent.type === "suite" ? parent.id : undefined, sortOrder });
      } else {
        parentOverrides[key] =
          parent.type === "main" ? {} : { parentType: parent.type, parentId: parent.id };
        items.push({
          kind: entry.kind,
          id: entry.id,
          parentType: parent.type === "main" ? undefined : parent.type,
          parentId: parent.type === "main" ? undefined : parent.id,
          sortOrder
        });
      }
    });
  }

  return { items, parentOverrides, sortOverrides };
}

function buildInsertCaseReorderPayload(
  suites: TestSuite[],
  scenarios: TestScenario[],
  testCases: TestCase[],
  createdTestCase: TestCase,
  parentKey: string,
  insertIndex: number
) {
  const allItems = [
    ...suites.map((item) => ({ kind: "suite" as const, id: item.id, item })),
    ...scenarios.map((item) => ({ kind: "scenario" as const, id: item.id, item })),
    ...testCases.map((item) => ({ kind: "case" as const, id: item.id, item }))
  ];
  const createdKey = payloadKey({ kind: "case", id: createdTestCase.id });
  const grouped = new Map<string, typeof allItems>();

  for (const entry of allItems) {
    const key = payloadKey(entry);
    const entryParentKey = key === createdKey ? parentKey : getParentKey(entry.kind, entry.item);
    grouped.set(entryParentKey, [...(grouped.get(entryParentKey) ?? []), entry]);
  }

  for (const [key, entries] of grouped) {
    grouped.set(
      key,
      entries
        .filter((entry) => payloadKey(entry) !== createdKey)
        .sort(
          (a, b) =>
            getSortOrder(a.item) - getSortOrder(b.item) ||
            structureKindRank(a.kind) - structureKindRank(b.kind) ||
            getLabel(a).localeCompare(getLabel(b))
        )
    );
  }

  const createdEntry = allItems.find((entry) => payloadKey(entry) === createdKey);
  if (!createdEntry) return { items: [] };

  const targetEntries = grouped.get(parentKey) ?? [];
  targetEntries.splice(Math.max(0, Math.min(insertIndex, targetEntries.length)), 0, createdEntry);
  grouped.set(parentKey, targetEntries);

  return { items: buildReorderItems(grouped) };
}

function buildReorderItems(grouped: Map<string, Array<{ kind: StructureKind; id: string; item: TestSuite | TestScenario | TestCase }>>) {
  const items: ReorderPayloadItem[] = [];

  for (const [parentKey, entries] of grouped) {
    entries.forEach((entry, sortOrder) => {
      const parent = parentFromKey(parentKey);
      if (entry.kind === "suite") {
        items.push({ kind: entry.kind, id: entry.id, parentSuiteId: parent.type === "suite" ? parent.id : undefined, sortOrder });
      } else {
        items.push({
          kind: entry.kind,
          id: entry.id,
          parentType: parent.type === "main" ? undefined : parent.type,
          parentId: parent.type === "main" ? undefined : parent.id,
          sortOrder
        });
      }
    });
  }

  return items;
}

function payloadKey(payload: DragPayload) {
  return `${payload.kind}:${payload.id}`;
}

function getSortOrder(item: TestSuite | TestScenario | TestCase) {
  return item.sortOrder ?? 0;
}

function getLabel(entry: { kind: StructureKind; item: TestSuite | TestScenario | TestCase }) {
  if (entry.kind === "case") {
    const item = entry.item as TestCase;
    return `${item.id} ${item.title}`;
  }
  const item = entry.item as TestSuite | TestScenario;
  return `${item.code} ${item.name}`;
}

function getParentKey(kind: StructureKind, item: TestSuite | TestScenario | TestCase) {
  if (kind === "suite") {
    return (item as TestSuite).parentSuiteId ? `suite:${(item as TestSuite).parentSuiteId}` : "main";
  }
  const parentType = (item as TestScenario | TestCase).parentType;
  const parentId = (item as TestScenario | TestCase).parentId;
  return parentType && parentId ? `${parentType}:${parentId}` : "main";
}

function getCaseParentKey(testCase: TestCase) {
  return testCase.parentType && testCase.parentId ? `${testCase.parentType}:${testCase.parentId}` : "main";
}

function parentFromKey(key: string): { type: "main" } | { type: "suite" | "scenario"; id: string } {
  if (key === "main") return { type: "main" };
  const [type, id] = key.split(":");
  return type === "scenario" ? { type, id } : { type: "suite", id };
}

function canMoveToParent(payload: DragPayload, parentKey: string, suites: TestSuite[], scenarios: TestScenario[]) {
  if (parentKey === "main") return true;
  const parent = parentFromKey(parentKey);
  if (payload.kind === "suite") return parent.type === "suite" && suites.some((suite) => suite.id === parent.id);
  if (payload.kind === "scenario") {
    return (
      (parent.type === "suite" && suites.some((suite) => suite.id === parent.id)) ||
      (parent.type === "scenario" && scenarios.some((scenario) => scenario.id === parent.id))
    );
  }
  return (
    (parent.type === "suite" && suites.some((suite) => suite.id === parent.id)) ||
    (parent.type === "scenario" && scenarios.some((scenario) => scenario.id === parent.id))
  );
}

function isSuiteDescendant(targetSuiteId: string, sourceSuiteId: string, suites: TestSuite[]) {
  const suiteById = new Map(suites.map((suite) => [suite.id, suite]));
  let current = suiteById.get(targetSuiteId);

  while (current?.parentSuiteId) {
    if (current.parentSuiteId === sourceSuiteId) return true;
    current = suiteById.get(current.parentSuiteId);
  }

  return false;
}

function isScenarioDescendant(targetScenarioId: string, sourceScenarioId: string, scenarios: TestScenario[]) {
  const scenarioById = new Map(scenarios.map((scenario) => [scenario.id, scenario]));
  let current = scenarioById.get(targetScenarioId);

  while (current?.parentType === "scenario" && current.parentId) {
    if (current.parentId === sourceScenarioId) return true;
    current = scenarioById.get(current.parentId);
  }

  return false;
}
