import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  FileSpreadsheet,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  computeCGIBP,
  computeMMAS8,
  computeQoLBD,
  findPotentialDuplicates,
  type PotentialDuplicate,
} from '../clinicalData';
import type { ParticipantRecord } from '../types';

interface RegistryViewProps {
  records: ParticipantRecord[];
  cgiCutoff: number;
  currentUid: string;
  isAdmin: boolean;
  onEdit: (rec: ParticipantRecord) => void;
  onStartNew: () => void;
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
  const [section, setSection] = useState<'completed' | 'drafts'>('completed');
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [exportingAll, setExportingAll] = useState(false);
  const [search, setSearch] = useState('');
  const [duplicatesOnly, setDuplicatesOnly] = useState(false);

  const completedRecords = useMemo(
    () => records.filter((r) => r.status === 'completed'),
    [records]
  );
  const draftRecords = useMemo(
    () => records.filter((r) => r.status !== 'completed'),
    [records]
  );

  const activeList = section === 'completed' ? completedRecords : draftRecords;

  const duplicateMap = useMemo(() => {
    const map = new Map<string, PotentialDuplicate[]>();
    records.forEach((r) => {
      const matches = findPotentialDuplicates(r, records);
      if (matches.length > 0) {
        map.set(r.id, matches);
      }
    });
    return map;
  }, [records]);

  const activeDuplicateCount = useMemo(
    () => activeList.filter((r) => duplicateMap.has(r.id)).length,
    [activeList, duplicateMap]
  );

  const filtered = activeList.filter((r) => {
    if (duplicatesOnly && !duplicateMap.has(r.id)) return false;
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
      {/* SECTION SWITCHER: COMPLETED REGISTRY vs INCOMPLETE DRAFTS */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-2xl bg-white p-1.5 border border-slate-200 shadow-xs">
          <button
            type="button"
            onClick={() => {
              setSection('completed');
              setDuplicatesOnly(false);
            }}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition ${
              section === 'completed'
                ? 'bg-teal-700 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Completed Registry</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                section === 'completed'
                  ? 'bg-white/20 text-white'
                  : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              {completedRecords.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSection('drafts');
              setDuplicatesOnly(false);
            }}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition ${
              section === 'drafts'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>Incomplete Drafts</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                section === 'drafts'
                  ? 'bg-white/20 text-white'
                  : draftRecords.length > 0
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-slate-100 text-slate-500'
              }`}
            >
              {draftRecords.length}
            </span>
          </button>
        </div>

        {section === 'completed' && draftRecords.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setSection('drafts');
              setDuplicatesOnly(false);
            }}
            className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-2 self-start sm:self-auto transition"
          >
            <Clock className="w-3.5 h-3.5 text-amber-700" />
            View {draftRecords.length} Incomplete Draft{draftRecords.length > 1 ? 's' : ''} →
          </button>
        )}
      </div>

      {/* SEARCH, PHASE FILTER & ACTIONS TOOLBAR */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              section === 'completed'
                ? 'Search completed patients by ID, Interviewer, or City...'
                : 'Search incomplete drafts by ID, Interviewer, or City...'
            }
            className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200 text-sm"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {activeDuplicateCount > 0 && (
            <button
              type="button"
              onClick={() => setDuplicatesOnly((prev) => !prev)}
              className={`h-11 px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition ${
                duplicatesOnly
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
              }`}
              title="Filter records flagged by Smart Duplicate Detector"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              Possible Duplicates ({activeDuplicateCount})
            </button>
          )}
          <button
            type="button"
            disabled={exportingAll || filtered.length === 0}
            onClick={async () => {
              setExportingAll(true);
              try {
                const baseLabel =
                  section === 'completed' ? 'Completed_Registry' : 'Incomplete_Drafts';
                const label =
                  search.trim() || duplicatesOnly
                    ? `${baseLabel}_Filtered`
                    : `${baseLabel}_Backup`;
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
              : section === 'completed'
              ? `Export Completed (${filtered.length})`
              : `Export Drafts (${filtered.length})`}
          </button>
          <button
            onClick={onStartNew}
            className="h-11 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> New
          </button>
        </div>
      </div>

      {section === 'drafts' && (
        <div className="px-4 py-3 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Incomplete Drafts</strong> are kept separate from your Completed Registry so your main dataset stays clean. Resume any draft to finish it, or delete unfinished entries you don&apos;t need.
          </span>
          <button
            type="button"
            onClick={() => setSection('completed')}
            className="font-bold text-amber-900 underline hover:text-amber-700 shrink-0"
          >
            ← Back to Completed Registry
          </button>
        </div>
      )}

      {/* TABLE */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3">Participant ID</th>
              <th className="px-4 py-3">Site</th>
              <th className="px-4 py-3">Collector</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">CGI-BP Control</th>
              <th className="px-4 py-3">MMAS-8</th>
              <th className="px-4 py-3">QoL.BD Mean</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                  {section === 'completed'
                    ? completedRecords.length === 0
                      ? 'No completed patient interviews yet. Complete an interview to see it here.'
                      : 'No completed records match your filter.'
                    : draftRecords.length === 0
                    ? 'No incomplete drafts — everything is clean!'
                    : 'No incomplete drafts match your filter.'}
                </td>
              </tr>
            ) : (
              filtered.map((r) => {
                const cgi = computeCGIBP(r, cgiCutoff);
                const mmas = computeMMAS8(r);
                const qol = computeQoLBD(r);
                const canDelete = isAdmin || Boolean(currentUid && r.createdBy === currentUid);
                const isReadOnly = r.status === 'completed' && !isAdmin;
                const dups = duplicateMap.get(r.id) || [];
                const hasHighDup = dups.some((d) => d.level === 'high');
                return (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-bold text-slate-900">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span>{r.pt_id}</span>
                        {dups.length > 0 && (
                          <span
                            title={`Possible duplicate of: ${dups
                              .map((d) => `${d.record.pt_id} (${d.matchedFields.join(', ')})`)
                              .join(' | ')}`}
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                              hasHighDup
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            <AlertTriangle className="w-3 h-3" />
                            Matches {dups[0].record.pt_id}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-teal-50 text-teal-800 border border-teal-200/70">
                        {r.site_code}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{r.interviewer || '—'}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{r.interview_date || '—'}</td>
                    <td className="px-4 py-3 text-xs font-medium">{cgi.controlCatLabel}</td>
                    <td className="px-4 py-3 text-xs font-medium">
                      {mmas.total !== null ? `${mmas.total}/8` : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium">{qol.coreMean ?? '—'}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {section === 'drafts' && (
                          <button
                            type="button"
                            onClick={() => onEdit(r)}
                            className="px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-semibold flex items-center gap-1"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Resume
                          </button>
                        )}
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
                        {section === 'completed' && (
                          <button
                            onClick={() => onEdit(r)}
                            className="p-2 rounded-lg text-teal-700 hover:bg-teal-50"
                            title={isReadOnly ? 'View Finalized Record' : 'Edit Record'}
                          >
                            {isReadOnly ? <Eye className="w-4 h-4" /> : <Edit3 className="w-4 h-4" />}
                          </button>
                        )}
                        {canDelete && (
                          <button
                            onClick={() => onDelete(r)}
                            className="p-2 rounded-lg text-rose-600 hover:bg-rose-50"
                            title={section === 'drafts' ? 'Delete Incomplete Draft' : 'Delete Record'}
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
