import { Image, Table, Tag, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import type { UIAnalysisResult, UIElement } from '@worktrace/shared';
import { getFrameImageUrl } from '../../api/frames';
import ConfidenceBadge from './ConfidenceBadge';
import { space } from '../../theme/tokens';

const { Text, Paragraph } = Typography;

interface FrameAnalysisPanelProps {
  analysis: UIAnalysisResult;
  projectId: string;
}

export default function FrameAnalysisPanel({ analysis, projectId }: FrameAnalysisPanelProps) {
  const { t } = useTranslation();

  const columns = [
    {
      title: t('analysis.elementType', 'Type'),
      dataIndex: 'type',
      key: 'type',
      width: 100,
      render: (type: string) => <Tag>{type}</Tag>,
    },
    {
      title: t('analysis.elementLabel', 'Label'),
      dataIndex: 'label',
      key: 'label',
      ellipsis: true,
    },
    {
      title: t('analysis.elementState', 'State'),
      dataIndex: 'state',
      key: 'state',
      width: 100,
      render: (state?: string) => (state ? <Tag color="blue">{state}</Tag> : '-'),
    },
    {
      title: t('analysis.elementRegion', 'Region'),
      key: 'region',
      width: 140,
      render: (_: unknown, record: UIElement) => (
        <Text type="secondary" style={{ fontSize: 12 }}>
          {record.region.position}
          {record.region.container ? ` (${record.region.container})` : ''}
        </Text>
      ),
    },
    {
      title: t('analysis.confidence'),
      dataIndex: 'confidence',
      key: 'confidence',
      width: 140,
      render: (confidence: number) => <ConfidenceBadge confidence={confidence} />,
    },
  ];

  return (
    <div style={{ display: 'flex', gap: space[4], flexWrap: 'wrap' }}>
      <div style={{ flexShrink: 0 }}>
        <Image
          src={getFrameImageUrl(projectId, analysis.frameId)}
          alt={analysis.pageTitle ?? 'Frame'}
          width={200}
          style={{ borderRadius: 4, objectFit: 'cover' }}
          preview={{ mask: false }}
        />
      </div>

      <div style={{ flex: 1, minWidth: 300 }}>
        <div style={{ marginBottom: space[2], display: 'flex', gap: space[2], alignItems: 'center' }}>
          <Tag color="blue">{analysis.pageType}</Tag>
          {analysis.pageTitle && <Text strong>{analysis.pageTitle}</Text>}
          <ConfidenceBadge confidence={analysis.confidence} />
        </div>

        <Paragraph type="secondary" style={{ marginBottom: space[3] }}>
          {analysis.summary}
        </Paragraph>

        <Text strong style={{ display: 'block', marginBottom: space[2] }}>
          {t('analysis.elements')} ({analysis.elements.length})
        </Text>
        <Table<UIElement>
          columns={columns}
          dataSource={analysis.elements}
          rowKey="id"
          size="small"
          pagination={false}
          scroll={{ x: 600 }}
        />
      </div>
    </div>
  );
}
