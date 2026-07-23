import { useQuery } from "@tanstack/react-query";
import { type TestCase } from "@tcm/contracts";
import {
  AlertTriangle,
  ClipboardList,
  FileCheck2,
  Layers3,
  ShieldAlert,
  TimerReset,
  TrendingUp
} from "lucide-react";
import { type ReactNode } from "react";
import { useProject } from "@/lib/project-context";
import { listTestCases } from "@/lib/test-case-store";

const statusLabels: Record<TestCase["status"], string> = {
  draft: "Draft",
  ready: "Ready",
  blocked: "Blocked",
  passed: "Passed",
  failed: "Failed"
};

const priorityLabels: Record<TestCase["priority"], string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical"
};

const statusOrder: TestCase["status"][] = ["ready", "draft", "blocked", "passed", "failed"];
const priorityOrder: TestCase["priority"][] = ["critical", "high", "medium", "low"];

export function DashboardPage() {
  const { selectedProject, selectedProjectId } = useProject();
  const testCasesQuery = useQuery({
    queryKey: ["test-cases", selectedProjectId],
    queryFn: () => listTestCases(selectedProjectId),
    enabled: Boolean(selectedProjectId)
  });

  const testCases = testCasesQuery.data ?? [];
  const total = testCases.length;
  const readyCount = countBy(testCases, "status", "ready");
  const blockedCount = countBy(testCases, "status", "blocked");
  const failedCount = countBy(testCases, "status", "failed");
  const highRiskCount = testCases.filter(
    (testCase) => testCase.priority === "critical" || testCase.priority === "high"
  ).length;
  const readyRate = total > 0 ? Math.round((readyCount / total) * 100) : 0;
  const blockedRate = total > 0 ? Math.round((blockedCount / total) * 100) : 0;
  const modules = summarizeModules(testCases);
  const recentUpdates = [...testCases]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 4);

  return (
    <div className="grid gap-6">
      <header className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">MVP Web</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-normal sm:text-3xl">Test dashboard</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Pantau kesiapan, risiko, status, dan distribusi test case untuk{" "}
            {selectedProject?.name ?? "project yang dipilih"}.
          </p>
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={<ClipboardList size={18} />} label="Total test case" value={total} helper="Seluruh repository" />
        <Metric icon={<FileCheck2 size={18} />} label="Ready" value={readyCount} helper={`${readyRate}% siap dieksekusi`} />
        <Metric icon={<ShieldAlert size={18} />} label="Blocked" value={blockedCount} helper={`${blockedRate}% perlu follow-up`} />
        <Metric icon={<AlertTriangle size={18} />} label="High risk" value={highRiskCount} helper="Critical dan high" />
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <Dashlet title="Status breakdown" icon={<TrendingUp size={18} />}>
          <div className="grid gap-3">
            {statusOrder.map((status) => {
              const count = countBy(testCases, "status", status);
              return (
                <ProgressRow
                  key={status}
                  label={statusLabels[status]}
                  value={count}
                  percent={total > 0 ? Math.round((count / total) * 100) : 0}
                />
              );
            })}
          </div>
        </Dashlet>

        <Dashlet title="Priority mix" icon={<AlertTriangle size={18} />}>
          <div className="grid gap-3">
            {priorityOrder.map((priority) => {
              const count = countBy(testCases, "priority", priority);
              return (
                <ProgressRow
                  key={priority}
                  label={priorityLabels[priority]}
                  value={count}
                  percent={total > 0 ? Math.round((count / total) * 100) : 0}
                />
              );
            })}
          </div>
        </Dashlet>
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <Dashlet title="Test cases by module" icon={<Layers3 size={18} />}>
          <div className="grid gap-3">
            {modules.length > 0 ? (
              modules.map((module) => (
                <ProgressRow
                  key={module.name}
                  label={module.name}
                  value={module.count}
                  percent={total > 0 ? Math.round((module.count / total) * 100) : 0}
                />
              ))
            ) : (
              <EmptyDashletText>No module data yet.</EmptyDashletText>
            )}
          </div>
        </Dashlet>

        <Dashlet title="Recent test updates" icon={<TimerReset size={18} />}>
          <div className="grid gap-3">
            {recentUpdates.length > 0 ? (
              recentUpdates.map((testCase) => (
                <div className="rounded-md border border-border bg-background p-3" key={testCase.id}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-medium">{testCase.title}</p>
                    <span className="rounded bg-muted px-2 py-1 text-xs text-muted-foreground">
                      {statusLabels[testCase.status]}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {testCase.id} · {testCase.module} · {formatDate(testCase.updatedAt)}
                  </p>
                </div>
              ))
            ) : (
              <EmptyDashletText>No recent updates yet.</EmptyDashletText>
            )}
          </div>
        </Dashlet>
      </section>
    </div>
  );
}

function Metric({ helper, icon, label, value }: { helper: string; icon: ReactNode; label: string; value: number }) {
  return (
    <div className="rounded-md border border-border bg-card p-4">
      <div className="flex items-center justify-between text-muted-foreground">
        <span className="text-sm">{label}</span>
        {icon}
      </div>
      <p className="mt-3 text-3xl font-semibold">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{helper}</p>
    </div>
  );
}

function Dashlet({ children, icon, title }: { children: ReactNode; icon: ReactNode; title: string }) {
  return (
    <section className="grid gap-4 rounded-md border border-border bg-card p-4">
      <div className="flex items-center gap-2">
        <span className="text-muted-foreground">{icon}</span>
        <h2 className="text-base font-semibold">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function ProgressRow({ label, percent, value }: { label: string; percent: number; value: number }) {
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span>{label}</span>
        <span className="text-muted-foreground">
          {value} · {percent}%
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded bg-muted">
        <div className="h-full rounded bg-primary" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

function EmptyDashletText({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

function countBy<TKey extends keyof TestCase>(testCases: TestCase[], key: TKey, value: TestCase[TKey]) {
  return testCases.filter((testCase) => testCase[key] === value).length;
}

function summarizeModules(testCases: TestCase[]) {
  const counts = new Map<string, number>();

  for (const testCase of testCases) {
    counts.set(testCase.module, (counts.get(testCase.module) ?? 0) + 1);
  }

  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(new Date(value));
}
