// Types
export type {
  Project,
  ProjectStatus,
  ProjectSettings,
  Frame,
  UIElement,
  UIElementType,
  UIElementState,
  BoundingRegion,
  UIAnalysisResult,
} from './types/project.js';

export type {
  ActionType,
  StepTarget,
  WorkflowStep,
  WorkflowMetadata,
  Workflow,
  WorkflowQuestion,
  GenerationStatus,
  WorkflowGenerationProgress,
  StepEvaluation,
  WorkflowEvaluation,
} from './types/workflow.js';

export type {
  UIChange,
  InferredAction,
  StateDiff,
} from './types/diff.js';

export type {
  ExecutionStatus,
  ExecutionComputerAction,
  ExecutionAction,
  ExecutionRecord,
  ExecutionSummary,
} from './types/execution.js';

export type {
  LLMModel,
  ApiProviderConfig,
  ApiProviderType,
  CodexProviderConfig,
  CreateProviderInput,
  ProviderType,
  ProviderCliStatus,
  LLMProviderConfig,
  ProbeProviderInput,
  ProbeProviderResult,
  UpdateProviderInput,
  AppSettings,
} from './types/settings.js';

// Interfaces
export type { IStorageProvider } from './interfaces/storage.js';
export type { ILLMProvider, LLMResponse } from './interfaces/llm.js';
export type { IExporter } from './interfaces/exporter.js';

// Schemas
export {
  projectSettingsSchema,
  createProjectSchema,
  updateProjectSchema,
  updateFrameSchema,
  reorderFramesSchema,
} from './schemas/project.schema.js';

export {
  updateStepSchema,
  addStepSchema,
  reorderStepsSchema,
} from './schemas/workflow.schema.js';

export {
  apiProviderConfigSchema,
  codexProviderConfigSchema,
  providerConfigSchema,
  appSettingsSchema,
  createProviderSchema,
  probeProviderSchema,
  updateProviderSchema,
} from './schemas/settings.schema.js';

// Constants
export {
  DEFAULT_CONFIDENCE_THRESHOLD,
  DEFAULT_PROJECT_SETTINGS,
  IMAGE_MAX_DIMENSION,
  SUPPORTED_IMAGE_TYPES,
} from './constants.js';
