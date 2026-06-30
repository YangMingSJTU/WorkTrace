import { useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SunOutlined, MoonOutlined } from '@ant-design/icons';
import { useTheme } from '../../theme/ThemeProvider';
import { colors, space, radius, font, style } from '../../theme/tokens';

export default function TopBar() {
  const { t, i18n } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const params = useParams();

  // ---------- Breadcrumb logic ----------
  const buildBreadcrumb = (): string[] => {
    const path = location.pathname;

    if (path === '/') {
      return [t('nav.projects')];
    }

    if (path === '/settings') {
      return [t('nav.settings')];
    }

    // Project sub-pages: /project/:id/upload, /project/:id/analysis, etc.
    if (path.startsWith('/project/') && params.id) {
      const segments = path.split('/').filter(Boolean);
      const subPage = segments[2]; // upload | analysis | editor | export
      const subPageLabel = subPage
        ? t(`steps.${subPage}`, subPage)
        : '';
      return [t('nav.projects'), params.id, subPageLabel].filter(Boolean);
    }

    return [path];
  };

  const crumbs = buildBreadcrumb();

  // ---------- Language toggle ----------
  const toggleLanguage = () => {
    i18n.changeLanguage(i18n.language === 'zh' ? 'en' : 'zh');
  };

  // ---------- Shared button style ----------
  const btnStyle = style({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 32,
    height: 32,
    borderRadius: radius.md,
    border: `1px solid ${colors.border0}`,
    background: 'transparent',
    color: colors.fg1,
    cursor: 'pointer',
    fontSize: font.size.sm,
    fontWeight: font.weight.medium,
    transition: 'background 180ms ease',
  });

  return (
    <header
      style={style({
        gridArea: 'top',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingLeft: space[6],
        paddingRight: space[6],
        borderBottom: `1px solid ${colors.border0}`,
        background: colors.bg0,
        minHeight: 56,
      })}
    >
      {/* Left: Breadcrumb */}
      <div
        style={style({
          display: 'flex',
          alignItems: 'center',
          gap: space[1],
          fontSize: font.size.sm,
          color: colors.fg1,
        })}
      >
        {crumbs.map((crumb, idx) => (
          <span key={idx} style={{ display: 'flex', alignItems: 'center', gap: space[1] }}>
            {idx > 0 && (
              <span style={{ color: colors.fg2, margin: `0 ${space[1]}px` }}>/</span>
            )}
            <span
              style={style(
                idx === crumbs.length - 1 && {
                  color: colors.fg0,
                  fontWeight: font.weight.medium,
                },
              )}
            >
              {crumb}
            </span>
          </span>
        ))}
      </div>

      {/* Right: Status + Theme + Language */}
      <div style={style({ display: 'flex', alignItems: 'center', gap: space[3] })}>
        {/* LLM status indicator (placeholder) */}
        <div
          style={style({
            display: 'flex',
            alignItems: 'center',
            gap: space[1] + 2,
            fontSize: font.size.xs,
            color: colors.fg2,
          })}
        >
          <span
            style={style({
              width: 8,
              height: 8,
              borderRadius: radius.pill,
              background: colors.error,
              display: 'inline-block',
              flexShrink: 0,
            })}
          />
          <span>{t('settings.notConfigured', '未配置')}</span>
        </div>

        {/* Theme toggle */}
        <button
          onClick={toggleTheme}
          style={btnStyle}
          title={theme === 'light' ? 'Dark mode' : 'Light mode'}
        >
          {theme === 'light' ? <MoonOutlined /> : <SunOutlined />}
        </button>

        {/* Language toggle */}
        <button onClick={toggleLanguage} style={btnStyle}>
          {i18n.language === 'zh' ? 'EN' : '中'}
        </button>
      </div>
    </header>
  );
}
