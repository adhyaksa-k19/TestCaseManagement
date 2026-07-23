import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import {
  testCaseCreateSchema,
  testCaseParentUpdateSchema,
  testCaseUpdateSchema,
  type TestCaseCreateInput,
  type TestCaseParentUpdateInput,
  type TestCaseUpdateInput
} from "@tcm/contracts";
import { TestCasesService } from "./test-cases.service";

@ApiTags("test-cases")
@Controller("projects/:projectId/test-cases")
export class TestCasesController {
  constructor(private readonly testCasesService: TestCasesService) {}

  @Get()
  findAll(@Param("projectId") projectId: string, @Query("repositoryId") repositoryId?: string) {
    return this.testCasesService.findAll(projectId, repositoryId);
  }

  @Post()
  create(
    @Param("projectId") projectId: string,
    @Query("repositoryId") repositoryId: string,
    @Body() body: TestCaseCreateInput
  ) {
    return this.testCasesService.create(projectId, repositoryId, testCaseCreateSchema.parse(body));
  }

  @Patch(":testCaseId/parent")
  updateParent(
    @Param("projectId") projectId: string,
    @Param("testCaseId") testCaseId: string,
    @Query("repositoryId") repositoryId: string,
    @Body() body: TestCaseParentUpdateInput
  ) {
    return this.testCasesService.updateParent(
      projectId,
      repositoryId,
      testCaseId,
      testCaseParentUpdateSchema.parse(body)
    );
  }

  @Patch(":testCaseId")
  update(
    @Param("projectId") projectId: string,
    @Param("testCaseId") testCaseId: string,
    @Query("repositoryId") repositoryId: string,
    @Body() body: TestCaseUpdateInput
  ) {
    return this.testCasesService.update(projectId, repositoryId, testCaseId, testCaseUpdateSchema.parse(body));
  }

  @Delete(":testCaseId")
  delete(
    @Param("projectId") projectId: string,
    @Param("testCaseId") testCaseId: string,
    @Query("repositoryId") repositoryId: string
  ) {
    return this.testCasesService.delete(projectId, repositoryId, testCaseId);
  }
}
