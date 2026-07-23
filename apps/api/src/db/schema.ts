import { relations } from "drizzle-orm";
import { integer, jsonb, pgTable, text, timestamp, varchar } from "drizzle-orm/pg-core";

export const projects = pgTable("projects", {
  id: varchar("id", { length: 80 }).primaryKey(),
  code: varchar("code", { length: 12 }).notNull().unique(),
  name: varchar("name", { length: 160 }).notNull(),
  product: varchar("product", { length: 160 }).notNull(),
  corporate: varchar("corporate", { length: 160 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
});

export const testRepositories = pgTable("test_repositories", {
  id: varchar("id", { length: 80 }).primaryKey(),
  projectId: varchar("project_id", { length: 80 })
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 160 }).notNull(),
  description: text("description"),
  purpose: varchar("purpose", { length: 120 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
});

export const testCases = pgTable("test_cases", {
  id: varchar("id", { length: 32 }).primaryKey(),
  projectId: varchar("project_id", { length: 80 })
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  repositoryId: varchar("repository_id", { length: 80 })
    .notNull()
    .references(() => testRepositories.id, { onDelete: "cascade" }),
  parentType: varchar("parent_type", { length: 20 }),
  parentId: varchar("parent_id", { length: 80 }),
  title: text("title").notNull(),
  module: varchar("module", { length: 120 }).notNull(),
  owner: varchar("owner", { length: 120 }).notNull(),
  priority: varchar("priority", { length: 20 }).notNull(),
  status: varchar("status", { length: 20 }).notNull(),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  preconditions: text("preconditions"),
  steps: jsonb("steps")
    .$type<Array<{ id: string; action: string; dataUsed?: string; expectedResult: string }>>()
    .notNull()
    .default([]),
  sortOrder: integer("sort_order").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull()
});

export const testSuites = pgTable("test_suites", {
  id: varchar("id", { length: 80 }).primaryKey(),
  repositoryId: varchar("repository_id", { length: 80 })
    .notNull()
    .references(() => testRepositories.id, { onDelete: "cascade" }),
  code: varchar("code", { length: 32 }).notNull(),
  name: varchar("name", { length: 160 }).notNull(),
  parentSuiteId: varchar("parent_suite_id", { length: 80 }),
  sortOrder: integer("sort_order").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull()
});

export const testScenarios = pgTable("test_scenarios", {
  id: varchar("id", { length: 80 }).primaryKey(),
  repositoryId: varchar("repository_id", { length: 80 })
    .notNull()
    .references(() => testRepositories.id, { onDelete: "cascade" }),
  code: varchar("code", { length: 32 }).notNull(),
  name: varchar("name", { length: 160 }).notNull(),
  parentType: varchar("parent_type", { length: 20 }),
  parentId: varchar("parent_id", { length: 80 }),
  sortOrder: integer("sort_order").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull()
});

export const projectsRelations = relations(projects, ({ many }) => ({
  testRepositories: many(testRepositories),
  testCases: many(testCases)
}));

export const testRepositoriesRelations = relations(testRepositories, ({ one, many }) => ({
  project: one(projects, {
    fields: [testRepositories.projectId],
    references: [projects.id]
  }),
  testCases: many(testCases),
  testSuites: many(testSuites),
  testScenarios: many(testScenarios)
}));

export const testCasesRelations = relations(testCases, ({ one }) => ({
  project: one(projects, {
    fields: [testCases.projectId],
    references: [projects.id]
  }),
  repository: one(testRepositories, {
    fields: [testCases.repositoryId],
    references: [testRepositories.id]
  })
}));
