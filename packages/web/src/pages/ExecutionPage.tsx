import { useEffect, useRef } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Button,
  Typography,
  Tag,
  Progress,
  Timeline,
  Alert,
  Image,
} from 'antd';
import { ArrowLeftOutlined, StopOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useExecutionStore } from '../stores/execution.store';
import type { ExecutionAction } from '../stores/execution.store';
import { space, colors, font } from '../theme/tokens';

const { Title, Text } = Typography;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function statusTagColor(status: string): string {
  switch (status) {
    case 'running':
      return 'processing';
    case 'completed':
      return 'green';
    case 'error':
      return 'red';
    case 'stopped':
    default:
      return 'default';
  }
}

function statusLabel(status: string, t: (key: string) => string): string {
  switch (status) {
    case 'running':
      return t('execution.running');
    case 'completed':
      return t('execution.completed');
    case 'error':
      return t('execution.error');
    case 'stopped':
      return t('execution.stopped');
    default:
      return status;
  }
}

function actionTagColor(action: string): string {
  switch (action) {
    case 'left_click':
    case 'click':
      return 'blue';
    case 'type':
      return 'cyan';
    case 'key':
      return 'purple';
    case 'double_click':
      return 'geekblue';
    case 'right_click':
      return 'volcano';
    case 'scroll':
      return 'orange';
    case 'mouse_move':
    case 'left_click_drag':
      return 'gold';
    case 'screenshot':
    case 'cursor_position':
    default:
      return 'default';
  }
}

function formatActionDetail(
  action: ExecutionAction['action'],
  t: (key: string, opts?: Record<string, unknown>) => string,
): string {
  const actionType = action.action;
  const coord = action.coordinate;
  const text = action.text ?? '';

  switch (actionType) {
    case 'left_click':
    case 'click':
      return t('execution.actionDetail.click', {
        x: coord?.[0] ?? '?',
        y: coord?.[1] ?? '?',
      });
    case 'double_click':
      return t('execution.actionDetail.double_click', {
        x: coord?.[0] ?? '?',
        y: coord?.[1] ?? '?',
      });
    case 'right_click':
      return t('execution.actionDetail.right_click', {
        x: coord?.[0] ?? '?',
        y: coord?.[1] ?? '?',
      });
    case 'type':
      return t('execution.actionDetail.type', { text });
    case 'key':
      return t('execution.actionDetail.key', { text });
    case 'scroll':
      return t('execution.actionDetail.scroll', {
        direction: text || (action as any).direction || '?',
      });
    case 'screenshot':
      return t('execution.actionDetail.screenshot');
    case 'mouse_move':
      return t('execution.actionDetail.mouse_move', {
        x: coord?.[0] ?? '?',
        y: coord?.[1] ?? '?',
      });
    case 'cursor_position':
      return t('execution.actionDetail.cursor_position');
    case 'left_click_drag':
      return t('execution.actionDetail.left_click_drag', {
        x: coord?.[0] ?? '?',
        y: coord?.[1] ?? '?',
      });
    default:
      return actionType;
  }
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function ExecutionPage() {
  const { id: projectId, executionId } = useParams<{ id: string; executionId?: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { t } = useTranslation();

  const isHistoryMode = !!executionId;

  const {
    progress,
    selectedRun,
    startExecution,
    stopExecution,
    clearProgress,
    stopPolling,
    fetchExecution,
    clearSelectedRun,
  } = useExecutionStore();

  const logEndRef = useRef<HTMLDivElement>(null);
  const hasStartedRef = useRef(false);

  // History mode: fetch the saved execution record
  useEffect(() => {
    if (isHistoryMode && projectId && executionId) {
      fetchExecution(projectId, executionId);
      return () => { clearSelectedRun(); };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHistoryMode, projectId, executionId]);

  // Live mode: start execution on mount
  useEffect(() => {
    if (isHistoryMode) return;
    if (!projectId || hasStartedRef.current) return;
    hasStartedRef.current = true;
    const mode = (searchParams.get('mode') as 'real' | 'virtual') || 'real';
    startExecution(projectId, mode);

    return () => {
      stopPolling();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, isHistoryMode]);

  // Auto-scroll to bottom when new actions arrive (live mode only)
  useEffect(() => {
    if (!isHistoryMode) {
      logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [progress?.actions?.length, isHistoryMode]);

  const handleStop = () => {
    if (projectId) stopExecution(projectId);
  };

  const handleBack = () => {
    if (isHistoryMode) {
      clearSelectedRun();
    } else {
      clearProgress();
    }
    navigate(`/project/${projectId}/editor`);
  };

  const status = isHistoryMode
    ? (selectedRun?.status ?? 'idle')
    : (progress?.status ?? 'idle');
  const currentIteration = isHistoryMode
    ? (selectedRun?.currentIteration ?? 0)
    : (progress?.currentIteration ?? 0);
  const maxIterations = isHistoryMode
    ? (selectedRun?.maxIterations ?? 0)
    : (progress?.maxIterations ?? 0);
  const percent =
    maxIterations > 0 ? Math.round((currentIteration / maxIterations) * 100) : 0;
  const actions = isHistoryMode
    ? (selectedRun?.actions ?? []) as ExecutionAction[]
    : (progress?.actions ?? []);

  return (
    <div style={{ maxWidth: 800, margin: '0 auto' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: space[3],
          marginBottom: space[4],
        }}
      >
        <Title level={4} style={{ margin: 0 }}>
          {t('execution.title')}
        </Title>
        <Tag color={statusTagColor(status)}>{statusLabel(status, t)}</Tag>
      </div>

      {/* Progress */}
      <Progress
        percent={percent}
        status={status === 'error' ? 'exception' : status === 'running' ? 'active' : undefined}
        style={{ marginBottom: space[2] }}
      />
      <Text
        style={{
          display: 'block',
          color: colors.fg1,
          fontSize: font.size.sm,
          marginBottom: space[4],
        }}
      >
        {t('execution.iteration', {
          current: currentIteration,
          max: maxIterations,
        })}
      </Text>

      {/* Error alert */}
      {status === 'error' && (isHistoryMode ? selectedRun?.error : progress?.error) && (
        <Alert
          type="error"
          message={t('execution.error')}
          description={isHistoryMode ? selectedRun?.error : progress?.error}
          showIcon
          style={{ marginBottom: space[4] }}
        />
      )}

      {/* Action log */}
      <div
        style={{
          maxHeight: 480,
          overflowY: 'auto',
          padding: `${space[2]}px ${space[3]}px`,
          border: `1px solid ${colors.border0}`,
          borderRadius: 8,
          marginBottom: space[4],
        }}
      >
        {actions.length === 0 ? (
          <Text style={{ color: colors.fg2 }}>
            {status === 'running' ? t('execution.running') : t('common.noData')}
          </Text>
        ) : (
          <Timeline
            items={actions.map((act, idx) => ({
              key: act.toolUseId || idx,
              children: (
                <div>
                  {/* Iteration + action tag */}
                  <div style={{ marginBottom: space[1] }}>
                    <Text strong style={{ marginRight: space[2] }}>
                      #{act.iteration}
                    </Text>
                    <Tag color={actionTagColor(act.action.action)}>
                      {act.action.action}
                    </Tag>
                  </div>

                  {/* Action detail */}
                  <div style={{ marginBottom: space[1] }}>
                    {act.command
                      ? <Text code style={{ fontSize: font.size.xs, wordBreak: 'break-all' }}>{act.command}</Text>
                      : formatActionDetail(act.action, t)}
                  </div>

                  {/* Claude thinking */}
                  {act.claudeThinking && (
                    <div
                      style={{
                        color: colors.muted,
                        fontStyle: 'italic',
                        fontSize: font.size.xs,
                        marginBottom: space[1],
                      }}
                    >
                      {act.claudeThinking}
                    </div>
                  )}

                  {/* Screenshot thumbnail */}
                  {act.screenshot && (
                    <div style={{ marginBottom: space[1] }}>
                      <Image
                        src={`data:image/png;base64,${act.screenshot}`}
                        height={80}
                        style={{ borderRadius: 4, cursor: 'pointer' }}
                        alt={`screenshot-${act.iteration}`}
                      />
                    </div>
                  )}

                  {/* Timestamp */}
                  <Text
                    style={{
                      color: colors.muted,
                      fontSize: font.size.xs,
                    }}
                  >
                    {new Date(act.timestamp).toLocaleTimeString()}
                  </Text>
                </div>
              ),
            }))}
          />
        )}
        <div ref={logEndRef} />
      </div>

      {/* Bottom button bar */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: space[3] }}>
        {!isHistoryMode && status === 'running' ? (
          <Button
            danger
            icon={<StopOutlined />}
            onClick={handleStop}
          >
            {t('execution.stop')}
          </Button>
        ) : (
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={handleBack}
          >
            {t('execution.backToEditor')}
          </Button>
        )}
      </div>
    </div>
  );
}
