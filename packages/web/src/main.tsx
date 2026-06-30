import React from 'react';
import ReactDOM from 'react-dom/client';
import { ConfigProvider, theme } from 'antd';
import './i18n';
import App from './App';
import { ThemeProvider, useTheme } from './theme/ThemeProvider';
import 'antd/dist/reset.css';
import './styles/globals.css';

// ---------------------------------------------------------------------------
// ThemeWrapper – reads the current theme from context and configures Ant
// Design's ConfigProvider with matching design tokens.
// ---------------------------------------------------------------------------
const ThemeWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { theme: currentTheme } = useTheme();

  const antTheme =
    currentTheme === 'dark'
      ? {
          algorithm: theme.darkAlgorithm,
          token: {
            colorPrimary: '#e26648',
            colorBgBase: '#131316',
            colorBgContainer: '#1a1a1d',
            borderRadius: 8,
          },
        }
      : {
          token: {
            colorPrimary: '#c8442a',
            colorBgBase: '#ffffff',
            colorBgContainer: '#fafafa',
            borderRadius: 8,
          },
        };

  return <ConfigProvider theme={antTheme}>{children}</ConfigProvider>;
};

// ---------------------------------------------------------------------------
// Root render
// ---------------------------------------------------------------------------
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider>
      <ThemeWrapper>
        <App />
      </ThemeWrapper>
    </ThemeProvider>
  </React.StrictMode>,
);
