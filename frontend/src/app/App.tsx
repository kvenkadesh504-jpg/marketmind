import { BrowserRouter } from 'react-router-dom';
import { AppShell } from '@/components/layout';
import { AppRoutes } from './routes';
import { ThemeProvider } from './ThemeContext';
import { ToastProvider } from './ToastContext';
import { WorkflowProvider } from './WorkflowContext';

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <BrowserRouter>
          <WorkflowProvider>
            <AppShell>
              <AppRoutes />
            </AppShell>
          </WorkflowProvider>
        </BrowserRouter>
      </ToastProvider>
    </ThemeProvider>
  );
}
