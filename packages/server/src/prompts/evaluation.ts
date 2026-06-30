export function buildEvaluationPrompt(
  workflowTitle: string,
  workflowGoal: string,
  steps: { index: number; description: string; expectedResult?: string }[],
  stepReports: { stepIndex: number; status: string; actualResult?: string; matchesExpected?: boolean }[],
  executionStatus: string,
  executionError?: string,
): string {
  const stepsText = steps.map(s => {
    const reports = stepReports.filter(r => r.stepIndex === s.index);
    const reportText = reports.length > 0
      ? reports.map(r => `    Report: status=${r.status}, actual="${r.actualResult ?? 'N/A'}", matchesExpected=${r.matchesExpected ?? 'unknown'}`).join('\n')
      : '    Report: No step progress reported';
    return `  Step ${s.index + 1}: ${s.description}\n    Expected: ${s.expectedResult ?? 'Not specified'}\n${reportText}`;
  }).join('\n\n');

  return `You are a workflow quality evaluator. Analyze the execution results of a workflow and provide per-step evaluation with improvement suggestions.

## Workflow
Title: ${workflowTitle}
Goal: ${workflowGoal}

## Execution Result
Status: ${executionStatus}${executionError ? `\nError: ${executionError}` : ''}

## Steps and Execution Reports
${stepsText}

## Task
For each step, evaluate:
1. Whether the step passed or failed based on the execution report
2. A score from 0.0 to 1.0 (1.0 = perfect execution)
3. What actually happened vs what was expected
4. If it failed or could be improved, suggest specific changes

## Output Format
Return ONLY valid JSON:

{
  "overallScore": 0.85,
  "summary": "Overall assessment of the workflow execution",
  "stepEvaluations": [
    {
      "stepIndex": 0,
      "passed": true,
      "score": 0.9,
      "actualResult": "What actually happened",
      "expectedResult": "What was expected",
      "issue": "Any issue identified (null if passed perfectly)",
      "suggestion": "How to improve this step (null if no improvement needed)",
      "suggestedChanges": {
        "description": "Improved step description if needed",
        "expectedResult": "Better expected result description if needed",
        "action": "Better action type if needed"
      }
    }
  ]
}

## Guidelines
- If no step reports exist for a step, mark it as failed with score 0 and note that it was never reached
- If a step was reported as "starting" but never "completed", mark it as failed
- suggestedChanges should only include fields that need to change, omit unchanged fields
- Be specific in suggestions: instead of "improve the description", say exactly what the description should be
- The overall score should reflect the proportion of steps that succeeded`;
}
