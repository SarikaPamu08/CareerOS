import type { WorkspaceTab } from "../hooks/useCareerOSWorkspace.ts";

interface WorkspaceHeaderProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onOpenPassport: () => void;
  onExitDemo: () => void;
}

const NAV_TABS: { id: WorkspaceTab; label: string }[] = [
  { id: "discovery", label: "Discovery & Roadmap" },
  { id: "studio", label: "Proof Challenge Studio" },
  { id: "readiness", label: "Readiness Radar" },
  { id: "opportunities", label: "Opportunities" },
  { id: "plan", label: "Weekly Plan & Chat" },
];

export function WorkspaceHeader({
  activeTab,
  onSelectTab,
  onOpenPassport,
  onExitDemo,
}: WorkspaceHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">
          CareerOS <span className="text-indigo-400">Workspace</span>
        </h1>
        <p className="text-sm text-slate-400">
          Explore career fit, adapt your 8-week roadmap, or submit a Proof
          Challenge for AI evaluation.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <nav
          aria-label="Workspace sections"
          className="flex flex-wrap items-center gap-2"
        >
          {NAV_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => onSelectTab(tab.id)}
                className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 ${
                  isActive
                    ? "border-indigo-400 bg-indigo-500 text-white"
                    : "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
          <a
            href="/career-passport/aarav"
            onClick={(e) => {
              e.preventDefault();
              onOpenPassport();
            }}
            className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 transition"
          >
            Career Passport ↗
          </a>
        </nav>

        <button
          type="button"
          onClick={onExitDemo}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 transition cursor-pointer"
        >
          Back to home
        </button>
      </div>
    </header>
  );
}
