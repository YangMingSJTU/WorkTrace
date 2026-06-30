import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button, Typography, Alert, Empty, Modal, Divider, Segmented } from 'antd';
import {
  PlusOutlined,
  ExportOutlined,
  ArrowLeftOutlined,
  PlayCircleOutlined,
  HistoryOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import StepProgress from '../components/layout/StepProgress';
import StepList from '../components/editor/StepList';
import StepEditModal from '../components/editor/StepEditModal';
import ExecutionHistoryDrawer from '../components/execution/ExecutionHistoryDrawer';
import EvaluationPanel from '../components/workflow/EvaluationPanel';
import { useWorkflowStore } from '../stores/workflow.store';
import { useProjectStore } from '../stores/project.store';
import type { WorkflowStep, ActionType } from '@worktrace/shared';
import { space, colors, radius, font } from '../theme/tokens';

const { Title } = Typography;

export default function EditorPage() {
  const { id: projectId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const { fetchProject } = useProjectStore();
  const {
    workflow,
    loading,
    error,
    fetchWorkflow,
    updateStep,
    deleteStep,
    addStep,
    reorderSteps,
    regenerateStep,
  } = useWorkflowStore();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingStep, setEditingStep] = useState<WorkflowStep | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [evaluationOpen, setEvaluationOpen] = useState(false);
  const [execMode, setExecMode] = useState<'real' | 'virtual'>('real');

  useEffect(() => {
    if (!projectId) return;
    fetchProject(projectId);
    fetchWorkflow(projectId);
  }, [projectId, fetchProject, fetchWorkflow]);

  const handleEdit = (step: WorkflowStep) => {
    setEditingStep(step);
    setModalOpen(true);
  };

  const handleAddStep = () => {
    setEditingStep(null);
    setModalOpen(true);
  };

  const handleSave = async (values: {
    action: ActionType;
    target: { elementType: string; label: string; location?: string };
    value?: string;
    description: string;
    expectedResult?: string;
  }) => {
    if (!projectId) return;

    if (editingStep) {
      await updateStep(projectId, editingStep.id, {
        action: values.action,
        target: values.target as WorkflowStep['target'],
        value: values.value,
        description: values.description,
        expectedResult: values.expectedResult,
      });
    } else {
      await addStep(projectId, {
        action: values.action,
        target: values.target,
        description: values.description,
        value: values.value,
        expectedResult: values.expectedResult,
        afterIndex: workflow ? workflow.steps.length - 1 : 0,
      });
    }
    setModalOpen(false);
    setEditingStep(null);
  };

  const handleReorder = (stepIds: string[]) => {
    if (projectId) {
      reorderSteps(projectId, stepIds);
    }
  };

  const handleRegenerate = async (stepId: string) => {
    if (projectId) {
      await regenerateStep(projectId, stepId);
    }
  };

  const handleDelete = async (stepId: string) => {
    if (projectId) {
      await deleteStep(projectId, stepId);
    }
  };

  if (!loading && !workflow && !error) {
    return (
      <div>
        <StepProgress current={1} />
        <Empty
          description={t('editor.noWorkflow')}
          style={{ padding: space[10] }}
        >
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate(`/project/${projectId}/upload`)}
          >
            {t('common.back')}
          </Button>
        </Empty>
      </div>
    );
  }

  const steps = workflow?.steps ?? [];
  const avgConfidence =
    steps.length > 0
      ? steps.reduce((sum, s) => sum + s.confidence, 0) / steps.length
      : 0;
  const lowConfidenceCount = steps.filter((s) => s.needsReview).length;

  return (
    <div>
      <StepProgress current={2} />

      {error && (
        <Alert
          type="error"
          message={error}
          showIcon
          closable
          style={{ marginBottom: space[4] }}
        />
      )}

      {workflow && (
        <>
          {/* Header card */}
          <div
            style={{
              background: colors.bg1,
              border: `1px solid ${colors.border0}`,
              borderRadius: radius.lg,
              padding: space[5],
              marginBottom: space[4],
            }}
          >
            {/* Row 1: Title + action buttons */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <Title level={4} style={{ margin: 0 }}>
                  {workflow.title}
                </Title>
                {workflow.goal && (
                  <div
                    style={{
                      color: colors.fg2,
                      fontSize: font.size.sm,
                      marginTop: space[1],
                    }}
                  >
                    {workflow.goal}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: space[2], flexShrink: 0, marginLeft: space[4] }}>
                <Button
                  type="text"
                  icon={<HistoryOutlined />}
                  onClick={() => setHistoryOpen(true)}
                >
                  {t('execution.history')}
                </Button>
                <Button
                  type="text"
                  icon={<ThunderboltOutlined />}
                  onClick={() => setEvaluationOpen(true)}
                >
                  {t('editor.evaluate')}
                </Button>
                <Button
                  icon={<ExportOutlined />}
                  onClick={() => navigate(`/project/${projectId}/export`)}
                >
                  {t('common.export')}
                </Button>
                <Segmented
                  size="small"
                  value={execMode}
                  onChange={(v) => setExecMode(v as 'real' | 'virtual')}
                  options={[
                    { label: t('execution.modeReal'), value: 'real' },
                    { label: t('execution.modeVirtual'), value: 'virtual' },
                  ]}
                />
                <Button
                  type="primary"
                  icon={<PlayCircleOutlined />}
                  onClick={() => {
                    Modal.confirm({
                      title: t('execution.confirmTitle'),
                      content: t('execution.confirm'),
                      okText: t('common.confirm'),
                      cancelText: t('common.cancel'),
                      onOk: () => navigate(`/project/${projectId}/execute?mode=${execMode}`),
                    });
                  }}
                >
                  {t('editor.runWorkflow')}
                </Button>
              </div>
            </div>

            <Divider style={{ margin: `${space[3]}px 0` }} />

            {/* Row 2: Inline stats */}
            <div style={{ display: 'flex', gap: space[6], alignItems: 'baseline' }}>
              <span>
                <span style={{ fontWeight: font.weight.semibold, fontSize: font.size.lg, color: colors.fg0 }}>
                  {steps.length}
                </span>
                <span style={{ fontSize: font.size.xs, color: colors.fg2, marginLeft: space[1] }}>
                  {t('editor.totalSteps')}
                </span>
              </span>
              <span>
                <span style={{ fontWeight: font.weight.semibold, fontSize: font.size.lg, color: colors.fg0 }}>
                  {avgConfidence.toFixed(2)}
                </span>
                <span style={{ fontSize: font.size.xs, color: colors.fg2, marginLeft: space[1] }}>
                  {t('editor.avgConfidence')}
                </span>
              </span>
              <span>
                <span
                  style={{
                    fontWeight: font.weight.semibold,
                    fontSize: font.size.lg,
                    color: lowConfidenceCount > 0 ? colors.warning : colors.fg0,
                  }}
                >
                  {lowConfidenceCount}
                </span>
                <span style={{ fontSize: font.size.xs, color: colors.fg2, marginLeft: space[1] }}>
                  {t('editor.lowConfidence')}
                </span>
              </span>
            </div>
          </div>

          {/* Step list */}
          <StepList
            steps={steps}
            projectId={projectId!}
            onReorder={handleReorder}
            onEdit={handleEdit}
            onRegenerate={handleRegenerate}
            onDelete={handleDelete}
          />

          {/* Add step button */}
          <Button
            type="dashed"
            block
            icon={<PlusOutlined />}
            onClick={handleAddStep}
            style={{ marginTop: space[3] }}
          >
            {t('editor.addStep')}
          </Button>
        </>
      )}

      <StepEditModal
        open={modalOpen}
        step={editingStep}
        onSave={handleSave}
        onCancel={() => {
          setModalOpen(false);
          setEditingStep(null);
        }}
      />

      <ExecutionHistoryDrawer
        projectId={projectId!}
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
      />

      <EvaluationPanel
        projectId={projectId!}
        open={evaluationOpen}
        onClose={() => setEvaluationOpen(false)}
      />
    </div>
  );
}
