export const DEFAULT_CONFIDENCE_THRESHOLD = 0.7;

export const DEFAULT_PROJECT_SETTINGS = {
  llmProvider: 'anthropic' as const,
  confidenceThreshold: DEFAULT_CONFIDENCE_THRESHOLD,
  language: 'zh' as const,
};

export const IMAGE_MAX_DIMENSION = 1568;

export const SUPPORTED_IMAGE_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
];
