import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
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
} from '@/components/ui';
import { CampaignBriefForm } from '@/features/dashboard/components/CampaignBriefForm';

export function WorkspacePage() {
  const { activeRun } = useWorkflow();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-cobalt">
            Briefing &amp; Discovery
          </span>
        }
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
        <div className="grid gap-4 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm">Market Research Summary</CardTitle>
                <Badge variant="violet">Agent 01</Badge>
              </div>
              <CardDescription>{activeRun.research_output.summary ?? 'Pending'}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-1.5 pt-2">
              {(activeRun.research_output.candidate_search_terms ?? []).map((t) => (
                <Badge key={t} variant="neutral">
                  {t}
                </Badge>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm">Priority Audience Segment</CardTitle>
                <Badge variant="violet">Agent 02</Badge>
              </div>
              <CardDescription>
                {activeRun.customer_output.priority_segment ?? 'Pending'}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-1.5 pt-2">
              {(activeRun.customer_output.personas ?? []).map((p) => (
                <Badge key={p.persona} variant="teal">
                  {p.persona}
                </Badge>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm">Strategy Positioning</CardTitle>
                <Badge variant="violet">Agent 03</Badge>
              </div>
              <CardDescription>
                {activeRun.strategy_output.positioning_statement ?? 'Pending'}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              {activeRun.strategy_output.feasibility_warning && (
                <p className="rounded-lg border border-amber/40 bg-[var(--mm-amber-soft)] p-2.5 text-xs text-[var(--mm-amber-text)]">
                  {activeRun.strategy_output.feasibility_warning}
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
