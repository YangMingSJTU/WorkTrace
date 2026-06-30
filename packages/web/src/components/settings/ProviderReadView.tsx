import React from 'react';
import { useTranslation } from 'react-i18next';
import type { LLMProviderConfig } from '@worktrace/shared';
import { colors, font, space, style } from '../../theme/tokens';

interface ProviderReadViewProps {
  provider: LLMProviderConfig;
}

function maskApiKey(key: string): string {
  if (!key) return '****';
  if (key.length <= 8) return '****';
  return `${key.slice(0, 4)}...${key.slice(-4)}`;
}

function formatProtocol(type: string): string {
  if (type === 'anthropic') return 'Anthropic Messages';
  if (type === 'codex') return 'Codex Local Account';
  return 'OpenAI Compatible';
}

export default function ProviderReadView({ provider }: ProviderReadViewProps) {
  const { t } = useTranslation();

  const rows: { label: string; value: string; mono?: boolean }[] = [
    {
      label: t('settings.protocolType'),
      value: formatProtocol(provider.type),
      mono: true,
    },
    ...(provider.type === 'codex'
      ? [
          {
            label: t('settings.cliStatus'),
            value: t(`settings.cliStatus_${provider.cliStatus ?? 'unknown'}`),
          },
        ]
      : [
          {
            label: t('settings.baseUrl'),
            value: provider.baseUrl,
            mono: true,
          },
          {
            label: t('settings.apiKey'),
            value: maskApiKey(provider.apiKey),
          },
        ]),
    {
      label: t('settings.defaultModel'),
      value: provider.defaultModel || (
        provider.type === 'codex' ? t('settings.codexCliDefaultModel') : '-'
      ),
      mono: true,
    },
    {
      label: t('settings.availableModels'),
      value: provider.modelsRefreshedAt
        ? `${provider.models?.length ?? 0} (${t('settings.modelsRefreshedAt')} ${new Date(provider.modelsRefreshedAt).toLocaleString()})`
        : `${provider.models?.length ?? 0}`,
    },
  ];

  const gridStyle = style({
    display: 'grid',
    gridTemplateColumns: '120px 1fr',
    gap: `${space[2]}px ${space[4]}px`,
    padding: `${space[3]}px 0`,
  });

  const labelStyle = style({
    fontSize: font.size.sm,
    color: colors.fg1,
    fontWeight: font.weight.medium,
  });

  const valueBase = style({
    fontSize: font.size.sm,
    color: colors.fg0,
    wordBreak: 'break-all' as const,
  });

  const monoStyle = style(valueBase, {
    fontFamily: font.mono,
  });

  return (
    <div style={gridStyle}>
      {rows.map((row) => (
        <React.Fragment key={row.label}>
          <div style={labelStyle}>{row.label}</div>
          <div style={row.mono ? monoStyle : valueBase}>{row.value}</div>
        </React.Fragment>
      ))}
    </div>
  );
}
