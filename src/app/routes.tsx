import { Navigate, Route, Routes } from 'react-router-dom';
import { FoundationBootstrapView } from './FoundationBootstrapView';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<FoundationBootstrapView />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
