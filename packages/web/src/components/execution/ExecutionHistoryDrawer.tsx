import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Drawer, List, Tag, Empty, Spin } from 'antd';
import { useTranslation } from 'react-i18next';
import { useExecutionStore } from '../../stores/execution.store';
import type { ExecutionSummary } from '@worktrace/shared';
import { colors, font } from '../../theme/tokens';

interface ExecutionHistoryDrawerProps {
  projectId: string;
  open: boolean;
  onClose: () => void;
}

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

function formatDuration(startedAt: string, completedAt?: string): string {
  if (!completedAt) return '-';
  const ms = new Date(completedAt).getTime() - new Date(startedAt).getTime();
  if (ms < 1000) return `${ms}ms`;
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainSeconds = seconds % 60;
  return `${minutes}m ${remainSeconds}s`;
}

export default function ExecutionHistoryDrawer({
  projectId,
  open,
  onClose,
}: ExecutionHistoryDrawerProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { history, historyLoading, fetchHistory } = useExecutionStore();

  useEffect(() => {
    if (open && projectId) {
      fetchHistory(projectId);
    }
  }, [open, projectId, fetchHistory]);

  const handleClick = (item: ExecutionSummary) => {
    onClose();
    navigate(`/project/${projectId}/executions/${item.id}`);
  };

  return (
    <Drawer
      title={t('execution.history')}
      open={open}
      onClose={onClose}
      width={400}
    >
      <Spin spinning={historyLoading}>
        {history.length === 0 && !historyLoading ? (
          <Empty description={t('execution.historyEmpty')} />
        ) : (
          <List
            dataSource={history}
            renderItem={(item) => (
              <List.Item
                style={{ cursor: 'pointer' }}
                onClick={() => handleClick(item)}
              >
                <List.Item.Meta
                  title={
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Tag color={statusTagColor(item.status)}>{item.status}</Tag>
                      <span style={{ fontSize: font.size.sm, color: colors.fg1 }}>
                        {t('execution.actionCount', { count: item.actionCount })}
                      </span>
                    </div>
                  }
                  description={
                    <div style={{ fontSize: font.size.xs, color: colors.muted }}>
                      <div>{new Date(item.startedAt).toLocaleString()}</div>
                      <div>
                        {t('execution.duration')}: {formatDuration(item.startedAt, item.completedAt)}
                      </div>
                      {item.error && (
                        <div style={{ color: colors.error, marginTop: 2 }}>
                          {item.error.slice(0, 80)}
                        </div>
                      )}
                    </div>
                  }
                />
              </List.Item>
            )}
          />
        )}
      </Spin>
    </Drawer>
  );
}
