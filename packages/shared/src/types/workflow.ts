import type { UIElementType } from './project.js';

export type ActionType =
  | 'click'
  | 'type'
  | 'select'
  | 'check'
  | 'uncheck'
  | 'toggle'
  | 'navigate'
  | 'scroll'
  | 'drag'
  | 'hover'
  | 'submit'
  | 'open_dialog'
  | 'close_dialog'
  | 'switch_tab'
  | 'wait'
  | 'open_app'
  | 'import_file'
  | 'export_file'
  | 'unknown';

export interface StepTarget {
  elementType: UIElementType;
  label: string;
  location?: string;
  selector?: string;
}

export interface WorkflowStep {
  id: string;
  index: number;
  action: ActionType;
  target: StepTarget;
  value?: string;
  description: string;
  expectedResult?: string;
  sourceFrameIds: string[];
  confidence: number;
  needsReview: boolean;
  notes?: string;
}

export interface WorkflowMetadata {
  application: string;
  totalSteps: number;
  averageConfidence: number;
  lowConfidenceSteps: number;
  generationModel: string;
  generationDuration: number;
}

export interface WorkflowQuestion {
  id: string;
  frameIndex: number;
  question: string;
  options?: string[];
  context?: string;
}

export type GenerationStatus = 'idle' | 'generating' | 'waiting_for_input' | 'completed' | 'error';

export interface WorkflowGenerationProgress {
  status: GenerationStatus;
  currentFrame: number;
  totalFrames: number;
  question?: WorkflowQuestion;
  error?: string;
}

export interface Workflow {
  id: string;
  projectId: string;
  version: number;
  title: string;
  goal: string;
  preconditions: string[];
  steps: WorkflowStep[];
  postconditions: string[];
  metadata: WorkflowMetadata;
  generatedAt: string;
  editedAt?: string;
}

export interface StepEvaluation {
  stepIndex: number;
  passed: boolean;
  score: number;
  actualResult: string;
  expectedResult: string;
  issue?: string;
  suggestion?: string;
  suggestedChanges?: Partial<WorkflowStep>;
}

export interface WorkflowEvaluation {
  id: string;
  projectId: string;
  executionId: string;
  overallScore: number;
  stepEvaluations: StepEvaluation[];
  summary: string;
  evaluatedAt: string;
}
