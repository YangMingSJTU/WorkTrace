export type ProjectStatus =
  | 'draft'
  | 'frames_uploaded'
  | 'analyzing'
  | 'analyzed'
  | 'error'
  | 'workflow_generated'
  | 'exported';

export interface ProjectSettings {
  llmProvider: 'openai' | 'anthropic';
  confidenceThreshold: number;
  language: 'en' | 'zh';
}

export interface Project {
  id: string;
  name: string;
  globalGoal: string;
  status: ProjectStatus;
  settings: ProjectSettings;
  frameCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Frame {
  id: string;
  projectId: string;
  index: number;
  filename: string;
  storagePath: string;
  description?: string;
  dimensions: { width: number; height: number };
  createdAt: string;
}

export type UIElementType =
  | 'button'
  | 'link'
  | 'input'
  | 'textarea'
  | 'select'
  | 'checkbox'
  | 'radio'
  | 'toggle'
  | 'tab'
  | 'menu_item'
  | 'table'
  | 'dialog'
  | 'modal'
  | 'toast'
  | 'navigation'
  | 'icon'
  | 'image'
  | 'text'
  | 'label'
  | 'badge'
  | 'other';

export type UIElementState =
  | 'enabled'
  | 'disabled'
  | 'focused'
  | 'selected'
  | 'checked'
  | 'unchecked'
  | 'loading';

export interface BoundingRegion {
  position:
    | 'top-left'
    | 'top-center'
    | 'top-right'
    | 'middle-left'
    | 'center'
    | 'middle-right'
    | 'bottom-left'
    | 'bottom-center'
    | 'bottom-right';
  container?: string;
}

export interface UIElement {
  id: string;
  type: UIElementType;
  label: string;
  value?: string;
  state?: UIElementState;
  region: BoundingRegion;
  confidence: number;
}

export interface UIAnalysisResult {
  frameId: string;
  elements: UIElement[];
  pageType: string;
  pageTitle: string | null;
  summary: string;
  confidence: number;
  analyzedAt: string;
  llmProvider: string;
  llmModel: string;
}
