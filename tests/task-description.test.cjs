require("ts-node/register/transpile-only");

const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const {
  CACHE_TTL_MS,
  clearCachedDescriptions,
  generateFallbackDescription,
  getCachedDescription,
  setCachedDescription,
} = require("../src/lib/ai/task-description");

afterEach(() => {
  clearCachedDescriptions();
});

test("generateFallbackDescription uses localized template", () => {
  const title = "Plan quarterly review";
  const description = generateFallbackDescription(title, "fr");

  assert.match(description, /Plan quarterly review/);
  assert.ok(description.startsWith("Concentrez-vous"));
});

test("getCachedDescription returns cached value before expiry", () => {
  const title = "Write release notes";
  const language = "en";
  const now = 1_000_000;

  setCachedDescription(title, language, "Cached description", now);

  const cached = getCachedDescription(title, language, now + 1);

  assert.equal(cached, "Cached description");
});

test("getCachedDescription returns null after expiry", () => {
  const title = "Refactor dashboard";
  const language = "en";
  const now = 2_000_000;

  setCachedDescription(title, language, "Cached description", now);

  const cached = getCachedDescription(title, language, now + CACHE_TTL_MS + 1);

  assert.equal(cached, null);
});
