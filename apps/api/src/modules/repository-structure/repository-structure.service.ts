import { Inject, Injectable, NotFoundException } from "@nestjs/common";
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
import { and, asc, count, eq, isNull } from "drizzle-orm";
import { databaseToken, type Database } from "../../db/database.module";
import { testCases, testRepositories, testScenarios, testSuites } from "../../db/schema";

@Injectable()
export class RepositoryStructureService {
  constructor(@Inject(databaseToken) private readonly db: Database) {}

  async findSuites(repositoryId: string): Promise<TestSuite[]> {
    const rows = await this.db
      .select()
      .from(testSuites)
      .where(eq(testSuites.repositoryId, repositoryId))
      .orderBy(asc(testSuites.sortOrder), asc(testSuites.code));

    return rows.map(toTestSuite);
  }

  async createSuite(repositoryId: string, input: TestSuiteCreateInput): Promise<TestSuite> {
    await this.ensureRepository(repositoryId);
    const normalizedCode = input.code.trim().toUpperCase();
    const sortOrder = await this.getNextSuiteSortOrder(repositoryId, input.parentSuiteId);
    const [created] = await this.db
      .insert(testSuites)
      .values({
        id: createChildId(repositoryId, normalizedCode),
        repositoryId,
        code: normalizedCode,
        name: input.name.trim(),
        parentSuiteId: input.parentSuiteId || null,
        sortOrder,
        updatedAt: new Date()
      })
      .returning();

    return toTestSuite(created);
  }

  async updateSuiteParent(
    repositoryId: string,
    suiteId: string,
    input: TestSuiteParentUpdateInput
  ): Promise<TestSuite> {
    await this.ensureRepository(repositoryId);
    const [updated] = await this.db
      .update(testSuites)
      .set({
        parentSuiteId: input.parentSuiteId || null,
        updatedAt: new Date()
      })
      .where(and(eq(testSuites.id, suiteId), eq(testSuites.repositoryId, repositoryId)))
      .returning();

    if (!updated) {
      throw new NotFoundException("Suite not found");
    }

    return toTestSuite(updated);
  }

  async updateSuite(repositoryId: string, suiteId: string, input: TestSuiteUpdateInput): Promise<TestSuite> {
    await this.ensureRepository(repositoryId);
    const [updated] = await this.db
      .update(testSuites)
      .set({
        code: input.code.trim().toUpperCase(),
        name: input.name.trim(),
        parentSuiteId: input.parentSuiteId || null,
        updatedAt: new Date()
      })
      .where(and(eq(testSuites.id, suiteId), eq(testSuites.repositoryId, repositoryId)))
      .returning();

    if (!updated) {
      throw new NotFoundException("Suite not found");
    }

    return toTestSuite(updated);
  }

  async deleteSuite(repositoryId: string, suiteId: string): Promise<TestSuite[]> {
    await this.ensureRepository(repositoryId);
    await this.db.delete(testSuites).where(and(eq(testSuites.id, suiteId), eq(testSuites.repositoryId, repositoryId)));
    return this.findSuites(repositoryId);
  }

  async findScenarios(repositoryId: string): Promise<TestScenario[]> {
    const rows = await this.db
      .select()
      .from(testScenarios)
      .where(eq(testScenarios.repositoryId, repositoryId))
      .orderBy(asc(testScenarios.sortOrder), asc(testScenarios.code));

    return rows.map(toTestScenario);
  }

  async createScenario(repositoryId: string, input: TestScenarioCreateInput): Promise<TestScenario> {
    await this.ensureRepository(repositoryId);
    const normalizedCode = input.code.trim().toUpperCase();
    const sortOrder = await this.getNextScenarioSortOrder(repositoryId, input.parentType, input.parentId);
    const [created] = await this.db
      .insert(testScenarios)
      .values({
        id: createChildId(repositoryId, normalizedCode),
        repositoryId,
        code: normalizedCode,
        name: input.name.trim(),
        parentType: input.parentType || null,
        parentId: input.parentId || null,
        sortOrder,
        updatedAt: new Date()
      })
      .returning();

    return toTestScenario(created);
  }

  async updateScenarioParent(
    repositoryId: string,
    scenarioId: string,
    input: TestScenarioParentUpdateInput
  ): Promise<TestScenario> {
    await this.ensureRepository(repositoryId);
    const [updated] = await this.db
      .update(testScenarios)
      .set({
        parentType: input.parentType || null,
        parentId: input.parentId || null,
        updatedAt: new Date()
      })
      .where(and(eq(testScenarios.id, scenarioId), eq(testScenarios.repositoryId, repositoryId)))
      .returning();

    if (!updated) {
      throw new NotFoundException("Scenario not found");
    }

    return toTestScenario(updated);
  }

  async updateScenario(
    repositoryId: string,
    scenarioId: string,
    input: TestScenarioUpdateInput
  ): Promise<TestScenario> {
    await this.ensureRepository(repositoryId);
    const [updated] = await this.db
      .update(testScenarios)
      .set({
        code: input.code.trim().toUpperCase(),
        name: input.name.trim(),
        parentType: input.parentType || null,
        parentId: input.parentId || null,
        updatedAt: new Date()
      })
      .where(and(eq(testScenarios.id, scenarioId), eq(testScenarios.repositoryId, repositoryId)))
      .returning();

    if (!updated) {
      throw new NotFoundException("Scenario not found");
    }

    return toTestScenario(updated);
  }

  async deleteScenario(repositoryId: string, scenarioId: string): Promise<TestScenario[]> {
    await this.ensureRepository(repositoryId);
    await this.db
      .delete(testScenarios)
      .where(and(eq(testScenarios.id, scenarioId), eq(testScenarios.repositoryId, repositoryId)));
    return this.findScenarios(repositoryId);
  }

  async reorder(repositoryId: string, input: RepositoryStructureReorderInput) {
    await this.ensureRepository(repositoryId);
    const now = new Date();

    for (const item of input.items) {
      if (item.kind === "suite") {
        await this.db
          .update(testSuites)
          .set({ parentSuiteId: item.parentSuiteId || null, sortOrder: item.sortOrder, updatedAt: now })
          .where(and(eq(testSuites.id, item.id), eq(testSuites.repositoryId, repositoryId)));
      } else if (item.kind === "scenario") {
        await this.db
          .update(testScenarios)
          .set({
            parentType: item.parentType || null,
            parentId: item.parentId || null,
            sortOrder: item.sortOrder,
            updatedAt: now
          })
          .where(and(eq(testScenarios.id, item.id), eq(testScenarios.repositoryId, repositoryId)));
      } else {
        await this.db
          .update(testCases)
          .set({
            parentType: item.parentType || null,
            parentId: item.parentId || null,
            sortOrder: item.sortOrder,
            updatedAt: now
          })
          .where(and(eq(testCases.id, item.id), eq(testCases.repositoryId, repositoryId)));
      }
    }

    await this.renumberTestCases(repositoryId);

    return {
      suites: await this.findSuites(repositoryId),
      scenarios: await this.findScenarios(repositoryId),
      testCases: await this.findTestCasesByRepository(repositoryId)
    };
  }

  private async ensureRepository(repositoryId: string) {
    const [repository] = await this.db
      .select()
      .from(testRepositories)
      .where(eq(testRepositories.id, repositoryId));

    if (!repository) {
      throw new NotFoundException("Repository not found");
    }

    return repository;
  }

  private async getNextSuiteSortOrder(repositoryId: string, parentSuiteId?: string) {
    const where = parentSuiteId
      ? and(eq(testSuites.repositoryId, repositoryId), eq(testSuites.parentSuiteId, parentSuiteId))
      : and(eq(testSuites.repositoryId, repositoryId), isNull(testSuites.parentSuiteId));
    const [{ value }] = await this.db.select({ value: count() }).from(testSuites).where(where);
    return value;
  }

  private async getNextScenarioSortOrder(
    repositoryId: string,
    parentType?: TestScenario["parentType"],
    parentId?: string
  ) {
    const where =
      parentType && parentId
        ? and(eq(testScenarios.repositoryId, repositoryId), eq(testScenarios.parentType, parentType), eq(testScenarios.parentId, parentId))
        : and(eq(testScenarios.repositoryId, repositoryId), isNull(testScenarios.parentType), isNull(testScenarios.parentId));
    const [{ value }] = await this.db.select({ value: count() }).from(testScenarios).where(where);
    return value;
  }

  private async renumberTestCases(repositoryId: string) {
    const suiteRows = await this.findSuites(repositoryId);
    const scenarioRows = await this.findScenarios(repositoryId);
    const caseRows = await this.db
      .select()
      .from(testCases)
      .where(eq(testCases.repositoryId, repositoryId))
      .orderBy(asc(testCases.sortOrder), asc(testCases.id));
    const orderedCases = flattenCasesByStructure(suiteRows, scenarioRows, caseRows.map(toRepositoryTestCase));
    const prefixCounts = new Map<string, number>();
    const idMap = new Map<string, string>();

    for (const testCase of orderedCases) {
      const prefix = createCasePrefix(testCase, suiteRows, scenarioRows);
      const nextNumber = (prefixCounts.get(prefix) ?? 0) + 1;
      prefixCounts.set(prefix, nextNumber);
      idMap.set(testCase.id, `${prefix}-${String(nextNumber).padStart(3, "0")}`);
    }

    for (const [oldId, newId] of idMap) {
      if (oldId !== newId) {
        await this.db.update(testCases).set({ id: `tmp-${oldId}`.slice(0, 32) }).where(eq(testCases.id, oldId));
      }
    }

    for (const [oldId, newId] of idMap) {
      const tempId = oldId === newId ? oldId : `tmp-${oldId}`.slice(0, 32);
      await this.db.update(testCases).set({ id: newId }).where(eq(testCases.id, tempId));
    }
  }

  private async findTestCasesByRepository(repositoryId: string): Promise<TestCase[]> {
    const rows = await this.db
      .select()
      .from(testCases)
      .where(eq(testCases.repositoryId, repositoryId))
      .orderBy(asc(testCases.sortOrder), asc(testCases.id));

    return rows.map(toRepositoryTestCase);
  }
}

function flattenCasesByStructure(suites: TestSuite[], scenarios: TestScenario[], testCaseRows: TestCase[]) {
  const entriesByParent = new Map<string, Array<{ kind: "suite"; item: TestSuite } | { kind: "scenario"; item: TestScenario } | { kind: "case"; item: TestCase }>>();
  const ordered: TestCase[] = [];

  for (const suite of suites) {
    const parentId = suite.parentSuiteId ?? "main";
    const parentKey = parentId === "main" ? "main" : `suite:${parentId}`;
    entriesByParent.set(parentKey, [...(entriesByParent.get(parentKey) ?? []), { kind: "suite", item: suite }]);
  }
  for (const scenario of scenarios) {
    const parentKey = scenario.parentType && scenario.parentId ? `${scenario.parentType}:${scenario.parentId}` : "main";
    entriesByParent.set(parentKey, [...(entriesByParent.get(parentKey) ?? []), { kind: "scenario", item: scenario }]);
  }
  for (const testCase of testCaseRows) {
    const parentKey = testCase.parentType && testCase.parentId ? `${testCase.parentType}:${testCase.parentId}` : "main";
    entriesByParent.set(parentKey, [...(entriesByParent.get(parentKey) ?? []), { kind: "case", item: testCase }]);
  }

  function visit(parentKey: string) {
    for (const entry of sortStructureEntries(entriesByParent.get(parentKey) ?? [])) {
      if (entry.kind === "case") {
        ordered.push(entry.item);
      } else {
        visit(`${entry.kind}:${entry.item.id}`);
      }
    }
  }

  visit("main");

  return ordered;
}

function createCasePrefix(testCase: TestCase, suites: TestSuite[], scenarios: TestScenario[]) {
  if (!testCase.parentType || !testCase.parentId) return "TC";
  if (testCase.parentType === "suite") return suiteCodePath(testCase.parentId, suites).join("-") || "TC";
  return scenarioCodePath(testCase.parentId, suites, scenarios).join("-") || "TC";
}

function scenarioCodePath(scenarioId: string, suites: TestSuite[], scenarios: TestScenario[]) {
  const scenarioById = new Map(scenarios.map((scenario) => [scenario.id, scenario]));
  const codes: string[] = [];
  let current = scenarioById.get(scenarioId);
  while (current) {
    codes.unshift(cleanCode(current.code));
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
    codes.unshift(cleanCode(current.code));
    current = current.parentSuiteId ? suiteById.get(current.parentSuiteId) : undefined;
  }
  return codes;
}

function sortStructureEntries<TEntry extends { kind: "suite" | "scenario" | "case"; item: { sortOrder: number; id: string } }>(
  entries: TEntry[]
) {
  return [...entries].sort(
    (a, b) =>
      a.item.sortOrder - b.item.sortOrder ||
      structureKindRank(a.kind) - structureKindRank(b.kind) ||
      a.item.id.localeCompare(b.item.id)
  );
}

function structureKindRank(kind: "suite" | "scenario" | "case") {
  if (kind === "suite") return 0;
  if (kind === "scenario") return 1;
  return 2;
}

function cleanCode(value: string) {
  return value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function createChildId(repositoryId: string, code: string) {
  const suffix = code
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

  return `${repositoryId}-${suffix}`.slice(0, 80);
}

function toTestSuite(row: typeof testSuites.$inferSelect): TestSuite {
  return {
    id: row.id,
    repositoryId: row.repositoryId,
    code: row.code,
    name: row.name,
    parentSuiteId: row.parentSuiteId ?? undefined,
    sortOrder: row.sortOrder,
    updatedAt: row.updatedAt.toISOString()
  };
}

function toTestScenario(row: typeof testScenarios.$inferSelect): TestScenario {
  return {
    id: row.id,
    repositoryId: row.repositoryId,
    code: row.code,
    name: row.name,
    parentType: row.parentType as TestScenario["parentType"] | undefined,
    parentId: row.parentId ?? undefined,
    sortOrder: row.sortOrder,
    updatedAt: row.updatedAt.toISOString()
  };
}

function toRepositoryTestCase(row: typeof testCases.$inferSelect): TestCase {
  return {
    id: row.id,
    repositoryId: row.repositoryId,
    parentType: row.parentType as TestCase["parentType"] | undefined,
    parentId: row.parentId ?? undefined,
    title: row.title,
    module: row.module,
    owner: row.owner,
    priority: row.priority as TestCase["priority"],
    status: row.status as TestCase["status"],
    tags: row.tags,
    preconditions: row.preconditions ?? undefined,
    steps: row.steps.map((step) => ({ ...step, dataUsed: step.dataUsed ?? "" })),
    sortOrder: row.sortOrder,
    updatedAt: row.updatedAt.toISOString()
  };
}
