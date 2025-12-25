/**
 * In-memory cache for AI-generated task descriptions.
 * Keyed by (taskTitle + language) with a 10-minute TTL.
 */

export interface CacheEntry {
  description: string;
  timestamp: number;
  source: "ai" | "fallback";
}

// 10 minutes in milliseconds
export const CACHE_TTL_MS = 10 * 60 * 1000;

// Maximum cache size to prevent memory issues
export const MAX_CACHE_SIZE = 1000;

/**
 * Simple in-memory cache with TTL support.
 * Uses a Map for O(1) lookups and maintains insertion order for LRU eviction.
 */
class DescriptionCache {
  private cache: Map<string, CacheEntry>;
  private ttlMs: number;
  private maxSize: number;

  constructor(ttlMs: number = CACHE_TTL_MS, maxSize: number = MAX_CACHE_SIZE) {
    this.cache = new Map();
    this.ttlMs = ttlMs;
    this.maxSize = maxSize;
  }

  /**
   * Creates a normalized cache key from title and language.
   */
  createKey(title: string, language: string): string {
    return `${title.trim().toLowerCase()}::${language.toLowerCase()}`;
  }

  /**
   * Checks if an entry is expired.
   */
  private isExpired(entry: CacheEntry): boolean {
    return Date.now() - entry.timestamp > this.ttlMs;
  }

  /**
   * Gets a cached description if it exists and is not expired.
   * Returns null if not found or expired.
   */
  get(title: string, language: string): CacheEntry | null {
    const key = this.createKey(title, language);
    const entry = this.cache.get(key);

    if (!entry) {
      return null;
    }

    if (this.isExpired(entry)) {
      this.cache.delete(key);
      return null;
    }

    // Move to end for LRU behavior (most recently used)
    this.cache.delete(key);
    this.cache.set(key, entry);

    return entry;
  }

  /**
   * Sets a cached description with the current timestamp.
   */
  set(
    title: string,
    language: string,
    description: string,
    source: "ai" | "fallback"
  ): void {
    const key = this.createKey(title, language);

    // Evict oldest entries if cache is full
    if (this.cache.size >= this.maxSize && !this.cache.has(key)) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) {
        this.cache.delete(firstKey);
      }
    }

    // Remove existing entry to update its position
    this.cache.delete(key);

    this.cache.set(key, {
      description,
      timestamp: Date.now(),
      source,
    });
  }

  /**
   * Checks if a valid (non-expired) entry exists for the given key.
   */
  has(title: string, language: string): boolean {
    return this.get(title, language) !== null;
  }

  /**
   * Removes an entry from the cache.
   */
  delete(title: string, language: string): boolean {
    const key = this.createKey(title, language);
    return this.cache.delete(key);
  }

  /**
   * Clears all entries from the cache.
   */
  clear(): void {
    this.cache.clear();
  }

  /**
   * Removes all expired entries from the cache.
   * Returns the number of entries removed.
   */
  cleanup(): number {
    let removed = 0;
    for (const [key, entry] of this.cache.entries()) {
      if (this.isExpired(entry)) {
        this.cache.delete(key);
        removed++;
      }
    }
    return removed;
  }

  /**
   * Returns the current size of the cache.
   */
  size(): number {
    return this.cache.size;
  }

  /**
   * Returns cache statistics for monitoring.
   */
  getStats(): {
    size: number;
    maxSize: number;
    ttlMs: number;
    aiEntries: number;
    fallbackEntries: number;
  } {
    let aiEntries = 0;
    let fallbackEntries = 0;

    for (const entry of this.cache.values()) {
      if (!this.isExpired(entry)) {
        if (entry.source === "ai") {
          aiEntries++;
        } else {
          fallbackEntries++;
        }
      }
    }

    return {
      size: this.cache.size,
      maxSize: this.maxSize,
      ttlMs: this.ttlMs,
      aiEntries,
      fallbackEntries,
    };
  }
}

// Singleton instance for the application
let cacheInstance: DescriptionCache | null = null;

/**
 * Gets the singleton cache instance.
 * Creates it if it doesn't exist.
 */
export function getDescriptionCache(): DescriptionCache {
  if (!cacheInstance) {
    cacheInstance = new DescriptionCache();
  }
  return cacheInstance;
}

/**
 * Resets the cache instance (useful for testing).
 */
export function resetDescriptionCache(): void {
  if (cacheInstance) {
    cacheInstance.clear();
  }
  cacheInstance = null;
}

/**
 * Creates a new cache instance with custom settings (for testing).
 */
export function createDescriptionCache(
  ttlMs: number = CACHE_TTL_MS,
  maxSize: number = MAX_CACHE_SIZE
): DescriptionCache {
  return new DescriptionCache(ttlMs, maxSize);
}

export { DescriptionCache };
