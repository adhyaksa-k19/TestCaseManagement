import { Module } from "@nestjs/common";
import { DatabaseModule } from "../db/database.module";
import { ProjectsModule } from "./projects/projects.module";
import { RepositoryStructureModule } from "./repository-structure/repository-structure.module";
import { TestCasesModule } from "./test-cases/test-cases.module";
import { TestRepositoriesModule } from "./test-repositories/test-repositories.module";

@Module({
  imports: [DatabaseModule, ProjectsModule, TestRepositoriesModule, RepositoryStructureModule, TestCasesModule]
})
export class AppModule {}
