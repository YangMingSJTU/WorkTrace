import type { IExporter, Workflow } from '@worktrace/shared';

export class JsonExporter implements IExporter {
  readonly format = 'json';
  readonly mimeType = 'application/json';
  readonly fileExtension = '.json';

  export(workflow: Workflow): string {
    return JSON.stringify(workflow, null, 2);
  }
}
