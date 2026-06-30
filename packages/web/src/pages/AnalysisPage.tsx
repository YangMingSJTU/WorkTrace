import { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Button,
  Typography,
  Tabs,
  Collapse,
  Progress,
  Spin,
  Alert,
  Space,
} from 'antd';
import {
  PlayCircleOutlined,
  ReloadOutlined,
  RocketOutlined,
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import StepProgress from '../components/layout/StepProgress';
import FrameAnalysisPanel from '../components/analysis/FrameAnalysisPanel';
import DiffTimeline from '../components/analysis/DiffTimeline';
import { useProjectStore } from '../stores/project.store';
import { useFramesStore } from '../stores/frames.store';
import { useAnalysisStore } from '../stores/analysis.store';
import { useWorkflowStore } from '../stores/workflow.store';
import { space } from '../theme/tokens';

const { Title, Text } = Typography;

export default function AnalysisPage() {
  const { id: projectId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const { currentProject, fetchProject } = useProjectStore();
  const { frames, fetchFrames } = useFramesStore();
  const {
    analysisResults,
    diffs,
    analysisStatus,
    progress,
    loading,
    error,
    triggerAnalysis,
    pollStatus,
    loadResults,
    loadDiffs,
    clearError,
    stopPolling,
  } = useAnalysisStore();
  const { generateWorkflow, generating } = useWorkflowStore();

  useEffect(() => {
    if (!projectId) return;
    fetchProject(projectId);
    fetchFrames(projectId);

    return () => {
      stopPolling();
    };
  }, [projectId, fetchProject, fetchFrames, stopPolling]);

  // When project loads, check status and resume polling or load results
  useEffect(() => {
    if (!currentProject || !projectId) return;

    const status = currentProject.status;
    if (status === 'analyzing') {
      pollStatus(projectId);
    } else if (
      status === 'analyzed' || status === 'workflow_generated' || status === 'error'
    ) {
      if (frames.length > 0 && analysisResults.size === 0) {
        loadResults(projectId, frames.map((f) => f.id));
        loadDiffs(projectId);
      }
    }
  }, [currentProject, projectId, frames, analysisResults.size, pollStatus, loadResults, loadDiffs]);

  // When analysis completes, load results
  useEffect(() => {
    if (analysisStatus === 'analyzed' && projectId && frames.length > 0 && analysisResults.size === 0) {
      loadResults(projectId, frames.map((f) => f.id));
      loadDiffs(projectId);
    }
  }, [analysisStatus, projectId, frames, analysisResults.size, loadResults, loadDiffs]);

  const handleStartAnalysis = () => {
    if (projectId) {
      triggerAnalysis(projectId);
    }
  };

  const handleRetry = () => {
    clearError();
    if (projectId) {
      triggerAnalysis(projectId);
    }
  };

  const handleGenerateWorkflow = async () => {
    if (!projectId) return;
    await generateWorkflow(projectId);
    navigate(`/project/${projectId}/editor`);
  };

  const isAnalyzing = analysisStatus === 'analyzing' || currentProject?.status === 'analyzing';
  const isCompleted =
    analysisStatus === 'analyzed' ||
    analysisStatus === 'workflow_generated' ||
    currentProject?.status === 'analyzed' ||
    currentProject?.status === 'workflow_generated' ||
    analysisResults.size > 0;
  const hasError = !isCompleted && (!!error || analysisStatus === 'error' || currentProject?.status === 'error');
  const notStarted = !isAnalyzing && !isCompleted && !hasError;

  const uiProgress = progress?.uiAnalysis;
  const diffProgress = progress?.stateDiffs;
  const uiPercent =
    uiProgress && uiProgress.total > 0
      ? Math.round((uiProgress.completed / uiProgress.total) * 100)
      : 0;
  const diffPercent =
    diffProgress && diffProgress.total > 0
      ? Math.round((diffProgress.completed / diffProgress.total) * 100)
      : 0;

  const renderProgressLabel = (
    label: string,
    prog?: { completed: number; failed: number; total: number },
  ) => {
    if (!prog || prog.total === 0) return <Text type="secondary">{label}</Text>;
    if (prog.failed > 0) {
      return (
        <Text type="secondary">
          {label}{' '}
          <Text type="warning" style={{ fontSize: 12 }}>
            ({t('analysis.partialSuccess', {
              completed: prog.completed,
              total: prog.total,
              failed: prog.failed,
            })})
          </Text>
        </Text>
      );
    }
    return <Text type="secondary">{label}</Text>;
  };

  const collapseItems = frames.map((frame) => {
    const analysis = analysisResults.get(frame.id);
    return {
      key: frame.id,
      label: `#${frame.index + 1} ${frame.filename}${analysis ? ` (${analysis.elements.length} ${t('analysis.elements')})` : ''}`,
      children: analysis && projectId ? (
        <FrameAnalysisPanel analysis={analysis} projectId={projectId} />
      ) : (
        <Spin />
      ),
    };
  });

  return (
    <div>
      <StepProgress current={1} />

      <Title level={4} style={{ marginBottom: space[4] }}>
        {t('analysis.title')}
      </Title>

      {hasError && (
        <Alert
          type="error"
          message={error || 'Analysis failed'}
          showIcon
          closable
          onClose={clearError}
          style={{ marginBottom: space[4] }}
          action={
            <Button
              size="small"
              icon={<ReloadOutlined />}
              onClick={handleRetry}
            >
              {t('analysis.retry')}
            </Button>
          }
        />
      )}

      {notStarted && (
        <div style={{ textAlign: 'center', padding: space[10] }}>
          <Text type="secondary" style={{ display: 'block', marginBottom: space[4] }}>
            {t('analysis.noAnalysis')}
          </Text>
          <Button
            type="primary"
            size="large"
            icon={<PlayCircleOutlined />}
            onClick={handleStartAnalysis}
            loading={loading}
          >
            {t('analysis.startAnalysis')}
          </Button>
        </div>
      )}

      {isAnalyzing && (
        <div style={{ textAlign: 'center', padding: space[10] }}>
          <Spin size="large" />
          <Title level={5} style={{ marginTop: space[4] }}>
            {t('analysis.analyzing')}
          </Title>
          <Space direction="vertical" style={{ width: 400, maxWidth: '100%', marginTop: space[4] }}>
            <div>
              {renderProgressLabel(t('analysis.uiAnalysis'), uiProgress)}
              <Progress percent={uiPercent} size="small" />
            </div>
            <div>
              {renderProgressLabel(t('analysis.stateDiff'), diffProgress)}
              <Progress percent={diffPercent} size="small" />
            </div>
          </Space>
        </div>
      )}

      {isCompleted && (
        <>
          <Tabs
            defaultActiveKey="ui"
            items={[
              {
                key: 'ui',
                label: t('analysis.uiElements'),
                children: (
                  <Collapse
                    accordion
                    items={collapseItems}
                  />
                ),
              },
              {
                key: 'diff',
                label: t('analysis.stateDiff'),
                children: projectId ? (
                  <DiffTimeline diffs={diffs} projectId={projectId} />
                ) : null,
              },
            ]}
            style={{ marginBottom: space[6] }}
          />

          <div style={{ textAlign: 'right' }}>
            <Button
              type="primary"
              size="large"
              icon={<RocketOutlined />}
              onClick={handleGenerateWorkflow}
              loading={generating}
            >
              {t('analysis.generateWorkflow')}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
