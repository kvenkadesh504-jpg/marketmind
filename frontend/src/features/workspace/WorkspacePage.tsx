import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useWorkflow } from '@/app/useWorkflow';
import { PageHeader } from '@/components/layout';
import { Badge, Button } from '@/components/ui';
import { CampaignBriefForm } from '@/features/dashboard/components/CampaignBriefForm';

export function WorkspacePage() {
  const { activeRun } = useWorkflow();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="AI Marketing Workspace"
        description="Draft a campaign brief, launch the multi-agent LangGraph workflow, and review upstream Market Research, Customer Intelligence, and Marketing Strategy outputs."
        actions={
          <Link to="/workflow">
            <Button variant="secondary" size="sm" rightIcon={<ArrowRight className="h-4 w-4" />}>
              Inspect Live Workflow
            </Button>
          </Link>
        }
      />

      <CampaignBriefForm />

      {activeRun && (
        <div className="overflow-hidden rounded-[6px] border border-deep-blue bg-surface">
          <div className="grid divide-y divide-deep-blue lg:grid-cols-3 lg:divide-x lg:divide-y-0">
            <div className="flex flex-col gap-3 p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-semibold text-text-primary">
                  Market Research Summary
                </h3>
                <Badge variant="violet">Agent 01</Badge>
              </div>
              <p className="text-xs leading-relaxed text-text-secondary">
                {activeRun.research_output.summary ?? 'Pending'}
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {(activeRun.research_output.candidate_search_terms ?? []).map((t) => (
                  <Badge key={t} variant="neutral">
                    {t}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-semibold text-text-primary">
                  Priority Audience Segment
                </h3>
                <Badge variant="violet">Agent 02</Badge>
              </div>
              <p className="text-xs leading-relaxed text-text-secondary">
                {activeRun.customer_output.priority_segment ?? 'Pending'}
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {(activeRun.customer_output.personas ?? []).map((p) => (
                  <Badge key={p.persona} variant="lime">
                    {p.persona}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-semibold text-text-primary">
                  Strategy Positioning
                </h3>
                <Badge variant="violet">Agent 03</Badge>
              </div>
              <p className="text-xs leading-relaxed text-text-secondary">
                {activeRun.strategy_output.positioning_statement ?? 'Pending'}
              </p>
              {activeRun.strategy_output.feasibility_warning && (
                <p className="rounded-[4px] border border-amber/40 bg-[var(--mm-amber-soft)] p-2.5 text-xs text-[var(--mm-amber-text)]">
                  {activeRun.strategy_output.feasibility_warning}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
