import { Outlet } from 'react-router-dom';
import NavRail from './NavRail';
import TopBar from './TopBar';
import { colors, space, style } from '../../theme/tokens';

export default function AppShell() {
  return (
    <div
      style={style({
        display: 'grid',
        gridTemplateAreas: "'rail top' 'rail main'",
        gridTemplateColumns: '220px minmax(0, 1fr)',
        gridTemplateRows: '56px 1fr',
        height: '100vh',
        width: '100vw',
        overflow: 'hidden',
        background: colors.bg0,
      })}
    >
      <NavRail />
      <TopBar />
      <main
        style={style({
          gridArea: 'main',
          overflowY: 'auto',
          padding: space[6],
        })}
      >
        <Outlet />
      </main>
    </div>
  );
}
