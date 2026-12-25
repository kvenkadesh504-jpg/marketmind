import { BrowserRouter } from 'react-router-dom';
import { AppShell } from '@/components/layout';
import { AppRoutes } from './routes';
import { WorkflowProvider } from './WorkflowContext';

export function App() {
  return (
    <BrowserRouter>
      <WorkflowProvider>
        <AppShell>
          <AppRoutes />
        </AppShell>
      </WorkflowProvider>
    </BrowserRouter>
  );
}
