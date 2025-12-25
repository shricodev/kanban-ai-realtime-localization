import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import {
  createDescriptionCache,
  getDescriptionCache,
  resetDescriptionCache,
  CACHE_TTL_MS,
  MAX_CACHE_SIZE,
} from "./description-cache";

describe("description-cache", () => {
  beforeEach(() => {
    // Reset the singleton before each test
    resetDescriptionCache();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("DescriptionCache", () => {
    describe("basic operations", () => {
      it("should store and retrieve entries", () => {
        const cache = createDescriptionCache();
        cache.set("test title", "en", "test description", "ai");

        const entry = cache.get("test title", "en");
        expect(entry).not.toBeNull();
        expect(entry?.description).toBe("test description");
        expect(entry?.source).toBe("ai");
      });

      it("should return null for non-existent entries", () => {
        const cache = createDescriptionCache();
        const entry = cache.get("non-existent", "en");
        expect(entry).toBeNull();
      });

      it("should create consistent cache keys", () => {
        const cache = createDescriptionCache();
        cache.set("Test Title", "EN", "description", "ai");

        // Should find it with different case
        const entry = cache.get("test title", "en");
        expect(entry).not.toBeNull();
      });

      it("should track entry source correctly", () => {
        const cache = createDescriptionCache();
        cache.set("title1", "en", "ai description", "ai");
        cache.set("title2", "en", "fallback description", "fallback");

        expect(cache.get("title1", "en")?.source).toBe("ai");
        expect(cache.get("title2", "en")?.source).toBe("fallback");
      });
    });

    describe("TTL behavior", () => {
      it("should expire entries after TTL", () => {
        const ttlMs = 1000; // 1 second for testing
        const cache = createDescriptionCache(ttlMs);

        cache.set("test", "en", "description", "ai");
        expect(cache.get("test", "en")).not.toBeNull();

        // Advance time beyond TTL
        vi.advanceTimersByTime(ttlMs + 100);

        expect(cache.get("test", "en")).toBeNull();
      });

      it("should not expire entries before TTL", () => {
        const ttlMs = 1000;
        const cache = createDescriptionCache(ttlMs);

        cache.set("test", "en", "description", "ai");

        // Advance time but stay within TTL
        vi.advanceTimersByTime(ttlMs - 100);

        expect(cache.get("test", "en")).not.toBeNull();
      });

      it("should use default 10-minute TTL", () => {
        const cache = createDescriptionCache();
        cache.set("test", "en", "description", "ai");

        // Advance time to just before 10 minutes
        vi.advanceTimersByTime(CACHE_TTL_MS - 1000);
        expect(cache.get("test", "en")).not.toBeNull();

        // Advance time past 10 minutes
        vi.advanceTimersByTime(2000);
        expect(cache.get("test", "en")).toBeNull();
      });
    });

    describe("has method", () => {
      it("should return true for existing non-expired entries", () => {
        const cache = createDescriptionCache();
        cache.set("test", "en", "description", "ai");
        expect(cache.has("test", "en")).toBe(true);
      });

      it("should return false for non-existent entries", () => {
        const cache = createDescriptionCache();
        expect(cache.has("non-existent", "en")).toBe(false);
      });

      it("should return false for expired entries", () => {
        const cache = createDescriptionCache(1000);
        cache.set("test", "en", "description", "ai");

        vi.advanceTimersByTime(1500);
        expect(cache.has("test", "en")).toBe(false);
      });
    });

    describe("delete method", () => {
      it("should remove entries", () => {
        const cache = createDescriptionCache();
        cache.set("test", "en", "description", "ai");
        expect(cache.has("test", "en")).toBe(true);

        cache.delete("test", "en");
        expect(cache.has("test", "en")).toBe(false);
      });

      it("should return true when entry was deleted", () => {
        const cache = createDescriptionCache();
        cache.set("test", "en", "description", "ai");
        expect(cache.delete("test", "en")).toBe(true);
      });

      it("should return false when entry did not exist", () => {
        const cache = createDescriptionCache();
        expect(cache.delete("non-existent", "en")).toBe(false);
      });
    });

    describe("clear method", () => {
      it("should remove all entries", () => {
        const cache = createDescriptionCache();
        cache.set("test1", "en", "desc1", "ai");
        cache.set("test2", "en", "desc2", "fallback");
        cache.set("test3", "de", "desc3", "ai");

        expect(cache.size()).toBe(3);
        cache.clear();
        expect(cache.size()).toBe(0);
      });
    });

    describe("cleanup method", () => {
      it("should remove expired entries", () => {
        const cache = createDescriptionCache(1000);
        cache.set("test1", "en", "desc1", "ai");

        vi.advanceTimersByTime(500);
        cache.set("test2", "en", "desc2", "ai");

        vi.advanceTimersByTime(600); // test1 expired, test2 not

        const removed = cache.cleanup();
        expect(removed).toBe(1);
        expect(cache.has("test1", "en")).toBe(false);
        expect(cache.has("test2", "en")).toBe(true);
      });
    });

    describe("size method", () => {
      it("should return correct cache size", () => {
        const cache = createDescriptionCache();
        expect(cache.size()).toBe(0);

        cache.set("test1", "en", "desc1", "ai");
        expect(cache.size()).toBe(1);

        cache.set("test2", "en", "desc2", "ai");
        expect(cache.size()).toBe(2);
      });
    });

    describe("LRU eviction", () => {
      it("should evict oldest entries when max size exceeded", () => {
        const cache = createDescriptionCache(CACHE_TTL_MS, 3);

        cache.set("first", "en", "desc1", "ai");
        cache.set("second", "en", "desc2", "ai");
        cache.set("third", "en", "desc3", "ai");

        expect(cache.size()).toBe(3);

        // Add a fourth entry - should evict "first"
        cache.set("fourth", "en", "desc4", "ai");

        expect(cache.size()).toBe(3);
        expect(cache.has("first", "en")).toBe(false);
        expect(cache.has("second", "en")).toBe(true);
        expect(cache.has("third", "en")).toBe(true);
        expect(cache.has("fourth", "en")).toBe(true);
      });

      it("should update position on access (LRU)", () => {
        const cache = createDescriptionCache(CACHE_TTL_MS, 3);

        cache.set("first", "en", "desc1", "ai");
        cache.set("second", "en", "desc2", "ai");
        cache.set("third", "en", "desc3", "ai");

        // Access "first" to make it most recently used
        cache.get("first", "en");

        // Add fourth - should evict "second" (now oldest)
        cache.set("fourth", "en", "desc4", "ai");

        expect(cache.has("first", "en")).toBe(true);
        expect(cache.has("second", "en")).toBe(false);
        expect(cache.has("third", "en")).toBe(true);
        expect(cache.has("fourth", "en")).toBe(true);
      });
    });

    describe("getStats method", () => {
      it("should return correct statistics", () => {
        const cache = createDescriptionCache();

        cache.set("ai1", "en", "desc1", "ai");
        cache.set("ai2", "en", "desc2", "ai");
        cache.set("fallback1", "en", "desc3", "fallback");

        const stats = cache.getStats();
        expect(stats.size).toBe(3);
        expect(stats.maxSize).toBe(MAX_CACHE_SIZE);
        expect(stats.ttlMs).toBe(CACHE_TTL_MS);
        expect(stats.aiEntries).toBe(2);
        expect(stats.fallbackEntries).toBe(1);
      });

      it("should not count expired entries in stats", () => {
        const cache = createDescriptionCache(1000);

        cache.set("test1", "en", "desc1", "ai");
        vi.advanceTimersByTime(500);
        cache.set("test2", "en", "desc2", "fallback");
        vi.advanceTimersByTime(600); // test1 expired

        const stats = cache.getStats();
        expect(stats.aiEntries).toBe(0);
        expect(stats.fallbackEntries).toBe(1);
      });
    });
  });

  describe("singleton behavior", () => {
    it("should return the same instance", () => {
      const cache1 = getDescriptionCache();
      const cache2 = getDescriptionCache();
      expect(cache1).toBe(cache2);
    });

    it("should reset correctly", () => {
      const cache1 = getDescriptionCache();
      cache1.set("test", "en", "description", "ai");

      resetDescriptionCache();

      const cache2 = getDescriptionCache();
      expect(cache2.has("test", "en")).toBe(false);
    });
  });

  describe("edge cases", () => {
    it("should handle updating existing entries", () => {
      const cache = createDescriptionCache();
      cache.set("test", "en", "original", "ai");
      cache.set("test", "en", "updated", "fallback");

      const entry = cache.get("test", "en");
      expect(entry?.description).toBe("updated");
      expect(entry?.source).toBe("fallback");
    });

    it("should handle special characters in titles", () => {
      const cache = createDescriptionCache();
      cache.set("test with émojis 🎉", "en", "description", "ai");
      expect(cache.has("test with émojis 🎉", "en")).toBe(true);
    });

    it("should handle long titles", () => {
      const cache = createDescriptionCache();
      const longTitle = "a".repeat(1000);
      cache.set(longTitle, "en", "description", "ai");
      expect(cache.has(longTitle, "en")).toBe(true);
    });
  });
});
