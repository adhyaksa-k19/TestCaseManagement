import { Module } from "@nestjs/common";
import { RepositoryStructureController } from "./repository-structure.controller";
import { RepositoryStructureService } from "./repository-structure.service";

@Module({
  controllers: [RepositoryStructureController],
  providers: [RepositoryStructureService]
})
export class RepositoryStructureModule {}
