import { z } from "zod";

export const projectSchema = z.object({
  id: z.string(),
  code: z.string().min(2, "Code is required").max(12).transform((value) => value.toUpperCase()),
  name: z.string().min(2, "Project name is required"),
  product: z.string().min(2, "Product is required"),
  corporate: z.string().min(2, "Corporate is required")
});

export const projectCreateSchema = projectSchema.omit({
  id: true
});

export const testCasePrioritySchema = z.enum(["low", "medium", "high", "critical"]);
export const testCaseStatusSchema = z.enum(["draft", "ready", "blocked", "passed", "failed"]);

export const testRepositorySchema = z.object({
  id: z.string(),
  projectId: z.string(),
  name: z.string().min(2, "Repository name is required"),
  description: z.string().optional(),
  purpose: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string()
});

export const testRepositoryCreateSchema = testRepositorySchema.omit({
  id: true,
  projectId: true,
  createdAt: true,
  updatedAt: true
}).extend({
  duplicateFromRepositoryId: z.string().optional()
});

export const testStepSchema = z.object({
  id: z.string(),
  action: z.string().default(""),
  dataUsed: z.string().default(""),
  expectedResult: z.string().default("")
});

export const testSuiteSchema = z.object({
  id: z.string(),
  repositoryId: z.string(),
  code: z.string().min(1, "Code is required").max(32).transform((value) => value.toUpperCase()),
  name: z.string().min(2, "Name is required"),
  parentSuiteId: z.string().optional(),
  sortOrder: z.number().default(0),
  updatedAt: z.string()
});

export const testSuiteCreateSchema = testSuiteSchema.omit({
  id: true,
  repositoryId: true,
  sortOrder: true,
  updatedAt: true
});

export const testSuiteParentUpdateSchema = z.object({
  parentSuiteId: z.string().optional()
});

export const testSuiteUpdateSchema = testSuiteCreateSchema;

export const testScenarioParentTypeSchema = z.enum(["suite", "scenario"]);

export const testScenarioSchema = z.object({
  id: z.string(),
  repositoryId: z.string(),
  code: z.string().min(1, "Code is required").max(32).transform((value) => value.toUpperCase()),
  name: z.string().min(2, "Name is required"),
  parentType: testScenarioParentTypeSchema.optional(),
  parentId: z.string().optional(),
  sortOrder: z.number().default(0),
  updatedAt: z.string()
});

export const testScenarioCreateSchema = testScenarioSchema.omit({
  id: true,
  repositoryId: true,
  sortOrder: true,
  updatedAt: true
});

export const testScenarioParentUpdateSchema = z.object({
  parentType: testScenarioParentTypeSchema.optional(),
  parentId: z.string().optional()
});

export const testScenarioUpdateSchema = testScenarioCreateSchema;

export const testCaseParentTypeSchema = z.enum(["suite", "scenario"]);

export const testCaseSchema = z.object({
  id: z.string(),
  repositoryId: z.string(),
  parentType: testCaseParentTypeSchema.optional(),
  parentId: z.string().optional(),
  title: z.string().min(1, "Title is required"),
  module: z.string().default(""),
  owner: z.string().default(""),
  priority: testCasePrioritySchema.default("medium"),
  status: testCaseStatusSchema.default("draft"),
  tags: z.array(z.string()).default([]),
  preconditions: z.string().optional(),
  steps: z.array(testStepSchema).default([]),
  sortOrder: z.number().default(0),
  updatedAt: z.string()
});

export const testCaseCreateSchema = testCaseSchema.omit({
  id: true,
  repositoryId: true,
  sortOrder: true,
  updatedAt: true
});

export const testCaseParentUpdateSchema = z.object({
  parentType: testCaseParentTypeSchema.optional(),
  parentId: z.string().optional()
});

export const testCaseUpdateSchema = testCaseCreateSchema;

export const repositoryStructureReorderItemSchema = z.object({
  kind: z.enum(["suite", "scenario", "case"]),
  id: z.string(),
  parentSuiteId: z.string().optional(),
  parentType: z.enum(["suite", "scenario"]).optional(),
  parentId: z.string().optional(),
  sortOrder: z.number()
});

export const repositoryStructureReorderSchema = z.object({
  items: z.array(repositoryStructureReorderItemSchema)
});

export type Project = z.infer<typeof projectSchema>;
export type ProjectCreateInput = z.infer<typeof projectCreateSchema>;
export type TestRepository = z.infer<typeof testRepositorySchema>;
export type TestRepositoryCreateInput = z.infer<typeof testRepositoryCreateSchema>;
export type TestSuite = z.infer<typeof testSuiteSchema>;
export type TestSuiteCreateInput = z.infer<typeof testSuiteCreateSchema>;
export type TestSuiteParentUpdateInput = z.infer<typeof testSuiteParentUpdateSchema>;
export type TestSuiteUpdateInput = z.infer<typeof testSuiteUpdateSchema>;
export type TestScenarioParentType = z.infer<typeof testScenarioParentTypeSchema>;
export type TestScenario = z.infer<typeof testScenarioSchema>;
export type TestScenarioCreateInput = z.infer<typeof testScenarioCreateSchema>;
export type TestScenarioParentUpdateInput = z.infer<typeof testScenarioParentUpdateSchema>;
export type TestScenarioUpdateInput = z.infer<typeof testScenarioUpdateSchema>;
export type TestCaseParentType = z.infer<typeof testCaseParentTypeSchema>;
export type TestCasePriority = z.infer<typeof testCasePrioritySchema>;
export type TestCaseStatus = z.infer<typeof testCaseStatusSchema>;
export type TestStep = z.infer<typeof testStepSchema>;
export type TestCase = z.infer<typeof testCaseSchema>;
export type TestCaseCreateInput = z.infer<typeof testCaseCreateSchema>;
export type TestCaseParentUpdateInput = z.infer<typeof testCaseParentUpdateSchema>;
export type TestCaseUpdateInput = z.infer<typeof testCaseUpdateSchema>;
export type RepositoryStructureReorderInput = z.infer<typeof repositoryStructureReorderSchema>;

export const sampleProjects: Project[] = [
  {
    id: "core-platform",
    code: "CORE",
    name: "Core Platform",
    product: "Internal QA",
    corporate: "XCC Corporate"
  },
  {
    id: "customer-portal",
    code: "PORT",
    name: "Customer Portal",
    product: "Web Product",
    corporate: "XCC Corporate"
  },
  {
    id: "mobile-suite",
    code: "MOB",
    name: "Mobile Suite",
    product: "Mobile Product",
    corporate: "XCC Corporate"
  }
];

export const sampleTestRepositories: TestRepository[] = [
  {
    id: "core-platform-main",
    projectId: "core-platform",
    name: "Main Regression Repository",
    description: "Baseline test case untuk flow utama platform internal.",
    purpose: "regression",
    createdAt: "2026-07-18T00:00:00.000Z",
    updatedAt: "2026-07-18T00:00:00.000Z"
  },
  {
    id: "customer-portal-revamp",
    projectId: "customer-portal",
    name: "Portal Revamp Repository",
    description: "Repository untuk scenario revamp customer portal.",
    purpose: "revamp",
    createdAt: "2026-07-18T00:00:00.000Z",
    updatedAt: "2026-07-18T00:00:00.000Z"
  },
  {
    id: "mobile-suite-main",
    projectId: "mobile-suite",
    name: "Mobile Scenario Repository",
    description: "Scenario khusus mobile release dan feedback flow.",
    purpose: "scenario",
    createdAt: "2026-07-18T00:00:00.000Z",
    updatedAt: "2026-07-18T00:00:00.000Z"
  }
];

export const sampleTestCases: TestCase[] = [
  {
    id: "TC-AUTH-001",
    repositoryId: "core-platform-main",
    parentType: "suite",
    parentId: "core-platform-main-auth",
    title: "Login succeeds with valid credentials",
    module: "Authentication",
    owner: "QA Core",
    priority: "critical",
    status: "ready",
    tags: ["smoke", "regression"],
    preconditions: "User account is active and email is verified.",
    steps: [
      {
        id: "step-1",
        action: "Open the login page and enter valid email and password.",
        dataUsed: "Verified user account.",
        expectedResult: "The user is authenticated and redirected to the dashboard."
      }
    ],
    sortOrder: 0,
    updatedAt: "2026-07-18T00:00:00.000Z"
  },
  {
    id: "TC-PROJ-002",
    repositoryId: "core-platform-main",
    parentType: "suite",
    parentId: "core-platform-main-project",
    title: "Create project with required fields",
    module: "Project",
    owner: "QA Product",
    priority: "high",
    status: "draft",
    tags: ["project"],
    preconditions: "User has project creation permission.",
    steps: [
      {
        id: "step-1",
        action: "Fill project name, key, and description, then submit.",
        dataUsed: "New project profile.",
        expectedResult: "A new project appears in the project list."
      }
    ],
    sortOrder: 1,
    updatedAt: "2026-07-18T00:00:00.000Z"
  }
];
