import React, { useMemo } from 'react';
import { Building2, Sparkles, UserPlus, Users } from 'lucide-react';
import {
  LEGACY_DEMO_INTERVIEWERS,
  MAIN_INTERVIEWERS,
  TARGET_SAMPLE_SIZE,
} from '../clinicalData';
import type { ParticipantRecord, SiteConfig } from '../types';

interface OperationsDashboardProps {
  records: ParticipantRecord[];
  sites: SiteConfig[];
  onStartNew: () => void;
  onLoadDemo: () => void;
  onGoRegistry: () => void;
}

export function OperationsDashboard({
  records,
  sites,
  onStartNew,
  onLoadDemo,
  onGoRegistry,
}: OperationsDashboardProps) {
  const kpis = useMemo(() => {
    const completed = records.filter((r) => r.status === 'completed').length;
    const drafts = records.filter((r) => r.status !== 'completed').length;
    const remaining = Math.max(0, TARGET_SAMPLE_SIZE - completed);

    const bySite = sites.map((s) => ({
      ...s,
      count: records.filter((r) => r.site_code === s.code && r.status === 'completed').length,
    }));

    const byInterviewerMap: Record<string, number> = {};
    MAIN_INTERVIEWERS.forEach((name) => {
      byInterviewerMap[name] = 0;
    });
    const legacySet = new Set<string>(LEGACY_DEMO_INTERVIEWERS);
    records
      .filter((r) => r.status === 'completed')
      .forEach((r) => {
        const name = r.interviewer?.trim() || 'Unassigned';
        if (legacySet.has(name)) return;
        byInterviewerMap[name] = (byInterviewerMap[name] || 0) + 1;
      });
    const byInterviewer = Object.entries(byInterviewerMap).sort((a, b) => b[1] - a[1]);

    return {
      completed,
      drafts,
      remaining,
      bySite,
      byInterviewer,
    };
  }, [records, sites]);

  return (
    <div className="space-y-6">
      {/* QUICK ACTION BANNER */}
      <div className="bg-gradient-to-r from-teal-800 to-slate-800 rounded-2xl p-6 text-white flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div>
          <h2 className="text-xl font-bold">Study Operations & Recruitment Tracker</h2>
          <p className="text-xs sm:text-sm text-teal-100 mt-1">
            Target Sample: <strong>n = {TARGET_SAMPLE_SIZE}</strong> Participants across participating clinics.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={onStartNew}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white text-teal-900 hover:bg-teal-50 text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-xs"
          >
            <UserPlus className="w-4 h-4" /> New Interview
          </button>
          {records.length === 0 && (
            <button
              onClick={onLoadDemo}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-900 text-xs sm:text-sm font-bold flex items-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" /> Load Demo (25)
            </button>
          )}
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-2">
          <div className="text-xs font-semibold text-slate-500">Study Enrollment</div>
          <div className="flex items-baseline justify-between">
            <span className="text-3xl font-bold text-slate-900">{kpis.completed}</span>
            <span className="text-xs font-semibold text-teal-700">
              / {TARGET_SAMPLE_SIZE} ({Math.round((kpis.completed / TARGET_SAMPLE_SIZE) * 100)}%)
            </span>
          </div>
          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-teal-600 rounded-full transition-all"
              style={{ width: `${Math.min(100, (kpis.completed / TARGET_SAMPLE_SIZE) * 100)}%` }}
            />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-1">
          <div className="text-xs font-semibold text-slate-500">Remaining to Target</div>
          <div className="text-3xl font-bold text-emerald-700">{kpis.remaining}</div>
          <div className="text-xs text-slate-500">
            {kpis.remaining === 0
              ? 'Target sample reached!'
              : `participants left to reach n = ${TARGET_SAMPLE_SIZE}`}
          </div>
        </div>

        <button
          onClick={onGoRegistry}
          className="bg-white rounded-2xl p-5 border border-slate-200 hover:border-teal-400 shadow-xs text-left space-y-1 transition"
        >
          <div className="text-xs font-semibold text-slate-500">Incomplete Drafts</div>
          <div className="text-3xl font-bold text-amber-600">{kpis.drafts}</div>
          <div className="text-xs text-teal-700 font-semibold">Tap to view in Registry →</div>
        </button>
      </div>

      {/* SITE & INTERVIEWER BREAKDOWN */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-teal-700" /> Enrollment by Clinical Site
          </h3>
          <div className="space-y-2.5">
            {kpis.bySite.map((s) => (
              <div
                key={s.code}
                className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100"
              >
                <div>
                  <div className="text-sm font-semibold text-slate-800">{s.name}</div>
                  <div className="text-xs text-slate-500">Prefix: {s.prefix}</div>
                </div>
                <span className="px-3 py-1 rounded-lg bg-teal-100 text-teal-900 text-sm font-bold">
                  {s.count}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-4 h-4 text-teal-700" /> Enrollment by Interviewer / Collector
          </h3>
          <div className="space-y-2">
            {kpis.byInterviewer.map(([name, cnt]) => (
              <div
                key={name}
                className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100"
              >
                <span className="text-sm font-medium text-slate-800">{name}</span>
                <span
                  className={`px-2.5 py-0.5 rounded-md text-xs font-bold ${
                    cnt > 0 ? 'bg-teal-100 text-teal-900' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {cnt}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
