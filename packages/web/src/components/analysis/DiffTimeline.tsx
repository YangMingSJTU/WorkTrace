import { Image, Tag, Timeline, Typography } from 'antd';
import { SwapRightOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import type { StateDiff, UIChange } from '@worktrace/shared';
import { getFrameImageUrl } from '../../api/frames';
import ConfidenceBadge from './ConfidenceBadge';
import { space } from '../../theme/tokens';

const { Text, Paragraph } = Typography;

interface DiffTimelineProps {
  diffs: StateDiff[];
  projectId: string;
}

function changeTypeColor(changeType: UIChange['changeType']): string {
  switch (changeType) {
    case 'added':
    case 'appeared':
      return 'green';
    case 'removed':
    case 'disappeared':
      return 'red';
    case 'modified':
      return 'blue';
    default:
      return 'default';
  }
}

export default function DiffTimeline({ diffs, projectId }: DiffTimelineProps) {
  const { t } = useTranslation();

  const items = diffs.map((diff) => ({
    key: diff.id,
    children: (
      <div>
        <div style={{ display: 'flex', gap: space[2], alignItems: 'center', marginBottom: space[2] }}>
          <Image
            src={getFrameImageUrl(projectId, diff.fromFrameId)}
            alt={`Frame ${diff.fromFrameIndex + 1}`}
            width={80}
            height={54}
            style={{ objectFit: 'cover', borderRadius: 4 }}
            preview={{ mask: false }}
          />
          <SwapRightOutlined style={{ fontSize: 18, color: '#999' }} />
          <Image
            src={getFrameImageUrl(projectId, diff.toFrameId)}
            alt={`Frame ${diff.toFrameIndex + 1}`}
            width={80}
            height={54}
            style={{ objectFit: 'cover', borderRadius: 4 }}
            preview={{ mask: false }}
          />
          <Text type="secondary" style={{ fontSize: 12 }}>
            #{diff.fromFrameIndex + 1} → #{diff.toFrameIndex + 1}
          </Text>
        </div>

        <Paragraph strong style={{ marginBottom: space[1] }}>
          {diff.inferredAction.description}
        </Paragraph>

        <div style={{ marginBottom: space[2] }}>
          <Tag>{diff.inferredAction.action}</Tag>
          <Text type="secondary">{diff.inferredAction.target}</Text>
          <span style={{ marginLeft: space[2] }}>
            <ConfidenceBadge confidence={diff.confidence} />
          </span>
        </div>

        {diff.changes.length > 0 && (
          <div style={{ paddingLeft: space[3] }}>
            <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: space[1] }}>
              {t('analysis.changes', 'Changes')}:
            </Text>
            {diff.changes
              .filter((c) => c.significance !== 'noise')
              .map((change, idx) => (
                <div key={idx} style={{ marginBottom: 4, fontSize: 13 }}>
                  <Tag color={changeTypeColor(change.changeType)} style={{ fontSize: 11 }}>
                    {change.changeType}
                  </Tag>
                  <Text type="secondary">[{change.elementType}]</Text>{' '}
                  {change.description}
                </div>
              ))}
          </div>
        )}
      </div>
    ),
  }));

  if (diffs.length === 0) {
    return <Text type="secondary">{t('common.noData')}</Text>;
  }

  return <Timeline items={items} />;
}
