import { useState } from 'react';
import { Radio } from 'antd';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../theme/ThemeProvider';
import { colors, font, space, radius, style } from '../theme/tokens';
import ProviderList from '../components/settings/ProviderList';

type TabKey = 'model' | 'general';

export default function SettingsPage() {
  const { t, i18n } = useTranslation();
  const { theme, setTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<TabKey>('model');

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'model', label: t('settings.modelConfig') },
    { key: 'general', label: t('settings.generalConfig') },
  ];

  const containerStyle = style({
    display: 'flex',
    height: '100%',
    minHeight: 0,
  });

  const sidebarStyle = style({
    width: 200,
    flexShrink: 0,
    borderRight: `1px solid ${colors.border0}`,
    paddingTop: space[4],
    display: 'flex',
    flexDirection: 'column',
    gap: space[1],
  });

  const contentStyle = style({
    flex: 1,
    padding: space[6],
    overflow: 'auto',
  });

  const tabBase = style({
    padding: `${space[3]}px ${space[4]}px`,
    fontSize: font.size.md,
    cursor: 'pointer',
    color: colors.fg1,
    borderLeft: '3px solid transparent',
    transition: 'all 0.15s',
    userSelect: 'none' as const,
  });

  const tabActive = style(tabBase, {
    borderLeftColor: colors.accent,
    background: colors.bg2,
    color: colors.fg0,
    fontWeight: font.weight.semibold,
  });

  const sectionStyle = style({
    marginBottom: space[6],
  });

  const sectionLabelStyle = style({
    fontSize: font.size.md,
    fontWeight: font.weight.medium,
    color: colors.fg0,
    marginBottom: space[3],
  });

  return (
    <div style={containerStyle}>
      {/* Left sidebar tabs */}
      <div style={sidebarStyle}>
        {tabs.map((tab) => (
          <div
            key={tab.key}
            style={activeTab === tab.key ? tabActive : tabBase}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </div>
        ))}
      </div>

      {/* Right content */}
      <div style={contentStyle}>
        {activeTab === 'model' && <ProviderList />}

        {activeTab === 'general' && (
          <div>
            <div style={sectionStyle}>
              <div style={sectionLabelStyle}>{t('settings.language')}</div>
              <Radio.Group
                value={i18n.language}
                onChange={(e) => i18n.changeLanguage(e.target.value)}
              >
                <Radio.Button value="zh">中文</Radio.Button>
                <Radio.Button value="en">English</Radio.Button>
              </Radio.Group>
            </div>

            <div style={sectionStyle}>
              <div style={sectionLabelStyle}>{t('settings.theme')}</div>
              <Radio.Group
                value={theme}
                onChange={(e) => setTheme(e.target.value)}
              >
                <Radio.Button value="light">
                  {t('settings.themeLight')}
                </Radio.Button>
                <Radio.Button value="dark">
                  {t('settings.themeDark')}
                </Radio.Button>
              </Radio.Group>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
