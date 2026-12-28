import { ChevronDown, Search } from 'lucide-react';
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

interface IndexedVariantRow extends ApiContentVariant {
  rowIndex: number;
  guardDecision: ApiBrandGuardCheckItem['decision'];
  guardReasons: string[];
}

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
  const checks = useMemo(() => guard?.checks ?? [], [guard]);
  const [searchQuery, setSearchQuery] = useState('');
  const [guardFilter, setGuardFilter] = useState<string>('ALL');
  const [inspectVariant, setInspectVariant] = useState<IndexedVariantRow | null>(null);

  // Align Brand Guard checks positionally (same order emitted by backend) so duplicate LLM labels
  // like "A"/"B" across separate A/B pairs never collide or display stale decisions.
  const indexedVariants = useMemo<IndexedVariantRow[]>(() => {
    return variants.map((v, idx) => {
      const check = checks[idx] ?? checks.find((c) => c.ad_variant === v.ad_variant);
      return {
        ...v,
        rowIndex: idx,
        guardDecision: check?.decision ?? 'REVIEW',
        guardReasons: check?.reasons ?? ['Pending Brand Guard validation.'],
      };
    });
  }, [variants, checks]);

  const filteredVariants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return indexedVariants.filter((v) => {
      const matchesDecision = guardFilter === 'ALL' || v.guardDecision === guardFilter;
      const matchesQuery =
        !q ||
        v.ad_variant.toLowerCase().includes(q) ||
        v.ab_pair_id.toLowerCase().includes(q) ||
        v.headline.toLowerCase().includes(q) ||
        v.body_copy.toLowerCase().includes(q) ||
        v.cta.toLowerCase().includes(q);
      return matchesDecision && matchesQuery;
    });
  }, [indexedVariants, searchQuery, guardFilter]);

  const variantColumns: readonly DataTableColumn<IndexedVariantRow>[] = [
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
      render: (r) => (
        <Badge
          variant={
            r.guardDecision === 'PASS'
              ? 'teal'
              : r.guardDecision === 'REJECT'
                ? 'danger'
                : 'warning'
          }
        >
          {r.guardDecision}
        </Badge>
      ),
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
        title="Content Studio"
        description="Search and inspect single-variable A/B creative variants, approved CTAs, and deterministic Brand Guard compliance audits."
        badge={
          guard?.overall_status ? (
            <Badge
              variant={
                guard.overall_status === 'PASS'
                  ? 'lime'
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
          <div className="overflow-hidden rounded-[6px] border border-deep-blue bg-surface">
            <div className="grid divide-y divide-deep-blue sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <div className="p-4">
                <span className="text-xs font-medium text-text-secondary">Passed Variants</span>
                <p className="mt-1.5 font-mono text-2xl font-semibold text-text-primary">
                  {guard?.passed_count ?? 0}
                </p>
              </div>
              <div className="p-4">
                <span className="text-xs font-medium text-text-secondary">Review Required</span>
                <p className="mt-1.5 font-mono text-2xl font-semibold text-[var(--mm-amber-text)]">
                  {guard?.review_count ?? 0}
                </p>
              </div>
              <div className="p-4">
                <span className="text-xs font-medium text-text-secondary">
                  Rejected (Hard Block)
                </span>
                <p className="mt-1.5 font-mono text-2xl font-semibold text-[var(--mm-rose-text)]">
                  {guard?.rejected_count ?? 0}
                </p>
              </div>
            </div>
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
                      id="content-search"
                      name="content-search"
                      type="search"
                      aria-label="Search creative variants"
                      placeholder="Search copy or CTA..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="h-9 w-full sm:w-52 rounded-[4px] border border-deep-blue bg-surface pr-3 pl-8 text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-cobalt focus:ring-2 focus:ring-cobalt/20"
                    />
                  </div>
                  <div className="relative inline-flex items-center">
                    <select
                      id="content-guard-filter"
                      name="content-guard-filter"
                      aria-label="Filter variants by Brand Guard status"
                      value={guardFilter}
                      onChange={(e) => setGuardFilter(e.target.value)}
                      className="h-9 appearance-none rounded-[4px] border border-deep-blue bg-surface pl-3 pr-9 text-xs text-text-primary focus:outline-none focus:border-cobalt focus:ring-2 focus:ring-cobalt/20 cursor-pointer"
                    >
                      <option value="ALL">All Decisions</option>
                      <option value="PASS">PASS</option>
                      <option value="REVIEW">REVIEW</option>
                      <option value="REJECT">REJECT</option>
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-text-secondary"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <DataTable
                caption="Creative ad variants"
                columns={variantColumns}
                data={filteredVariants}
                getRowKey={(r, idx) => `${r.ab_pair_id}-${r.ad_variant}-${r.rowIndex ?? idx}`}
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
                data={checks}
                getRowKey={(r, idx) => `${r.ad_variant}-${idx}`}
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
            <div className="rounded-lg border border-deep-blue bg-surface-elevated p-3 text-xs">
              <p className="font-semibold text-text-primary">
                Brand Guard: {inspectVariant.guardDecision}
              </p>
              <p className="mt-1 text-text-secondary">{inspectVariant.guardReasons.join(' ')}</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
