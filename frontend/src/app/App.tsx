import { BrowserRouter } from 'react-router-dom';
import { AppShell } from '@/components/layout';
import { AppRoutes } from './routes';
import { ThemeProvider } from './ThemeContext';
import { WorkflowProvider } from './WorkflowContext';

export function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <WorkflowProvider>
          <AppShell>
            <AppRoutes />
          </AppShell>
        </WorkflowProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}
