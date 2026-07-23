import { Inject, Injectable, OnModuleInit } from "@nestjs/common";
import { sampleProjects, sampleTestCases, sampleTestRepositories } from "@tcm/contracts";
import { count, eq } from "drizzle-orm";
import { databaseToken, type Database } from "./database.module";
import { projects, testCases, testRepositories } from "./schema";

@Injectable()
export class SeedService implements OnModuleInit {
  constructor(@Inject(databaseToken) private readonly db: Database) {}

  async onModuleInit() {
    const [{ value: projectCount }] = await this.db.select({ value: count() }).from(projects);
    if (projectCount === 0) {
      await this.db.insert(projects).values(sampleProjects);
    }

    const [{ value: repositoryCount }] = await this.db.select({ value: count() }).from(testRepositories);
    if (repositoryCount === 0) {
      await this.db.insert(testRepositories).values(
        sampleTestRepositories.map((repository) => ({
          ...repository,
          createdAt: new Date(repository.createdAt),
          updatedAt: new Date(repository.updatedAt)
        }))
      );
    }

    const [{ value: testCaseCount }] = await this.db.select({ value: count() }).from(testCases);
    if (testCaseCount === 0) {
      await this.db.insert(testCases).values(
        sampleTestCases.map((testCase) => ({
          ...testCase,
          projectId: "core-platform",
          repositoryId: "core-platform-main",
          updatedAt: new Date(testCase.updatedAt)
        }))
      );

      await this.db.insert(testCases).values([
        {
          ...sampleTestCases[0],
          id: "PORT-001",
          projectId: "customer-portal",
          repositoryId: "customer-portal-revamp",
          title: "Customer can reset password from portal",
          module: "Account",
          owner: "QA Portal",
          tags: ["portal", "regression"],
          updatedAt: new Date(sampleTestCases[0].updatedAt)
        },
        {
          ...sampleTestCases[1],
          id: "MOB-001",
          projectId: "mobile-suite",
          repositoryId: "mobile-suite-main",
          title: "Mobile user can submit crash feedback",
          module: "Feedback",
          owner: "QA Mobile",
          priority: "medium",
          tags: ["mobile"],
          updatedAt: new Date(sampleTestCases[1].updatedAt)
        }
      ]);
    }

    await this.db
      .update(projects)
      .set({ updatedAt: new Date() })
      .where(eq(projects.id, sampleProjects[0].id));
  }
}
