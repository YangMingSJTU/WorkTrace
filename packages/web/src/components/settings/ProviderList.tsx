import { useEffect, useState } from 'react';
import { Button, Card, Tag, Popconfirm, Empty, Spin } from 'antd';
import { PlusOutlined, DeleteOutlined, EditOutlined, StarOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import type { LLMProviderConfig } from '@worktrace/shared';
import { useSettingsStore } from '../../stores/settings.store';
import { colors, font, space, radius, style } from '../../theme/tokens';
import ProviderReadView from './ProviderReadView';
import ProviderEditModal from './ProviderEditModal';

export default function ProviderList() {
  const { t } = useTranslation();
  const { settings, loading, fetchSettings, deleteProvider, setDefaultProvider } =
    useSettingsStore();
  const [editTarget, setEditTarget] = useState<LLMProviderConfig | null | undefined>(
    undefined,
  );
  const [expandedName, setExpandedName] = useState<string | null>(null);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const providers = settings?.providers ?? [];
  const defaultName = settings?.defaultProvider ?? null;

  const headerStyle = style({
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: space[4],
  });

  const titleStyle = style({
    fontSize: font.size.xl,
    fontWeight: font.weight.semibold,
    color: colors.fg0,
    margin: 0,
  });

  const cardStyle = style({
    marginBottom: space[3],
    borderRadius: radius.lg,
    border: `1px solid ${colors.border1}`,
    background: colors.bg1,
  });

  const cardHeaderStyle = style({
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    cursor: 'pointer',
  });

  const nameStyle = style({
    fontWeight: font.weight.semibold,
    fontSize: font.size.lg,
    color: colors.fg0,
  });

  const subtitleStyle = style({
    fontSize: font.size.sm,
    color: colors.fg2,
    marginTop: space[1],
  });

  const actionsStyle = style({
    display: 'flex',
    gap: space[2],
    alignItems: 'center',
  });

  const formatProtocol = (type: string) => {
    if (type === 'anthropic') return 'Anthropic';
    if (type === 'codex') return 'Codex';
    return 'OpenAI';
  };

  return (
    <div>
      <div style={headerStyle}>
        <h3 style={titleStyle}>{t('settings.modelConfig')}</h3>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setEditTarget(null)}
          style={{ background: colors.accent }}
        >
          {t('settings.addProvider')}
        </Button>
      </div>

      <Spin spinning={loading}>
        {providers.length === 0 && !loading ? (
          <Empty description={t('settings.notConfigured')} />
        ) : (
          providers.map((p) => {
            const isDefault = p.name === defaultName;
            const isExpanded = expandedName === p.name;

            return (
              <Card
                key={p.name}
                style={cardStyle}
                bodyStyle={{ padding: space[4] }}
              >
                <div
                  style={cardHeaderStyle}
                  onClick={() =>
                    setExpandedName(isExpanded ? null : p.name)
                  }
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: space[2] }}>
                      <span style={nameStyle}>{p.name}</span>
                      {isDefault && (
                        <Tag color="blue">DEFAULT</Tag>
                      )}
                    </div>
                    <div style={subtitleStyle}>
                      {formatProtocol(p.type)}
                      {' / '}
                      {p.models?.length ?? 0} model(s)
                      {p.modelsRefreshedAt &&
                        ` / ${new Date(p.modelsRefreshedAt).toLocaleString()}`}
                    </div>
                  </div>

                  <div
                    style={actionsStyle}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {!isDefault && (
                      <Button
                        size="small"
                        icon={<StarOutlined />}
                        onClick={() => setDefaultProvider(p.name)}
                      >
                        {t('settings.setDefault')}
                      </Button>
                    )}
                    <Button
                      size="small"
                      icon={<EditOutlined />}
                      onClick={() => setEditTarget(p)}
                    >
                      {t('common.edit')}
                    </Button>
                    <Popconfirm
                      title={t('settings.deleteConfirm')}
                      onConfirm={() => deleteProvider(p.name)}
                    >
                      <Button
                        size="small"
                        danger
                        icon={<DeleteOutlined />}
                      >
                        {t('common.delete')}
                      </Button>
                    </Popconfirm>
                  </div>
                </div>

                {isExpanded && <ProviderReadView provider={p} />}
              </Card>
            );
          })
        )}
      </Spin>

      <ProviderEditModal
        open={editTarget !== undefined}
        provider={editTarget ?? null}
        onClose={() => setEditTarget(undefined)}
      />
    </div>
  );
}
