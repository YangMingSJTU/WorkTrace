import { Spin } from 'antd';
import { CheckCircleOutlined, WarningOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { colors, font, space, style } from '../../theme/tokens';

export type ProbeStatus = 'idle' | 'pending' | 'ok' | 'error';

interface ModelProbeBannerProps {
  status: ProbeStatus;
  modelCount?: number;
  error?: string;
}

export default function ModelProbeBanner({
  status,
  modelCount,
  error,
}: ModelProbeBannerProps) {
  const { t } = useTranslation();

  if (status === 'idle') return null;

  const base = style({
    display: 'flex',
    alignItems: 'center',
    gap: space[2],
    fontSize: font.size.sm,
    padding: `${space[2]}px ${space[3]}px`,
    borderRadius: 4,
    marginTop: space[2],
  });

  if (status === 'pending') {
    return (
      <div style={style(base, { color: colors.muted, background: colors.bg2 })}>
        <Spin size="small" />
        <span>{t('settings.probePending')}</span>
      </div>
    );
  }

  if (status === 'ok') {
    return (
      <div
        style={style(base, { color: colors.success, background: colors.bg2 })}
      >
        <CheckCircleOutlined />
        <span>{t('settings.probeOk', { count: modelCount ?? 0 })}</span>
      </div>
    );
  }

  // status === 'error'
  return (
    <div style={style(base, { color: colors.error, background: colors.bg2 })}>
      <WarningOutlined />
      <span>
        {t('settings.probeError')}
        {error ? `: ${error}` : ''}
      </span>
    </div>
  );
}
