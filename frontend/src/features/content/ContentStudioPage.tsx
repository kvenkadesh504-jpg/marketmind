import { ArrowRight, ChevronDown, Copy, LayoutGrid, List, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '@/app/useToast';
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
import { formatBrandGuardStatus } from '@/lib';
import type { ApiBrandGuardCheckItem, ApiContentVariant } from '@/types';

interface IndexedVariantRow extends ApiContentVariant {
  rowIndex: number;
  guardDecision: ApiBrandGuardCheckItem['decision'];
  guardReasons: string[];
}

function decisionVariant(decision: string): 'emerald' | 'warning' | 'danger' {
  if (decision === 'PASS') return 'emerald';
  if (decision === 'REJECT') return 'danger';
  return 'warning';
}

const guardColumns: readonly DataTableColumn<ApiBrandGuardCheckItem>[] = [
  { key: 'variant', header: 'Variant', numeric: true, render: (r) => r.ad_variant },
  {
    key: 'decision',
    header: 'Brand Guard',
    render: (r) => (
      <Badge variant={decisionVariant(r.decision)}>{formatBrandGuardStatus(r.decision)}</Badge>
    ),
  },
  { key: 'reasons', header: 'Audit Rationale', render: (r) => r.reasons.join(' ') },
];

export function ContentStudioPage() {
  const { notify } = useToast();
  const { activeRun } = useWorkflow();
  const guard = activeRun?.brand_guard_output;
  const variants = useMemo(() => activeRun?.content_output.variants ?? [], [activeRun]);
  const checks = useMemo(() => guard?.checks ?? [], [guard]);
  const [searchQuery, setSearchQuery] = useState('');
  const [guardFilter, setGuardFilter] = useState<string>('ALL');
  const [channelFilter, setChannelFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [inspectVariant, setInspectVariant] = useState<IndexedVariantRow | null>(null);

  const channels = useMemo(() => Array.from(new Set(variants.map((v) => v.channel))), [variants]);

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
      const matchesChannel = channelFilter === 'ALL' || v.channel === channelFilter;
      const matchesQuery =
        !q ||
        v.ad_variant.toLowerCase().includes(q) ||
        v.ab_pair_id.toLowerCase().includes(q) ||
        v.headline.toLowerCase().includes(q) ||
        v.body_copy.toLowerCase().includes(q) ||
        v.cta.toLowerCase().includes(q);
      return matchesDecision && matchesChannel && matchesQuery;
    });
  }, [indexedVariants, searchQuery, guardFilter, channelFilter]);

  const handleCopy = async (variant: IndexedVariantRow) => {
    const text = `${variant.headline}\n\n${variant.body_copy}\n\nCTA: ${variant.cta}`;
    try {
      await navigator.clipboard.writeText(text);
      notify({
        title: `Copied ${variant.ad_variant}`,
        description: 'Headline, body copy, and CTA copied to clipboard.',
        variant: 'success',
      });
    } catch {
      notify({
        title: 'Clipboard unavailable',
        description: 'Select and copy the text manually from the preview modal.',
        variant: 'warning',
      });
    }
  };

  const variantColumns: readonly DataTableColumn<IndexedVariantRow>[] = [
    {
      key: 'variant',
      header: 'Variant',
      numeric: true,
      render: (r) => (
        <span className="font-mono font-semibold text-text-primary">{r.ad_variant}</span>
      ),
    },
    { key: 'channel', header: 'Channel', render: (r) => r.channel },
    { key: 'headline', header: 'Headline', render: (r) => r.headline },
    { key: 'cta', header: 'CTA', render: (r) => <Badge variant="info">{r.cta}</Badge> },
    {
      key: 'guard',
      header: 'Compliance',
      render: (r) => (
        <Badge variant={decisionVariant(r.guardDecision)}>
          {formatBrandGuardStatus(r.guardDecision)}
        </Badge>
      ),
    },
    {
      key: 'inspect',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center gap-1.5">
          <Button size="sm" variant="ghost" onClick={() => void handleCopy(r)} title="Copy ad copy">
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <Button size="sm" variant="outline" onClick={() => setInspectVariant(r)}>
            Preview
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Content Studio"
        description="Review ad copy variants, single-variable A/B tests, approved CTAs, and brand compliance audits before approval."
        badge={
          guard?.overall_status ? (
            <Badge variant={decisionVariant(guard.overall_status)} size="md">
              Brand Guard: {formatBrandGuardStatus(guard.overall_status)}
            </Badge>
          ) : undefined
        }
        actions={
          activeRun && (
            <Link to="/workflow">
              <Button
                variant="secondary"
                size="sm"
                rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
              >
                Review &amp; Approve
              </Button>
            </Link>
          )
        }
      />

      {!activeRun ? (
        <Card>
          <CardHeader>
            <CardTitle>No creative content yet</CardTitle>
            <CardDescription>
              Create a campaign brief in Workspace to generate brand-aligned copy and A/B test
              variants.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            <Link to="/workspace">
              <Button
                variant="primary"
                size="sm"
                rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
              >
                Create Campaign Brief
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="overflow-hidden rounded-[6px] border border-deep-blue bg-surface">
            <div className="grid divide-y divide-deep-blue sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <div className="p-4">
                <span className="text-xs font-medium text-text-secondary">Passed Review</span>
                <p className="mt-1.5 font-mono text-2xl font-semibold text-emerald">
                  {guard?.passed_count ?? 0}
                </p>
              </div>
              <div className="p-4">
                <span className="text-xs font-medium text-text-secondary">Needs Review</span>
                <p className="mt-1.5 font-mono text-2xl font-semibold text-[var(--mm-amber-text)]">
                  {guard?.review_count ?? 0}
                </p>
              </div>
              <div className="p-4">
                <span className="text-xs font-medium text-text-secondary">Blocked (Rejected)</span>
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
                    Tone applied: {activeRun.content_output.brand_tone_applied ?? 'Standard'}
                    {activeRun.content_output.ab_test_rule_note
                      ? ` · ${activeRun.content_output.ab_test_rule_note}`
                      : ''}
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
                      className="h-9 w-full sm:w-48 rounded-[4px] border border-deep-blue bg-surface pr-3 pl-8 text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-cobalt focus:ring-2 focus:ring-cobalt/20"
                    />
                  </div>
                  {channels.length > 1 && (
                    <div className="relative inline-flex items-center">
                      <select
                        id="content-channel-filter"
                        aria-label="Filter variants by channel"
                        value={channelFilter}
                        onChange={(e) => setChannelFilter(e.target.value)}
                        className="h-9 appearance-none rounded-[4px] border border-deep-blue bg-surface pl-3 pr-9 text-xs text-text-primary focus:outline-none focus:border-cobalt focus:ring-2 focus:ring-cobalt/20 cursor-pointer"
                      >
                        <option value="ALL">All Channels</option>
                        {channels.map((ch) => (
                          <option key={ch} value={ch}>
                            {ch}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-text-secondary"
                        aria-hidden="true"
                      />
                    </div>
                  )}
                  <div className="relative inline-flex items-center">
                    <select
                      id="content-guard-filter"
                      name="content-guard-filter"
                      aria-label="Filter variants by compliance status"
                      value={guardFilter}
                      onChange={(e) => setGuardFilter(e.target.value)}
                      className="h-9 appearance-none rounded-[4px] border border-deep-blue bg-surface pl-3 pr-9 text-xs text-text-primary focus:outline-none focus:border-cobalt focus:ring-2 focus:ring-cobalt/20 cursor-pointer"
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="PASS">Passed</option>
                      <option value="REVIEW">Needs Review</option>
                      <option value="REJECT">Blocked</option>
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-text-secondary"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="inline-flex rounded-[4px] border border-deep-blue bg-canvas p-0.5">
                    <button
                      type="button"
                      onClick={() => setViewMode('cards')}
                      aria-label="Card gallery view"
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-[3px] cursor-pointer ${
                        viewMode === 'cards'
                          ? 'bg-surface text-text-primary shadow-sm'
                          : 'text-text-muted hover:text-text-primary'
                      }`}
                    >
                      <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('table')}
                      aria-label="Table view"
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-[3px] cursor-pointer ${
                        viewMode === 'table'
                          ? 'bg-surface text-text-primary shadow-sm'
                          : 'text-text-muted hover:text-text-primary'
                      }`}
                    >
                      <List className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {viewMode === 'table' ? (
                <DataTable
                  caption="Creative ad variants"
                  columns={variantColumns}
                  data={filteredVariants}
                  getRowKey={(r, idx) => `${r.ab_pair_id}-${r.ad_variant}-${r.rowIndex ?? idx}`}
                  emptyTitle="No matching creative variants"
                  emptyDescription="Adjust your search query or filters."
                />
              ) : filteredVariants.length === 0 ? (
                <div className="rounded-[5px] border border-deep-blue bg-canvas/50 px-4 py-10 text-center">
                  <p className="text-sm font-medium text-text-primary">
                    No matching creative variants
                  </p>
                  <p className="mt-1 text-xs text-text-secondary">
                    Adjust your search query or filters.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {filteredVariants.map((variant) => (
                    <article
                      key={`${variant.ab_pair_id}-${variant.ad_variant}-${variant.rowIndex}`}
                      className="flex flex-col justify-between gap-4 rounded-[6px] border border-deep-blue bg-canvas/45 p-4 transition-colors hover:border-lilac"
                    >
                      <div className="flex flex-col gap-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-[3px] bg-surface-elevated px-2 py-0.5 font-mono text-[11px] font-semibold text-text-primary">
                              {variant.ad_variant}
                            </span>
                            <span className="text-xs text-text-muted">{variant.channel}</span>
                          </div>
                          <Badge variant={decisionVariant(variant.guardDecision)}>
                            {formatBrandGuardStatus(variant.guardDecision)}
                          </Badge>
                        </div>

                        <div>
                          <h4 className="font-display text-base font-semibold leading-snug text-text-primary">
                            {variant.headline}
                          </h4>
                          <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">
                            {variant.body_copy}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <Badge variant="info">CTA: {variant.cta}</Badge>
                          <Badge variant="neutral">Test: {variant.changed_variable}</Badge>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-deep-blue/80 pt-3">
                        <span className="truncate text-[11.5px] text-text-muted">
                          {variant.target_persona}
                        </span>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            leftIcon={<Copy className="h-3.5 w-3.5" />}
                            onClick={() => void handleCopy(variant)}
                          >
                            Copy
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setInspectVariant(variant)}
                          >
                            Preview
                          </Button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card variant="navy">
            <CardHeader>
              <CardTitle>Brand Compliance Audit</CardTitle>
              <CardDescription>
                Rule-based validation protecting brand voice and blocking prohibited claims before
                approval.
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
            ? `Ad Preview — ${inspectVariant.ad_variant} (${inspectVariant.ab_pair_id})`
            : ''
        }
        description={
          inspectVariant
            ? `${inspectVariant.channel} · Audience: ${inspectVariant.target_persona}`
            : undefined
        }
        onClose={() => setInspectVariant(null)}
        footer={
          <>
            {inspectVariant && (
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Copy className="h-3.5 w-3.5" />}
                onClick={() => void handleCopy(inspectVariant)}
              >
                Copy Ad Copy
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={() => setInspectVariant(null)}>
              Close
            </Button>
          </>
        }
      >
        {inspectVariant && (
          <div className="flex flex-col gap-3">
            {/* Editorial Ad Mockup Card */}
            <div className="rounded-[6px] border border-deep-blue bg-surface p-5">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-deep-blue/70">
                <span className="text-xs font-semibold text-text-primary">
                  {activeRun?.business_name ?? 'Sponsored Ad'}
                </span>
                <span className="text-[11px] uppercase tracking-[0.06em] text-text-muted">
                  Preview · {inspectVariant.channel}
                </span>
              </div>
              <p className="mt-4 font-display text-lg font-semibold text-text-primary">
                {inspectVariant.headline}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                {inspectVariant.body_copy}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-[4px] bg-cobalt px-3 py-1.5 text-xs font-semibold text-[var(--mm-primary-fg)]">
                  {inspectVariant.cta}
                </span>
                <Badge variant="neutral">A/B Variable: {inspectVariant.changed_variable}</Badge>
              </div>
            </div>
            <div className="rounded-[5px] border border-deep-blue bg-surface-elevated p-3.5 text-xs">
              <p className="font-semibold text-text-primary">
                Compliance Status: {formatBrandGuardStatus(inspectVariant.guardDecision)}
              </p>
              <p className="mt-1 text-text-secondary">{inspectVariant.guardReasons.join(' ')}</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
