/**
 * Build the prompt for comparing two consecutive screenshots (state diff).
 *
 * The LLM receives both images and the summaries from prior UI analysis,
 * and returns structured JSON describing the changes between them.
 */
export function buildStateDiffPrompt(
  frame1Summary: string,
  frame2Summary: string,
  frame1Description?: string,
  frame2Description?: string,
  globalGoal?: string,
): string {
  const goalClause = globalGoal
    ? `\nThe user's overall goal: ${globalGoal}`
    : '';
  const desc1Clause = frame1Description
    ? `\nFrame 1 description: ${frame1Description}`
    : '';
  const desc2Clause = frame2Description
    ? `\nFrame 2 description: ${frame2Description}`
    : '';

  return `You are a UI change-detection expert. Compare the two provided screenshots (Frame 1 = before, Frame 2 = after) and identify what changed between them.

## Context${goalClause}${desc1Clause}${desc2Clause}

## Prior Analysis
Frame 1 summary: ${frame1Summary}
Frame 2 summary: ${frame2Summary}

## Task
Identify all meaningful differences between the two screenshots. For each change, describe what UI element was affected and how. Then infer the single user action that most likely caused the transition from Frame 1 to Frame 2.

## Change Types
Classify each change as one of:
- added: a new element appeared that was not present before
- removed: an element that was present has been removed
- modified: an existing element changed its content, value, or appearance
- appeared: an element became visible (e.g. dropdown opened, tooltip shown)
- disappeared: an element became hidden (e.g. dialog closed, menu collapsed)

## Significance Levels
- primary: the change is directly related to the inferred user action
- secondary: the change is a side-effect of the user action (e.g. counter updating after an item is added)
- noise: the change is irrelevant or cosmetic (e.g. timestamp updating, animation frame)

## Element Types
button, link, input, textarea, select, checkbox, radio, toggle, tab, menu_item, table, dialog, modal, toast, navigation, icon, image, text, label, badge, other

## Action Types
click, type, select, check, uncheck, toggle, navigate, scroll, drag, hover, submit, open_dialog, close_dialog, switch_tab, wait, open_app, import_file, export_file, unknown

## Output Format
Return ONLY valid JSON with no surrounding text or markdown:

{
  "changes": [
    {
      "changeType": "<added|removed|modified|appeared|disappeared>",
      "elementType": "<element type>",
      "elementLabel": "<label of the affected element>",
      "description": "<human-readable description of the change>",
      "before": "<state before the change, omit if 'added' or 'appeared'>",
      "after": "<state after the change, omit if 'removed' or 'disappeared'>",
      "significance": "<primary|secondary|noise>"
    }
  ],
  "inferredAction": {
    "action": "<action type>",
    "target": "<the element the user interacted with>",
    "value": "<value provided by the user, e.g. typed text, selected option>",
    "description": "<human-readable description of the inferred action>",
    "confidence": <0.0 to 1.0>
  },
  "confidence": <0.0 to 1.0, overall confidence in the diff analysis>
}

## Guidelines
- Focus on semantically meaningful changes; ignore minor rendering variations.
- If no clear user action can be inferred, set the action to "unknown" with low confidence.
- Order changes by significance (primary first, then secondary, then noise).
- Omit "before"/"after" fields when they are not applicable for the change type.`;
}
