import { useState } from 'react';
import { Drawer, Button, Tag, Progress, Empty, Spin, message, Divider } from 'antd';
import { CheckCircleOutlined, CloseCircleOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import type { WorkflowEvaluation, StepEvaluation } from '@worktrace/shared';
import * as workflowApi from '../../api/workflow';
import { useWorkflowStore } from '../../stores/workflow.store';
import { useExecutionStore } from '../../stores/execution.store';
import { space, colors, radius, font } from '../../theme/tokens';

interface EvaluationPanelProps {
  projectId: string;
  open: boolean;
  onClose: () => void;
}

export default function EvaluationPanel({ projectId, open, onClose }: EvaluationPanelProps) {
  const { t } = useTranslation();
  const { history, fetchHistory } = useExecutionStore();
  const { fetchWorkflow } = useWorkflowStore();

  const [evaluating, setEvaluating] = useState(false);
  const [evaluation, setEvaluation] = useState<WorkflowEvaluation | null>(null);

  const handleEvaluate = async () => {
    if (history.length === 0) {
      await fetchHistory(projectId);
    }
    const latestExecution = history[0];
    if (!latestExecution) {
      message.warning(t('editor.noExecution'));
      return;
    }

    setEvaluating(true);
    try {
      const { data } = await workflowApi.evaluateWorkflow(projectId, latestExecution.id);
      setEvaluation(data as WorkflowEvaluation);
    } catch {
      message.error(t('editor.evaluating'));
    } finally {
      setEvaluating(false);
    }
  };

  const handleApply = async (stepIndices: number[]) => {
    if (!evaluation) return;
    try {
      await workflowApi.applyImprovements(projectId, evaluation, stepIndices);
      message.success(t('editor.applied'));
      await fetchWorkflow(projectId);
    } catch {
      message.error('Failed to apply improvements');
    }
  };

  const handleApplyAll = () => {
    if (!evaluation) return;
    const indices = evaluation.stepEvaluations
      .filter(e => e.suggestedChanges && Object.keys(e.suggestedChanges).length > 0)
      .map(e => e.stepIndex);
    if (indices.length > 0) handleApply(indices);
  };

  return (
    <Drawer
      title={t('editor.evaluationTitle')}
      open={open}
      onClose={onClose}
      width={520}
      extra={
        !evaluation && (
          <Button
            type="primary"
            icon={<ThunderboltOutlined />}
            loading={evaluating}
            onClick={handleEvaluate}
          >
            {evaluating ? t('editor.evaluating') : t('editor.evaluate')}
          </Button>
        )
      }
    >
      <Spin spinning={evaluating}>
        {!evaluation && !evaluating && (
          <Empty description={t('editor.noExecution')} />
        )}

        {evaluation && (
          <>
            {/* Overall score */}
            <div style={{ textAlign: 'center', marginBottom: space[4] }}>
              <Progress
                type="circle"
                percent={Math.round(evaluation.overallScore * 100)}
                size={80}
                strokeColor={evaluation.overallScore >= 0.7 ? colors.success : colors.warning}
              />
              <div style={{ marginTop: space[2], fontSize: font.size.sm, color: colors.fg2 }}>
                {t('editor.overallScore')}
              </div>
            </div>

            {evaluation.summary && (
              <div
                style={{
                  background: colors.bg2,
                  padding: space[3],
                  borderRadius: radius.md,
                  marginBottom: space[4],
                  fontSize: font.size.sm,
                  color: colors.fg1,
                }}
              >
                {evaluation.summary}
              </div>
            )}

            <Divider />

            {/* Step evaluations */}
            {evaluation.stepEvaluations.map((se: StepEvaluation) => (
              <div
                key={se.stepIndex}
                style={{
                  marginBottom: space[3],
                  padding: space[3],
                  background: colors.bg1,
                  border: `1px solid ${colors.border0}`,
                  borderLeft: `3px solid ${se.passed ? colors.success : colors.error}`,
                  borderRadius: radius.md,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: space[2], marginBottom: space[2] }}>
                  {se.passed
                    ? <CheckCircleOutlined style={{ color: colors.success }} />
                    : <CloseCircleOutlined style={{ color: colors.error }} />
                  }
                  <span style={{ fontWeight: font.weight.medium }}>
                    Step {se.stepIndex + 1}
                  </span>
                  <Tag color={se.passed ? 'green' : 'red'}>
                    {se.passed ? t('editor.stepPassed') : t('editor.stepFailed')}
                  </Tag>
                  <span style={{ marginLeft: 'auto', fontSize: font.size.xs, color: colors.fg2 }}>
                    {Math.round(se.score * 100)}%
                  </span>
                </div>

                {se.expectedResult && (
                  <div style={{ fontSize: font.size.xs, color: colors.fg2, marginBottom: 2 }}>
                    <strong>{t('editor.expected')}:</strong> {se.expectedResult}
                  </div>
                )}
                {se.actualResult && (
                  <div style={{ fontSize: font.size.xs, color: colors.fg1, marginBottom: 2 }}>
                    <strong>{t('editor.actual')}:</strong> {se.actualResult}
                  </div>
                )}
                {se.issue && (
                  <div style={{ fontSize: font.size.xs, color: colors.error, marginBottom: 2 }}>
                    <strong>{t('editor.issue')}:</strong> {se.issue}
                  </div>
                )}
                {se.suggestion && (
                  <div style={{ fontSize: font.size.xs, color: colors.accent, marginBottom: space[2] }}>
                    <strong>{t('editor.suggestion')}:</strong> {se.suggestion}
                  </div>
                )}
                {se.suggestedChanges && Object.keys(se.suggestedChanges).length > 0 && (
                  <Button
                    size="small"
                    type="link"
                    onClick={() => handleApply([se.stepIndex])}
                  >
                    {t('editor.applySuggestion')}
                  </Button>
                )}
              </div>
            ))}

            {/* Apply all button */}
            {evaluation.stepEvaluations.some(e => e.suggestedChanges && Object.keys(e.suggestedChanges).length > 0) && (
              <div style={{ textAlign: 'center', marginTop: space[4] }}>
                <Button type="primary" onClick={handleApplyAll}>
                  {t('editor.applyAll')}
                </Button>
              </div>
            )}
          </>
        )}
      </Spin>
    </Drawer>
  );
}
