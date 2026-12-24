import React, { useState, useMemo, useEffect } from 'react';
import { Building2, Download, Sparkles, UserPlus, Users } from 'lucide-react';
import { csvEscape, downloadFile, STROBE_OUTCOMES } from '../clinicalData';
import type { ParticipantRecord, SiteConfig, StrobeLog, StudyPhase, StudySettings } from '../types';

interface OperationsDashboardProps {
  records: ParticipantRecord[];
  strobeLogs: StrobeLog[];
  sites: SiteConfig[];
  settings: StudySettings;
  onStartNew: (phase: StudyPhase) => void;
  onAddStrobe: (entry: { site_code: string; interviewer: string; outcome: string }) => void;
  onLoadDemo: () => void;
  onGoRegistry: () => void;
}

export function OperationsDashboard({
  records,
  strobeLogs,
  sites,
  settings,
  onStartNew,
  onAddStrobe,
  onLoadDemo,
  onGoRegistry,
}: OperationsDashboardProps) {
  const [strobeSite, setStrobeSite] = useState(settings.defaultSite || 'JUH');
  const [strobeInterviewer, setStrobeInterviewer] = useState(settings.defaultInterviewer || '');

  useEffect(() => {
    setStrobeSite(settings.defaultSite || 'JUH');
  }, [settings.defaultSite]);

  useEffect(() => {
    setStrobeInterviewer(settings.defaultInterviewer || '');
  }, [settings.defaultInterviewer]);

  const kpis = useMemo(() => {
    const mainCompleted = records.filter((r) => r.study_phase === 'main' && r.status === 'completed').length;
    const pilotCompleted = records.filter((r) => r.study_phase === 'pilot' && r.status === 'completed').length;
    const drafts = records.filter((r) => r.status === 'draft').length;

    const totalScreened = strobeLogs.length;
    const consented = strobeLogs.filter((l) => l.outcome === 'consented').length;
    const refused = strobeLogs.filter((l) => l.outcome === 'refused').length;
    const eligible = consented + refused;
    const responseRate = eligible > 0 ? Math.round((consented / eligible) * 100) : null;
    const eligibilityRate = totalScreened > 0 ? Math.round((eligible / totalScreened) * 100) : null;

    const bySite = sites.map((s) => ({
      ...s,
      count: records.filter((r) => r.site_code === s.code && r.status === 'completed').length,
    }));

    const byInterviewerMap: Record<string, number> = {};
    records
      .filter((r) => r.status === 'completed')
      .forEach((r) => {
        const name = r.interviewer?.trim() || 'Unassigned';
        byInterviewerMap[name] = (byInterviewerMap[name] || 0) + 1;
      });
    const byInterviewer = Object.entries(byInterviewerMap).sort((a, b) => b[1] - a[1]);

    return {
      mainCompleted,
      pilotCompleted,
      drafts,
      totalScreened,
      consented,
      refused,
      eligible,
      responseRate,
      eligibilityRate,
      bySite,
      byInterviewer,
    };
  }, [records, strobeLogs, sites]);

  const exportStrobeCSV = () => {
    const headers = ['Outcome', 'Count'];
    const rows: Array<[string, string | number]> = STROBE_OUTCOMES.map((o) => [
      o.label,
      strobeLogs.filter((l) => l.outcome === o.id).length,
    ]);
    rows.push(['Total Screened', kpis.totalScreened]);
    rows.push(['Total Eligible', kpis.eligible]);
    rows.push(['Eligibility Rate (%)', kpis.eligibilityRate ?? 'N/A']);
    rows.push(['Response Rate (%)', kpis.responseRate ?? 'N/A']);
    const csv = [headers.join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join('\n');
    downloadFile(csv, `BD_Control_Jordan_STROBE_${new Date().toISOString().slice(0, 10)}.csv`);
  };

  return (
    <div className="space-y-6">
      {/* QUICK ACTION BANNER */}
      <div className="bg-gradient-to-r from-teal-800 to-slate-800 rounded-2xl p-6 text-white flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div>
          <h2 className="text-xl font-bold">Study Operations & Recruitment Tracker</h2>
          <p className="text-xs sm:text-sm text-teal-100 mt-1">
            Target Sample: <strong>n = 448</strong> Main Study (381 + 15% non-response) + separable <strong>n = 20</strong> Pilot Phase.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => onStartNew('main')}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white text-teal-900 hover:bg-teal-50 text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-xs"
          >
            <UserPlus className="w-4 h-4" /> New Main Interview
          </button>
          <button
            onClick={() => onStartNew('pilot')}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-teal-700/80 hover:bg-teal-600 text-white border border-teal-500/40 text-xs sm:text-sm font-semibold"
          >
            + Pilot Interview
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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-2">
          <div className="text-xs font-semibold text-slate-500">Main Study Enrolled</div>
          <div className="flex items-baseline justify-between">
            <span className="text-3xl font-bold text-slate-900">{kpis.mainCompleted}</span>
            <span className="text-xs font-semibold text-teal-700">
              / 448 ({Math.round((kpis.mainCompleted / 448) * 100)}%)
            </span>
          </div>
          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-teal-600 rounded-full"
              style={{ width: `${Math.min(100, (kpis.mainCompleted / 448) * 100)}%` }}
            />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-2">
          <div className="text-xs font-semibold text-slate-500">Pilot Phase Tracker (Separable)</div>
          <div className="flex items-baseline justify-between">
            <span className="text-3xl font-bold text-indigo-900">{kpis.pilotCompleted}</span>
            <span className="text-xs font-semibold text-indigo-700">
              / 20 ({Math.round((kpis.pilotCompleted / 20) * 100)}%)
            </span>
          </div>
          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-indigo-600 rounded-full"
              style={{ width: `${Math.min(100, (kpis.pilotCompleted / 20) * 100)}%` }}
            />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-1">
          <div className="text-xs font-semibold text-slate-500">STROBE Response Rate</div>
          <div className="text-3xl font-bold text-emerald-700">
            {kpis.responseRate !== null ? `${kpis.responseRate}%` : '—'}
          </div>
          <div className="text-xs text-slate-500">
            {kpis.consented} consented / {kpis.eligible} eligible ({kpis.totalScreened} screened)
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
          {kpis.byInterviewer.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No completed interviews recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {kpis.byInterviewer.map(([name, cnt]) => (
                <div
                  key={name}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100"
                >
                  <span className="text-sm font-medium text-slate-800">{name}</span>
                  <span className="px-2.5 py-0.5 rounded-md bg-slate-200 text-slate-800 text-xs font-bold">
                    {cnt}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ONE-TAP STROBE SCREENING LOGGER */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Systematic Random Sampling — STROBE Screening Flow Log
            </h3>
            <p className="text-xs text-slate-500">
              Tap once for every outpatient approached in clinic flow logs to compute eligibility and response rates across the team.
            </p>
          </div>
          <button
            onClick={exportStrobeCSV}
            className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 shrink-0"
          >
            <Download className="w-3.5 h-3.5" /> Export STROBE CSV
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <div>
            <label className="text-[11px] font-bold uppercase text-slate-500">Session Clinic Site</label>
            <select
              value={strobeSite}
              onChange={(e) => setStrobeSite(e.target.value)}
              className="mt-1 w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
            >
              {sites.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-bold uppercase text-slate-500">Active Data Collector</label>
            <input
              type="text"
              value={strobeInterviewer}
              onChange={(e) => setStrobeInterviewer(e.target.value)}
              className="mt-1 w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {STROBE_OUTCOMES.map((o) => {
            const cnt = strobeLogs.filter((l) => l.outcome === o.id).length;
            return (
              <button
                key={o.id}
                type="button"
                onClick={() =>
                  onAddStrobe({ site_code: strobeSite, interviewer: strobeInterviewer, outcome: o.id })
                }
                className={`min-h-[68px] p-2.5 rounded-xl text-left flex flex-col justify-between transition shadow-xs ${o.color}`}
              >
                <span className="text-[11px] font-semibold leading-tight">{o.label}</span>
                <span className="text-lg font-bold self-end">{cnt}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
