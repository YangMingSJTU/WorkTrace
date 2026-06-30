import fs from 'fs/promises';
import path from 'path';
import type {
  IStorageProvider,
  Project,
  Frame,
  UIAnalysisResult,
  StateDiff,
  Workflow,
  ExecutionRecord,
  ExecutionSummary,
} from '@worktrace/shared';
import { config } from '../../config.js';

export class LocalFsStorage implements IStorageProvider {
  private baseDir: string;

  constructor(baseDir?: string) {
    this.baseDir = baseDir ?? config.dataDir;
  }

  // ── helpers ──────────────────────────────────────────────────────────

  private projectDir(id: string): string {
    return path.join(this.baseDir, 'projects', id);
  }

  private metaPath(id: string): string {
    return path.join(this.projectDir(id), 'meta.json');
  }

  private framesDir(projectId: string): string {
    return path.join(this.projectDir(projectId), 'frames');
  }

  private framesJsonPath(projectId: string): string {
    return path.join(this.projectDir(projectId), 'frames.json');
  }

  private analysisDir(projectId: string): string {
    return path.join(this.projectDir(projectId), 'analysis');
  }

  private workflowPath(projectId: string): string {
    return path.join(this.projectDir(projectId), 'workflow.json');
  }

  private executionsDir(projectId: string): string {
    return path.join(this.projectDir(projectId), 'executions');
  }

  private async ensureDir(dir: string): Promise<void> {
    await fs.mkdir(dir, { recursive: true });
  }

  private async readJson<T>(filePath: string): Promise<T | null> {
    try {
      const data = await fs.readFile(filePath, 'utf-8');
      return JSON.parse(data) as T;
    } catch {
      return null;
    }
  }

  private async writeJson(filePath: string, data: unknown): Promise<void> {
    await this.ensureDir(path.dirname(filePath));
    await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
  }

  // ── Projects ─────────────────────────────────────────────────────────

  async createProject(project: Project): Promise<void> {
    const dir = this.projectDir(project.id);
    await this.ensureDir(dir);
    await this.ensureDir(this.framesDir(project.id));
    await this.ensureDir(this.analysisDir(project.id));
    await this.writeJson(this.metaPath(project.id), project);
    await this.writeJson(this.framesJsonPath(project.id), []);
  }

  async getProject(id: string): Promise<Project | null> {
    return this.readJson<Project>(this.metaPath(id));
  }

  async listProjects(): Promise<Project[]> {
    const projectsDir = path.join(this.baseDir, 'projects');
    await this.ensureDir(projectsDir);

    const entries = await fs.readdir(projectsDir, { withFileTypes: true });
    const projects: Project[] = [];

    for (const entry of entries) {
      if (entry.isDirectory()) {
        const project = await this.getProject(entry.name);
        if (project) {
          projects.push(project);
        }
      }
    }

    // Sort by updatedAt descending
    projects.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
    return projects;
  }

  async updateProject(id: string, updates: Partial<Project>): Promise<void> {
    const project = await this.getProject(id);
    if (!project) {
      throw new Error(`Project not found: ${id}`);
    }
    const updated = { ...project, ...updates, id, updatedAt: new Date().toISOString() };
    await this.writeJson(this.metaPath(id), updated);
  }

  async deleteProject(id: string): Promise<void> {
    const dir = this.projectDir(id);
    await fs.rm(dir, { recursive: true, force: true });
  }

  // ── Frames ───────────────────────────────────────────────────────────

  async saveFrame(projectId: string, frame: Frame, imageBuffer: Buffer): Promise<void> {
    await this.ensureDir(this.framesDir(projectId));

    // Save image file
    const imagePath = path.join(this.framesDir(projectId), frame.filename);
    await fs.writeFile(imagePath, imageBuffer);

    // Update frames list
    const frames = (await this.readJson<Frame[]>(this.framesJsonPath(projectId))) ?? [];
    const existingIndex = frames.findIndex((f) => f.id === frame.id);
    if (existingIndex >= 0) {
      frames[existingIndex] = frame;
    } else {
      frames.push(frame);
    }
    await this.writeJson(this.framesJsonPath(projectId), frames);
  }

  async getFrame(projectId: string, frameId: string): Promise<Frame | null> {
    const frames = (await this.readJson<Frame[]>(this.framesJsonPath(projectId))) ?? [];
    return frames.find((f) => f.id === frameId) ?? null;
  }

  async listFrames(projectId: string): Promise<Frame[]> {
    const frames = (await this.readJson<Frame[]>(this.framesJsonPath(projectId))) ?? [];
    return frames.sort((a, b) => a.index - b.index);
  }

  async updateFrame(
    projectId: string,
    frameId: string,
    updates: Partial<Frame>
  ): Promise<void> {
    const frames = (await this.readJson<Frame[]>(this.framesJsonPath(projectId))) ?? [];
    const index = frames.findIndex((f) => f.id === frameId);
    if (index < 0) {
      throw new Error(`Frame not found: ${frameId}`);
    }
    frames[index] = { ...frames[index], ...updates, id: frameId, projectId };
    await this.writeJson(this.framesJsonPath(projectId), frames);
  }

  async deleteFrame(projectId: string, frameId: string): Promise<void> {
    const frames = (await this.readJson<Frame[]>(this.framesJsonPath(projectId))) ?? [];
    const frame = frames.find((f) => f.id === frameId);
    if (!frame) return;

    // Remove image file
    const imagePath = path.join(this.framesDir(projectId), frame.filename);
    await fs.rm(imagePath, { force: true });

    // Update frames list
    const remaining = frames.filter((f) => f.id !== frameId);
    await this.writeJson(this.framesJsonPath(projectId), remaining);
  }

  async getFrameImage(projectId: string, frameId: string): Promise<Buffer | null> {
    const frame = await this.getFrame(projectId, frameId);
    if (!frame) return null;

    try {
      const imagePath = path.join(this.framesDir(projectId), frame.filename);
      return await fs.readFile(imagePath);
    } catch {
      return null;
    }
  }

  // ── Analysis ─────────────────────────────────────────────────────────

  async saveUIAnalysis(projectId: string, result: UIAnalysisResult): Promise<void> {
    const filePath = path.join(
      this.analysisDir(projectId),
      `ui-analysis-${result.frameId}.json`
    );
    await this.writeJson(filePath, result);
  }

  async getUIAnalysis(
    projectId: string,
    frameId: string
  ): Promise<UIAnalysisResult | null> {
    const filePath = path.join(this.analysisDir(projectId), `ui-analysis-${frameId}.json`);
    return this.readJson<UIAnalysisResult>(filePath);
  }

  async saveStateDiff(projectId: string, diff: StateDiff): Promise<void> {
    const filePath = path.join(this.analysisDir(projectId), `diff-${diff.id}.json`);
    await this.writeJson(filePath, diff);
  }

  async listStateDiffs(projectId: string): Promise<StateDiff[]> {
    const dir = this.analysisDir(projectId);
    await this.ensureDir(dir);

    const entries = await fs.readdir(dir);
    const diffs: StateDiff[] = [];

    for (const entry of entries) {
      if (entry.startsWith('diff-') && entry.endsWith('.json')) {
        const diff = await this.readJson<StateDiff>(path.join(dir, entry));
        if (diff) diffs.push(diff);
      }
    }

    return diffs.sort((a, b) => a.fromFrameIndex - b.fromFrameIndex);
  }

  // ── Workflow ─────────────────────────────────────────────────────────

  async saveWorkflow(projectId: string, workflow: Workflow): Promise<void> {
    await this.writeJson(this.workflowPath(projectId), workflow);
  }

  async getWorkflow(projectId: string): Promise<Workflow | null> {
    return this.readJson<Workflow>(this.workflowPath(projectId));
  }

  // ── Executions ──────────────────────────────────────────────────────

  async saveExecution(projectId: string, record: ExecutionRecord): Promise<void> {
    const filePath = path.join(this.executionsDir(projectId), `${record.id}.json`);
    await this.writeJson(filePath, record);
  }

  async getExecution(projectId: string, executionId: string): Promise<ExecutionRecord | null> {
    const filePath = path.join(this.executionsDir(projectId), `${executionId}.json`);
    return this.readJson<ExecutionRecord>(filePath);
  }

  async listExecutions(projectId: string): Promise<ExecutionSummary[]> {
    const dir = this.executionsDir(projectId);
    await this.ensureDir(dir);

    const entries = await fs.readdir(dir);
    const summaries: ExecutionSummary[] = [];

    for (const entry of entries) {
      if (!entry.endsWith('.json')) continue;
      const record = await this.readJson<ExecutionRecord>(path.join(dir, entry));
      if (!record) continue;
      summaries.push({
        id: record.id,
        projectId: record.projectId,
        status: record.status,
        actionCount: record.actions.length,
        totalInputTokens: record.totalInputTokens ?? 0,
        totalOutputTokens: record.totalOutputTokens ?? 0,
        model: record.model ?? '',
        error: record.error,
        startedAt: record.startedAt,
        completedAt: record.completedAt,
      });
    }

    summaries.sort(
      (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
    );
    return summaries;
  }

  async listAllExecutions(): Promise<ExecutionSummary[]> {
    const projectsDir = path.join(this.baseDir, 'projects');
    await this.ensureDir(projectsDir);

    const projectEntries = await fs.readdir(projectsDir, { withFileTypes: true });
    const allSummaries: ExecutionSummary[] = [];

    for (const entry of projectEntries) {
      if (!entry.isDirectory()) continue;
      const executions = await this.listExecutions(entry.name);
      allSummaries.push(...executions);
    }

    allSummaries.sort(
      (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
    );
    return allSummaries;
  }
}
