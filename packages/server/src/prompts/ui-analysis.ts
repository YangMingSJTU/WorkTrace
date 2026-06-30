/**
 * Build the prompt for UI screenshot analysis.
 *
 * The LLM is asked to detect all interactive and notable UI elements in the
 * screenshot and return structured JSON matching the UIAnalysisResult shape.
 */
export function buildUIAnalysisPrompt(
  globalGoal: string,
  frameDescription?: string,
): string {
  const descriptionClause = frameDescription
    ? `\nAdditional context about this screenshot: ${frameDescription}`
    : '';

  return `You are a UI analysis expert. Analyze the provided screenshot and identify all visible UI elements.

## Context
The user's overall goal: ${globalGoal}${descriptionClause}

## Task
Examine the screenshot carefully and produce a JSON object describing the page and all interactive or notable UI elements.

## Element Types
Identify elements of these types where present:
button, link, input, textarea, select, checkbox, radio, toggle, tab, menu_item, table, dialog, modal, toast, navigation, icon, image, text, label, badge, other

## Element States
For each element, determine its current state if discernible:
enabled, disabled, focused, selected, checked, unchecked, loading

## Semantic Regions
Assign each element a position within the page layout using one of these values:
top-left, top-center, top-right, middle-left, center, middle-right, bottom-left, bottom-center, bottom-right

If the element is inside a recognizable container (e.g. "sidebar", "toolbar", "main form", "header"), include the container name.

## Output Format
Return ONLY valid JSON with no surrounding text or markdown. The JSON must match this structure:

{
  "pageType": "<type of page, e.g. 'login', 'dashboard', 'settings', 'form', 'list'>",
  "pageTitle": "<visible page title or null if none>",
  "summary": "<one-sentence description of what the page shows and its purpose>",
  "elements": [
    {
      "id": "<unique element id, e.g. 'el-1'>",
      "type": "<element type from the list above>",
      "label": "<visible text or accessible label of the element>",
      "value": "<current value if applicable, e.g. text in input field>",
      "state": "<element state from the list above, omit if not discernible>",
      "region": {
        "position": "<semantic position>",
        "container": "<container name if applicable>"
      },
      "confidence": <0.0 to 1.0, how confident you are in this detection>
    }
  ],
  "confidence": <0.0 to 1.0, overall confidence in the analysis>
}

## Guidelines
- Focus on elements relevant to the user's goal but do not omit other visible elements.
- Assign meaningful labels; prefer visible text over generic descriptions.
- If an element has no visible label, describe it based on its icon or position (e.g. "close icon", "hamburger menu").
- Set confidence lower for elements that are partially occluded, ambiguous, or hard to classify.
- Order elements roughly by their reading order (top-to-bottom, left-to-right).`;
}
