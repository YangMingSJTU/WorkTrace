import type { Workflow } from '../types/workflow.js';

export interface IExporter {
  readonly format: string;
  readonly mimeType: string;
  readonly fileExtension: string;

  export(workflow: Workflow): string;
}
