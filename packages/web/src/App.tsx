import { BrowserRouter, Routes, Route } from 'react-router-dom';
import AppShell from './components/layout/AppShell';
import HomePage from './pages/HomePage';
import UploadPage from './pages/UploadPage';
import EditorPage from './pages/EditorPage';
import ExecutionPage from './pages/ExecutionPage';
import SettingsPage from './pages/SettingsPage';
import ExportPage from './pages/ExportPage';
import AnalyticsPage from './pages/AnalyticsPage';
import './i18n';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/project/:id/upload" element={<UploadPage />} />
          <Route path="/project/:id/editor" element={<EditorPage />} />
          <Route path="/project/:id/execute" element={<ExecutionPage />} />
          <Route path="/project/:id/executions/:executionId" element={<ExecutionPage />} />
          <Route path="/project/:id/export" element={<ExportPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
