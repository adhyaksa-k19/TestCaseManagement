import { Body, Controller, Delete, Get, Param, Post, Put } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { projectCreateSchema, projectSchema, type Project, type ProjectCreateInput } from "@tcm/contracts";
import { ProjectsService } from "./projects.service";

@ApiTags("projects")
@Controller("projects")
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get()
  findAll() {
    return this.projectsService.findAll();
  }

  @Post()
  create(@Body() body: ProjectCreateInput) {
    return this.projectsService.create(projectCreateSchema.parse(body));
  }

  @Put(":projectId")
  update(@Param("projectId") projectId: string, @Body() body: Project) {
    return this.projectsService.update(projectId, projectSchema.omit({ id: true }).parse(body));
  }

  @Delete(":projectId")
  remove(@Param("projectId") projectId: string) {
    return this.projectsService.remove(projectId);
  }
}
