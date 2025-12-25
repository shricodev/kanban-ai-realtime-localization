const CACHE_TTL_MS = 10 * 60 * 1000;

type CacheEntry = {
  value: string;
  expiresAt: number;
};

const descriptionCache = new Map<string, CacheEntry>();

const languageTemplates: Record<string, string> = {
  en: "Focus on the key steps needed to complete \"{title}\".",
  fr: "Concentrez-vous sur les étapes clés pour terminer \"{title}\".",
  de: "Konzentrieren Sie sich auf die wichtigsten Schritte für \"{title}\".",
  cs: "Zaměřte se na hlavní kroky pro dokončení \"{title}\".",
};

const normalizeLanguage = (language?: string) =>
  (language ?? "en").split("-")[0].toLowerCase();

const normalizeTitle = (title: string) => title.trim().toLowerCase();

const buildCacheKey = (title: string, language?: string) =>
  `${normalizeTitle(title)}::${normalizeLanguage(language)}`;

export const getCachedDescription = (
  title: string,
  language?: string,
  now: number = Date.now(),
) => {
  const key = buildCacheKey(title, language);
  const entry = descriptionCache.get(key);

  if (!entry) {
    return null;
  }

  if (entry.expiresAt <= now) {
    descriptionCache.delete(key);
    return null;
  }

  return entry.value;
};

export const setCachedDescription = (
  title: string,
  language: string | undefined,
  description: string,
  now: number = Date.now(),
) => {
  const key = buildCacheKey(title, language);
  descriptionCache.set(key, {
    value: description,
    expiresAt: now + CACHE_TTL_MS,
  });
};

export const clearCachedDescriptions = () => {
  descriptionCache.clear();
};

export const generateFallbackDescription = (
  title: string,
  language?: string,
) => {
  const normalizedLanguage = normalizeLanguage(language);
  const template = languageTemplates[normalizedLanguage] ?? languageTemplates.en;
  const normalizedTitle = title.trim() || "this task";
  return template.replace("{title}", normalizedTitle);
};

export { CACHE_TTL_MS };
