import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { type Project, type ProjectCreateInput } from "@tcm/contracts";
import { eq } from "drizzle-orm";
import { databaseToken, type Database } from "../../db/database.module";
import { projects } from "../../db/schema";

@Injectable()
export class ProjectsService {
  constructor(@Inject(databaseToken) private readonly db: Database) {}

  async findAll(): Promise<Project[]> {
    return this.db.select(projectColumns).from(projects).orderBy(projects.name);
  }

  async findOne(projectId: string): Promise<Project> {
    const [project] = await this.db.select(projectColumns).from(projects).where(eq(projects.id, projectId));
    if (!project) throw new NotFoundException("Project not found");
    return project;
  }

  async create(input: ProjectCreateInput): Promise<Project> {
    const currentProjects = await this.findAll();
    const project: Project = {
      ...input,
      code: input.code.toUpperCase(),
      id: createProjectId(input.name, currentProjects)
    };

    const [created] = await this.db.insert(projects).values(project).returning(projectColumns);
    return created;
  }

  async update(projectId: string, input: ProjectCreateInput): Promise<Project> {
    await this.findOne(projectId);
    const [updated] = await this.db
      .update(projects)
      .set({
        code: input.code.toUpperCase(),
        name: input.name,
        product: input.product,
        corporate: input.corporate,
        updatedAt: new Date()
      })
      .where(eq(projects.id, projectId))
      .returning(projectColumns);

    return updated;
  }

  async remove(projectId: string): Promise<Project[]> {
    const currentProjects = await this.findAll();
    if (currentProjects.length <= 1) {
      throw new BadRequestException("At least one project is required");
    }

    await this.db.delete(projects).where(eq(projects.id, projectId));
    return this.findAll();
  }
}

const projectColumns = {
  id: projects.id,
  code: projects.code,
  name: projects.name,
  product: projects.product,
  corporate: projects.corporate
};

function createProjectId(name: string, currentProjects: Project[]) {
  const baseId =
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "project";
  let candidate = baseId;
  let index = 2;

  while (currentProjects.some((project) => project.id === candidate)) {
    candidate = `${baseId}-${index}`;
    index += 1;
  }

  return candidate;
}
