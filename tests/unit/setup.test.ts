import { describe, expect, it } from "vitest";

import {
  APPLICATION_STATUSES,
} from "@/lib/validations/application";

describe("Vitest configuration", () => {
  it("runs automated tests successfully", () => {
    expect(2 + 2).toBe(4);
  });

  it("supports TypeScript", () => {
    const projectName: string = "JobTrack UK";

    expect(projectName).toBe("JobTrack UK");
  });

  it("supports asynchronous operations", async () => {
    const result = await Promise.resolve(true);

    expect(result).toBe(true);
  });

  it("resolves the project import alias", () => {
    expect(APPLICATION_STATUSES).toContain("Applied");
  });
});
