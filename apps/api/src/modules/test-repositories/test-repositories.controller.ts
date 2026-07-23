import { Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { testRepositoryCreateSchema, type TestRepositoryCreateInput } from "@tcm/contracts";
import { TestRepositoriesService } from "./test-repositories.service";

@ApiTags("test-repositories")
@Controller("projects/:projectId/test-repositories")
export class TestRepositoriesController {
  constructor(private readonly testRepositoriesService: TestRepositoriesService) {}

  @Get()
  findAll(@Param("projectId") projectId: string) {
    return this.testRepositoriesService.findAll(projectId);
  }

  @Post()
  create(@Param("projectId") projectId: string, @Body() body: TestRepositoryCreateInput) {
    return this.testRepositoriesService.create(projectId, testRepositoryCreateSchema.parse(body));
  }

  @Patch(":repositoryId")
  update(@Param("repositoryId") repositoryId: string, @Body() body: TestRepositoryCreateInput) {
    return this.testRepositoriesService.update(repositoryId, testRepositoryCreateSchema.parse(body));
  }

  @Delete(":repositoryId")
  delete(@Param("projectId") projectId: string, @Param("repositoryId") repositoryId: string) {
    return this.testRepositoriesService.delete(projectId, repositoryId);
  }
}
