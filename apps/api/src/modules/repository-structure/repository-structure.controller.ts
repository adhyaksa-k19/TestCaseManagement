import { Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import {
  testScenarioCreateSchema,
  testScenarioParentUpdateSchema,
  testScenarioUpdateSchema,
  repositoryStructureReorderSchema,
  testSuiteCreateSchema,
  testSuiteParentUpdateSchema,
  testSuiteUpdateSchema,
  type RepositoryStructureReorderInput,
  type TestScenarioCreateInput,
  type TestScenarioParentUpdateInput,
  type TestScenarioUpdateInput,
  type TestSuiteCreateInput,
  type TestSuiteParentUpdateInput,
  type TestSuiteUpdateInput
} from "@tcm/contracts";
import { RepositoryStructureService } from "./repository-structure.service";

@ApiTags("repository-structure")
@Controller("test-repositories/:repositoryId")
export class RepositoryStructureController {
  constructor(private readonly repositoryStructureService: RepositoryStructureService) {}

  @Patch("structure/reorder")
  reorder(@Param("repositoryId") repositoryId: string, @Body() body: RepositoryStructureReorderInput) {
    return this.repositoryStructureService.reorder(repositoryId, repositoryStructureReorderSchema.parse(body));
  }

  @Get("test-suites")
  findSuites(@Param("repositoryId") repositoryId: string) {
    return this.repositoryStructureService.findSuites(repositoryId);
  }

  @Post("test-suites")
  createSuite(@Param("repositoryId") repositoryId: string, @Body() body: TestSuiteCreateInput) {
    return this.repositoryStructureService.createSuite(repositoryId, testSuiteCreateSchema.parse(body));
  }

  @Patch("test-suites/:suiteId/parent")
  updateSuiteParent(
    @Param("repositoryId") repositoryId: string,
    @Param("suiteId") suiteId: string,
    @Body() body: TestSuiteParentUpdateInput
  ) {
    return this.repositoryStructureService.updateSuiteParent(
      repositoryId,
      suiteId,
      testSuiteParentUpdateSchema.parse(body)
    );
  }

  @Patch("test-suites/:suiteId")
  updateSuite(
    @Param("repositoryId") repositoryId: string,
    @Param("suiteId") suiteId: string,
    @Body() body: TestSuiteUpdateInput
  ) {
    return this.repositoryStructureService.updateSuite(repositoryId, suiteId, testSuiteUpdateSchema.parse(body));
  }

  @Delete("test-suites/:suiteId")
  deleteSuite(@Param("repositoryId") repositoryId: string, @Param("suiteId") suiteId: string) {
    return this.repositoryStructureService.deleteSuite(repositoryId, suiteId);
  }

  @Get("test-scenarios")
  findScenarios(@Param("repositoryId") repositoryId: string) {
    return this.repositoryStructureService.findScenarios(repositoryId);
  }

  @Post("test-scenarios")
  createScenario(@Param("repositoryId") repositoryId: string, @Body() body: TestScenarioCreateInput) {
    return this.repositoryStructureService.createScenario(repositoryId, testScenarioCreateSchema.parse(body));
  }

  @Patch("test-scenarios/:scenarioId/parent")
  updateScenarioParent(
    @Param("repositoryId") repositoryId: string,
    @Param("scenarioId") scenarioId: string,
    @Body() body: TestScenarioParentUpdateInput
  ) {
    return this.repositoryStructureService.updateScenarioParent(
      repositoryId,
      scenarioId,
      testScenarioParentUpdateSchema.parse(body)
    );
  }

  @Patch("test-scenarios/:scenarioId")
  updateScenario(
    @Param("repositoryId") repositoryId: string,
    @Param("scenarioId") scenarioId: string,
    @Body() body: TestScenarioUpdateInput
  ) {
    return this.repositoryStructureService.updateScenario(repositoryId, scenarioId, testScenarioUpdateSchema.parse(body));
  }

  @Delete("test-scenarios/:scenarioId")
  deleteScenario(@Param("repositoryId") repositoryId: string, @Param("scenarioId") scenarioId: string) {
    return this.repositoryStructureService.deleteScenario(repositoryId, scenarioId);
  }
}
