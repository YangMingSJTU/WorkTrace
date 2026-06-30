import type { UIElementType } from './project.js';
import type { ActionType } from './workflow.js';

export interface UIChange {
  changeType: 'added' | 'removed' | 'modified' | 'appeared' | 'disappeared';
  elementType: UIElementType;
  elementLabel: string;
  description: string;
  before?: string;
  after?: string;
  significance: 'primary' | 'secondary' | 'noise';
}

export interface InferredAction {
  action: ActionType;
  target: string;
  value?: string;
  description: string;
  confidence: number;
}

export interface StateDiff {
  id: string;
  projectId: string;
  fromFrameId: string;
  toFrameId: string;
  fromFrameIndex: number;
  toFrameIndex: number;
  changes: UIChange[];
  inferredAction: InferredAction;
  confidence: number;
  analyzedAt: string;
}
