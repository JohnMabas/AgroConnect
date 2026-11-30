import { describe, expect, it } from "vitest";
import {
  NOTIFICATION_CATEGORIES,
  notificationCategoryFilter,
  notificationCategoryTypes,
} from "@/lib/notification-categories";

describe("notification categories", () => {
  it("keeps category values and labels unique", () => {
    const values = NOTIFICATION_CATEGORIES.map((category) => category.value);
    const labels = NOTIFICATION_CATEGORIES.map((category) => category.label);

    expect(new Set(values).size).toBe(values.length);
    expect(new Set(labels).size).toBe(labels.length);
    expect(values).toContain("");
  });

  it("never lists the same backend type in two categories", () => {
    const seen = new Set<string>();
    for (const category of NOTIFICATION_CATEGORIES) {
      for (const type of category.types) {
        expect(seen.has(type), `${type} appears twice`).toBe(false);
        seen.add(type);
      }
    }
    expect(seen.size).toBeGreaterThan(0);
  });

  it("builds the backend notification_type query value", () => {
    expect(notificationCategoryFilter("")).toBeUndefined();
    expect(notificationCategoryFilter("unknown")).toBeUndefined();
    expect(notificationCategoryFilter("deliveries")).toBe(
      notificationCategoryTypes("deliveries").join(","),
    );
    expect(notificationCategoryFilter("deliveries")).toContain(",");
  });
});
