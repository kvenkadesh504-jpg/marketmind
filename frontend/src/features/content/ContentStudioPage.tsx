import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useWorkflow } from '@/app/useWorkflow';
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
  Modal,
  type DataTableColumn,
} from '@/components/ui';
import type { ApiBrandGuardCheckItem, ApiContentVariant } from '@/types';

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
  const variants = useMemo(() => activeRun?.content_output.variants ?? [], [activeRun]);
  const [searchQuery, setSearchQuery] = useState('');
  const [guardFilter, setGuardFilter] = useState<string>('ALL');
  const [inspectVariant, setInspectVariant] = useState<ApiContentVariant | null>(null);

  const checkByVariant = useMemo(() => {
    const map = new Map<string, ApiBrandGuardCheckItem>();
    for (const chk of guard?.checks ?? []) {
      map.set(chk.ad_variant, chk);
    }
    return map;
  }, [guard]);

  const filteredVariants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return variants.filter((v) => {
      const decision = checkByVariant.get(v.ad_variant)?.decision ?? 'REVIEW';
      const matchesDecision = guardFilter === 'ALL' || decision === guardFilter;
      const matchesQuery =
        !q ||
        v.ad_variant.toLowerCase().includes(q) ||
        v.headline.toLowerCase().includes(q) ||
        v.body_copy.toLowerCase().includes(q) ||
        v.cta.toLowerCase().includes(q);
      return matchesDecision && matchesQuery;
    });
  }, [variants, checkByVariant, searchQuery, guardFilter]);

  const variantColumns: readonly DataTableColumn<ApiContentVariant>[] = [
    {
      key: 'variant',
      header: 'Variant',
      numeric: true,
      render: (r) => (
        <span className="font-mono font-semibold text-text-primary">{r.ad_variant}</span>
      ),
    },
    { key: 'pair', header: 'Pair', numeric: true, render: (r) => r.ab_pair_id },
    { key: 'headline', header: 'Headline', render: (r) => r.headline },
    { key: 'cta', header: 'CTA', render: (r) => <Badge variant="teal">{r.cta}</Badge> },
    {
      key: 'guard',
      header: 'Guard',
      render: (r) => {
        const d = checkByVariant.get(r.ad_variant)?.decision ?? 'REVIEW';
        return (
          <Badge variant={d === 'PASS' ? 'teal' : d === 'REJECT' ? 'danger' : 'warning'}>{d}</Badge>
        );
      },
    },
    {
      key: 'inspect',
      header: 'Preview',
      align: 'right',
      render: (r) => (
        <Button size="sm" variant="outline" onClick={() => setInspectVariant(r)}>
          Inspect
        </Button>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-cobalt">
            Creative &amp; Brand Guard
          </span>
        }
        title="Content Studio"
        description="Search and inspect single-variable A/B creative variants, approved CTAs, and deterministic Brand Guard compliance audits."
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
            <Card padding="sm" className="border-t-2 border-t-teal">
              <span className="text-xs text-text-secondary">Passed Variants</span>
              <p className="mt-2 font-mono text-2xl font-semibold text-teal">
                {guard?.passed_count ?? 0}
              </p>
            </Card>
            <Card padding="sm" className="border-t-2 border-t-amber">
              <span className="text-xs text-text-secondary">Review Required</span>
              <p className="mt-2 font-mono text-2xl font-semibold text-amber">
                {guard?.review_count ?? 0}
              </p>
            </Card>
            <Card padding="sm" className="border-t-2 border-t-rose">
              <span className="text-xs text-text-secondary">Rejected (Hard Block)</span>
              <p className="mt-2 font-mono text-2xl font-semibold text-rose">
                {guard?.rejected_count ?? 0}
              </p>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>Creative Variants ({filteredVariants.length})</CardTitle>
                  <CardDescription>
                    Brand tone: {activeRun.content_output.brand_tone_applied ?? 'N/A'}
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
                    <input
                      type="search"
                      aria-label="Search creative variants"
                      placeholder="Search copy or CTA..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="h-9 w-52 rounded-lg border border-deep-blue bg-navy pr-3 pl-8 text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-teal"
                    />
                  </div>
                  <select
                    aria-label="Filter variants by Brand Guard status"
                    value={guardFilter}
                    onChange={(e) => setGuardFilter(e.target.value)}
                    className="h-9 rounded-lg border border-deep-blue bg-navy px-3 text-xs text-text-primary focus:outline-none focus:ring-2 focus:ring-teal"
                  >
                    <option value="ALL">All Decisions</option>
                    <option value="PASS">PASS</option>
                    <option value="REVIEW">REVIEW</option>
                    <option value="REJECT">REJECT</option>
                  </select>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <DataTable
                caption="Creative ad variants"
                columns={variantColumns}
                data={filteredVariants}
                getRowKey={(r) => r.ad_variant}
                emptyTitle="No matching creative variants"
                emptyDescription="Adjust your search query or Brand Guard filter."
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

      <Modal
        open={inspectVariant !== null}
        title={
          inspectVariant
            ? `Variant ${inspectVariant.ad_variant} — ${inspectVariant.ab_pair_id}`
            : ''
        }
        description={
          inspectVariant
            ? `${inspectVariant.channel} · Persona: ${inspectVariant.target_persona}`
            : undefined
        }
        onClose={() => setInspectVariant(null)}
        footer={
          <Button variant="secondary" size="sm" onClick={() => setInspectVariant(null)}>
            Close
          </Button>
        }
      >
        {inspectVariant && (
          <div className="flex flex-col gap-3">
            <div className="rounded-lg border border-deep-blue bg-navy p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                Headline
              </p>
              <p className="mt-1 text-base font-semibold text-text-primary">
                {inspectVariant.headline}
              </p>
              <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-text-muted">
                Body Copy
              </p>
              <p className="mt-1 text-sm text-text-secondary">{inspectVariant.body_copy}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge variant="teal">CTA: {inspectVariant.cta}</Badge>
                <Badge variant="violet">A/B Variable: {inspectVariant.changed_variable}</Badge>
              </div>
            </div>
            {checkByVariant.get(inspectVariant.ad_variant) && (
              <div className="rounded-lg border border-deep-blue bg-surface-elevated p-3 text-xs">
                <p className="font-semibold text-text-primary">
                  Brand Guard: {checkByVariant.get(inspectVariant.ad_variant)?.decision}
                </p>
                <p className="mt-1 text-text-secondary">
                  {checkByVariant.get(inspectVariant.ad_variant)?.reasons.join(' ')}
                </p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
