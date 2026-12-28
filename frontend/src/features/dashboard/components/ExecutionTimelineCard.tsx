import { useWorkflow } from '@/app/useWorkflow';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  type DataTableColumn,
} from '@/components/ui';
import type { ExecutionTraceEntry } from '@/types';

interface TraceRow extends ExecutionTraceEntry {
  step: number;
}

const traceColumns: readonly DataTableColumn<TraceRow>[] = [
  {
    key: 'step',
    header: 'Step',
    numeric: true,
    render: (row) => (
      <span className="font-mono text-text-secondary">{String(row.step).padStart(2, '0')}</span>
    ),
  },
  {
    key: 'stage',
    header: 'LangGraph Stage',
    render: (row) => <span className="font-medium text-text-primary">{row.stage}</span>,
  },
  {
    key: 'status',
    header: 'Status',
    render: (row) => (
      <Badge variant={row.status === 'FAILED' ? 'danger' : 'emerald'}>{row.status}</Badge>
    ),
  },
  {
    key: 'duration',
    header: 'Duration',
    align: 'right',
    numeric: true,
    render: (row) => (
      <span className="font-mono text-xs text-cobalt">
        {typeof row.duration_ms === 'number' ? `${row.duration_ms.toFixed(1)} ms` : '—'}
      </span>
    ),
  },
  {
    key: 'timestamp',
    header: 'UTC Timestamp',
    align: 'right',
    numeric: true,
    render: (row) => <span className="text-xs text-text-secondary">{row.timestamp}</span>,
  },
];

export function ExecutionTimelineCard() {
  const { activeRun } = useWorkflow();
  const trace = activeRun?.execution_trace ?? [];

  if (!activeRun) {
    return null;
  }

  const rows: TraceRow[] = trace.map((entry, idx) => ({
    ...entry,
    step: idx + 1,
  }));

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>LangGraph Execution Timeline</CardTitle>
            <CardDescription>
              Actual state transitions recorded by the backend supervisor (
              <code className="font-mono text-text-primary">run_id: {activeRun.run_id}</code>).
            </CardDescription>
          </div>
          <Badge variant="neutral">{rows.length} stages</Badge>
        </div>
      </CardHeader>
      <CardContent>
        <DataTable
          caption="LangGraph workflow execution timeline"
          columns={traceColumns}
          data={rows}
          getRowKey={(row) => `${row.step}-${row.stage}-${row.timestamp}`}
          emptyTitle="No trace stages recorded"
          emptyDescription="Run the workflow to record live LangGraph node transitions."
        />
      </CardContent>
    </Card>
  );
}
