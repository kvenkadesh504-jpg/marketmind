import { useWorkflow } from '@/app/useWorkflow';
import { PageHeader } from '@/components/layout';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  type DataTableColumn,
} from '@/components/ui';
import type {
  ApiBrandGuardCheckItem,
  ApiChannelSplitItem,
  ApiCompetitorProfile,
  ApiContentVariant,
  ApiPersonaProfile,
  ApiSimulatedChannelRow,
} from '@/types';

const competitorColumns: readonly DataTableColumn<ApiCompetitorProfile>[] = [
  {
    key: 'name',
    header: 'Competitor',
    render: (r) => <span className="font-medium text-text-primary">{r.competitor_name}</span>,
  },
  { key: 'audience', header: 'Target Audience', render: (r) => r.target_audience },
  { key: 'themes', header: 'Content Themes', render: (r) => r.content_themes },
  { key: 'offer', header: 'Public Offer', render: (r) => r.public_price_or_offer },
  { key: 'checked', header: 'Checked', render: (r) => r.date_checked },
];

const personaColumns: readonly DataTableColumn<ApiPersonaProfile>[] = [
  {
    key: 'persona',
    header: 'Persona',
    render: (r) => <span className="font-medium text-text-primary">{r.persona}</span>,
  },
  { key: 'age', header: 'Age', numeric: true, render: (r) => r.age_range },
  { key: 'need', header: 'Profile & Need', render: (r) => r.profile_and_need },
  { key: 'barrier', header: 'Barrier / Motivation', render: (r) => r.barrier_or_motivation },
  {
    key: 'status',
    header: 'Validation',
    render: (r) => (
      <Badge variant={r.validation_status === 'VALIDATED' ? 'emerald' : 'warning'}>
        {r.validation_status}
      </Badge>
    ),
  },
];

const splitColumns: readonly DataTableColumn<ApiChannelSplitItem>[] = [
  {
    key: 'channel',
    header: 'Channel',
    render: (r) => <span className="font-medium text-text-primary">{r.channel}</span>,
  },
  {
    key: 'budget',
    header: 'Budget (₹)',
    align: 'right',
    numeric: true,
    render: (r) => `₹${r.budget_inr.toLocaleString('en-IN')}`,
  },
  {
    key: 'share',
    header: 'Share',
    align: 'right',
    numeric: true,
    render: (r) => `${r.share_pct.toFixed(0)}%`,
  },
  { key: 'role', header: 'Role', render: (r) => r.role },
];

const variantColumns: readonly DataTableColumn<ApiContentVariant>[] = [
  {
    key: 'variant',
    header: 'Variant',
    numeric: true,
    render: (r) => <span className="font-medium text-text-primary">{r.ad_variant}</span>,
  },
  { key: 'angle', header: 'Angle', render: (r) => r.angle },
  { key: 'headline', header: 'Headline', render: (r) => r.headline },
  { key: 'body', header: 'Body Copy', render: (r) => r.body_copy },
  { key: 'cta', header: 'CTA', render: (r) => <Badge variant="info">{r.cta}</Badge> },
  {
    key: 'var',
    header: 'A/B Var',
    render: (r) => <span className="font-mono text-xs">{r.changed_variable}</span>,
  },
];

const guardColumns: readonly DataTableColumn<ApiBrandGuardCheckItem>[] = [
  { key: 'variant', header: 'Ad Variant', numeric: true, render: (r) => r.ad_variant },
  {
    key: 'decision',
    header: 'Decision',
    render: (r) => (
      <Badge
        variant={r.decision === 'PASS' ? 'emerald' : r.decision === 'REJECT' ? 'danger' : 'warning'}
      >
        {r.decision}
      </Badge>
    ),
  },
  { key: 'reasons', header: 'Audit Reasons', render: (r) => r.reasons.join(' ') },
];

const simColumns: readonly DataTableColumn<ApiSimulatedChannelRow>[] = [
  {
    key: 'channel',
    header: 'Channel',
    render: (r) => <span className="font-medium text-text-primary">{r.channel}</span>,
  },
  { key: 'variant', header: 'Variant', numeric: true, render: (r) => r.ad_variant },
  {
    key: 'impr',
    header: 'Impressions',
    align: 'right',
    numeric: true,
    render: (r) => r.impressions,
  },
  { key: 'clicks', header: 'Clicks', align: 'right', numeric: true, render: (r) => r.clicks },
  {
    key: 'regs',
    header: 'Registrations',
    align: 'right',
    numeric: true,
    render: (r) => r.registrations,
  },
  {
    key: 'spend',
    header: 'Spend (₹)',
    align: 'right',
    numeric: true,
    render: (r) => `₹${r.spend.toLocaleString('en-IN')}`,
  },
  {
    key: 'status',
    header: 'Status',
    render: (r) => <Badge variant="info">{r.data_status}</Badge>,
  },
];

export function AgentsWorkbenchPage() {
  const { activeRun } = useWorkflow();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-cobalt">
            Six Specialized Agents
          </span>
        }
        title="Six-Agent Workbench"
        description="Inspect structured outputs, Brand Guard validation results, RAG citations, and sign-up governance rules produced by each LangGraph node."
        badge={
          activeRun ? (
            <Badge variant="violet" size="md">
              {activeRun.run_id}
            </Badge>
          ) : undefined
        }
      />

      {!activeRun ? (
        <Card>
          <CardHeader>
            <CardTitle>No active workflow run</CardTitle>
            <CardDescription>
              Launch a workflow from the Command Center or load a saved run from Report &amp;
              History.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <Tabs defaultValue="research" variant="underline">
          <TabsList aria-label="Six agent output tabs">
            <TabsTrigger value="research">1. Research</TabsTrigger>
            <TabsTrigger value="customer">2. Customer Intel</TabsTrigger>
            <TabsTrigger value="strategy">3. Strategy</TabsTrigger>
            <TabsTrigger value="content">4. Content &amp; Guard</TabsTrigger>
            <TabsTrigger value="execution">5. Execution</TabsTrigger>
            <TabsTrigger value="analytics">6. Analytics</TabsTrigger>
          </TabsList>

          <TabsContent value="research">
            <div className="flex flex-col gap-4">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle>Market Research Agent</CardTitle>
                    <Badge variant="violet">
                      {activeRun.research_output.data_label ?? 'Sample Business Profile'}
                    </Badge>
                  </div>
                  <CardDescription>{activeRun.research_output.summary}</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-lg border border-deep-blue bg-navy p-4">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                        Key Validation Questions (G2)
                      </h4>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-text-primary">
                        {(activeRun.research_output.key_questions_to_validate ?? []).map((q) => (
                          <li key={q}>{q}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-lg border border-deep-blue bg-navy p-4">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                        Candidate Local Search Terms
                      </h4>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {(activeRun.research_output.candidate_search_terms ?? []).map((term) => (
                          <Badge key={term} variant="neutral">
                            {term}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </div>
                  <DataTable
                    caption="Competitor baseline table"
                    columns={competitorColumns}
                    data={activeRun.research_output.competitors ?? []}
                    getRowKey={(r) => r.competitor_name}
                  />
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="customer">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle>Customer Intelligence Agent</CardTitle>
                  <Badge variant="violet">
                    {activeRun.customer_output.data_label ?? 'Sample Business Profile'}
                  </Badge>
                </div>
                <CardDescription>{activeRun.customer_output.priority_segment}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <DataTable
                  caption="Customer persona hypotheses"
                  columns={personaColumns}
                  data={activeRun.customer_output.personas ?? []}
                  getRowKey={(r) => r.persona}
                />
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-lg border border-deep-blue bg-navy p-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                      Barriers &amp; Objections
                    </h4>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-text-primary">
                      {(activeRun.customer_output.objections ?? []).map((o) => (
                        <li key={o}>{o}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-lg border border-deep-blue bg-navy p-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                      Messaging Guidelines
                    </h4>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-text-primary">
                      {(activeRun.customer_output.messaging_guidelines ?? []).map((m) => (
                        <li key={m}>{m}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="strategy">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle>Marketing Strategy Agent</CardTitle>
                  <Badge variant="violet">
                    {activeRun.strategy_output.data_label ?? 'Sample Business Profile'}
                  </Badge>
                </div>
                <CardDescription>{activeRun.strategy_output.positioning_statement}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {activeRun.strategy_output.feasibility_warning && (
                  <div className="rounded-lg border border-amber/40 bg-[var(--mm-amber-soft)] px-4 py-3 text-sm text-[var(--mm-amber-text)]">
                    {activeRun.strategy_output.feasibility_warning}
                  </div>
                )}
                <DataTable
                  caption="Channel budget split"
                  columns={splitColumns}
                  data={activeRun.strategy_output.channel_split ?? []}
                  getRowKey={(r) => r.channel}
                />
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {(activeRun.strategy_output.calendar_phases ?? []).map((phase) => (
                    <div
                      key={phase.days}
                      className="rounded-lg border border-deep-blue bg-navy p-3.5"
                    >
                      <span className="font-mono text-xs text-violet">{phase.days}</span>
                      <p className="mt-1 text-sm font-semibold text-text-primary">{phase.focus}</p>
                      <p className="mt-1 text-xs text-text-secondary">{phase.content}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="content">
            <div className="flex flex-col gap-4">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle>Creative Content Agent</CardTitle>
                    <Badge variant="violet">
                      {activeRun.content_output.data_label ?? 'Sample Business Profile'}
                    </Badge>
                  </div>
                  <CardDescription>
                    Brand tone applied: {activeRun.content_output.brand_tone_applied} ·{' '}
                    {activeRun.content_output.ab_test_rule_note}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <DataTable
                    caption="Creative ad variants"
                    columns={variantColumns}
                    data={activeRun.content_output.variants ?? []}
                    getRowKey={(r, idx) => `${r.ab_pair_id}-${r.ad_variant}-${idx}`}
                  />
                </CardContent>
              </Card>

              <Card variant="navy">
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle>Brand Guard Validation Component</CardTitle>
                    <Badge
                      variant={
                        activeRun.brand_guard_output.overall_status === 'PASS'
                          ? 'emerald'
                          : activeRun.brand_guard_output.overall_status === 'REJECT'
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      {activeRun.brand_guard_output.overall_status ?? 'REVIEW'}
                    </Badge>
                  </div>
                  <CardDescription>
                    Governance gate (not a separate AI agent). PASS:{' '}
                    {activeRun.brand_guard_output.passed_count ?? 0} · REVIEW:{' '}
                    {activeRun.brand_guard_output.review_count ?? 0} · REJECT:{' '}
                    {activeRun.brand_guard_output.rejected_count ?? 0}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <DataTable
                    caption="Brand Guard check items"
                    columns={guardColumns}
                    data={activeRun.brand_guard_output.checks ?? []}
                    getRowKey={(r, idx) => `${r.ad_variant}-${idx}`}
                  />
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="execution">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle>Campaign Execution Agent</CardTitle>
                  <Badge variant="info">
                    {activeRun.execution_output.data_label ?? 'Forecast / Estimated Results'}
                  </Badge>
                </div>
                <CardDescription>
                  {activeRun.execution_output.notes ??
                    'Execution simulation paused at Human Approval checkpoint.'}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <DataTable
                  caption="Simulated channel rows"
                  columns={simColumns}
                  data={activeRun.execution_output.simulated_rows ?? []}
                  getRowKey={(r) => `${r.channel}-${r.ad_variant}`}
                  emptyTitle="Execution simulation not run yet"
                  emptyDescription="Approve this run at the Human Approval checkpoint to run Campaign Execution simulation."
                />
                {activeRun.execution_output.signup_form_rules && (
                  <div className="rounded-lg border border-deep-blue bg-navy p-4 text-xs text-text-secondary">
                    <p className="font-semibold text-text-primary">
                      Sign-Up Form Governance Rules (M3)
                    </p>
                    <pre className="mt-2 overflow-x-auto font-mono text-text-secondary">
                      {JSON.stringify(activeRun.execution_output.signup_form_rules, null, 2)}
                    </pre>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="analytics">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle>Analytics &amp; Optimization Agent</CardTitle>
                  <Badge variant="info">
                    {activeRun.analytics_output.data_label ?? 'Forecast / Estimated Results'}
                  </Badge>
                </div>
                <CardDescription>
                  {activeRun.analytics_output.ab_test_assessment ??
                    'Awaiting approved execution output.'}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {activeRun.feedback_to_strategy && (
                  <div className="rounded-lg border border-violet/40 bg-violet/10 px-4 py-3 text-sm text-text-primary">
                    <strong>Feedback to Strategy:</strong> {activeRun.feedback_to_strategy}
                  </div>
                )}
                <ul className="list-disc space-y-1 pl-5 text-sm text-text-secondary">
                  {(activeRun.analytics_output.optimization_recommendations ?? []).map((rec) => (
                    <li key={rec}>{rec}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
