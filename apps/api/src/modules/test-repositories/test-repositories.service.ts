import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { type TestRepository, type TestRepositoryCreateInput } from "@tcm/contracts";
import { count, desc, eq } from "drizzle-orm";
import { databaseToken, type Database } from "../../db/database.module";
import { projects, testCases, testRepositories, testScenarios, testSuites } from "../../db/schema";

@Injectable()
export class TestRepositoriesService {
  constructor(@Inject(databaseToken) private readonly db: Database) {}

  async findAll(projectId: string): Promise<TestRepository[]> {
    const rows = await this.db
      .select()
      .from(testRepositories)
      .where(eq(testRepositories.projectId, projectId))
      .orderBy(desc(testRepositories.updatedAt));

    return rows.map(toTestRepository);
  }

  async create(projectId: string, input: TestRepositoryCreateInput): Promise<TestRepository> {
    const [project] = await this.db.select().from(projects).where(eq(projects.id, projectId));
    if (!project) {
      throw new NotFoundException("Project not found");
    }

    const { duplicateFromRepositoryId, ...repositoryInput } = input;
    if (duplicateFromRepositoryId) {
      await this.findSourceRepository(projectId, duplicateFromRepositoryId);
    }

    const [{ value: repositoryCount }] = await this.db
      .select({ value: count() })
      .from(testRepositories)
      .where(eq(testRepositories.projectId, projectId));

    const now = new Date();
    const [created] = await this.db
      .insert(testRepositories)
      .values({
        ...repositoryInput,
        id: `${project.id}-${String(repositoryCount + 1).padStart(2, "0")}`,
        projectId,
        createdAt: now,
        updatedAt: now
      })
      .returning();

    if (duplicateFromRepositoryId) {
      await this.duplicateRepositoryStructure(projectId, project.code, duplicateFromRepositoryId, created.id);
    }

    return toTestRepository(created);
  }

  async update(repositoryId: string, input: TestRepositoryCreateInput): Promise<TestRepository> {
    const { duplicateFromRepositoryId, ...repositoryInput } = input;
    const [updated] = await this.db
      .update(testRepositories)
      .set({
        ...repositoryInput,
        updatedAt: new Date()
      })
      .where(eq(testRepositories.id, repositoryId))
      .returning();

    if (!updated) {
      throw new NotFoundException("Repository not found");
    }

    return toTestRepository(updated);
  }

  async delete(projectId: string, repositoryId: string): Promise<TestRepository[]> {
    await this.db.delete(testRepositories).where(eq(testRepositories.id, repositoryId));
    return this.findAll(projectId);
  }

  private async duplicateRepositoryStructure(
    projectId: string,
    projectCode: string,
    sourceRepositoryId: string,
    targetRepositoryId: string
  ) {
    await this.findSourceRepository(projectId, sourceRepositoryId);

    const sourceSuites = await this.db.select().from(testSuites).where(eq(testSuites.repositoryId, sourceRepositoryId));
    const suiteIdMap = new Map<string, string>();
    if (sourceSuites.length > 0) {
      await this.db.insert(testSuites).values(
        sourceSuites.map((suite) => {
          const targetId = suite.id.replace(sourceRepositoryId, targetRepositoryId).slice(0, 80);
          suiteIdMap.set(suite.id, targetId);
          return {
            id: targetId,
            repositoryId: targetRepositoryId,
            code: suite.code,
            name: suite.name,
            parentSuiteId: suite.parentSuiteId ? suite.parentSuiteId.replace(sourceRepositoryId, targetRepositoryId).slice(0, 80) : null,
            sortOrder: suite.sortOrder,
            updatedAt: new Date()
          };
        })
      );
    }

    const sourceScenarios = await this.db
      .select()
      .from(testScenarios)
      .where(eq(testScenarios.repositoryId, sourceRepositoryId));
    const scenarioIdMap = new Map<string, string>();
    if (sourceScenarios.length > 0) {
      await this.db.insert(testScenarios).values(
        sourceScenarios.map((scenario) => {
          const targetId = scenario.id.replace(sourceRepositoryId, targetRepositoryId).slice(0, 80);
          scenarioIdMap.set(scenario.id, targetId);
          return {
            id: targetId,
            repositoryId: targetRepositoryId,
            code: scenario.code,
            name: scenario.name,
            parentType: scenario.parentType,
            parentId: mapParentId(scenario.parentType, scenario.parentId, suiteIdMap, scenarioIdMap),
            sortOrder: scenario.sortOrder,
            updatedAt: new Date()
          };
        })
      );
    }

    const sourceTestCases = await this.db
      .select()
      .from(testCases)
      .where(eq(testCases.repositoryId, sourceRepositoryId))
      .orderBy(testCases.id);

    if (sourceTestCases.length === 0) return;

    const [{ value: currentTestCaseCount }] = await this.db
      .select({ value: count() })
      .from(testCases)
      .where(eq(testCases.projectId, projectId));

    const now = new Date();
    await this.db.insert(testCases).values(
      sourceTestCases.map((testCase, index) => ({
        title: testCase.title,
        module: testCase.module,
        owner: testCase.owner,
        priority: testCase.priority,
        status: testCase.status,
        tags: testCase.tags,
        preconditions: testCase.preconditions,
        steps: testCase.steps,
        parentType: testCase.parentType,
        parentId: mapParentId(testCase.parentType, testCase.parentId, suiteIdMap, scenarioIdMap),
        id: `${projectCode}-${String(currentTestCaseCount + index + 1).padStart(3, "0")}`,
        projectId,
        repositoryId: targetRepositoryId,
        sortOrder: testCase.sortOrder,
        updatedAt: now
      }))
    );
  }

  private async findSourceRepository(projectId: string, sourceRepositoryId: string) {
    const [sourceRepository] = await this.db
      .select()
      .from(testRepositories)
      .where(eq(testRepositories.id, sourceRepositoryId));

    if (!sourceRepository || sourceRepository.projectId !== projectId) {
      throw new NotFoundException("Source repository not found");
    }

    return sourceRepository;
  }
}

function mapParentId(
  parentType: string | null,
  parentId: string | null,
  suiteIdMap: Map<string, string>,
  scenarioIdMap: Map<string, string>
) {
  if (!parentType || !parentId) return null;
  return parentType === "suite" ? suiteIdMap.get(parentId) ?? parentId : scenarioIdMap.get(parentId) ?? parentId;
}

function toTestRepository(row: typeof testRepositories.$inferSelect): TestRepository {
  return {
    id: row.id,
    projectId: row.projectId,
    name: row.name,
    description: row.description ?? undefined,
    purpose: row.purpose ?? undefined,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  };
}
