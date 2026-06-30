import crypto from 'crypto';
import Anthropic from '@anthropic-ai/sdk';
import type { ApiProviderConfig } from '@worktrace/shared';
import { executeAction } from './action-executor.js';
import { executeVirtualAction } from './virtual-action-executor.js';
import { captureScreen, captureThumbnail, captureForApi } from './screenshot.js';
import { captureWindow } from './window-screenshot.js';
import { findWindowByApp } from './window-manager.js';
import type { ComputerAction, ExecutionAction, ExecutionProgress } from './types.js';
import { storage } from '../../app.js';
import { SettingsService } from '../settings.js';

// ── Module-level state ───────────────────────────────────────────────

const progressMap = new Map<string, ExecutionProgress>();
let currentAbortController: AbortController | null = null;
let currentProjectId: string | null = null;

const settingsService = new SettingsService();

const FALLBACK_MODEL = 'claude-sonnet-4-20250514';

// ── Tool definitions ────────────────────────────────────────────────

const TOOLS: Anthropic.Tool[] = [
  {
    name: 'screenshot',
    description: 'Take a screenshot of the current desktop to see what is on screen. Call this first to understand the current state, and after any action to verify the result.',
    input_schema: { type: 'object' as const, properties: {}, required: [] },
  },
  {
    name: 'click',
    description: 'Click the left mouse button at the given screen coordinates.',
    input_schema: {
      type: 'object' as const,
      properties: {
        x: { type: 'number', description: 'X coordinate in pixels' },
        y: { type: 'number', description: 'Y coordinate in pixels' },
      },
      required: ['x', 'y'],
    },
  },
  {
    name: 'double_click',
    description: 'Double-click the left mouse button at the given screen coordinates.',
    input_schema: {
      type: 'object' as const,
      properties: {
        x: { type: 'number', description: 'X coordinate in pixels' },
        y: { type: 'number', description: 'Y coordinate in pixels' },
      },
      required: ['x', 'y'],
    },
  },
  {
    name: 'right_click',
    description: 'Right-click at the given screen coordinates.',
    input_schema: {
      type: 'object' as const,
      properties: {
        x: { type: 'number', description: 'X coordinate in pixels' },
        y: { type: 'number', description: 'Y coordinate in pixels' },
      },
      required: ['x', 'y'],
    },
  },
  {
    name: 'type_text',
    description: 'Type the given text at the current cursor position. The text will be pasted via clipboard for reliability.',
    input_schema: {
      type: 'object' as const,
      properties: {
        text: { type: 'string', description: 'Text to type' },
      },
      required: ['text'],
    },
  },
  {
    name: 'press_key',
    description: 'Press a key or key combination. Use key names like: Return, Tab, Escape, BackSpace, Delete, Up, Down, Left, Right, Home, End, F1-F12. For combinations use + separator: ctrl+a, alt+Tab, ctrl+shift+t.',
    input_schema: {
      type: 'object' as const,
      properties: {
        key: { type: 'string', description: 'Key name or combination (e.g., "Return", "ctrl+a", "alt+Tab")' },
      },
      required: ['key'],
    },
  },
  {
    name: 'scroll',
    description: 'Scroll the mouse wheel at the given coordinates.',
    input_schema: {
      type: 'object' as const,
      properties: {
        x: { type: 'number', description: 'X coordinate' },
        y: { type: 'number', description: 'Y coordinate' },
        direction: { type: 'string', enum: ['up', 'down', 'left', 'right'], description: 'Scroll direction' },
        amount: { type: 'number', description: 'Number of scroll clicks (default 3)' },
      },
      required: ['x', 'y', 'direction'],
    },
  },
  {
    name: 'mouse_move',
    description: 'Move the mouse cursor to the given coordinates without clicking.',
    input_schema: {
      type: 'object' as const,
      properties: {
        x: { type: 'number', description: 'X coordinate' },
        y: { type: 'number', description: 'Y coordinate' },
      },
      required: ['x', 'y'],
    },
  },
  {
    name: 'report_step',
    description: 'Report workflow step progress. Call this BEFORE starting each step (status=starting) and AFTER completing or failing each step (status=completed/failed).',
    input_schema: {
      type: 'object' as const,
      properties: {
        stepIndex: { type: 'number', description: 'The 0-based step index from the workflow' },
        status: { type: 'string', enum: ['starting', 'completed', 'failed'], description: 'Step progress status' },
        actualResult: { type: 'string', description: 'What actually happened after the step (for completed/failed)' },
        matchesExpected: { type: 'boolean', description: 'Whether the actual result matches the expected result' },
      },
      required: ['stepIndex', 'status'],
    },
  },
  {
    name: 'done',
    description: 'Call this when ALL workflow steps have been completed successfully, or when you determine the task cannot be completed.',
    input_schema: {
      type: 'object' as const,
      properties: {
        success: { type: 'boolean', description: 'Whether the workflow completed successfully' },
        summary: { type: 'string', description: 'Brief summary of what was done' },
      },
      required: ['success'],
    },
  },
];

// ── Public API ───────────────────────────────────────────────────────

export interface WorkflowStepInfo {
  index: number;
  action: string;
  description: string;
  target: string;
  value?: string;
  expectedResult?: string;
}

export type ExecutionMode = 'real' | 'virtual';

export function executeWorkflow(
  projectId: string,
  title: string,
  goal: string,
  steps: WorkflowStepInfo[],
  maxIterations: number = 50,
  mode: ExecutionMode = 'real',
  applicationName?: string,
): string {
  stopExecution();

  const controller = new AbortController();
  currentAbortController = controller;
  currentProjectId = projectId;

  const executionId = crypto.randomUUID();
  const progress: ExecutionProgress = {
    id: executionId,
    status: 'running',
    projectId,
    currentIteration: 0,
    maxIterations,
    totalInputTokens: 0,
    totalOutputTokens: 0,
    model: '',
    actions: [],
    startedAt: new Date().toISOString(),
  };
  progressMap.set(projectId, progress);

  void runToolUseLoop(title, goal, steps, progress, controller, mode, applicationName);

  return executionId;
}

export function getExecutionProgress(projectId: string): ExecutionProgress | undefined {
  return progressMap.get(projectId);
}

export function stopExecution(): void {
  if (currentAbortController) {
    currentAbortController.abort();
    currentAbortController = null;
  }
  if (currentProjectId) {
    const progress = progressMap.get(currentProjectId);
    if (progress && progress.status === 'running') {
      progress.status = 'stopped';
      progress.completedAt = new Date().toISOString();
    }
    currentProjectId = null;
  }
}

// ── Anthropic client ────────────────────────────────────────────────

async function getAnthropicClient(): Promise<{ client: Anthropic; model: string }> {
  const providers = await settingsService.getProviders();
  const anthropicProvider = providers.find(isAnthropicProvider);
  if (!anthropicProvider) {
    throw new Error('No Anthropic provider configured. Please add one in Settings.');
  }
  const client = new Anthropic({
    apiKey: anthropicProvider.apiKey,
    baseURL: anthropicProvider.baseUrl || undefined,
    timeout: 180_000,
  });
  return { client, model: anthropicProvider.defaultModel || FALLBACK_MODEL };
}

function isAnthropicProvider(provider: unknown): provider is ApiProviderConfig & { type: 'anthropic' } {
  return (
    typeof provider === 'object' &&
    provider !== null &&
    (provider as { type?: unknown }).type === 'anthropic'
  );
}

// ── System prompt ───────────────────────────────────────────────────

function buildSystemPrompt(
  title: string,
  goal: string,
  steps: WorkflowStepInfo[],
  imageWidth: number,
  imageHeight: number,
): string {
  const stepsText = steps
    .map(s => {
      let line = `  Step ${s.index + 1}: [${s.action}] ${s.description} (target: ${s.target}${s.value ? `, value: "${s.value}"` : ''})`;
      if (s.expectedResult) {
        line += `\n    → Expected: ${s.expectedResult}`;
      }
      return line;
    })
    .join('\n');

  return [
    `You are a desktop automation agent that controls a Windows computer to execute a workflow.`,
    `The screenshots you see are ${imageWidth}x${imageHeight} pixels. Use coordinates within this range.`,
    ``,
    `Workflow: ${title}`,
    `Goal: ${goal}`,
    ``,
    `Steps to execute in order:`,
    stepsText,
    ``,
    `Instructions:`,
    `- ALWAYS start by calling the "screenshot" tool to see the current desktop state.`,
    `- Before starting each step, call "report_step" with status="starting" and the step index.`,
    `- After EVERY action (click, type, key press), call "screenshot" to verify the result.`,
    `- After completing a step, call "report_step" with status="completed", describe what happened, and whether it matches the expected result.`,
    `- If a step fails after 3 attempts, call "report_step" with status="failed" and explain why.`,
    `- Use exact pixel coordinates from the screenshot for click actions.`,
    `- Execute the steps in order. After completing all steps, call "done" with success=true.`,
    `- If you cannot proceed, call "done" with success=false and explain why.`,
    `- Do NOT try to use shell commands or terminal. Only use the provided tools to interact with the GUI.`,
  ].join('\n');
}

// ── Tool execution ──────────────────────────────────────────────────

interface ToolExecResult {
  action: ComputerAction;
  screenshotBase64?: string;
  screenshotMediaType?: 'image/png' | 'image/jpeg';
  thumbnailBase64?: string;
  error?: string;
  stepIndex?: number;
  stepStatus?: 'starting' | 'completed' | 'failed';
  actualResult?: string;
  matchesExpected?: boolean;
}

async function captureForMode(_mode: ExecutionMode, _hwnd?: string): Promise<Buffer> {
  const { buffer } = await captureScreen();
  return buffer;
}

async function executeActionForMode(action: ComputerAction, mode: ExecutionMode, hwnd?: string): Promise<Buffer> {
  if (mode === 'virtual' && hwnd) {
    return executeVirtualAction(action, hwnd);
  }
  return executeAction(action);
}

async function prepareScreenshot(buffer: Buffer): Promise<{ apiData: string; apiMediaType: 'image/jpeg'; thumbnail: string }> {
  const { data: apiData, mediaType: apiMediaType } = await captureForApi(buffer);
  const thumbnail = await captureThumbnail(buffer);
  return { apiData, apiMediaType, thumbnail };
}

async function executeToolCall(
  toolName: string,
  input: Record<string, unknown>,
  mode: ExecutionMode = 'real',
  hwnd?: string,
): Promise<ToolExecResult> {
  let action: ComputerAction;
  let screenshotBuf: Buffer;

  switch (toolName) {
    case 'screenshot': {
      action = { action: 'screenshot' };
      screenshotBuf = await captureForMode(mode, hwnd);
      break;
    }

    case 'click':
      action = { action: 'click', coordinate: [input.x as number, input.y as number] };
      screenshotBuf = await executeActionForMode(action, mode, hwnd);
      break;

    case 'double_click':
      action = { action: 'double_click', coordinate: [input.x as number, input.y as number] };
      screenshotBuf = await executeActionForMode(action, mode, hwnd);
      break;

    case 'right_click':
      action = { action: 'right_click', coordinate: [input.x as number, input.y as number] };
      screenshotBuf = await executeActionForMode(action, mode, hwnd);
      break;

    case 'type_text':
      action = { action: 'type', text: input.text as string };
      screenshotBuf = await executeActionForMode(action, mode, hwnd);
      break;

    case 'press_key':
      action = { action: 'key', text: input.key as string };
      screenshotBuf = await executeActionForMode(action, mode, hwnd);
      break;

    case 'scroll':
      action = {
        action: 'scroll',
        coordinate: [input.x as number, input.y as number],
        direction: input.direction as ComputerAction['direction'],
        amount: (input.amount as number) ?? 3,
      };
      screenshotBuf = await executeActionForMode(action, mode, hwnd);
      break;

    case 'mouse_move':
      action = { action: 'mouse_move', coordinate: [input.x as number, input.y as number] };
      screenshotBuf = await executeActionForMode(action, mode, hwnd);
      break;

    case 'report_step':
      action = { action: 'screenshot' };
      return {
        action,
        stepIndex: input.stepIndex as number,
        stepStatus: input.status as 'starting' | 'completed' | 'failed',
        actualResult: input.actualResult as string | undefined,
        matchesExpected: input.matchesExpected as boolean | undefined,
      };

    case 'done':
      return { action: { action: 'done' } };

    default:
      return { action: { action: 'screenshot' }, error: `Unknown tool: ${toolName}` };
  }

  const { apiData, apiMediaType, thumbnail } = await prepareScreenshot(screenshotBuf);
  return { action, screenshotBase64: apiData, screenshotMediaType: apiMediaType, thumbnailBase64: thumbnail };
}

// ── Context management ──────────────────────────────────────────────

const MAX_SCREENSHOT_HISTORY = 4;

function trimMessagesForApi(messages: Anthropic.MessageParam[]): Anthropic.MessageParam[] {
  let imageCount = 0;

  // Walk backwards to count images and strip old ones
  const result: Anthropic.MessageParam[] = [];

  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (!Array.isArray(msg.content)) {
      result.unshift(msg);
      continue;
    }

    const newContent: (Anthropic.TextBlockParam | Anthropic.ImageBlockParam | Anthropic.ToolUseBlockParam | Anthropic.ToolResultBlockParam)[] = [];
    for (const block of msg.content) {
      if (block.type === 'image' || (block.type === 'tool_result' && Array.isArray(block.content))) {
        if (block.type === 'image') {
          imageCount++;
          if (imageCount <= MAX_SCREENSHOT_HISTORY) {
            newContent.push(block);
          } else {
            newContent.push({ type: 'text', text: '[previous screenshot omitted]' } as Anthropic.TextBlockParam);
          }
        } else if (block.type === 'tool_result') {
          const trBlock = block as Anthropic.ToolResultBlockParam;
          if (Array.isArray(trBlock.content)) {
            const hasImage = trBlock.content.some((c: any) => c.type === 'image');
            if (hasImage) {
              imageCount++;
              if (imageCount <= MAX_SCREENSHOT_HISTORY) {
                newContent.push(block);
              } else {
                newContent.push({
                  ...trBlock,
                  content: [{ type: 'text', text: '[screenshot omitted] Action was executed successfully.' }],
                } as Anthropic.ToolResultBlockParam);
              }
            } else {
              newContent.push(block);
            }
          } else {
            newContent.push(block);
          }
        }
      } else {
        newContent.push(block);
      }
    }

    result.unshift({ ...msg, content: newContent });
  }

  return result;
}

// ── Main loop ───────────────────────────────────────────────────────

async function runToolUseLoop(
  title: string,
  goal: string,
  steps: WorkflowStepInfo[],
  progress: ExecutionProgress,
  controller: AbortController,
  mode: ExecutionMode = 'real',
  applicationName?: string,
): Promise<void> {
  let settled = false;

  const finish = (status: ExecutionProgress['status'], error?: string) => {
    if (settled) return;
    settled = true;
    progress.status = status;
    if (error) progress.error = error;
    progress.completedAt = new Date().toISOString();

    storage.saveExecution(progress.projectId, {
      id: progress.id,
      projectId: progress.projectId,
      status: progress.status,
      currentIteration: progress.currentIteration,
      maxIterations: progress.maxIterations,
      actions: progress.actions,
      totalInputTokens: progress.totalInputTokens,
      totalOutputTokens: progress.totalOutputTokens,
      model: progress.model,
      error: progress.error,
      startedAt: progress.startedAt!,
      completedAt: progress.completedAt,
    }).catch((err) => console.error('Failed to persist execution record:', err));
  };

  try {
    const { client, model } = await getAnthropicClient();

    // Virtual mode: find target window
    let targetHwnd: string | undefined;
    if (mode === 'virtual') {
      const win = await findWindowByApp(applicationName ?? '');
      if (!win) {
        throw new Error('Could not find target application window for virtual mode');
      }
      targetHwnd = win.hwnd;
    }

    // Get screen/window dimensions and compute scale factor
    const dims = mode === 'virtual' && targetHwnd
      ? await captureWindow(targetHwnd)
      : await captureScreen();
    const { width: screenWidth, height: screenHeight } = dims;
    const API_IMAGE_WIDTH = 1280;
    const apiImageHeight = Math.round(screenHeight * (API_IMAGE_WIDTH / screenWidth));
    const scaleFactor = screenWidth / API_IMAGE_WIDTH;

    const systemPrompt = buildSystemPrompt(title, goal, steps, API_IMAGE_WIDTH, apiImageHeight);

    // Conversation history — accumulates across iterations
    const messages: Anthropic.MessageParam[] = [
      {
        role: 'user',
        content: 'Please execute the workflow described in the system prompt. Start by taking a screenshot to see the current desktop state.',
      },
    ];

    let iteration = 0;

    while (!settled && iteration < progress.maxIterations) {
      if (controller.signal.aborted) {
        finish('stopped');
        return;
      }

      iteration++;
      progress.currentIteration = iteration;

      // Call the model with trimmed history and retry on rate limit
      const trimmedMessages = trimMessagesForApi(messages);
      let response: Anthropic.Message;
      let retries = 0;
      const MAX_RETRIES = 3;
      while (true) {
        try {
          response = await client.messages.create({
            model,
            max_tokens: 4096,
            system: systemPrompt,
            tools: TOOLS,
            messages: trimmedMessages,
          });
          break;
        } catch (apiErr: unknown) {
          const status = (apiErr as { status?: number }).status;
          const msg = (apiErr as Error).message ?? '';
          const isRetryable = status === 429 || status === 529 || msg.includes('限流') || msg.includes('rate');
          if (isRetryable && retries < MAX_RETRIES) {
            retries++;
            const delay = retries * 10_000;
            await new Promise(r => setTimeout(r, delay));
            continue;
          }
          throw apiErr;
        }
      }

      // Track token usage
      if (response.usage) {
        progress.totalInputTokens += response.usage.input_tokens;
        progress.totalOutputTokens += response.usage.output_tokens;
      }
      if (!progress.model && response.model) {
        progress.model = response.model;
      }

      // Collect text and tool_use blocks from response
      let thinkingText = '';
      const toolUseBlocks: Anthropic.ToolUseBlock[] = [];

      for (const block of response.content) {
        if (block.type === 'text') {
          thinkingText += block.text;
        } else if (block.type === 'tool_use') {
          toolUseBlocks.push(block);
        }
      }

      // If model returned text with no tool calls, it's done
      if (toolUseBlocks.length === 0) {
        if (thinkingText) {
          progress.actions.push({
            iteration,
            action: { action: 'done' },
            timestamp: new Date().toISOString(),
            claudeThinking: thinkingText,
          });
        }
        finish('completed');
        return;
      }

      // Add assistant message to history
      messages.push({ role: 'assistant', content: response.content });

      // Execute each tool call and collect results
      const toolResults: Anthropic.ToolResultBlockParam[] = [];

      for (const toolUse of toolUseBlocks) {
        if (controller.signal.aborted) {
          finish('stopped');
          return;
        }

        const rawInput = toolUse.input as Record<string, unknown>;

        // Scale coordinates from API image space to real screen space
        const input = { ...rawInput };
        if (typeof input.x === 'number') input.x = Math.round((input.x as number) * scaleFactor);
        if (typeof input.y === 'number') input.y = Math.round((input.y as number) * scaleFactor);

        // Handle report_step — record step progress and return acknowledgement
        if (toolUse.name === 'report_step') {
          progress.actions.push({
            iteration,
            action: { action: 'screenshot' },
            timestamp: new Date().toISOString(),
            claudeThinking: thinkingText || undefined,
            stepIndex: rawInput.stepIndex as number,
            stepStatus: rawInput.status as 'starting' | 'completed' | 'failed',
            actualResult: rawInput.actualResult as string | undefined,
            matchesExpected: rawInput.matchesExpected as boolean | undefined,
          });
          thinkingText = '';

          toolResults.push({
            type: 'tool_result',
            tool_use_id: toolUse.id,
            content: `Step ${(rawInput.stepIndex as number) + 1} progress recorded: ${rawInput.status}`,
          });
          continue;
        }

        // Check for "done" tool
        if (toolUse.name === 'done') {
          const success = input.success as boolean;
          progress.actions.push({
            iteration,
            action: { action: 'done' },
            timestamp: new Date().toISOString(),
            claudeThinking: thinkingText + (input.summary ? `\n${input.summary}` : ''),
          });
          finish(success ? 'completed' : 'error', success ? undefined : (input.summary as string));
          return;
        }

        try {
          const result = await executeToolCall(toolUse.name, input, mode, targetHwnd);

          // Record action in progress
          progress.actions.push({
            iteration,
            action: result.action,
            screenshot: result.thumbnailBase64,
            timestamp: new Date().toISOString(),
            claudeThinking: thinkingText || undefined,
            stepIndex: result.stepIndex,
            stepStatus: result.stepStatus,
            actualResult: result.actualResult,
            matchesExpected: result.matchesExpected,
          });
          // Only attach thinking text to the first action in this turn
          thinkingText = '';

          // Build tool_result — include screenshot as image if available
          if (result.screenshotBase64) {
            toolResults.push({
              type: 'tool_result',
              tool_use_id: toolUse.id,
              content: [
                {
                  type: 'image',
                  source: {
                    type: 'base64',
                    media_type: result.screenshotMediaType ?? 'image/jpeg',
                    data: result.screenshotBase64,
                  },
                },
                {
                  type: 'text',
                  text: result.action.action === 'screenshot'
                    ? 'Here is the current screenshot.'
                    : `Action "${result.action.action}" executed successfully. Here is the result.`,
                },
              ],
            });
          } else {
            toolResults.push({
              type: 'tool_result',
              tool_use_id: toolUse.id,
              content: 'Action executed.',
            });
          }
        } catch (err) {
          const errorMsg = (err as Error).message;
          progress.actions.push({
            iteration,
            action: { action: 'screenshot' },
            timestamp: new Date().toISOString(),
            claudeThinking: `Error executing ${toolUse.name}: ${errorMsg}`,
          });

          toolResults.push({
            type: 'tool_result',
            tool_use_id: toolUse.id,
            content: `Error: ${errorMsg}. Please try a different approach.`,
            is_error: true,
          });
        }
      }

      // Add tool results to conversation
      messages.push({ role: 'user', content: toolResults });

      // If stop_reason is end_turn (model decided to stop), finish
      if (response.stop_reason === 'end_turn') {
        finish('completed');
        return;
      }
    }

    // Exceeded max iterations
    if (!settled) {
      finish('error', `Reached maximum iterations (${progress.maxIterations})`);
    }
  } catch (err) {
    finish('error', (err as Error).message);
  }
}
