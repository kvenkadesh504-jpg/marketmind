import { Layers } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  Input,
  Select,
  Skeleton,
  StatusIndicator,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  type DataTableColumn,
} from '@/components/ui';
import { CODEUP_KPI_DEFINITIONS, formatInrCurrency } from '@/lib';
import { CODEUP_BUSINESS_PROFILE, CODEUP_PRODUCT_INFO } from '@/services/mock';
import { MARKETMIND_AGENTS, type KpiDefinition } from '@/types';

const kpiColumns: readonly DataTableColumn<KpiDefinition>[] = [
  {
    key: 'label',
    header: 'KPI',
    render: (row) => <span className="font-medium text-text-primary">{row.label}</span>,
  },
  {
    key: 'formula',
    header: 'Formula',
    render: (row) => <span className="font-mono text-xs text-text-secondary">{row.formula}</span>,
  },
  {
    key: 'target',
    header: 'Demo Target',
    align: 'right',
    numeric: true,
    render: (row) => <Badge variant="info">{row.demo_target_label}</Badge>,
  },
];

export function FoundationBootstrapView() {
  return (
    <main className="min-h-screen bg-canvas px-6 py-10 text-text-primary">
      <div className="mx-auto flex max-w-6xl flex-col gap-8">
        <PageHeader
          eyebrow={
            <>
              <Layers className="h-4 w-4 text-violet" aria-hidden="true" />
              <span>MarketMind AI · Enterprise Foundation</span>
            </>
          }
          title="Design System & Domain Foundation"
          description={CODEUP_BUSINESS_PROFILE.demo_disclaimer}
          badge={
            <Badge variant="warning" size="md">
              DEMO ASSUMPTIONS
            </Badge>
          }
          meta={
            <>
              <span>
                Demo Business:{' '}
                <strong className="text-text-primary">
                  {CODEUP_BUSINESS_PROFILE.business_name}
                </strong>
              </span>
              <span>Location: {CODEUP_BUSINESS_PROFILE.location}</span>
              <span>
                Budget:{' '}
                <strong className="font-mono text-text-primary">
                  {formatInrCurrency(CODEUP_BUSINESS_PROFILE.total_budget)}
                </strong>{' '}
                / {CODEUP_BUSINESS_PROFILE.campaign_duration_days} days
              </span>
            </>
          }
          actions={<Badge variant="emerald">Step 2 Verified</Badge>}
        />

        <Tabs defaultValue="primitives" variant="underline">
          <TabsList aria-label="Step 2 foundation verification tabs">
            <TabsTrigger value="primitives">UI Primitives</TabsTrigger>
            <TabsTrigger value="agents">Six-Agent Architecture</TabsTrigger>
            <TabsTrigger value="kpis">KPI Definitions &amp; Rules</TabsTrigger>
          </TabsList>

          <TabsContent value="primitives">
            <div className="grid gap-6 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Interactive Controls</CardTitle>
                  <CardDescription>
                    Buttons, badges, and status indicators built on MarketMind tokens.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  <div className="flex flex-wrap gap-2">
                    <Button variant="primary" size="sm">
                      {CODEUP_PRODUCT_INFO.brand_guide.primary_cta}
                    </Button>
                    <Button variant="secondary" size="sm">
                      Secondary
                    </Button>
                    <Button variant="outline" size="sm">
                      Outline
                    </Button>
                    <Button variant="ghost" size="sm">
                      Ghost
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <Badge variant="violet">SIMULATED DATA</Badge>
                    <Badge variant="emerald">REAL DATA</Badge>
                    <StatusIndicator status="active" />
                    <StatusIndicator status="idle" />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Form Inputs &amp; Loading States</CardTitle>
                  <CardDescription>
                    Enterprise form primitives with tabular monospace support.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  <Input label="Reporting Period" monospace readOnly value="Day 1–30 (Proposed)" />
                  <Select
                    label="Course Interest"
                    defaultValue="Python"
                    options={CODEUP_PRODUCT_INFO.courses.map((course) => ({
                      value: course,
                      label: course,
                    }))}
                  />
                  <Skeleton variant="text" className="w-2/3" />
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="agents">
            <Card variant="navy">
              <CardHeader>
                <CardTitle>Six Specialized AI Agents</CardTitle>
                <CardDescription>
                  Locked six-agent architecture aligned with Day 1 handoff roles (G1–G4, M1–M4, C1).
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {MARKETMIND_AGENTS.map((agent) => (
                  <div key={agent.id} className="rounded-lg border border-deep-blue bg-surface p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-text-secondary">
                        0{agent.order} · {agent.handoffOwner}
                      </span>
                      <StatusIndicator status="idle" />
                    </div>
                    <h4 className="mt-2 text-sm font-semibold text-text-primary">{agent.name}</h4>
                    <p className="mt-1 text-xs text-text-secondary">{agent.description}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="kpis">
            <DataTable
              caption="CodeUp Academy KPI definitions and demo targets"
              columns={kpiColumns}
              data={CODEUP_KPI_DEFINITIONS}
              getRowKey={(row) => row.id}
            />
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}
