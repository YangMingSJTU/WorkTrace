import type { Project, Frame } from '../types/project.js';
import type { Workflow } from '../types/workflow.js';
import type { UIAnalysisResult } from '../types/project.js';
import type { StateDiff } from '../types/diff.js';
import type { ExecutionRecord, ExecutionSummary } from '../types/execution.js';

export interface IStorageProvider {
  // Projects
  createProject(project: Project): Promise<void>;
  getProject(id: string): Promise<Project | null>;
  listProjects(): Promise<Project[]>;
  updateProject(id: string, updates: Partial<Project>): Promise<void>;
  deleteProject(id: string): Promise<void>;

  // Frames
  saveFrame(projectId: string, frame: Frame, imageBuffer: Buffer): Promise<void>;
  getFrame(projectId: string, frameId: string): Promise<Frame | null>;
  listFrames(projectId: string): Promise<Frame[]>;
  updateFrame(projectId: string, frameId: string, updates: Partial<Frame>): Promise<void>;
  deleteFrame(projectId: string, frameId: string): Promise<void>;
  getFrameImage(projectId: string, frameId: string): Promise<Buffer | null>;

  // Analysis
  saveUIAnalysis(projectId: string, result: UIAnalysisResult): Promise<void>;
  getUIAnalysis(projectId: string, frameId: string): Promise<UIAnalysisResult | null>;
  saveStateDiff(projectId: string, diff: StateDiff): Promise<void>;
  listStateDiffs(projectId: string): Promise<StateDiff[]>;

  // Workflow
  saveWorkflow(projectId: string, workflow: Workflow): Promise<void>;
  getWorkflow(projectId: string): Promise<Workflow | null>;

  // Executions
  saveExecution(projectId: string, record: ExecutionRecord): Promise<void>;
  getExecution(projectId: string, executionId: string): Promise<ExecutionRecord | null>;
  listExecutions(projectId: string): Promise<ExecutionSummary[]>;
  listAllExecutions(): Promise<ExecutionSummary[]>;
}
