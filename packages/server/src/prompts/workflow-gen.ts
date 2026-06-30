export function buildFramePairPrompt(
  globalGoal: string,
  frameIndex: number,
  totalFrames: number,
  frameADescription?: string,
  frameBDescription?: string,
): string {
  const descA = frameADescription ? `\nFrame A description: ${frameADescription}` : '';
  const descB = frameBDescription ? `\nFrame B description: ${frameBDescription}` : '';

  return `You are a workflow analysis expert. You are looking at two consecutive screenshots (Frame A = before, Frame B = after) from a desktop workflow recording.

## User's Goal
${globalGoal}

## Frame Position
This is frame pair ${frameIndex + 1} of ${totalFrames - 1} (Frame ${frameIndex + 1} → Frame ${frameIndex + 2}).${descA}${descB}

## Task
Analyze what user action was performed between Frame A and Frame B. Determine:
1. What action was taken (click, type, navigate, etc.)
2. What UI element was the target
3. What value was entered (if any)

## Output Format
Return ONLY valid JSON with no surrounding text:

{
  "confident": true or false,
  "action": {
    "action": "<action type: click, type, select, navigate, scroll, open_dialog, close_dialog, switch_tab, wait, open_app, submit, etc.>",
    "target": {
      "elementType": "<button, input, link, menu_item, tab, dialog, checkbox, etc.>",
      "label": "<visible label or text of the target element>",
      "location": "<where on screen, e.g. 'toolbar', 'sidebar', 'dialog', 'main content area'>"
    },
    "value": "<text typed, option selected, or null if not applicable>",
    "description": "<clear human-readable instruction, e.g. 'Click the New Folder button in the toolbar'>"
  },
  "question": "<if confident is false, ask a specific question about what you're unsure about>",
  "options": ["<option 1>", "<option 2>"],
  "context": "<brief explanation of what you see and why you're unsure>"
}

## Guidelines
- Set "confident" to false ONLY when you genuinely cannot determine the action. Examples:
  - The change between frames is unclear or could be multiple actions
  - You can see a result but can't identify what caused it
  - The value entered is ambiguous (could be a fixed value or a variable)
- When confident is false, "question" must clearly ask what the user did
- When confident is true, "question", "options", and "context" can be omitted
- Action types: click, type, select, check, uncheck, toggle, navigate, scroll, drag, hover, submit, open_dialog, close_dialog, switch_tab, wait, open_app, import_file, export_file, unknown`;
}

export function buildWorkflowSynthesisPrompt(
  globalGoal: string,
  framePairResults: { frameIndex: number; action: Record<string, unknown>; userAnswer?: string }[],
): string {
  const stepsText = framePairResults.map((r) => {
    const action = r.action;
    let line = `Frame ${r.frameIndex + 1}→${r.frameIndex + 2}: action=${(action as any).action}, target=${(action as any).target?.label ?? 'unknown'}, description=${(action as any).description ?? ''}`;
    if (r.userAnswer) {
      line += ` [User clarification: ${r.userAnswer}]`;
    }
    return line;
  }).join('\n');

  return `You are a workflow documentation expert. Based on the analyzed frame transitions below, generate a complete structured workflow.

## User's Goal
${globalGoal}

## Analyzed Frame Transitions
${stepsText}

## Output Format
Return ONLY valid JSON:

{
  "title": "<short descriptive title>",
  "goal": "${globalGoal}",
  "preconditions": ["<condition before starting>"],
  "steps": [
    {
      "index": 0,
      "action": "<action type>",
      "target": { "elementType": "<type>", "label": "<label>", "location": "<location>" },
      "value": "<value or null>",
      "description": "<clear instruction>",
      "expectedResult": "<what should happen>",
      "sourceFrameIds": [],
      "confidence": 0.9,
      "needsReview": false,
      "notes": null
    }
  ],
  "postconditions": ["<final state>"],
  "metadata": {
    "application": "<app name>",
    "totalSteps": 0,
    "averageConfidence": 0.0,
    "lowConfidenceSteps": 0
  }
}

## Guidelines
- Each step = one user action, in chronological order
- Write descriptions as clear instructions
- Set needsReview=true for confidence < 0.7 or ambiguous steps
- Calculate metadata fields from the final step list`;
}
