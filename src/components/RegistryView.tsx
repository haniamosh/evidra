import React, { useState } from 'react';
import { Edit3, Eye, FileSpreadsheet, Plus, Search, Trash2 } from 'lucide-react';
import { computeCGIBP, computeMMAS8, computeQoLBD } from '../clinicalData';
import type { ParticipantRecord, StudyPhase } from '../types';

interface RegistryViewProps {
  records: ParticipantRecord[];
  cgiCutoff: number;
  currentUid: string;
  isAdmin: boolean;
  onEdit: (rec: ParticipantRecord) => void;
  onStartNew: (phase: StudyPhase) => void;
  onDelete: (rec: ParticipantRecord) => void;
  onExportPatientExcel: (rec: ParticipantRecord) => Promise<void>;
  onExportCohortExcel: (subset: ParticipantRecord[], label: string) => Promise<void>;
}

export function RegistryView({
  records,
  cgiCutoff,
  currentUid,
  isAdmin,
  onEdit,
  onStartNew,
  onDelete,
  onExportPatientExcel,
  onExportCohortExcel,
}: RegistryViewProps) {
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [exportingAll, setExportingAll] = useState(false);
  const [search, setSearch] = useState('');
  const [phaseFilter, setPhaseFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const filtered = records.filter((r) => {
    if (phaseFilter !== 'all' && r.study_phase !== phaseFilter) return false;
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        (r.pt_id || '').toLowerCase().includes(q) ||
        (r.interviewer || '').toLowerCase().includes(q) ||
        (r.city || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Participant ID, Interviewer, or City..."
            className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200 text-sm"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={phaseFilter}
            onChange={(e) => setPhaseFilter(e.target.value)}
            className="h-11 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
          >
            <option value="all">All Phases</option>
            <option value="main">Main Study Only</option>
            <option value="pilot">Pilot Only</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-11 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
          >
            <option value="all">All Statuses</option>
            <option value="completed">Completed</option>
            <option value="draft">Drafts</option>
          </select>
          <button
            type="button"
            disabled={exportingAll || filtered.length === 0}
            onClick={async () => {
              setExportingAll(true);
              try {
                const isFiltered =
                  search.trim() !== '' || phaseFilter !== 'all' || statusFilter !== 'all';
                const label = isFiltered
                  ? `Filtered_${phaseFilter}_${statusFilter}`
                  : 'All_Patients_Backup';
                await onExportCohortExcel(filtered, label);
              } finally {
                setExportingAll(false);
              }
            }}
            className="h-11 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs"
            title="Download organized multi-sheet Excel backup template (.xlsx)"
          >
            <FileSpreadsheet className="w-4 h-4" />
            {exportingAll
              ? 'Exporting...'
              : filtered.length === records.length
              ? 'Export Excel Backup'
              : `Export Filtered (${filtered.length})`}
          </button>
          <button
            onClick={() => onStartNew('main')}
            className="h-11 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> New
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3">Participant ID</th>
              <th className="px-4 py-3">Phase / Site</th>
              <th className="px-4 py-3">Collector</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">CGI-BP Control</th>
              <th className="px-4 py-3">MMAS-8</th>
              <th className="px-4 py-3">QoL.BD Mean</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                  No participant records match your filter.
                </td>
              </tr>
            ) : (
              filtered.map((r) => {
                const cgi = computeCGIBP(r, cgiCutoff);
                const mmas = computeMMAS8(r);
                const qol = computeQoLBD(r);
                const canDelete = isAdmin || (r.status === 'draft' && r.createdBy === currentUid);
                const isReadOnly = r.status === 'completed' && !isAdmin;
                return (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-bold text-slate-900">{r.pt_id}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold mr-1.5 ${
                          r.study_phase === 'pilot'
                            ? 'bg-indigo-100 text-indigo-800'
                            : 'bg-teal-100 text-teal-800'
                        }`}
                      >
                        {r.study_phase.toUpperCase()}
                      </span>
                      <span className="text-xs text-slate-600">{r.site_code}</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{r.interviewer || '—'}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          r.status === 'completed'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {r.status === 'completed' ? 'Completed' : 'Draft'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium">{cgi.controlCatLabel}</td>
                    <td className="px-4 py-3 text-xs font-medium">
                      {mmas.total !== null ? `${mmas.total}/8` : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium">{qol.coreMean ?? '—'}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          disabled={exportingId === r.id}
                          onClick={async () => {
                            setExportingId(r.id);
                            try {
                              await onExportPatientExcel(r);
                            } finally {
                              setExportingId(null);
                            }
                          }}
                          className="p-2 rounded-lg text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                          title={`Export ${r.pt_id} to Excel Case Report Template (.xlsx)`}
                        >
                          <FileSpreadsheet className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => onEdit(r)}
                          className="p-2 rounded-lg text-teal-700 hover:bg-teal-50"
                          title={isReadOnly ? 'View Finalized Record' : 'Edit / Resume'}
                        >
                          {isReadOnly ? <Eye className="w-4 h-4" /> : <Edit3 className="w-4 h-4" />}
                        </button>
                        {canDelete && (
                          <button
                            onClick={() => onDelete(r)}
                            className="p-2 rounded-lg text-rose-600 hover:bg-rose-50"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
