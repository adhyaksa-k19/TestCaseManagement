import { describe, expect, it } from "vitest";
import { sampleTestCases, testCaseCreateSchema } from "./index";

describe("test case contracts", () => {
  it("accepts the sample create payload", () => {
    const sample = sampleTestCases[0];
    const payload = {
      title: sample.title,
      module: sample.module,
      owner: sample.owner,
      priority: sample.priority,
      status: sample.status,
      tags: sample.tags,
      preconditions: sample.preconditions,
      steps: sample.steps
    };
    expect(testCaseCreateSchema.safeParse(payload).success).toBe(true);
  });

  it("accepts a title-only create payload", () => {
    const parsed = testCaseCreateSchema.parse({ title: "Login failed" });

    expect(parsed.module).toBe("");
    expect(parsed.owner).toBe("");
    expect(parsed.priority).toBe("medium");
    expect(parsed.status).toBe("draft");
    expect(parsed.steps).toEqual([]);
  });
});
