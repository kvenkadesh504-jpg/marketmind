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
  type DataTableColumn,
} from '@/components/ui';
import type { ApiBrandGuardCheckItem, ApiContentVariant } from '@/types';

const variantColumns: readonly DataTableColumn<ApiContentVariant>[] = [
  {
    key: 'variant',
    header: 'Variant',
    numeric: true,
    render: (r) => <span className="font-semibold text-text-primary">{r.ad_variant}</span>,
  },
  { key: 'pair', header: 'A/B Pair', numeric: true, render: (r) => r.ab_pair_id },
  { key: 'persona', header: 'Persona', render: (r) => r.target_persona },
  { key: 'headline', header: 'Headline', render: (r) => r.headline },
  { key: 'body', header: 'Body Copy', render: (r) => r.body_copy },
  { key: 'cta', header: 'CTA', render: (r) => <Badge variant="teal">{r.cta}</Badge> },
  {
    key: 'var',
    header: 'Variable',
    render: (r) => (
      <span className="font-mono text-xs text-text-secondary">{r.changed_variable}</span>
    ),
  },
];

const guardColumns: readonly DataTableColumn<ApiBrandGuardCheckItem>[] = [
  { key: 'variant', header: 'Variant', numeric: true, render: (r) => r.ad_variant },
  {
    key: 'decision',
    header: 'Brand Guard',
    render: (r) => (
      <Badge
        variant={r.decision === 'PASS' ? 'teal' : r.decision === 'REJECT' ? 'danger' : 'warning'}
      >
        {r.decision}
      </Badge>
    ),
  },
  { key: 'reasons', header: 'Audit Reasons', render: (r) => r.reasons.join(' ') },
];

export function ContentStudioPage() {
  const { activeRun } = useWorkflow();
  const guard = activeRun?.brand_guard_output;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Content Studio"
        description="Inspect single-variable A/B creative variants, approved CTAs, authoritative RAG provenance, and deterministic Brand Guard compliance checks."
        badge={
          guard?.overall_status ? (
            <Badge
              variant={
                guard.overall_status === 'PASS'
                  ? 'teal'
                  : guard.overall_status === 'REJECT'
                    ? 'danger'
                    : 'warning'
              }
              size="md"
            >
              Brand Guard: {guard.overall_status}
            </Badge>
          ) : undefined
        }
      />

      {!activeRun ? (
        <Card>
          <CardHeader>
            <CardTitle>No creative content yet</CardTitle>
            <CardDescription>
              Run a workflow to generate brand-aligned ad copy and A/B test variants.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card padding="sm">
              <span className="text-xs text-text-secondary">Passed Variants</span>
              <p className="mt-2 font-mono text-2xl font-semibold text-teal">
                {guard?.passed_count ?? 0}
              </p>
            </Card>
            <Card padding="sm">
              <span className="text-xs text-text-secondary">Review Required</span>
              <p className="mt-2 font-mono text-2xl font-semibold text-amber">
                {guard?.review_count ?? 0}
              </p>
            </Card>
            <Card padding="sm">
              <span className="text-xs text-text-secondary">Rejected (Hard Block)</span>
              <p className="mt-2 font-mono text-2xl font-semibold text-rose">
                {guard?.rejected_count ?? 0}
              </p>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Creative Variants &amp; Single-Variable A/B Pairs</CardTitle>
              <CardDescription>
                Brand tone: {activeRun.content_output.brand_tone_applied ?? 'N/A'} ·{' '}
                {activeRun.content_output.ab_test_rule_note ?? ''}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DataTable
                caption="Creative ad variants"
                columns={variantColumns}
                data={activeRun.content_output.variants ?? []}
                getRowKey={(r) => r.ad_variant}
              />
            </CardContent>
          </Card>

          <Card variant="navy">
            <CardHeader>
              <CardTitle>Deterministic Brand Guard Audit</CardTitle>
              <CardDescription>
                Rule-based governance component (NOT an AI agent). Prohibited claims cannot be
                overridden by RAG similarity or Human Approval.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DataTable
                caption="Brand Guard validation results"
                columns={guardColumns}
                data={guard?.checks ?? []}
                getRowKey={(r) => r.ad_variant}
              />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
