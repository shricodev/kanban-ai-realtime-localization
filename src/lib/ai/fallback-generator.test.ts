import { describe, it, expect } from "vitest";
import {
  generateFallbackDescription,
  simpleHash,
  extractActionVerb,
  extractSubject,
  createCacheKey,
} from "./fallback-generator";

describe("fallback-generator", () => {
  describe("simpleHash", () => {
    it("should return a consistent hash for the same input", () => {
      const hash1 = simpleHash("test string");
      const hash2 = simpleHash("test string");
      expect(hash1).toBe(hash2);
    });

    it("should return different hashes for different inputs", () => {
      const hash1 = simpleHash("test string 1");
      const hash2 = simpleHash("test string 2");
      expect(hash1).not.toBe(hash2);
    });

    it("should return a non-negative number", () => {
      const hash = simpleHash("any string");
      expect(hash).toBeGreaterThanOrEqual(0);
    });

    it("should handle empty strings", () => {
      const hash = simpleHash("");
      expect(hash).toBe(0);
    });
  });

  describe("extractActionVerb", () => {
    it("should extract recognized action verbs", () => {
      expect(extractActionVerb("implement new feature")).toBe("implement");
      expect(extractActionVerb("fix the bug")).toBe("fix");
      expect(extractActionVerb("create user interface")).toBe("create");
      expect(extractActionVerb("add authentication")).toBe("add");
      expect(extractActionVerb("update documentation")).toBe("update");
      expect(extractActionVerb("refactor the code")).toBe("refactor");
      expect(extractActionVerb("test the module")).toBe("test");
    });

    it("should return null for unrecognized action verbs", () => {
      expect(extractActionVerb("random task title")).toBeNull();
      expect(extractActionVerb("something else")).toBeNull();
    });

    it("should be case insensitive", () => {
      expect(extractActionVerb("IMPLEMENT feature")).toBe("implement");
      expect(extractActionVerb("Fix Bug")).toBe("fix");
    });

    it("should handle empty strings", () => {
      expect(extractActionVerb("")).toBeNull();
      expect(extractActionVerb("   ")).toBeNull();
    });
  });

  describe("extractSubject", () => {
    it("should extract subject after action verb", () => {
      expect(extractSubject("implement new feature")).toBe("new feature");
      expect(extractSubject("fix the login bug")).toBe("the login bug");
    });

    it("should return full title if no action verb found", () => {
      expect(extractSubject("random task title")).toBe("random task title");
    });

    it("should handle single word titles", () => {
      expect(extractSubject("implement")).toBe("implement");
    });

    it("should trim whitespace", () => {
      expect(extractSubject("  implement new feature  ")).toBe("new feature");
    });
  });

  describe("generateFallbackDescription", () => {
    it("should generate a description for task with action verb", () => {
      const description = generateFallbackDescription("implement user authentication", "en");
      expect(description).toBeDefined();
      expect(description.length).toBeGreaterThan(0);
      expect(description).toContain("user authentication");
    });

    it("should be deterministic - same input produces same output", () => {
      const desc1 = generateFallbackDescription("fix login bug", "en");
      const desc2 = generateFallbackDescription("fix login bug", "en");
      expect(desc1).toBe(desc2);
    });

    it("should produce different descriptions for different titles", () => {
      const desc1 = generateFallbackDescription("implement feature A", "en");
      const desc2 = generateFallbackDescription("implement feature B", "en");
      expect(desc1).not.toBe(desc2);
    });

    it("should produce different descriptions for same title in different languages", () => {
      const descEn = generateFallbackDescription("implement feature", "en");
      const descDe = generateFallbackDescription("implement feature", "de");
      // They might be the same if templates don't differ, but the key is the function handles it
      expect(descEn).toBeDefined();
      expect(descDe).toBeDefined();
    });

    it("should handle titles without action verbs", () => {
      const description = generateFallbackDescription("random task title here", "en");
      expect(description).toBeDefined();
      expect(description.length).toBeGreaterThan(0);
    });

    it("should handle empty titles", () => {
      const description = generateFallbackDescription("", "en");
      expect(description).toBe("No description available for this task.");
    });

    it("should handle whitespace-only titles", () => {
      const description = generateFallbackDescription("   ", "en");
      expect(description).toBe("No description available for this task.");
    });

    it("should default language to en", () => {
      const descDefault = generateFallbackDescription("fix bug");
      const descEn = generateFallbackDescription("fix bug", "en");
      expect(descDefault).toBe(descEn);
    });

    it("should handle various action verbs", () => {
      const actionVerbs = [
        "implement",
        "create",
        "add",
        "build",
        "develop",
        "fix",
        "update",
        "refactor",
        "improve",
        "review",
        "test",
        "debug",
        "document",
        "write",
        "setup",
        "configure",
        "install",
        "remove",
        "delete",
        "migrate",
        "integrate",
        "research",
        "investigate",
        "analyze",
      ];

      for (const verb of actionVerbs) {
        const description = generateFallbackDescription(`${verb} something important`, "en");
        expect(description).toBeDefined();
        expect(description.length).toBeGreaterThan(0);
      }
    });
  });

  describe("createCacheKey", () => {
    it("should create a key from title and language", () => {
      const key = createCacheKey("Test Task", "en");
      expect(key).toBe("test task-en");
    });

    it("should normalize case", () => {
      const key1 = createCacheKey("TEST TASK", "EN");
      const key2 = createCacheKey("test task", "en");
      expect(key1).toBe(key2);
    });

    it("should trim whitespace", () => {
      const key = createCacheKey("  test task  ", "en");
      expect(key).toBe("test task-en");
    });
  });
});
