import { Tag } from 'antd';
import { useTranslation } from 'react-i18next';

interface ConfidenceBadgeProps {
  confidence: number;
}

export default function ConfidenceBadge({ confidence }: ConfidenceBadgeProps) {
  const { t } = useTranslation();

  let color: string;
  let label: string;

  if (confidence >= 0.8) {
    color = 'green';
    label = t('analysis.confidenceHigh', 'High');
  } else if (confidence >= 0.5) {
    color = 'orange';
    label = t('analysis.confidenceMedium', 'Medium');
  } else {
    color = 'red';
    label = t('analysis.confidenceLow', 'Low');
  }

  return (
    <Tag color={color}>
      {label} {confidence.toFixed(2)}
    </Tag>
  );
}
