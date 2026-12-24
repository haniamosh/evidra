import React, { useState, useMemo } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Mail,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  buildNumericRow,
  computeCGIBP,
  computeDelays,
  computeMMAS8,
  computeQoLBD,
  csvEscape,
  downloadFile,
  generateNextId,
  generateRScript,
  generateSPSSSyntax,
} from '../clinicalData';
import type {
  MemberRole,
  ParticipantRecord,
  ResearcherMember,
  SiteConfig,
  StrobeLog,
  StudySettings,
  TeamInvite,
} from '../types';

interface SyncExportViewProps {
  records: ParticipantRecord[];
  strobeLogs: StrobeLog[];
  sites: SiteConfig[];
  settings: StudySettings;
  isAdmin: boolean;
  currentUid: string;
  teamMembers: ResearcherMember[];
  teamInvites: TeamInvite[];
  onSaveUserPrefs: (prefs: { defaultInterviewer: string; defaultSite: string }) => Promise<void>;
  onSaveStudyConfig: (cfg: {
    studyTitle: string;
    defaultSite: string;
    cgiCutoff: number;
    sites: SiteConfig[];
  }) => Promise<void>;
  onMergeBatch: (
    cleanNew: ParticipantRecord[],
    overwrites: ParticipantRecord[],
    newStrobe: StrobeLog[]
  ) => Promise<void>;
  onInviteColleague: (email: string, role: MemberRole, note: string) => Promise<void>;
  onDeleteInvite: (inviteId: string) => Promise<void>;
  onUpdateMember: (uid: string, patch: { status?: 'approved' | 'pending' | 'revoked'; role?: MemberRole }) => Promise<void>;
  onRemoveMember: (uid: string) => Promise<void>;
  onLoadDemo: () => void;
  onResetData: () => void;
  onExportCohortExcel: (subset: ParticipantRecord[], label: string) => Promise<void>;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

export function SyncExportView({
  records,
  strobeLogs,
  sites,
  settings,
  isAdmin,
  currentUid,
  teamMembers,
  teamInvites,
  onSaveUserPrefs,
  onSaveStudyConfig,
  onMergeBatch,
  onInviteColleague,
  onDeleteInvite,
  onUpdateMember,
  onRemoveMember,
  onLoadDemo,
  onResetData,
  onExportCohortExcel,
  showToast,
}: SyncExportViewProps) {
  const [exportPhase, setExportPhase] = useState<'main' | 'pilot' | 'all'>('main');
  const [exportingExcel, setExportingExcel] = useState(false);
  const [showSyntaxModal, setShowSyntaxModal] = useState(false);
  const [newSiteName, setNewSiteName] = useState('');
  const [newSitePrefix, setNewSitePrefix] = useState('');

  // Personal preferences local form state
  const [interviewerDraft, setInterviewerDraft] = useState(settings.defaultInterviewer);
  const [siteDraft, setSiteDraft] = useState(settings.defaultSite);
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Team invite form (PI)
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<MemberRole>('researcher');
  const [inviteNote, setInviteNote] = useState('');
  const [inviting, setInviting] = useState(false);

  const [mergePreview, setMergePreview] = useState<{
    cleanNew: ParticipantRecord[];
    conflicts: Array<{ incoming: ParticipantRecord; existingId: string; resolution: string }>;
    incomingStrobe: StrobeLog[];
    fileCount: number;
  } | null>(null);

  const exportTargetRecords = useMemo(() => {
    return records.filter((r) => {
      if (r.status !== 'completed') return false;
      if (exportPhase === 'main') return r.study_phase === 'main';
      if (exportPhase === 'pilot') return r.study_phase === 'pilot';
      return true;
    });
  }, [records, exportPhase]);

  const handleExportJSON = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'Degree of Control in Bipolar Patients (BD-Control Jordan)',
      records: records.map(({ pii_address: _stripPii, ...rest }) => rest),
      strobeLogs,
      sites,
    };
    downloadFile(
      JSON.stringify(payload, null, 2),
      `BD_Control_Jordan_Batch_${new Date().toISOString().slice(0, 10)}.json`,
      'application/json'
    );
    showToast('Exported de-identified JSON backup batch.');
  };

  const handleImportJSONFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const incomingRecords: ParticipantRecord[] = [];
    const incomingStrobe: StrobeLog[] = [];
    for (const f of files) {
      try {
        const txt = await f.text();
        const data = JSON.parse(txt);
        if (Array.isArray(data.records)) incomingRecords.push(...data.records);
        if (Array.isArray(data.strobeLogs)) incomingStrobe.push(...data.strobeLogs);
      } catch {
        showToast(`Failed to parse ${f.name}`, 'error');
      }
    }

    const existingByPtId = new Map(records.map((r) => [r.pt_id, r]));
    const conflicts = incomingRecords
      .filter((r) => existingByPtId.has(r.pt_id))
      .map((r) => ({
        incoming: r,
        existingId: existingByPtId.get(r.pt_id)!.id,
        resolution: 'keep_existing',
      }));
    const cleanNew = incomingRecords.filter((r) => !existingByPtId.has(r.pt_id));

    setMergePreview({ cleanNew, conflicts, incomingStrobe, fileCount: files.length });
    e.target.value = '';
  };

  const applyMerge = async () => {
    if (!mergePreview) return;
    const toCreate: ParticipantRecord[] = mergePreview.cleanNew.map((r, i) => ({
      ...r,
      id: `rec_imp_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
    }));
    const toOverwrite: ParticipantRecord[] = [];
    const workingList = [...records, ...toCreate];

    mergePreview.conflicts.forEach((c, idx) => {
      if (c.resolution === 'overwrite' && isAdmin) {
        toOverwrite.push({ ...c.incoming, id: c.existingId });
      } else if (c.resolution === 'keep_both') {
        const newId = generateNextId(c.incoming.site_code, c.incoming.study_phase, sites, workingList);
        const dup = {
          ...c.incoming,
          id: `rec_imp_dup_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
          pt_id: newId,
        };
        toCreate.push(dup);
        workingList.push(dup);
      }
    });

    const existingStrobeIds = new Set(strobeLogs.map((l) => l.id));
    const newStrobe = mergePreview.incomingStrobe.filter((l) => !existingStrobeIds.has(l.id));

    await onMergeBatch(toCreate, toOverwrite, newStrobe);
    setMergePreview(null);
  };

  const handleExportCodedCSV = () => {
    if (!exportTargetRecords.length) return showToast('No completed records in selected phase.', 'error');
    const rows = exportTargetRecords.map((r) => buildNumericRow(r, sites, settings.cgiCutoff));
    const headers = Object.keys(rows[0]) as Array<keyof (typeof rows)[0]>;
    const csv = [
      headers.join(','),
      ...rows.map((r) => headers.map((h) => csvEscape(r[h])).join(',')),
    ].join('\n');
    downloadFile(
      csv,
      `BD_Control_Jordan_SPSS_R_Coded_${exportPhase}_${new Date().toISOString().slice(0, 10)}.csv`
    );
    showToast(`Exported ${rows.length} de-identified records for SPSS v29 / R.`);
  };

  const handleExportLabeledCSV = () => {
    if (!exportTargetRecords.length) return showToast('No completed records in selected phase.', 'error');
    const headers = [
      'Participant_ID', 'Phase', 'Site', 'Sex', 'Age', 'BD_Subtype',
      'Diag_Delay_Months', 'CGI_BP_Overall', 'Control_Status',
      'MMAS8_Score', 'Adherence_Tier', 'QoLBD_Core_Total', 'QoLBD_Core_Mean',
    ];
    const lines = exportTargetRecords.map((r) => {
      const d = computeDelays(r);
      const c = computeCGIBP(r, settings.cgiCutoff);
      const m = computeMMAS8(r);
      const q = computeQoLBD(r);
      return [
        r.pt_id,
        r.study_phase,
        r.site_code,
        String(r.sex) === '1' ? 'Male' : String(r.sex) === '2' ? 'Female' : 'Missing',
        r.age || 'Missing',
        String(r.bd_type) === '1' ? 'BD I' : String(r.bd_type) === '2' ? 'BD II' : 'Unspecified',
        d.diagDelayMonths ?? 'Missing',
        r.cgi_overall_sev || 'Missing',
        c.controlCatLabel,
        m.total ?? 'Missing',
        m.label,
        q.coreTotal ?? 'Missing',
        q.coreMean ?? 'Missing',
      ]
        .map(csvEscape)
        .join(',');
    });
    downloadFile(
      [headers.join(','), ...lines].join('\n'),
      `BD_Control_Jordan_Labeled_${exportPhase}_${new Date().toISOString().slice(0, 10)}.csv`
    );
    showToast(`Exported ${exportTargetRecords.length} human-readable records.`);
  };

  const handleAddInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || !inviteEmail.includes('@')) {
      showToast('Enter a valid Google email address.', 'error');
      return;
    }
    setInviting(true);
    try {
      await onInviteColleague(inviteEmail.trim().toLowerCase(), inviteRole, inviteNote.trim());
      setInviteEmail('');
      setInviteNote('');
      setInviteRole('researcher');
    } finally {
      setInviting(false);
    }
  };

  const pendingMembers = teamMembers.filter((m) => m.status === 'pending');

  return (
    <div className="space-y-6">
      {/* RESEARCH TEAM & COLLEAGUE ACCESS (CLOUD FIRESTORE RBAC) */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-teal-700" /> Research Team & Colleague Access
            </h2>
            <p className="text-xs text-slate-500">
              All approved colleagues share live Cloud Firestore sync across tablets, phones, and laptops.
            </p>
          </div>
          {isAdmin && pendingMembers.length > 0 && (
            <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
              {pendingMembers.length} Pending Request{pendingMembers.length > 1 ? 's' : ''}
            </span>
          )}
        </div>

        {isAdmin ? (
          <div className="space-y-5">
            {/* Invite Form */}
            <form
              onSubmit={handleAddInvite}
              className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
            >
              <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <UserPlus className="w-4 h-4 text-teal-700" /> Pre-Approve a Colleague (Google Email)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="colleague@gmail.com"
                  className="md:col-span-5 h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                />
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as MemberRole)}
                  className="md:col-span-3 h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                >
                  <option value="researcher">Researcher / Collector</option>
                  <option value="pi">Co-PI (Admin)</option>
                </select>
                <input
                  type="text"
                  maxLength={120}
                  value={inviteNote}
                  onChange={(e) => setInviteNote(e.target.value)}
                  placeholder="Clinic / Note (optional)"
                  className="md:col-span-2 h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
                />
                <button
                  type="submit"
                  disabled={inviting}
                  className="md:col-span-2 h-10 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {inviting ? 'Inviting...' : '+ Invite'}
                </button>
              </div>
              <p className="text-[11px] text-slate-500">
                Once invited, your colleague simply opens the app link and clicks <strong>Sign in with Google</strong> to get immediate access.
              </p>
            </form>

            {/* Active Invites List */}
            {teamInvites.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Pre-Approved Email Invitations ({teamInvites.length})
                </div>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {teamInvites.map((inv) => (
                    <div
                      key={inv.id}
                      className="px-4 py-2.5 bg-white flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Mail className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                        <span className="font-semibold text-slate-800 truncate">{inv.email}</span>
                        <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 font-bold uppercase text-[10px]">
                          {inv.role}
                        </span>
                        {inv.note && <span className="text-slate-400">• {inv.note}</span>}
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteInvite(inv.id)}
                        className="text-rose-600 hover:text-rose-800 font-semibold"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Team Roster & Pending Approvals */}
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Registered Team Accounts ({teamMembers.length})
              </div>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {teamMembers.map((m) => {
                  const isSelf = m.uid === currentUid;
                  return (
                    <div
                      key={m.uid}
                      className="px-4 py-3 bg-white flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">{m.displayName}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              m.status === 'approved'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : m.status === 'pending'
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                          >
                            {m.status}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold uppercase">
                            {m.role === 'pi' ? 'PI / Admin' : 'Researcher'}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500">{m.contactEmail}</div>
                      </div>

                      {!isSelf && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {m.status !== 'approved' && (
                            <button
                              type="button"
                              onClick={() => onUpdateMember(m.uid, { status: 'approved' })}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                            >
                              Approve
                            </button>
                          )}
                          {m.status === 'approved' && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateMember(m.uid, { role: m.role === 'pi' ? 'researcher' : 'pi' })
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                            >
                              {m.role === 'pi' ? 'Set Researcher' : 'Promote to PI'}
                            </button>
                          )}
                          {m.status === 'approved' && (
                            <button
                              type="button"
                              onClick={() => onUpdateMember(m.uid, { status: 'revoked' })}
                              className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold"
                            >
                              Revoke
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onRemoveMember(m.uid)}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                            title="Remove member"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-teal-50/60 border border-teal-200 text-xs text-teal-900 flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
            <span>
              You are signed in as an approved <strong>Researcher</strong>. All interviews and STROBE logs you enter sync automatically to the shared Cloud Firestore database.
            </span>
          </div>
        )}
      </div>

      {/* SPSS v29 & R EXPORT SUITE */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">SPSS v29 & R Statistical Export Suite</h2>
            <p className="text-xs text-slate-500">
              Includes pre-computed delays, CGI-BP control, MMAS-8 tiers, QoL.BD domain scores, and explicit -99 / -88 missing codes.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
            <ShieldCheck className="w-4 h-4" /> De-Identified Export Active (PII Excluded)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <span className="text-xs font-bold text-slate-700">Export Dataset Filter:</span>
          {(
            [
              { id: 'main', label: 'Main Study Only (Default)' },
              { id: 'pilot', label: 'Pilot Phase Only' },
              { id: 'all', label: 'All Completed' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              onClick={() => setExportPhase(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                exportPhase === f.id
                  ? 'bg-teal-700 text-white border-teal-700'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
          <span className="text-xs text-slate-500 ml-auto font-medium">
            {exportTargetRecords.length} completed records ready
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            onClick={handleExportCodedCSV}
            className="min-h-[52px] px-4 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-xs"
          >
            <Download className="w-4 h-4" /> SPSS/R Coded CSV
          </button>
          <button
            onClick={handleExportLabeledCSV}
            className="min-h-[52px] px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-sm font-semibold flex items-center justify-center gap-2"
          >
            <FileText className="w-4 h-4" /> Human-Readable CSV
          </button>
          <button
            onClick={() => setShowSyntaxModal(true)}
            className="min-h-[52px] px-4 py-3 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-semibold flex items-center justify-center gap-2"
          >
            <Eye className="w-4 h-4" /> Codebook & SPSS/R Syntax
          </button>
        </div>
      </div>

      {/* EXCEL & JSON DATABASE BACKUP / BATCH MERGE INTO CLOUD FIRESTORE */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Excel & JSON Database Backup / Import</h2>
          <p className="text-xs text-slate-500">
            Download a structured, multi-sheet Excel backup template (.xlsx) containing all patients (completed & drafts), computed clinical scores, all 56 QoL.BD items, STROBE logs, and SPSS numeric codes—or export/import JSON archives.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={exportingExcel || records.length === 0}
            onClick={async () => {
              setExportingExcel(true);
              try {
                await onExportCohortExcel(records, 'Full_Database_Backup');
              } finally {
                setExportingExcel(false);
              }
            }}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-2 shadow-xs"
          >
            <FileSpreadsheet className="w-4 h-4" />
            {exportingExcel
              ? 'Building Excel Workbook...'
              : `Export Full Excel Backup (.xlsx • ${records.length} Patients)`}
          </button>
          <button
            onClick={handleExportJSON}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200 text-sm font-semibold flex items-center gap-2"
          >
            <Download className="w-4 h-4" /> Export Study Backup (.json)
          </button>
          <label className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold flex items-center gap-2 cursor-pointer">
            <Upload className="w-4 h-4" /> Import JSON Batches into Cloud
            <input type="file" multiple accept=".json" onChange={handleImportJSONFiles} className="hidden" />
          </label>
        </div>

        {mergePreview && (
          <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 space-y-3">
            <div className="text-sm font-bold text-amber-900">
              Import Preview ({mergePreview.fileCount} file(s)): {mergePreview.cleanNew.length} new records,{' '}
              {mergePreview.conflicts.length} ID conflict(s)
            </div>
            {mergePreview.conflicts.map((c, idx) => (
              <div
                key={idx}
                className="p-3 rounded-lg bg-white border border-amber-200 flex flex-wrap items-center justify-between gap-2"
              >
                <span className="text-xs font-bold text-slate-800">Duplicate ID: {c.incoming.pt_id}</span>
                <select
                  value={c.resolution}
                  onChange={(e) => {
                    const next = [...mergePreview.conflicts];
                    next[idx] = { ...c, resolution: e.target.value };
                    setMergePreview({ ...mergePreview, conflicts: next });
                  }}
                  className="h-9 px-2.5 rounded-lg border border-slate-200 text-xs font-semibold"
                >
                  <option value="keep_existing">Keep Existing Record</option>
                  {isAdmin && <option value="overwrite">Overwrite with Incoming (PI)</option>}
                  <option value="keep_both">Keep Both (Auto-Re-ID)</option>
                </select>
              </div>
            ))}
            <div className="flex gap-2">
              <button
                onClick={applyMerge}
                className="px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-semibold"
              >
                Confirm Cloud Import
              </button>
              <button
                onClick={() => setMergePreview(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* STUDY SETTINGS & SITES */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-5">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Settings className="w-5 h-5 text-teal-700" /> Study Settings & Sites
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-semibold text-slate-600">My Default Interviewer Name</label>
            <input
              type="text"
              maxLength={100}
              value={interviewerDraft}
              onChange={(e) => setInterviewerDraft(e.target.value)}
              className="mt-1 w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">My Default Primary Site</label>
            <select
              value={siteDraft}
              onChange={(e) => setSiteDraft(e.target.value)}
              className="mt-1 w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm"
            >
              {sites.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">
              CGI-BP Binary Controlled Cutoff (≤) {!isAdmin && '(PI Only)'}
            </label>
            <select
              disabled={!isAdmin}
              value={settings.cgiCutoff}
              onChange={(e) =>
                onSaveStudyConfig({
                  studyTitle: settings.studyTitle,
                  defaultSite: settings.defaultSite,
                  cgiCutoff: parseInt(e.target.value, 10),
                  sites,
                })
              }
              className="mt-1 w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm disabled:bg-slate-50"
            >
              <option value={2}>≤ 2 Controlled vs. ≥ 3 Poorly Controlled (Default)</option>
              <option value={3}>≤ 3 Controlled vs. ≥ 4 Poorly Controlled</option>
            </select>
          </div>
        </div>

        <div>
          <button
            type="button"
            disabled={savingPrefs}
            onClick={async () => {
              setSavingPrefs(true);
              try {
                await onSaveUserPrefs({
                  defaultInterviewer: interviewerDraft,
                  defaultSite: siteDraft,
                });
              } finally {
                setSavingPrefs(false);
              }
            }}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-50"
          >
            {savingPrefs ? 'Saving Preferences...' : 'Save My Collector Preferences'}
          </button>
        </div>

        {isAdmin && (
          <div className="pt-4 border-t border-slate-100">
            <label className="text-xs font-bold text-slate-700 block mb-2">
              Add Custom Participating Clinic (Shared Across Team)
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                maxLength={100}
                placeholder="Clinic Name (e.g., King Abdullah Univ. Hospital)"
                value={newSiteName}
                onChange={(e) => setNewSiteName(e.target.value)}
                className="flex-1 min-w-[200px] h-10 px-3 rounded-xl border border-slate-200 text-sm"
              />
              <input
                type="text"
                placeholder="Prefix (e.g., KAUH)"
                value={newSitePrefix}
                onChange={(e) =>
                  setNewSitePrefix(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 6))
                }
                className="w-32 h-10 px-3 rounded-xl border border-slate-200 text-sm font-bold"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newSiteName.trim() || !newSitePrefix.trim()) return;
                  if (sites.some((s) => s.code === newSitePrefix)) {
                    showToast(`Site prefix ${newSitePrefix} already exists.`, 'error');
                    return;
                  }
                  const updatedSites: SiteConfig[] = [
                    ...sites,
                    {
                      code: newSitePrefix,
                      name: newSiteName.trim(),
                      nameAr: '',
                      prefix: newSitePrefix,
                      builtIn: false,
                    },
                  ];
                  await onSaveStudyConfig({
                    studyTitle: settings.studyTitle,
                    defaultSite: settings.defaultSite,
                    cgiCutoff: settings.cgiCutoff,
                    sites: updatedSites,
                  });
                  setNewSiteName('');
                  setNewSitePrefix('');
                }}
                className="h-10 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
              >
                + Add Clinic
              </button>
            </div>
          </div>
        )}

        <div className="pt-4 border-t border-slate-100 flex flex-wrap justify-between gap-3">
          <button
            onClick={onLoadDemo}
            className="px-4 py-2.5 rounded-xl bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100 text-xs font-semibold flex items-center gap-1.5"
          >
            <Sparkles className="w-4 h-4" /> Load Demo Dataset (25 Synthetic Records)
          </button>
          {isAdmin && (
            <button
              onClick={onResetData}
              className="px-4 py-2.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 text-xs font-semibold flex items-center gap-1.5"
            >
              <Trash2 className="w-4 h-4" /> Reset / Clear All Shared Cloud Data
            </button>
          )}
        </div>
      </div>

      {showSyntaxModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[85vh] flex flex-col shadow-xl border border-slate-200">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">SPSS v29 Syntax & R Starter Script</h3>
              <button
                onClick={() => setShowSyntaxModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <span className="font-bold text-slate-800">SPSS v29 Syntax (.sps)</span>
                  <button
                    onClick={() =>
                      downloadFile(
                        generateSPSSSyntax(sites, settings.cgiCutoff),
                        'BD_Control_Jordan_Labels.sps',
                        'text/plain'
                      )
                    }
                    className="text-teal-700 font-semibold hover:underline"
                  >
                    Download .sps
                  </button>
                </div>
                <pre className="p-3 rounded-xl bg-slate-900 text-slate-100 overflow-x-auto font-mono text-[11px]">
                  {generateSPSSSyntax(sites, settings.cgiCutoff)}
                </pre>
              </div>
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <span className="font-bold text-slate-800">R Starter Import Script (.R)</span>
                  <button
                    onClick={() =>
                      downloadFile(generateRScript(), 'BD_Control_Jordan_Import.R', 'text/plain')
                    }
                    className="text-teal-700 font-semibold hover:underline"
                  >
                    Download .R
                  </button>
                </div>
                <pre className="p-3 rounded-xl bg-slate-900 text-slate-100 overflow-x-auto font-mono text-[11px]">
                  {generateRScript()}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
