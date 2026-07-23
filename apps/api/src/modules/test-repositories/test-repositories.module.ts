import { Module } from "@nestjs/common";
import { TestRepositoriesController } from "./test-repositories.controller";
import { TestRepositoriesService } from "./test-repositories.service";

@Module({
  controllers: [TestRepositoriesController],
  providers: [TestRepositoriesService]
})
export class TestRepositoriesModule {}
