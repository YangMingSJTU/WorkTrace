import { useEffect, useMemo, useState } from 'react';
import { Typography, Table, Tag, Select, DatePicker, Empty, Spin, Tooltip } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useTranslation } from 'react-i18next';
import { useAnalyticsStore } from '../stores/analytics.store';
import { useProjectStore } from '../stores/project.store';
import type { ExecutionSummary } from '@worktrace/shared';
import { space, colors, radius, font } from '../theme/tokens';

const { Title } = Typography;
const { RangePicker } = DatePicker;

function statusTagColor(status: string): string {
  switch (status) {
    case 'completed': return 'green';
    case 'error': return 'red';
    case 'running': return 'processing';
    case 'stopped': return 'default';
    default: return 'default';
  }
}

function formatDuration(startedAt: string, completedAt?: string): string {
  if (!completedAt) return '-';
  const ms = new Date(completedAt).getTime() - new Date(startedAt).getTime();
  if (ms < 1000) return `${ms}ms`;
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return `${m}m ${s % 60}s`;
}

function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export default function AnalyticsPage() {
  const { t } = useTranslation();
  const { executions, loading, fetchAll } = useAnalyticsStore();
  const { projects, fetchProjects } = useProjectStore();

  const [projectFilter, setProjectFilter] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<[string, string] | null>(null);

  useEffect(() => {
    fetchAll();
    fetchProjects();
  }, [fetchAll, fetchProjects]);

  const projectMap = useMemo(() => {
    const map: Record<string, string> = {};
    projects.forEach(p => { map[p.id] = p.name; });
    return map;
  }, [projects]);

  const filtered = useMemo(() => {
    let list = executions;
    if (projectFilter) {
      list = list.filter(e => e.projectId === projectFilter);
    }
    if (dateRange) {
      const [start, end] = dateRange;
      list = list.filter(e => e.startedAt >= start && e.startedAt <= end);
    }
    return list;
  }, [executions, projectFilter, dateRange]);

  const stats = useMemo(() => {
    const total = filtered.length;
    const totalIn = filtered.reduce((s, e) => s + (e.totalInputTokens ?? 0), 0);
    const totalOut = filtered.reduce((s, e) => s + (e.totalOutputTokens ?? 0), 0);
    const totalTokens = totalIn + totalOut;
    const avg = total > 0 ? Math.round(totalTokens / total) : 0;
    const completed = filtered.filter(e => e.status === 'completed').length;
    const rate = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, totalTokens, totalIn, totalOut, avg, rate };
  }, [filtered]);

  const maxTokens = useMemo(() => {
    return Math.max(1, ...filtered.map(e => (e.totalInputTokens ?? 0) + (e.totalOutputTokens ?? 0)));
  }, [filtered]);

  const columns: ColumnsType<ExecutionSummary> = [
    {
      title: t('analytics.project'),
      dataIndex: 'projectId',
      key: 'project',
      width: 160,
      render: (id: string) => projectMap[id] || id.slice(0, 8),
    },
    {
      title: t('analytics.status'),
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (s: string) => <Tag color={statusTagColor(s)}>{s}</Tag>,
    },
    {
      title: t('analytics.startTime'),
      dataIndex: 'startedAt',
      key: 'startedAt',
      width: 170,
      render: (v: string) => new Date(v).toLocaleString(),
      sorter: (a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime(),
      defaultSortOrder: 'descend',
    },
    {
      title: t('analytics.duration'),
      key: 'duration',
      width: 90,
      render: (_: unknown, r: ExecutionSummary) => formatDuration(r.startedAt, r.completedAt),
    },
    {
      title: t('analytics.actions'),
      dataIndex: 'actionCount',
      key: 'actions',
      width: 80,
      sorter: (a, b) => a.actionCount - b.actionCount,
    },
    {
      title: t('analytics.tokens'),
      key: 'tokens',
      width: 140,
      render: (_: unknown, r: ExecutionSummary) => {
        const total = (r.totalInputTokens ?? 0) + (r.totalOutputTokens ?? 0);
        return (
          <Tooltip title={`${t('analytics.inputTokens')}: ${(r.totalInputTokens ?? 0).toLocaleString()} / ${t('analytics.outputTokens')}: ${(r.totalOutputTokens ?? 0).toLocaleString()}`}>
            <span>{formatTokens(total)}</span>
          </Tooltip>
        );
      },
      sorter: (a, b) =>
        ((a.totalInputTokens ?? 0) + (a.totalOutputTokens ?? 0)) -
        ((b.totalInputTokens ?? 0) + (b.totalOutputTokens ?? 0)),
    },
    {
      title: t('analytics.model'),
      dataIndex: 'model',
      key: 'model',
      width: 150,
      render: (m: string) => m || '-',
    },
  ];

  return (
    <div>
      <Title level={4} style={{ marginBottom: space[4] }}>{t('analytics.title')}</Title>

      {/* Summary stats */}
      <div
        style={{
          display: 'flex',
          gap: space[4],
          marginBottom: space[4],
          flexWrap: 'wrap',
        }}
      >
        {[
          { label: t('analytics.totalRuns'), value: stats.total },
          { label: t('analytics.totalTokens'), value: formatTokens(stats.totalTokens) },
          { label: t('analytics.avgTokens'), value: formatTokens(stats.avg) },
          { label: t('analytics.successRate'), value: `${stats.rate}%` },
        ].map((s) => (
          <div
            key={s.label}
            style={{
              background: colors.bg1,
              border: `1px solid ${colors.border0}`,
              borderRadius: radius.lg,
              padding: `${space[3]}px ${space[5]}px`,
              minWidth: 140,
            }}
          >
            <div style={{ fontSize: font.size.xs, color: colors.fg2 }}>{s.label}</div>
            <div style={{ fontSize: font.size.xxl, fontWeight: font.weight.semibold, color: colors.fg0 }}>
              {s.value}
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: space[3], marginBottom: space[4], flexWrap: 'wrap' }}>
        <Select
          allowClear
          placeholder={t('analytics.allProjects')}
          style={{ width: 200 }}
          value={projectFilter}
          onChange={(v) => setProjectFilter(v ?? null)}
          options={projects.map(p => ({ label: p.name, value: p.id }))}
        />
        <RangePicker
          onChange={(_, dateStrings) => {
            if (dateStrings[0] && dateStrings[1]) {
              setDateRange(dateStrings as [string, string]);
            } else {
              setDateRange(null);
            }
          }}
        />
      </div>

      {/* Token trend bars */}
      {filtered.length > 0 && (
        <div style={{ marginBottom: space[4] }}>
          <div style={{ fontSize: font.size.sm, color: colors.fg2, marginBottom: space[2] }}>
            {t('analytics.tokenTrend')}
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-end',
              gap: 2,
              height: 80,
              background: colors.bg1,
              border: `1px solid ${colors.border0}`,
              borderRadius: radius.md,
              padding: space[2],
            }}
          >
            {[...filtered].reverse().slice(-30).map((e) => {
              const total = (e.totalInputTokens ?? 0) + (e.totalOutputTokens ?? 0);
              const h = Math.max(4, Math.round((total / maxTokens) * 64));
              return (
                <Tooltip
                  key={e.id}
                  title={`${new Date(e.startedAt).toLocaleDateString()} — ${formatTokens(total)}`}
                >
                  <div
                    style={{
                      flex: 1,
                      maxWidth: 24,
                      height: h,
                      background: e.status === 'completed' ? colors.accent : colors.error,
                      borderRadius: 2,
                      cursor: 'pointer',
                    }}
                  />
                </Tooltip>
              );
            })}
          </div>
        </div>
      )}

      {/* Table */}
      <Spin spinning={loading}>
        {filtered.length === 0 && !loading ? (
          <Empty description={t('analytics.noData')} />
        ) : (
          <Table
            dataSource={filtered}
            columns={columns}
            rowKey="id"
            size="small"
            pagination={{ pageSize: 20 }}
          />
        )}
      </Spin>
    </div>
  );
}
