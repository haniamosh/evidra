import React, { useState, useMemo } from 'react';
import { BarChart3, Filter, Sparkles } from 'lucide-react';
import {
  calcMeanSD,
  calcMedianIQR,
  computeCGIBP,
  computeDelays,
  computeMMAS8,
  computeQoLBD,
  QOLBD_DOMAINS,
} from '../clinicalData';
import type { ParticipantRecord, SiteConfig } from '../types';

interface AnalyticsViewProps {
  records: ParticipantRecord[];
  sites: SiteConfig[];
  cgiCutoff: number;
  onLoadDemo: () => void;
}

export function AnalyticsView({ records, sites, cgiCutoff, onLoadDemo }: AnalyticsViewProps) {
  const [phaseFilter, setPhaseFilter] = useState('main');
  const [siteFilter, setSiteFilter] = useState('all');
  const [qolChartMode, setQolChartMode] = useState<'radar' | 'bar'>('radar');
  const [compareControl, setCompareControl] = useState(true);

  const cohort = useMemo(() => {
    return records.filter((r) => {
      if (r.status !== 'completed') return false;
      if (phaseFilter !== 'all' && r.study_phase !== phaseFilter) return false;
      if (siteFilter !== 'all' && r.site_code !== siteFilter) return false;
      return true;
    });
  }, [records, phaseFilter, siteFilter]);

  const stats = useMemo(() => {
    const n = cohort.length;
    const ageStats = calcMeanSD(cohort.map((r) => parseFloat(r.age)));
    const femaleCnt = cohort.filter((r) => String(r.sex) === '2').length;
    const bd1Cnt = cohort.filter((r) => String(r.bd_type) === '1').length;

    let ctrl = 0,
      part = 0,
      poor = 0;
    let adhHigh = 0,
      adhMed = 0,
      adhLow = 0;
    const presDelays: number[] = [];
    const diagDelays: number[] = [];
    const txDelays: number[] = [];

    cohort.forEach((r) => {
      const c = computeCGIBP(r, cgiCutoff);
      if (c.controlCat === 1) ctrl++;
      else if (c.controlCat === 2) part++;
      else if (c.controlCat === 3) poor++;

      const m = computeMMAS8(r);
      if (m.cat === 3) adhHigh++;
      else if (m.cat === 2) adhMed++;
      else if (m.cat === 1) adhLow++;

      const d = computeDelays(r);
      if (d.presDelayMonths !== null) presDelays.push(d.presDelayMonths);
      if (d.diagDelayMonths !== null) diagDelays.push(d.diagDelayMonths);
      if (d.txDelayMonths !== null) txDelays.push(d.txDelayMonths);
    });

    const coreDomains = QOLBD_DOMAINS.filter((d) => d.core);
    const domainMeans = coreDomains.map((dom) => {
      const allVals: number[] = [];
      const ctrlVals: number[] = [];
      const poorVals: number[] = [];
      cohort.forEach((r) => {
        const q = computeQoLBD(r).domainScores[dom.key];
        const bin = computeCGIBP(r, cgiCutoff).controlBin;
        if (q !== null && q !== undefined) {
          allVals.push(q);
          if (bin === 1) ctrlVals.push(q);
          else if (bin === 0) poorVals.push(q);
        }
      });
      const avg = (arr: number[]) =>
        arr.length ? +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1) : 0;
      return {
        key: dom.key,
        name: dom.name,
        mean: avg(allVals),
        ctrlMean: avg(ctrlVals),
        poorMean: avg(poorVals),
      };
    });

    return {
      n,
      ageStats,
      femalePct: n ? Math.round((femaleCnt / n) * 100) : 0,
      bd1Pct: n ? Math.round((bd1Cnt / n) * 100) : 0,
      ctrl,
      part,
      poor,
      adhHigh,
      adhMed,
      adhLow,
      presDelay: calcMedianIQR(presDelays),
      diagDelay: calcMedianIQR(diagDelays),
      txDelay: calcMedianIQR(txDelays),
      domainMeans,
    };
  }, [cohort, cgiCutoff]);

  if (records.filter((r) => r.status === 'completed').length === 0) {
    return (
      <div className="bg-white rounded-2xl p-10 border border-slate-200 text-center space-y-4">
        <BarChart3 className="w-10 h-10 text-slate-300 mx-auto" />
        <h3 className="text-lg font-bold text-slate-800">No Completed Records for Analytics Yet</h3>
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          Complete an interview or load the 25-record synthetic demo dataset to preview CGI-BP, MMAS-8, Clinical Delay, and QoL.BD 12-Domain SVG charts.
        </p>
        <button
          onClick={onLoadDemo}
          className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold inline-flex items-center gap-2"
        >
          <Sparkles className="w-4 h-4" /> Load Demo Dataset (25 Records)
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-teal-700" />
          <span className="text-sm font-bold text-slate-800">Cohort Filter (n = {stats.n})</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={phaseFilter}
            onChange={(e) => setPhaseFilter(e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-200 text-xs font-semibold"
          >
            <option value="main">Main Study Only</option>
            <option value="pilot">Pilot Phase Only</option>
            <option value="all">All Phases Combined</option>
          </select>
          <select
            value={siteFilter}
            onChange={(e) => setSiteFilter(e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-200 text-xs font-semibold"
          >
            <option value="all">All Sites</option>
            {sites.map((s) => (
              <option key={s.code} value={s.code}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <div className="text-xs font-semibold text-slate-500">Analyzed Sample</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">n = {stats.n}</div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <div className="text-xs font-semibold text-slate-500">Age (Mean ± SD)</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {stats.ageStats.mean ?? '—'}{' '}
            <span className="text-sm font-normal text-slate-500">± {stats.ageStats.sd ?? '—'} yrs</span>
          </div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <div className="text-xs font-semibold text-slate-500">Sex Distribution</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {stats.femalePct}% <span className="text-sm font-normal text-slate-500">Female</span>
          </div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <div className="text-xs font-semibold text-slate-500">BD Subtype</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {stats.bd1Pct}% <span className="text-sm font-normal text-slate-500">BD I</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
          <h3 className="text-sm font-bold text-slate-900">Degree of Control Distribution (CGI-BP)</h3>
          <div className="space-y-3">
            {[
              { label: 'Controlled / Remitted (≤2)', cnt: stats.ctrl, color: 'bg-emerald-500' },
              { label: 'Partially Controlled (3)', cnt: stats.part, color: 'bg-amber-500' },
              { label: 'Poorly Controlled (≥4)', cnt: stats.poor, color: 'bg-rose-500' },
            ].map((row) => {
              const pct = stats.n ? Math.round((row.cnt / stats.n) * 100) : 0;
              return (
                <div key={row.label}>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span>{row.label}</span>
                    <span>
                      {row.cnt} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full ${row.color} rounded-full`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
          <h3 className="text-sm font-bold text-slate-900">Medication Adherence Tiers (MMAS-8)</h3>
          <div className="space-y-3">
            {[
              { label: 'High Adherence (= 8)', cnt: stats.adhHigh, color: 'bg-teal-600' },
              { label: 'Medium Adherence (6 to <8)', cnt: stats.adhMed, color: 'bg-amber-500' },
              { label: 'Low Adherence (< 6)', cnt: stats.adhLow, color: 'bg-rose-500' },
            ].map((row) => {
              const pct = stats.n ? Math.round((row.cnt / stats.n) * 100) : 0;
              return (
                <div key={row.label}>
                  <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                    <span>{row.label}</span>
                    <span>
                      {row.cnt} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full ${row.color} rounded-full`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-5 border border-slate-200">
        <h3 className="text-sm font-bold text-slate-900 mb-4">Clinical Delays — Median & IQR (Months)</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { label: 'Delay to First Presentation', d: stats.presDelay, color: 'text-teal-700' },
            { label: 'Delay to Confirmed Diagnosis', d: stats.diagDelay, color: 'text-amber-700' },
            { label: 'Delay to Mood-Stabilizer Tx', d: stats.txDelay, color: 'text-rose-700' },
          ].map((item) => (
            <div key={item.label} className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-xs font-semibold text-slate-500">{item.label}</div>
              <div className={`text-2xl font-bold mt-1 ${item.color}`}>
                {item.d.median !== null ? `${item.d.median} mo` : '—'}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                IQR: {item.d.q1 ?? '—'} – {item.d.q3 ?? '—'} mo (
                {item.d.median !== null ? `${(item.d.median / 12).toFixed(1)} yrs` : '—'})
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">QoL.BD 12-Domain Profile (Scale 4–20)</h3>
            <p className="text-xs text-slate-500">Live SVG visualization of domain means across shared cohort.</p>
          </div>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={compareControl}
                onChange={(e) => setCompareControl(e.target.checked)}
                className="accent-teal-700"
              />
              Compare Controlled vs. Poorly Controlled
            </label>
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
              <button
                onClick={() => setQolChartMode('radar')}
                className={`px-3 py-1 rounded-md text-xs font-semibold ${
                  qolChartMode === 'radar' ? 'bg-white text-teal-800 shadow-xs' : 'text-slate-600'
                }`}
              >
                Radar
              </button>
              <button
                onClick={() => setQolChartMode('bar')}
                className={`px-3 py-1 rounded-md text-xs font-semibold ${
                  qolChartMode === 'bar' ? 'bg-white text-teal-800 shadow-xs' : 'text-slate-600'
                }`}
              >
                Bars
              </button>
            </div>
          </div>
        </div>

        {qolChartMode === 'radar' ? (
          <div className="flex flex-col items-center">
            <svg viewBox="0 0 420 380" className="w-full max-w-lg h-auto">
              {[5, 10, 15, 20].map((rVal) => {
                const r = (rVal / 20) * 130;
                return (
                  <circle
                    key={rVal}
                    cx="210"
                    cy="190"
                    r={r}
                    fill="none"
                    stroke="#E2E8F0"
                    strokeWidth="1"
                  />
                );
              })}
              {stats.domainMeans.map((d, i) => {
                const angle = (Math.PI * 2 * i) / 12 - Math.PI / 2;
                const x2 = 210 + Math.cos(angle) * 130;
                const y2 = 190 + Math.sin(angle) * 130;
                const lx = 210 + Math.cos(angle) * 155;
                const ly = 190 + Math.sin(angle) * 155;
                return (
                  <g key={d.key}>
                    <line x1="210" y1="190" x2={x2} y2={y2} stroke="#E2E8F0" strokeWidth="1" />
                    <text
                      x={lx}
                      y={ly}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      className="fill-slate-600 text-[10px] font-semibold"
                    >
                      {d.name}
                    </text>
                  </g>
                );
              })}
              {(() => {
                const buildPts = (key: 'mean' | 'ctrlMean' | 'poorMean') =>
                  stats.domainMeans
                    .map((d, i) => {
                      const angle = (Math.PI * 2 * i) / 12 - Math.PI / 2;
                      const r = (d[key] / 20) * 130;
                      return `${210 + Math.cos(angle) * r},${190 + Math.sin(angle) * r}`;
                    })
                    .join(' ');

                return compareControl ? (
                  <>
                    <polygon
                      points={buildPts('ctrlMean')}
                      fill="rgba(16, 185, 129, 0.22)"
                      stroke="#059669"
                      strokeWidth="2"
                    />
                    <polygon
                      points={buildPts('poorMean')}
                      fill="rgba(244, 63, 94, 0.18)"
                      stroke="#E11D48"
                      strokeWidth="2"
                    />
                  </>
                ) : (
                  <polygon
                    points={buildPts('mean')}
                    fill="rgba(15, 118, 110, 0.22)"
                    stroke="#0F766E"
                    strokeWidth="2"
                  />
                );
              })()}
            </svg>
            <div className="flex gap-4 text-xs font-semibold mt-2">
              {compareControl ? (
                <>
                  <span className="flex items-center gap-1.5 text-emerald-700">
                    <span className="w-3 h-3 rounded-full bg-emerald-500" /> Controlled (≤{cgiCutoff})
                  </span>
                  <span className="flex items-center gap-1.5 text-rose-700">
                    <span className="w-3 h-3 rounded-full bg-rose-500" /> Poorly Controlled (≥{cgiCutoff + 1})
                  </span>
                </>
              ) : (
                <span className="flex items-center gap-1.5 text-teal-800">
                  <span className="w-3 h-3 rounded-full bg-teal-700" /> Cohort Mean
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {stats.domainMeans.map((d) => (
              <div key={d.key} className="grid grid-cols-12 items-center gap-2">
                <div className="col-span-3 text-xs font-semibold text-slate-700 truncate">{d.name}</div>
                <div className="col-span-7 h-3 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-teal-600 rounded-full"
                    style={{ width: `${(d.mean / 20) * 100}%` }}
                  />
                </div>
                <div className="col-span-2 text-right text-xs font-bold text-slate-800">{d.mean} / 20</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
