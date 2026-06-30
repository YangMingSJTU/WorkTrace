import { NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppstoreOutlined, BarChartOutlined, SettingOutlined } from '@ant-design/icons';
import { colors, space, radius, font, style } from '../../theme/tokens';
import type React from 'react';

interface NavItem {
  labelKey: string;
  icon: React.ReactNode;
  path: string;
}

const navItems: NavItem[] = [
  { labelKey: 'nav.projects', icon: <AppstoreOutlined />, path: '/' },
  { labelKey: 'nav.analytics', icon: <BarChartOutlined />, path: '/analytics' },
  { labelKey: 'nav.settings', icon: <SettingOutlined />, path: '/settings' },
];

export default function NavRail() {
  const { t } = useTranslation();
  const location = useLocation();

  const isActive = (path: string) => {
    if (path === '/') {
      return location.pathname === '/' || location.pathname.startsWith('/project');
    }
    return location.pathname.startsWith(path);
  };

  return (
    <nav
      style={style({
        gridArea: 'rail',
        background: colors.bg1,
        borderRight: `1px solid ${colors.border0}`,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      })}
    >
      {/* Brand */}
      <div
        style={style({
          padding: `${space[5]}px ${space[4]}px`,
          fontSize: font.size.xl,
          fontWeight: font.weight.semibold,
          color: colors.accent,
          userSelect: 'none',
        })}
      >
        WorkTrace
      </div>

      {/* Nav items */}
      <div style={{ padding: `0 ${space[2]}px`, display: 'flex', flexDirection: 'column', gap: 2 }}>
        {navItems.map((item) => {
          const active = isActive(item.path);
          return (
            <NavLink
              key={item.path}
              to={item.path}
              style={style({
                display: 'flex',
                alignItems: 'center',
                height: space[10],
                paddingLeft: space[3],
                paddingRight: space[3],
                gap: space[2],
                borderRadius: radius.md,
                textDecoration: 'none',
                fontSize: font.size.md,
                fontWeight: active ? font.weight.medium : font.weight.regular,
                color: active ? colors.accent : colors.fg1,
                background: active ? colors.bg2 : 'transparent',
                borderLeft: active ? `3px solid ${colors.accent}` : '3px solid transparent',
                transition: 'background 180ms ease, color 180ms ease',
                cursor: 'pointer',
              })}
            >
              <span style={{ fontSize: 16, display: 'flex', alignItems: 'center' }}>
                {item.icon}
              </span>
              <span>{t(item.labelKey)}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
