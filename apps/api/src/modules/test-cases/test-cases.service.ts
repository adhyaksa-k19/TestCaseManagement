import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  type TestCase,
  type TestCaseCreateInput,
  type TestCaseParentUpdateInput,
  type TestCaseUpdateInput
} from "@tcm/contracts";
import { and, asc, count, desc, eq, isNull, like } from "drizzle-orm";
import { databaseToken, type Database } from "../../db/database.module";
import { projects, testCases, testRepositories, testScenarios, testSuites } from "../../db/schema";

@Injectable()
export class TestCasesService {
  constructor(@Inject(databaseToken) private readonly db: Database) {}

  async findAll(projectId: string, repositoryId?: string): Promise<TestCase[]> {
    const rows = await this.db
      .select()
      .from(testCases)
      .where(repositoryId ? eq(testCases.repositoryId, repositoryId) : eq(testCases.projectId, projectId))
      .orderBy(asc(testCases.sortOrder), desc(testCases.updatedAt));

    return rows.map(toTestCase);
  }

  async create(projectId: string, repositoryId: string, input: TestCaseCreateInput): Promise<TestCase> {
    const [project] = await this.db.select().from(projects).where(eq(projects.id, projectId));
    if (!project) {
      throw new NotFoundException("Project not found");
    }

    const [repository] = await this.db
      .select()
      .from(testRepositories)
      .where(eq(testRepositories.id, repositoryId));
    if (!repository || repository.projectId !== projectId) {
      throw new NotFoundException("Repository not found");
    }

    const idPrefix = await this.createTestCaseIdPrefix(repositoryId, input.parentType, input.parentId);
    const sortOrder = await this.getNextCaseSortOrder(repositoryId, input.parentType, input.parentId);
    const [{ value: testCaseCount }] = await this.db
      .select({ value: count() })
      .from(testCases)
      .where(and(eq(testCases.repositoryId, repositoryId), like(testCases.id, `${idPrefix}-%`)));

    const [created] = await this.db
      .insert(testCases)
      .values({
        ...input,
        id: `${idPrefix}-${String(testCaseCount + 1).padStart(3, "0")}`,
        projectId,
        repositoryId,
        sortOrder,
        updatedAt: new Date()
      })
      .returning();

    return toTestCase(created);
  }

  async updateParent(
    projectId: string,
    repositoryId: string,
    testCaseId: string,
    input: TestCaseParentUpdateInput
  ): Promise<TestCase> {
    const [updated] = await this.db
      .update(testCases)
      .set({
        parentType: input.parentType || null,
        parentId: input.parentId || null,
        updatedAt: new Date()
      })
      .where(
        and(
          eq(testCases.id, testCaseId),
          eq(testCases.projectId, projectId),
          eq(testCases.repositoryId, repositoryId)
        )
      )
      .returning();

    if (!updated) {
      throw new NotFoundException("Test case not found");
    }

    return toTestCase(updated);
  }

  async update(
    projectId: string,
    repositoryId: string,
    testCaseId: string,
    input: TestCaseUpdateInput
  ): Promise<TestCase> {
    const [updated] = await this.db
      .update(testCases)
      .set({
        ...input,
        parentType: input.parentType || null,
        parentId: input.parentId || null,
        updatedAt: new Date()
      })
      .where(
        and(
          eq(testCases.id, testCaseId),
          eq(testCases.projectId, projectId),
          eq(testCases.repositoryId, repositoryId)
        )
      )
      .returning();

    if (!updated) {
      throw new NotFoundException("Test case not found");
    }

    return toTestCase(updated);
  }

  async delete(projectId: string, repositoryId: string, testCaseId: string): Promise<TestCase[]> {
    await this.db
      .delete(testCases)
      .where(
        and(
          eq(testCases.id, testCaseId),
          eq(testCases.projectId, projectId),
          eq(testCases.repositoryId, repositoryId)
        )
      );
    return this.findAll(projectId, repositoryId);
  }

  private async createTestCaseIdPrefix(
    repositoryId: string,
    parentType?: TestCase["parentType"],
    parentId?: string
  ): Promise<string> {
    if (!parentType || !parentId) return "TC";

    const codes =
      parentType === "suite"
        ? await this.getSuiteCodePath(repositoryId, parentId)
        : await this.getScenarioCodePath(repositoryId, parentId);
    const prefix = codes.map(cleanCode).filter(Boolean).join("-") || "TC";

    return prefix.slice(0, 28).replace(/-$/g, "") || "TC";
  }

  private async getNextCaseSortOrder(repositoryId: string, parentType?: TestCase["parentType"], parentId?: string) {
    const where =
      parentType && parentId
        ? and(eq(testCases.repositoryId, repositoryId), eq(testCases.parentType, parentType), eq(testCases.parentId, parentId))
        : and(eq(testCases.repositoryId, repositoryId), isNull(testCases.parentType), isNull(testCases.parentId));
    const [{ value }] = await this.db.select({ value: count() }).from(testCases).where(where);
    return value;
  }

  private async getSuiteCodePath(repositoryId: string, suiteId: string): Promise<string[]> {
    const rows = await this.db.select().from(testSuites).where(eq(testSuites.repositoryId, repositoryId));
    const suiteById = new Map(rows.map((suite) => [suite.id, suite]));
    const codes: string[] = [];
    let current = suiteById.get(suiteId);

    while (current) {
      codes.unshift(current.code);
      current = current.parentSuiteId ? suiteById.get(current.parentSuiteId) : undefined;
    }

    return codes;
  }

  private async getScenarioCodePath(repositoryId: string, scenarioId: string): Promise<string[]> {
    const suiteRows = await this.db.select().from(testSuites).where(eq(testSuites.repositoryId, repositoryId));
    const scenarioRows = await this.db.select().from(testScenarios).where(eq(testScenarios.repositoryId, repositoryId));
    const suiteById = new Map(suiteRows.map((suite) => [suite.id, suite]));
    const scenarioById = new Map(scenarioRows.map((scenario) => [scenario.id, scenario]));
    const codes: string[] = [];
    let current = scenarioById.get(scenarioId);

    while (current) {
      codes.unshift(current.code);
      if (current.parentType === "scenario" && current.parentId) {
        current = scenarioById.get(current.parentId);
      } else {
        if (current.parentType === "suite" && current.parentId) {
          codes.unshift(...buildSuiteCodePath(current.parentId, suiteById));
        }
        current = undefined;
      }
    }

    return codes;
  }
}

function buildSuiteCodePath(suiteId: string, suiteById: Map<string, typeof testSuites.$inferSelect>) {
  const codes: string[] = [];
  let current = suiteById.get(suiteId);

  while (current) {
    codes.unshift(current.code);
    current = current.parentSuiteId ? suiteById.get(current.parentSuiteId) : undefined;
  }

  return codes;
}

function cleanCode(value: string) {
  return value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function toTestCase(row: typeof testCases.$inferSelect): TestCase {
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
