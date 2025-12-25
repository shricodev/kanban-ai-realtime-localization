/**
 * Deterministic fallback generator for AI task descriptions.
 * Used when OpenAI credentials are missing or the external call fails.
 */

// Templates for different task action verbs
const ACTION_TEMPLATES: Record<string, string[]> = {
  // Development actions
  implement: [
    "Develop and implement the functionality for {subject}. Ensure proper testing and documentation.",
    "Build the {subject} feature following best practices and coding standards.",
  ],
  create: [
    "Create {subject} with attention to quality and maintainability.",
    "Design and create {subject} ensuring it meets requirements.",
  ],
  add: [
    "Add {subject} to the project. Verify integration with existing components.",
    "Incorporate {subject} into the codebase with proper validation.",
  ],
  build: [
    "Build {subject} with a focus on reliability and performance.",
    "Construct {subject} following the established architecture patterns.",
  ],
  develop: [
    "Develop {subject} with comprehensive error handling and edge case coverage.",
    "Work on developing {subject} with attention to code quality.",
  ],

  // Fix/Update actions
  fix: [
    "Identify and fix the issue with {subject}. Add tests to prevent regression.",
    "Debug and resolve the problem in {subject}. Document the root cause.",
  ],
  update: [
    "Update {subject} to meet current requirements. Ensure backward compatibility.",
    "Modify {subject} as needed while maintaining existing functionality.",
  ],
  refactor: [
    "Refactor {subject} to improve code quality and maintainability.",
    "Restructure {subject} for better performance and readability.",
  ],
  improve: [
    "Enhance {subject} for better user experience and performance.",
    "Optimize {subject} to meet higher quality standards.",
  ],

  // Review/Test actions
  review: [
    "Review {subject} for correctness, security, and adherence to standards.",
    "Examine {subject} and provide feedback on improvements.",
  ],
  test: [
    "Write and execute tests for {subject}. Ensure adequate coverage.",
    "Validate {subject} through comprehensive testing procedures.",
  ],
  debug: [
    "Debug {subject} to identify and resolve any issues.",
    "Investigate {subject} to find and fix the underlying problem.",
  ],

  // Documentation actions
  document: [
    "Document {subject} with clear explanations and examples.",
    "Create documentation for {subject} covering usage and implementation.",
  ],
  write: [
    "Write {subject} following project guidelines and conventions.",
    "Author {subject} with clarity and completeness.",
  ],

  // Setup/Configuration actions
  setup: [
    "Set up {subject} with proper configuration and dependencies.",
    "Configure {subject} for optimal performance in the environment.",
  ],
  configure: [
    "Configure {subject} according to project requirements.",
    "Set up configuration for {subject} with appropriate settings.",
  ],
  install: [
    "Install and configure {subject} in the project environment.",
    "Set up {subject} with necessary dependencies and configurations.",
  ],

  // Remove/Delete actions
  remove: [
    "Remove {subject} safely, ensuring no breaking changes to dependent code.",
    "Delete {subject} and update any references accordingly.",
  ],
  delete: [
    "Delete {subject} and clean up any related resources.",
    "Remove {subject} while maintaining system integrity.",
  ],

  // Migration/Integration actions
  migrate: [
    "Migrate {subject} to the new system with data integrity verification.",
    "Transfer {subject} while ensuring compatibility and correctness.",
  ],
  integrate: [
    "Integrate {subject} with existing systems and verify proper communication.",
    "Connect {subject} to the current architecture seamlessly.",
  ],

  // Research/Investigation actions
  research: [
    "Research {subject} and document findings and recommendations.",
    "Investigate {subject} to gather insights for decision-making.",
  ],
  investigate: [
    "Investigate {subject} thoroughly and report findings.",
    "Analyze {subject} to understand the current state and issues.",
  ],
  analyze: [
    "Analyze {subject} and provide insights based on the findings.",
    "Examine {subject} to identify patterns and opportunities.",
  ],
};

// Generic templates when no action verb matches
const GENERIC_TEMPLATES = [
  "Complete the task: {title}. Ensure quality and thoroughness.",
  "Work on {title}. Follow project guidelines and best practices.",
  "Address {title} with attention to detail and proper implementation.",
  "Handle {title} according to project requirements and standards.",
];

// Language-specific greetings/prefixes (optional enhancement)
const LANGUAGE_PREFIXES: Record<string, string> = {
  en: "",
  es: "", // Spanish
  fr: "", // French
  de: "", // German
  pt: "", // Portuguese
  it: "", // Italian
  nl: "", // Dutch
  pl: "", // Polish
  ru: "", // Russian
  ja: "", // Japanese
  ko: "", // Korean
  zh: "", // Chinese
};

/**
 * Creates a simple hash from a string for deterministic selection.
 * This ensures the same input always produces the same output.
 */
export function simpleHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash);
}

/**
 * Extracts the action verb from a task title.
 * Returns the lowercase first word if it's a recognized action.
 */
export function extractActionVerb(title: string): string | null {
  const words = title.trim().toLowerCase().split(/\s+/);
  if (words.length === 0) return null;

  const firstWord = words[0];

  // Check if the first word is a recognized action verb
  if (ACTION_TEMPLATES[firstWord]) {
    return firstWord;
  }

  return null;
}

/**
 * Extracts the subject from a task title (everything after the action verb).
 */
export function extractSubject(title: string): string {
  const words = title.trim().split(/\s+/);
  if (words.length <= 1) return title;

  const actionVerb = extractActionVerb(title);
  if (actionVerb) {
    // Remove the first word (action verb) and return the rest
    return words.slice(1).join(" ");
  }

  return title;
}

/**
 * Generates a deterministic fallback description for a task.
 *
 * @param title - The task title
 * @param language - The language code (e.g., 'en', 'es', 'fr')
 * @returns A deterministic description based on the title and language
 */
export function generateFallbackDescription(
  title: string,
  language: string = "en"
): string {
  if (!title || title.trim().length === 0) {
    return "No description available for this task.";
  }

  const normalizedTitle = title.trim();
  const actionVerb = extractActionVerb(normalizedTitle);

  let description: string;

  if (actionVerb && ACTION_TEMPLATES[actionVerb]) {
    const templates = ACTION_TEMPLATES[actionVerb];
    const subject = extractSubject(normalizedTitle);

    // Use hash for deterministic template selection
    const hashKey = `${normalizedTitle}-${language}`;
    const templateIndex = simpleHash(hashKey) % templates.length;
    const template = templates[templateIndex];

    description = template.replace("{subject}", subject);
  } else {
    // Use generic template
    const hashKey = `${normalizedTitle}-${language}`;
    const templateIndex = simpleHash(hashKey) % GENERIC_TEMPLATES.length;
    const template = GENERIC_TEMPLATES[templateIndex];

    description = template
      .replace("{title}", normalizedTitle)
      .replace("{subject}", normalizedTitle);
  }

  // Add language prefix if available
  const prefix = LANGUAGE_PREFIXES[language] || "";
  if (prefix) {
    description = `${prefix} ${description}`;
  }

  return description;
}

/**
 * Creates a cache key from title and language.
 */
export function createCacheKey(title: string, language: string): string {
  return `${title.trim().toLowerCase()}-${language.toLowerCase()}`;
}
