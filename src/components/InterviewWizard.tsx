import React, { useState, useMemo } from 'react';
import {
  Activity, AlertTriangle, Brain, Briefcase, Check, CheckCircle2,
  ChevronDown, ChevronLeft, ChevronRight, ClipboardList, Clock, Eye,
  FileSpreadsheet, FileText, Heart, HeartPulse, Layers, ListChecks, Lock, Plus,
  RefreshCw, Save, ShieldCheck, Stethoscope, Trash2, User, Users, X,
} from 'lucide-react';
import {
  CGI_CHG_ANCHORS,
  CGI_SEV_ANCHORS,
  computeCGIBP,
  computeDelays,
  computeMMAS8,
  computeQoLBD,
  CORE_COMORBIDITIES,
  EXTENDED_COMORBIDITY_GROUPS,
  findPotentialDuplicates,
  generateNextId,
  JORDAN_CITIES,
  MAIN_INTERVIEWERS,
  MEDICATION_OPTIONS,
  MMAS8_ITEMS,
  MMAS8_Q8_OPTS,
  QOLBD_DOMAINS,
  REGIONS,
  SIDE_EFFECT_TAGS,
} from '../clinicalData';
import type { LangMode, ParticipantRecord, SiteConfig } from '../types';
import {
  ChoiceGrid,
  ConditionalCallout,
  QuestionRow,
  SubSectionCard,
  YesNoChoice,
} from './ClinicalPrimitives';

const WIZARD_STEPS = [
  { id: 0, short: '0', title: 'Eligibility & Consent', ar: 'الأهلية والموافقة' },
  { id: 1, short: '1', title: 'Demographics', ar: 'البيانات الديموغرافية' },
  { id: 2, short: '2', title: 'Bipolar Timeline & Clinical', ar: 'التاريخ المرضي والعلاجي' },
  { id: 3, short: '3', title: 'Medical Comorbidities', ar: 'الأمراض المزمنة' },
  { id: 4, short: '4', title: 'Psychosocial Factors', ar: 'العوامل النفسية والاجتماعية' },
  { id: 5, short: '5', title: 'CGI-BP Control Scale', ar: 'مقياس CGI-BP للسيطرة' },
  { id: 6, short: '6', title: 'MMAS-8 Adherence', ar: 'مقياس MMAS-8 للالتزام' },
  { id: 7, short: '7', title: 'QoL.BD (56-Item)', ar: 'جودة الحياة QoL.BD' },
];

interface InterviewWizardProps {
  draft: ParticipantRecord;
  updateDraft: (patch: Partial<ParticipantRecord>) => void;
  step: number;
  setStep: React.Dispatch<React.SetStateAction<number>>;
  langMode: LangMode;
  setLangMode: (mode: LangMode) => void;
  sites: SiteConfig[];
  existingRecords: ParticipantRecord[];
  cgiCutoff: number;
  lastSavedTime: string;
  isSavingCloud: boolean;
  readOnly: boolean;
  canEditPii: boolean;
  onAddStrobe: (entry: { site_code: string; interviewer: string; outcome: string }) => void;
  onFinish: (targetStatus: 'completed' | 'draft') => void;
  onFlushSave: () => void;
  onExit: () => void;
  onExportPatientExcel: (rec: ParticipantRecord) => Promise<void>;
  onDiscardDraft?: (rec: ParticipantRecord) => void;
}

export function InterviewWizard({
  draft,
  updateDraft,
  step,
  setStep,
  langMode,
  setLangMode,
  sites,
  existingRecords,
  cgiCutoff,
  lastSavedTime,
  isSavingCloud,
  readOnly,
  canEditPii,
  onAddStrobe,
  onFinish,
  onFlushSave,
  onExit,
  onExportPatientExcel,
  onDiscardDraft,
}: InterviewWizardProps) {
  const [openComorbGroup, setOpenComorbGroup] = useState<string | null>('neuro');
  const [exportingExcel, setExportingExcel] = useState(false);
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const [activeQolDomainIdx, setActiveQolDomainIdx] = useState(0);
  const [showAllQolDomains, setShowAllQolDomains] = useState(false);
  const [dismissedDupIds, setDismissedDupIds] = useState<string[]>([]);
  const [expandedDupId, setExpandedDupId] = useState<string | null>(null);

  const safeUpdate = (patch: Partial<ParticipantRecord>) => {
    if (readOnly) return;
    updateDraft(patch);
  };

  const isDuplicateId = useMemo(() => {
    return existingRecords.some(
      (r) => r.id !== draft.id && (r.pt_id || '').toLowerCase() === (draft.pt_id || '').toLowerCase()
    );
  }, [existingRecords, draft.id, draft.pt_id]);

  const potentialDuplicates = useMemo(
    () => findPotentialDuplicates(draft, existingRecords),
    [draft, existingRecords]
  );

  const activeDuplicates = useMemo(
    () => potentialDuplicates.filter((d) => !dismissedDupIds.includes(d.record.id)),
    [potentialDuplicates, dismissedDupIds]
  );

  const hasHighDuplicate = activeDuplicates.some((d) => d.level === 'high');

  const gatePassed =
    draft.inc_age18 &&
    draft.inc_bd_confirmed &&
    draft.inc_clinic &&
    draft.inc_capacity &&
    draft.exc_no_psychosis &&
    draft.exc_no_cognitive &&
    draft.exc_lang_ok &&
    draft.consent_agreed === 'yes';

  const delays = useMemo(() => computeDelays(draft), [draft]);
  const cgi = useMemo(() => computeCGIBP(draft, cgiCutoff), [draft, cgiCutoff]);
  const mmas = useMemo(() => computeMMAS8(draft), [draft]);
  const qol = useMemo(() => computeQoLBD(draft), [draft]);

  const stepStatus = useMemo(() => {
    const s0 = gatePassed ? 'complete' : 'in_progress';
    const s1 =
      draft.sex && draft.age && draft.marital_status && draft.employment
        ? 'complete'
        : draft.sex || draft.age
        ? 'in_progress'
        : 'pending';
    const s2 =
      draft.bd_type && draft.age_diagnosis && draft.on_bd_meds !== ''
        ? 'complete'
        : draft.bd_type
        ? 'in_progress'
        : 'pending';
    const s3 = 'in_progress';
    const s4 =
      draft.family_support && draft.social_problems !== ''
        ? 'complete'
        : draft.family_support
        ? 'in_progress'
        : 'pending';
    const s5 = draft.cgi_overall_sev ? 'complete' : draft.cgi_mania_sev ? 'in_progress' : 'pending';
    const s6 = mmas.total !== null ? 'complete' : 'pending';
    const s7 = qol.coreComplete ? 'complete' : qol.coreAnswered > 0 ? 'in_progress' : 'pending';
    return [s0, s1, s2, s3, s4, s5, s6, s7];
  }, [draft, gatePassed, mmas.total, qol.coreComplete, qol.coreAnswered]);

  const overallCompletionPct = useMemo(() => {
    const done = stepStatus.filter((s) => s === 'complete').length;
    return Math.round((done / WIZARD_STEPS.length) * 100);
  }, [stepStatus]);

  const handleSiteChange = (newSite: string) => {
    if (readOnly) return;
    const nextId = generateNextId(
      newSite,
      'main',
      sites,
      existingRecords.filter((r) => r.id !== draft.id)
    );
    safeUpdate({ study_phase: 'main', site_code: newSite, pt_id: nextId });
  };

  const activeQolDomains = useMemo(() => {
    return QOLBD_DOMAINS.filter((d) => {
      if (d.core) return true;
      if (d.key === 'work') return String(draft.qol_work_engaged) === '1';
      if (d.key === 'education') return String(draft.qol_edu_engaged) === '1';
      return false;
    });
  }, [draft.qol_work_engaged, draft.qol_edu_engaged]);

  const safeDomainIdx = Math.min(activeQolDomainIdx, Math.max(0, activeQolDomains.length - 1));

  const goToStep = (nextStep: number) => {
    if (!readOnly) onFlushSave();
    setStep(nextStep);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderDomainCard = (dom: (typeof QOLBD_DOMAINS)[number], idx: number) => {
    const answeredInDom = dom.items.filter((it) => draft.qol_items?.[it.id]).length;
    const domScore = qol.domainScores[dom.key];
    return (
      <div key={dom.key} className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
              {dom.core ? `Core Domain ${idx + 1} of 12` : 'Optional Domain'}
            </span>
            <h3 className="text-base font-bold text-slate-900">
              {dom.name}{' '}
              {langMode !== 'en' && (
                <span className="text-teal-800 font-normal text-sm ml-1.5">({dom.ar})</span>
              )}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                answeredInDom === 4
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {answeredInDom}/4
            </span>
            <span className="px-3 py-1 rounded-lg bg-teal-50 text-teal-900 border border-teal-200 text-xs font-bold">
              Score: {domScore ?? '—'} / 20
            </span>
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {dom.items.map((it, itemIdx) => (
            <div
              key={it.id}
              className="py-4 px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex-1 space-y-1">
                {langMode !== 'ar' && (
                  <div className="text-sm font-medium text-slate-800">
                    <span className="text-slate-400 text-xs font-bold mr-1.5">{itemIdx + 1}.</span>
                    Over the past 7 days, I have... <strong className="text-slate-950">{it.en}</strong>
                  </div>
                )}
                {(langMode === 'both' || langMode === 'ar') && (
                  <div
                    dir="rtl"
                    className={`text-right ${
                      langMode === 'ar'
                        ? 'text-sm font-semibold text-slate-900'
                        : 'text-xs text-teal-800 bg-teal-50/40 px-2.5 py-1 rounded-md border-r-2 border-teal-400'
                    }`}
                  >
                    {it.ar}
                  </div>
                )}
              </div>
              <div dir="ltr" className="flex items-center gap-1.5 shrink-0">
                {[1, 2, 3, 4, 5].map((score) => {
                  const active = Number(draft.qol_items?.[it.id]) === score;
                  return (
                    <button
                      key={score}
                      type="button"
                      disabled={readOnly}
                      onClick={() =>
                        safeUpdate({ qol_items: { ...draft.qol_items, [it.id]: score } })
                      }
                      className={`w-10 h-10 rounded-full font-bold text-sm border transition flex items-center justify-center disabled:opacity-60 ${
                        active
                          ? 'bg-teal-700 text-white border-teal-700 shadow-xs scale-105'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-teal-400 hover:bg-teal-50/40'
                      }`}
                    >
                      {score}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto pb-20">
      {readOnly && (
        <div className="mb-4 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <Lock className="w-4 h-4 shrink-0" />
            This participant record is finalized (Completed) and locked for IRB audit integrity. Only the Principal Investigator can modify completed records.
          </span>
          <button
            type="button"
            onClick={onExit}
            className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 hover:bg-amber-100 shrink-0"
          >
            Close
          </button>
        </div>
      )}

      {/* MOBILE / TABLET COLLAPSIBLE PROGRESS DRAWER */}
      <div className="lg:hidden mb-4 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <button
          type="button"
          onClick={() => setMobileRailOpen(!mobileRailOpen)}
          className="w-full px-4 py-3.5 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-0.5 rounded-md bg-teal-100 text-teal-800 text-xs font-bold">
              {draft.pt_id}
            </span>
            <span className="text-sm font-bold text-slate-900">
              Step {step}: {WIZARD_STEPS[step].title}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-teal-700">{overallCompletionPct}%</span>
            <ChevronDown
              className={`w-4 h-4 text-slate-500 transition-transform ${
                mobileRailOpen ? 'rotate-180' : ''
              }`}
            />
          </div>
        </button>

        {mobileRailOpen && (
          <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-3">
            <div className="inline-flex w-full rounded-xl bg-slate-100 p-1">
              {(
                [
                  { id: 'both', label: 'EN + AR' },
                  { id: 'en', label: 'EN' },
                  { id: 'ar', label: 'عربي' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setLangMode(m.id)}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition ${
                    langMode === m.id ? 'bg-white text-teal-800 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {WIZARD_STEPS.map((s) => {
                const disabled = s.id > 0 && !gatePassed;
                const active = step === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      goToStep(s.id);
                      setMobileRailOpen(false);
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold text-left border flex items-center gap-2 ${
                      active
                        ? 'bg-teal-700 text-white border-teal-700'
                        : disabled
                        ? 'bg-slate-50 text-slate-400 border-slate-100'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    <span className="opacity-70">{s.short}.</span>
                    <span className="truncate">{s.title}</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileRailOpen(false);
                if (!readOnly && draft.status !== 'draft') onFlushSave();
                onExit();
              }}
              className="w-full py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition"
            >
              {readOnly
                ? 'Back to Dashboard'
                : draft.status === 'draft'
                ? 'Exit Interview'
                : 'Save & Exit'}
            </button>
          </div>
        )}
      </div>

      {/* TWO-PANE WORKSPACE */}
      <div className="flex flex-col lg:flex-row items-start gap-6">
        {/* LEFT COMPACT STICKY STEP RAIL (DESKTOP) */}
        <aside className="hidden lg:flex flex-col w-72 shrink-0 sticky top-32 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 bg-slate-50/80 border-b border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-base font-bold text-slate-900">{draft.pt_id}</span>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-teal-100 text-teal-800">
                {draft.site_code}
              </span>
            </div>
            <div className="text-xs text-slate-500 flex items-center justify-between">
              <span>
                Site: <strong className="text-slate-700">{draft.site_code}</strong>
              </span>
              <span>{overallCompletionPct}% complete</span>
            </div>
            <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-teal-600 rounded-full transition-all"
                style={{ width: `${overallCompletionPct}%` }}
              />
            </div>

            <div className="inline-flex w-full rounded-xl bg-slate-200/70 p-1">
              {(
                [
                  { id: 'both', label: 'EN + AR' },
                  { id: 'en', label: 'EN' },
                  { id: 'ar', label: 'عربي' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setLangMode(m.id)}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition ${
                    langMode === m.id
                      ? 'bg-white text-teal-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <nav className="p-2.5 space-y-1">
            {WIZARD_STEPS.map((s) => {
              const disabled = s.id > 0 && !gatePassed;
              const active = step === s.id;
              const status = stepStatus[s.id];
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => goToStep(s.id)}
                  className={`w-full px-3 py-2.5 rounded-xl text-left transition flex items-center gap-3 ${
                    active
                      ? 'bg-teal-50 text-teal-900 font-bold border border-teal-200'
                      : disabled
                      ? 'text-slate-400 cursor-not-allowed'
                      : 'text-slate-700 hover:bg-slate-50 font-medium'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                      status === 'complete'
                        ? 'bg-emerald-100 text-emerald-700'
                        : active
                        ? 'bg-teal-700 text-white'
                        : status === 'in_progress'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {status === 'complete' ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : s.short}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs truncate">{langMode === 'ar' ? s.ar : s.title}</div>
                  </div>
                </button>
              );
            })}
          </nav>

          {activeDuplicates.length > 0 && (
            <div
              className={`mx-3 mb-2 p-2.5 rounded-xl border text-[11px] font-semibold flex items-center gap-2 ${
                hasHighDuplicate
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {activeDuplicates.length} possible duplicate{activeDuplicates.length > 1 ? 's' : ''} detected
              </span>
            </div>
          )}

          <div className="p-3 border-t border-slate-100 bg-slate-50/50 space-y-2">
            <button
              type="button"
              disabled={exportingExcel}
              onClick={async () => {
                setExportingExcel(true);
                try {
                  await onExportPatientExcel(draft);
                } finally {
                  setExportingExcel(false);
                }
              }}
              className="w-full py-2.5 px-3 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 text-emerald-900 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              {exportingExcel ? 'Exporting Excel...' : 'Export Patient (.xlsx)'}
            </button>
            <button
              type="button"
              onClick={() => {
                if (draft.status === 'completed' && !readOnly) onFlushSave();
                onExit();
              }}
              className="w-full py-2.5 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
            >
              <Save className="w-3.5 h-3.5" />{' '}
              {readOnly
                ? 'Back to Dashboard'
                : draft.status === 'draft'
                ? 'Exit Interview'
                : 'Save & Exit'}
            </button>
          </div>
        </aside>

        {/* RIGHT FOCUSED SINGLE-COLUMN FORM CANVAS */}
        <div className="flex-1 w-full max-w-3xl space-y-5">
          {/* LIVE SMART DUPLICATE DETECTOR ALERT */}
          {step >= 1 && activeDuplicates.length > 0 && (
            <div
              className={`rounded-2xl border p-4 shadow-xs space-y-3 ${
                hasHighDuplicate
                  ? 'bg-rose-50/90 border-rose-300 text-rose-950'
                  : 'bg-amber-50/90 border-amber-300 text-amber-950'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle
                    className={`w-5 h-5 shrink-0 mt-0.5 ${
                      hasHighDuplicate ? 'text-rose-600' : 'text-amber-600'
                    }`}
                  />
                  <div>
                    <div className="text-sm font-bold flex flex-wrap items-center gap-2">
                      <span>
                        {hasHighDuplicate
                          ? 'High Duplicate Risk Detected'
                          : 'Possible Duplicate Patient Detected'}
                      </span>
                      <span
                        dir="rtl"
                        className="text-xs font-semibold opacity-80"
                      >
                        تنبيه: احتمال تكرار مريض مسجّل مسبقاً
                      </span>
                    </div>
                    <p className="text-xs mt-0.5 opacity-90">
                      This patient matches {activeDuplicates.length} existing record
                      {activeDuplicates.length > 1 ? 's' : ''} already entered by your research team. Verify before continuing to avoid interviewing the same patient twice.
                    </p>
                  </div>
                </div>
                {!readOnly && draft.status === 'draft' && onDiscardDraft && (
                  <button
                    type="button"
                    onClick={() => onDiscardDraft(draft)}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Discard This Draft
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {activeDuplicates.slice(0, 3).map((dup) => {
                  const r = dup.record;
                  const isExpanded = expandedDupId === r.id;
                  const cgiMatch = computeCGIBP(r, cgiCutoff);
                  return (
                    <div
                      key={r.id}
                      className="rounded-xl bg-white border border-slate-200/90 p-3 space-y-2 text-slate-800"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">{r.pt_id}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              dup.level === 'high'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {dup.level === 'high' ? 'High Match' : 'Possible Match'}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              r.status === 'completed'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {r.status === 'completed' ? 'Completed' : 'In-Progress Draft'}
                          </span>
                          <span className="text-xs text-slate-500">
                            by <strong className="text-slate-700">{r.interviewer || 'Team member'}</strong> •{' '}
                            {r.site_code} • {r.interview_date || '—'}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setExpandedDupId(isExpanded ? null : r.id)}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-[11px] font-semibold flex items-center gap-1"
                          >
                            <Eye className="w-3 h-3" /> {isExpanded ? 'Hide Details' : 'Compare'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDismissedDupIds((prev) => [...prev, r.id])}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 text-[11px] font-semibold flex items-center gap-1"
                            title="Dismiss warning if this is a different person"
                          >
                            <X className="w-3 h-3" /> Not Same Person
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {dup.matchedFields.map((field) => (
                          <span
                            key={field}
                            className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-medium"
                          >
                            {field}
                          </span>
                        ))}
                      </div>

                      {isExpanded && (
                        <div className="pt-2 mt-1 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                          <div>
                            <span className="text-slate-400 block">Sex / Age</span>
                            <span className="font-semibold text-slate-800">
                              {String(r.sex) === '1' ? 'Male' : String(r.sex) === '2' ? 'Female' : '—'}, {r.age || '—'} yrs
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">City / Site</span>
                            <span className="font-semibold text-slate-800">
                              {r.city || '—'} ({r.site_code})
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">BD Subtype / Diag. Age</span>
                            <span className="font-semibold text-slate-800">
                              {String(r.bd_type) === '1' ? 'BD I' : String(r.bd_type) === '2' ? 'BD II' : '—'}
                              {r.age_diagnosis ? ` @ ${r.age_diagnosis}y` : ''}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">Medications / Control</span>
                            <span className="font-semibold text-slate-800">
                              {r.meds_list?.length ? r.meds_list.slice(0, 2).join(', ') : cgiMatch.controlCatLabel}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 0: ELIGIBILITY & CONSENT */}
          {step === 0 && (
            <>
              <SubSectionCard
                title="Gate 0: Inclusion & Exclusion Verification"
                subtitle="Confirm all 4 inclusion criteria and absence of all 3 exclusion criteria before consenting."
                icon={ShieldCheck}
                badge={gatePassed ? 'Gate Passed' : 'Required'}
              >
                <div className="p-6 space-y-5">
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                      Inclusion Criteria (All 4 Required)
                    </h4>
                    {(
                      [
                        { key: 'inc_age18', en: 'Adult aged ≥ 18 years', ar: 'بالغ عمره 18 سنة فأكثر' },
                        {
                          key: 'inc_bd_confirmed',
                          en: 'Confirmed BD I or BD II (DSM-5 / ICD-11)',
                          ar: 'تشخيص مؤكد لاضطراب ثنائي القطب (النوع الأول أو الثاني)',
                        },
                        {
                          key: 'inc_clinic',
                          en: 'Attending participating psychiatric outpatient clinic in Jordan',
                          ar: 'مراجع لعيادة الطب النفسي المشاركة في الأردن',
                        },
                        {
                          key: 'inc_capacity',
                          en: 'Able to provide informed consent',
                          ar: 'قادر على إعطاء الموافقة المستنيرة',
                        },
                      ] as const
                    ).map((item) => (
                      <label
                        key={item.key}
                        className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:border-teal-400 bg-white cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          disabled={readOnly}
                          checked={!!draft[item.key]}
                          onChange={(e) => safeUpdate({ [item.key]: e.target.checked })}
                          className="mt-0.5 w-5 h-5 accent-teal-700 rounded shrink-0"
                        />
                        <div className="flex-1">
                          <div className="text-sm font-medium text-slate-800">{item.en}</div>
                          {langMode !== 'en' && (
                            <div dir="rtl" className="text-xs text-teal-800 mt-1 text-right">
                              {item.ar}
                            </div>
                          )}
                        </div>
                      </label>
                    ))}
                  </div>

                  <div className="space-y-2.5 pt-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-rose-800">
                      Exclusion Check (Confirm NONE Present)
                    </h4>
                    {(
                      [
                        { key: 'exc_no_psychosis', en: 'NO acute psychosis', ar: 'لا يعاني من ذهان حاد حالياً' },
                        {
                          key: 'exc_no_cognitive',
                          en: 'NO severe cognitive impairment',
                          ar: 'لا يعاني من ضعف إدراكي شديد',
                        },
                        {
                          key: 'exc_lang_ok',
                          en: 'Speaks Arabic or English',
                          ar: 'يتحدث اللغة العربية أو الإنجليزية',
                        },
                      ] as const
                    ).map((item) => (
                      <label
                        key={item.key}
                        className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:border-rose-300 bg-white cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          disabled={readOnly}
                          checked={!!draft[item.key]}
                          onChange={(e) => safeUpdate({ [item.key]: e.target.checked })}
                          className="mt-0.5 w-5 h-5 accent-teal-700 rounded shrink-0"
                        />
                        <div className="flex-1">
                          <div className="text-sm font-medium text-slate-800">{item.en}</div>
                          {langMode !== 'en' && (
                            <div dir="rtl" className="text-xs text-rose-800 mt-1 text-right">
                              {item.ar}
                            </div>
                          )}
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              </SubSectionCard>

              <SubSectionCard
                title="IRB-JUH Informed Consent"
                subtitle="Read or explain voluntary participation and confidentiality to the patient."
                icon={FileText}
              >
                <div className="p-6 space-y-4">
                  <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                    You are invited to participate in the research study{' '}
                    <strong>
                      "Degree of Control and Quality of Life Among Patients with Bipolar Disorder in Jordan."
                    </strong>{' '}
                    Participation is completely voluntary. You may refuse or withdraw at any time without any effect on your medical care. All information is strictly confidential and handled under the Institutional Review Board of Jordan University Hospital (IRB-JUH).
                  </p>
                  {langMode !== 'en' && (
                    <p
                      dir="rtl"
                      className="text-sm text-teal-900 leading-relaxed bg-teal-50/50 p-3.5 rounded-xl border-r-2 border-teal-500 text-right"
                    >
                      أنت مدعو للمشاركة في دراسة بحثية حول درجة السيطرة وجودة الحياة لدى مرضى اضطراب ثنائي القطب في الأردن. مشاركتك طوعية بالكامل ويمكنك الرفض أو الانسحاب في أي وقت دون أي تأثير على رعايتك الطبية. تُعامل جميع المعلومات بسرية تامة وفقاً للجنة الأخلاقيات في مستشفى الجامعة الأردنية (IRB-JUH).
                    </p>
                  )}
                </div>
                <QuestionRow
                  num="0.1"
                  en="Do you voluntarily agree to participate in this study?"
                  ar="هل توافق طوعاً على المشاركة في هذه الدراسة؟"
                  langMode={langMode}
                  required
                >
                  <ChoiceGrid
                    cols={2}
                    langMode={langMode}
                    disabled={readOnly}
                    value={draft.consent_agreed}
                    onChange={(v) => safeUpdate({ consent_agreed: v })}
                    options={[
                      { val: 'yes', en: 'Yes, I agree to participate', ar: 'نعم، أوافق على المشاركة' },
                      { val: 'no', en: 'No, I do not agree', ar: 'لا، لا أوافق على المشاركة' },
                    ]}
                  />
                  {draft.consent_agreed === 'no' && (
                    <div className="mt-4 p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <span className="text-xs font-medium text-amber-900">
                        Consent declined. Progression is blocked per IRB-JUH protocol.
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onAddStrobe({
                            site_code: draft.site_code,
                            interviewer: draft.interviewer,
                            outcome: 'refused',
                          });
                          onExit();
                        }}
                        className="px-4 py-2 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 shrink-0"
                      >
                        Log Refusal in STROBE & Exit
                      </button>
                    </div>
                  )}
                </QuestionRow>
              </SubSectionCard>
            </>
          )}

          {/* STEP 1: DEMOGRAPHICS */}
          {step === 1 && (
            <>
              <SubSectionCard
                title="Session Details"
                subtitle="Site assignment, participant ID, interviewer, and interview timestamp."
                icon={ClipboardList}
              >
                <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1.5">
                      Primary Hospital / Site
                    </label>
                    <select
                      disabled={readOnly}
                      value={draft.site_code}
                      onChange={(e) => handleSiteChange(e.target.value)}
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm font-medium disabled:bg-slate-50"
                    >
                      {sites.map((s) => (
                        <option key={s.code} value={s.code}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1.5">
                      Participant ID (Auto-Generated)
                    </label>
                    <input
                      type="text"
                      disabled={readOnly}
                      maxLength={32}
                      value={draft.pt_id}
                      onChange={(e) =>
                        safeUpdate({
                          pt_id: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''),
                        })
                      }
                      className={`w-full h-11 px-3 rounded-xl border bg-white text-sm font-bold disabled:bg-slate-50 ${
                        isDuplicateId ? 'border-rose-500 text-rose-700' : 'border-slate-200 text-teal-800'
                      }`}
                    />
                    {isDuplicateId && (
                      <p className="text-xs text-rose-600 mt-1">Duplicate Participant ID detected!</p>
                    )}
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs font-semibold text-slate-600 block mb-1.5">
                      Interviewer Name
                    </label>
                    <select
                      disabled={readOnly}
                      value={
                        (MAIN_INTERVIEWERS as readonly string[]).includes(draft.interviewer)
                          ? draft.interviewer
                          : ''
                      }
                      onChange={(e) => safeUpdate({ interviewer: e.target.value })}
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm font-medium disabled:bg-slate-50"
                    >
                      <option value="">Select interviewer...</option>
                      {MAIN_INTERVIEWERS.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                    {readOnly &&
                      draft.interviewer &&
                      !(MAIN_INTERVIEWERS as readonly string[]).includes(draft.interviewer) && (
                        <p className="text-xs text-slate-500 mt-1">
                          Recorded interviewer: {draft.interviewer}
                        </p>
                      )}
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1.5">
                      Interview Date
                    </label>
                    <input
                      type="date"
                      disabled={readOnly}
                      value={draft.interview_date}
                      onChange={(e) => safeUpdate({ interview_date: e.target.value })}
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm disabled:bg-slate-50"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1.5">
                      Interview Time
                    </label>
                    <input
                      type="time"
                      disabled={readOnly}
                      value={draft.interview_time}
                      onChange={(e) => safeUpdate({ interview_time: e.target.value })}
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm disabled:bg-slate-50"
                    />
                  </div>
                </div>
              </SubSectionCard>

              <SubSectionCard
                title="Personal & Residence"
                subtitle="Core demographic identifiers and regional distribution."
                icon={User}
              >
                <QuestionRow num="1.1" en="Sex" ar="الجنس" langMode={langMode} required>
                  <ChoiceGrid
                    cols={2}
                    langMode={langMode}
                    disabled={readOnly}
                    value={draft.sex}
                    onChange={(v) => safeUpdate({ sex: v })}
                    options={[
                      { val: 1, en: 'Male', ar: 'ذكر' },
                      { val: 2, en: 'Female', ar: 'أنثى' },
                    ]}
                  />
                </QuestionRow>

                <QuestionRow num="1.2" en="Age (Years, ≥18)" ar="العمر (بالسنوات)" langMode={langMode} required>
                  <input
                    type="number"
                    disabled={readOnly}
                    min="18"
                    max="110"
                    placeholder="e.g., 34"
                    value={draft.age}
                    onChange={(e) => safeUpdate({ age: e.target.value })}
                    className="w-full sm:w-48 h-11 px-3.5 rounded-xl border border-slate-200 text-sm disabled:bg-slate-50"
                  />
                </QuestionRow>

                <QuestionRow num="1.3" en="City of Residence" ar="مدينة السكن" langMode={langMode}>
                  <input
                    list="jordan-cities"
                    disabled={readOnly}
                    maxLength={80}
                    value={draft.city}
                    onChange={(e) => safeUpdate({ city: e.target.value })}
                    placeholder="Select or type city (e.g., Amman)"
                    className="w-full sm:w-80 h-11 px-3.5 rounded-xl border border-slate-200 text-sm disabled:bg-slate-50"
                  />
                  <datalist id="jordan-cities">
                    {JORDAN_CITIES.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </QuestionRow>

                <QuestionRow num="1.4" en="Region (Current Residence)" ar="إقليم السكن الحالي" langMode={langMode}>
                  <ChoiceGrid
                    cols={3}
                    langMode={langMode}
                    disabled={readOnly}
                    value={draft.region_current}
                    onChange={(v) => safeUpdate({ region_current: v })}
                    options={REGIONS}
                  />
                </QuestionRow>

                <QuestionRow num="1.5" en="Region of Origin" ar="إقليم الأصل" langMode={langMode}>
                  <ChoiceGrid
                    cols={3}
                    langMode={langMode}
                    disabled={readOnly}
                    value={draft.region_origin}
                    onChange={(v) => safeUpdate({ region_origin: v })}
                    options={REGIONS}
                  />
                </QuestionRow>

                <QuestionRow
                  num="1.6"
                  en="Street Address (Optional Administrative Record)"
                  ar="العنوان السكني (اختياري للتوثيق الإداري فقط)"
                  langMode={langMode}
                  badge="PII — Isolated & Excluded from SPSS/R"
                >
                  {canEditPii ? (
                    <input
                      type="text"
                      disabled={readOnly}
                      maxLength={300}
                      value={draft.pii_address}
                      onChange={(e) => safeUpdate({ pii_address: e.target.value })}
                      placeholder="Neighborhood / Street (isolated in private_pii; never exported in CSV)"
                      className="w-full h-11 px-3.5 rounded-xl border border-amber-200 bg-amber-50/30 text-sm disabled:bg-slate-50"
                    />
                  ) : (
                    <div className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-500">
                      Protected PII — visible only to the collecting interviewer and Principal Investigator.
                    </div>
                  )}
                </QuestionRow>
              </SubSectionCard>

              <SubSectionCard
                title="Education & Household"
                subtitle="Marital status, living arrangement, literacy, and education."
                icon={Users}
              >
                <QuestionRow num="1.7" en="Marital Status" ar="الحالة الاجتماعية" langMode={langMode}>
                  <ChoiceGrid
                    cols={4}
                    langMode={langMode}
                    disabled={readOnly}
                    value={draft.marital_status}
                    onChange={(v) => safeUpdate({ marital_status: v })}
                    options={[
                      { val: 1, en: 'Single', ar: 'أعزب' },
                      { val: 2, en: 'Married', ar: 'متزوج' },
                      { val: 3, en: 'Divorced', ar: 'مطلق' },
                      { val: 4, en: 'Widowed', ar: 'أرمل' },
                    ]}
                  />
                  {String(draft.marital_status) === '2' && (
                    <ConditionalCallout title="Follow-up: Married">
                      <div className="text-sm font-semibold text-slate-800">Spouse Education Level</div>
                      <ChoiceGrid
                        cols={3}
                        langMode={langMode}
                        disabled={readOnly}
                        value={draft.spouse_edu}
                        onChange={(v) => safeUpdate({ spouse_edu: v })}
                        options={[
                          { val: 1, en: 'Illiterate', ar: 'أمي' },
                          { val: 2, en: '1st–9th class', ar: 'أساسي (1-9)' },
                          { val: 3, en: '10th–12th class', ar: 'ثانوي (توجيهي)' },
                          { val: 4, en: 'College', ar: 'كلية / دبلوم' },
                          { val: 5, en: 'University', ar: 'جامعي فأعلى' },
                        ]}
                      />
                    </ConditionalCallout>
                  )}
                </QuestionRow>

                <QuestionRow num="1.8" en="Living Status" ar="وضع السكن" langMode={langMode}>
                  <ChoiceGrid
                    cols={2}
                    langMode={langMode}
                    disabled={readOnly}
                    value={draft.living_status}
                    onChange={(v) => safeUpdate({ living_status: v })}
                    options={[
                      { val: 1, en: 'Living with spouse', ar: 'مع الزوج/الزوجة' },
                      { val: 2, en: 'Living with other family', ar: 'مع العائلة' },
                      { val: 3, en: 'Living with others', ar: 'مع آخرين' },
                      { val: 4, en: 'Living alone', ar: 'بمفرده' },
                    ]}
                  />
                </QuestionRow>

                <QuestionRow num="1.9" en="Children Under 18 at Home" ar="عدد الأطفال دون 18 عاماً في المنزل" langMode={langMode}>
                  <input
                    type="number"
                    disabled={readOnly}
                    min="0"
                    placeholder="0"
                    value={draft.children_u18}
                    onChange={(e) => safeUpdate({ children_u18: e.target.value })}
                    className="w-full sm:w-40 h-11 px-3.5 rounded-xl border border-slate-200 text-sm disabled:bg-slate-50"
                  />
                </QuestionRow>

                <QuestionRow num="1.10" en="Literacy Level" ar="مستوى القراءة والكتابة" langMode={langMode}>
                  <ChoiceGrid
                    cols={3}
                    langMode={langMode}
                    disabled={readOnly}
                    value={draft.literacy}
                    onChange={(v) => safeUpdate({ literacy: v })}
                    options={[
                      { val: 1, en: 'Can read & write', ar: 'يقرأ ويكتب' },
                      { val: 2, en: 'Read only', ar: 'يقرأ فقط' },
                      { val: 3, en: 'Cannot read/write', ar: 'لا يقرأ ولا يكتب' },
                    ]}
                  />
                </QuestionRow>

                <QuestionRow num="1.11" en="Highest Education Level" ar="أعلى مستوى تعليمي" langMode={langMode}>
                  <ChoiceGrid
                    cols={3}
                    langMode={langMode}
                    disabled={readOnly}
                    value={draft.education}
                    onChange={(v) => safeUpdate({ education: v })}
                    options={[
                      { val: 1, en: 'No school', ar: 'بدون تعليم مدرسي' },
                      { val: 2, en: '1st–9th class', ar: 'الصف 1–9' },
                      { val: 3, en: '10th–12th class', ar: 'الصف 10–12' },
                      { val: 4, en: 'College / Diploma', ar: 'كلية / دبلوم' },
                      { val: 5, en: 'University / Post-grad', ar: 'جامعي أو دراسات عليا' },
                    ]}
                  />
                </QuestionRow>
              </SubSectionCard>

              <SubSectionCard
                title="Work, Income & Insurance"
                subtitle="Employment impact, monthly income (JOD), and healthcare coverage."
                icon={Briefcase}
              >
                <QuestionRow num="1.12" en="Employment Status" ar="الحالة الوظيفية" langMode={langMode}>
                  <ChoiceGrid
                    cols={3}
                    langMode={langMode}
                    disabled={readOnly}
                    value={draft.employment}
                    onChange={(v) => safeUpdate({ employment: v })}
                    options={[
                      { val: 1, en: 'Employed - Full time', ar: 'موظف بدوام كامل' },
                      { val: 2, en: 'Employed - Part time', ar: 'موظف بدوام جزئي' },
                      { val: 3, en: 'Unemployed', ar: 'عاطل عن العمل' },
                      { val: 4, en: 'Housewife', ar: 'ربة منزل' },
                      { val: 5, en: 'Retired', ar: 'متقاعد' },
                    ]}
                  />
                  {(String(draft.employment) === '1' || String(draft.employment) === '2') && (
                    <ConditionalCallout title="Follow-up: Employed">
                      <label className="text-xs font-semibold text-slate-700 block">
                        Current Job / Occupation
                      </label>
                      <input
                        type="text"
                        disabled={readOnly}
                        maxLength={120}
                        value={draft.current_job}
                        onChange={(e) => safeUpdate({ current_job: e.target.value })}
                        placeholder="e.g., Teacher, Accountant"
                        className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-sm disabled:bg-slate-50"
                      />
                    </ConditionalCallout>
                  )}
                </QuestionRow>

                <QuestionRow num="1.13" en="Lost job after BD diagnosis?" ar="هل فقدت وظيفتك بعد التشخيص؟" langMode={langMode}>
                  <YesNoChoice
                    disabled={readOnly}
                    value={draft.lost_job}
                    onChange={(v) => safeUpdate({ lost_job: v })}
                    langMode={langMode}
                  />
                  {String(draft.lost_job) === '1' && (
                    <ConditionalCallout title="Follow-up: Job Loss">
                      <div className="text-sm font-semibold text-slate-800">
                        Did losing your job cause financial constraints?
                      </div>
                      <YesNoChoice
                        disabled={readOnly}
                        value={draft.lost_job_fin}
                        onChange={(v) => safeUpdate({ lost_job_fin: v })}
                        langMode={langMode}
                      />
                    </ConditionalCallout>
                  )}
                </QuestionRow>

                <QuestionRow num="1.14" en="Changed job after BD diagnosis?" ar="هل غيّرت وظيفتك بعد التشخيص؟" langMode={langMode}>
                  <YesNoChoice
                    disabled={readOnly}
                    value={draft.changed_job}
                    onChange={(v) => safeUpdate({ changed_job: v })}
                    langMode={langMode}
                  />
                  {String(draft.changed_job) === '1' && (
                    <ConditionalCallout title="Follow-up: Job Change">
                      <div className="text-sm font-semibold text-slate-800">
                        Did changing your job cause financial constraints?
                      </div>
                      <YesNoChoice
                        disabled={readOnly}
                        value={draft.changed_job_fin}
                        onChange={(v) => safeUpdate({ changed_job_fin: v })}
                        langMode={langMode}
                      />
                    </ConditionalCallout>
                  )}
                </QuestionRow>

                <QuestionRow num="1.15" en="Average Monthly Income (JOD)" ar="متوسط الدخل الشهري (دينار أردني)" langMode={langMode}>
                  <ChoiceGrid
                    cols={4}
                    langMode={langMode}
                    disabled={readOnly}
                    value={draft.income_jod}
                    onChange={(v) => safeUpdate({ income_jod: v })}
                    options={[
                      { val: 1, en: '< 300 JOD' },
                      { val: 2, en: '300 – 1000' },
                      { val: 3, en: '1000 – 2000' },
                      { val: 4, en: '≥ 2000 JOD' },
                    ]}
                  />
                </QuestionRow>

                <QuestionRow num="1.16" en="Type of Health Insurance" ar="نوع التأمين الصحي" langMode={langMode}>
                  <ChoiceGrid
                    cols={3}
                    langMode={langMode}
                    disabled={readOnly}
                    value={draft.insurance}
                    onChange={(v) => safeUpdate({ insurance: v })}
                    options={[
                      { val: 1, en: 'Ministry of Health', ar: 'وزارة الصحة' },
                      { val: 2, en: 'Military (RMS)', ar: 'عسكري' },
                      { val: 3, en: 'University (JUH)', ar: 'جامعي' },
                      { val: 4, en: 'Private', ar: 'خاص' },
                      { val: 5, en: 'Uninsured / Other', ar: 'غير مؤمّن / أخرى' },
                    ]}
                  />
                </QuestionRow>
              </SubSectionCard>
            </>
          )}

          {/* STEP 2: BIPOLAR TIMELINE & CLINICAL HISTORY */}
          {step === 2 && (
            <>
              <SubSectionCard
                title="Diagnosis & Clinical Timeline"
                subtitle="BD subtype and 4-milestone delay calculator (auto-validates chronology)."
                icon={Clock}
              >
                <QuestionRow num="2.1" en="Bipolar Disorder Subtype" ar="نوع اضطراب ثنائي القطب" langMode={langMode} required>
                  <ChoiceGrid
                    cols={3}
                    langMode={langMode}
                    disabled={readOnly}
                    value={draft.bd_type}
                    onChange={(v) => safeUpdate({ bd_type: v })}
                    options={[
                      { val: 1, en: 'Bipolar I (BD I)', ar: 'النوع الأول' },
                      { val: 2, en: 'Bipolar II (BD II)', ar: 'النوع الثاني' },
                      { val: 3, en: 'Unspecified', ar: 'غير محدد' },
                    ]}
                  />
                </QuestionRow>

                <div className="p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900">
                      2.2 Interactive Timeline Delay Calculator
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                      Current Age: {draft.age || '—'} yrs
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {(
                      [
                        { ageKey: 'age_first_symptoms', dateKey: 'date_first_symptoms', label: '1. First Symptoms', ar: 'بداية الأعراض' },
                        { ageKey: 'age_first_pres', dateKey: 'date_first_pres', label: '2. First Presentation', ar: 'أول مراجعة' },
                        { ageKey: 'age_diagnosis', dateKey: 'date_diagnosis', label: '3. BD Diagnosis', ar: 'تأكيد التشخيص' },
                        { ageKey: 'age_first_tx', dateKey: 'date_first_tx', label: '4. First Stabilizer', ar: 'بدء العلاج' },
                      ] as const
                    ).map((m) => (
                      <div key={m.ageKey} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                        <div className="text-xs font-bold text-slate-800">{m.label}</div>
                        {langMode !== 'en' && (
                          <div dir="rtl" className="text-[11px] text-teal-800 text-right">
                            {m.ar}
                          </div>
                        )}
                        <input
                          type="number"
                          disabled={readOnly}
                          step="0.5"
                          placeholder="Age (yrs)"
                          value={draft[m.ageKey]}
                          onChange={(e) => safeUpdate({ [m.ageKey]: e.target.value })}
                          className="w-full h-10 px-2.5 rounded-lg border border-slate-200 bg-white text-sm font-medium disabled:bg-slate-100"
                        />
                        <input
                          type="month"
                          disabled={readOnly}
                          value={draft[m.dateKey]}
                          onChange={(e) => safeUpdate({ [m.dateKey]: e.target.value })}
                          className="w-full h-9 px-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-600 disabled:bg-slate-100"
                        />
                      </div>
                    ))}
                  </div>

                  {delays.warnings.length > 0 && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-1">
                      {delays.warnings.map((w, i) => (
                        <div key={i} className="flex items-center gap-1.5 font-medium">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {w}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[
                      { label: 'Delay to Presentation', yrs: delays.presDelayYrs, mo: delays.presDelayMonths },
                      { label: 'Delay to Diagnosis', yrs: delays.diagDelayYrs, mo: delays.diagDelayMonths },
                      { label: 'Delay to Treatment', yrs: delays.txDelayYrs, mo: delays.txDelayMonths },
                    ].map((c) => (
                      <div
                        key={c.label}
                        className="p-3 rounded-xl bg-teal-50/70 border border-teal-200 flex items-center justify-between"
                      >
                        <span className="text-xs font-semibold text-teal-900">{c.label}</span>
                        <span className="text-sm font-bold text-teal-950">
                          {c.yrs !== null ? `${c.yrs}y (${c.mo}m)` : '—'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </SubSectionCard>

              <SubSectionCard
                title="Relapse, Hospitalization & Medications"
                subtitle="Recurrence frequency, inpatient admissions, and current pharmacotherapy."
                icon={HeartPulse}
              >
                <QuestionRow num="2.3" en="History of recurrence / relapse?" ar="هل حدثت انتكاسات سابقة؟" langMode={langMode}>
                  <YesNoChoice
                    disabled={readOnly}
                    value={draft.hx_recurrence}
                    onChange={(v) => safeUpdate({ hx_recurrence: v })}
                    langMode={langMode}
                  />
                  {String(draft.hx_recurrence) === '1' && (
                    <ConditionalCallout title="Follow-up: Recurrence">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="text-xs font-semibold text-slate-700 block mb-1">
                            Relapses in past 12 months
                          </label>
                          <input
                            type="number"
                            disabled={readOnly}
                            min="0"
                            value={draft.relapses_12m}
                            onChange={(e) => safeUpdate({ relapses_12m: e.target.value })}
                            className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-slate-700 block mb-1">
                            Most recent relapse (Month/Year)
                          </label>
                          <input
                            type="month"
                            disabled={readOnly}
                            value={draft.last_relapse_date}
                            onChange={(e) => safeUpdate({ last_relapse_date: e.target.value })}
                            className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
                          />
                        </div>
                      </div>
                    </ConditionalCallout>
                  )}
                </QuestionRow>

                <QuestionRow num="2.4" en="Ever hospitalized for Bipolar Disorder?" ar="هل تم إدخالك المستشفى بسبب اضطراب ثنائي القطب؟" langMode={langMode}>
                  <YesNoChoice
                    disabled={readOnly}
                    value={draft.ever_hospitalized}
                    onChange={(v) => safeUpdate({ ever_hospitalized: v })}
                    langMode={langMode}
                  />
                  {String(draft.ever_hospitalized) === '1' && (
                    <ConditionalCallout title="Follow-up: Hospitalization">
                      <label className="text-xs font-semibold text-slate-700 block mb-1">
                        Total number of hospitalizations
                      </label>
                      <input
                        type="number"
                        disabled={readOnly}
                        min="1"
                        value={draft.num_hospitalizations}
                        onChange={(e) => safeUpdate({ num_hospitalizations: e.target.value })}
                        className="w-full sm:w-48 h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
                      />
                    </ConditionalCallout>
                  )}
                </QuestionRow>

                <QuestionRow num="2.5" en="Currently taking prescribed BD medications?" ar="هل تتناول حالياً أدوية موصوفة لاضطراب ثنائي القطب؟" langMode={langMode}>
                  <YesNoChoice
                    disabled={readOnly}
                    value={draft.on_bd_meds}
                    onChange={(v) => safeUpdate({ on_bd_meds: v })}
                    langMode={langMode}
                  />
                  {String(draft.on_bd_meds) === '1' && (
                    <ConditionalCallout title="Follow-up: Current Pharmacotherapy">
                      <div>
                        <label className="text-xs font-semibold text-slate-700 block mb-2">
                          Select Current Medications (Multi-select)
                        </label>
                        <ChoiceGrid
                          multi
                          cols={3}
                          langMode="en"
                          disabled={readOnly}
                          value={draft.meds_list}
                          onChange={(v) => safeUpdate({ meds_list: v })}
                          options={MEDICATION_OPTIONS}
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                        <div>
                          <label className="text-xs font-semibold text-slate-700 block mb-1">
                            Duration on current regimen (Months)
                          </label>
                          <input
                            type="number"
                            disabled={readOnly}
                            min="0"
                            value={draft.meds_duration_months}
                            onChange={(e) => safeUpdate({ meds_duration_months: e.target.value })}
                            className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-slate-700 block mb-1">
                            Self-reported regularity
                          </label>
                          <select
                            disabled={readOnly}
                            value={draft.med_regularity}
                            onChange={(e) => safeUpdate({ med_regularity: e.target.value })}
                            className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
                          >
                            <option value="">Select...</option>
                            <option value="1">Always</option>
                            <option value="2">Sometimes</option>
                            <option value="3">Rarely</option>
                            <option value="4">Never</option>
                          </select>
                        </div>
                      </div>
                      <div className="pt-2 space-y-2">
                        <div className="text-xs font-semibold text-slate-700">
                          Experienced side effects from medications?
                        </div>
                        <YesNoChoice
                          disabled={readOnly}
                          value={draft.had_side_effects}
                          onChange={(v) => safeUpdate({ had_side_effects: v })}
                          langMode={langMode}
                        />
                        {String(draft.had_side_effects) === '1' && (
                          <div className="pt-2 space-y-2">
                            <ChoiceGrid
                              multi
                              cols={3}
                              langMode="en"
                              disabled={readOnly}
                              value={draft.side_effects_tags}
                              onChange={(v) => safeUpdate({ side_effects_tags: v })}
                              options={SIDE_EFFECT_TAGS}
                            />
                            <input
                              type="text"
                              disabled={readOnly}
                              maxLength={300}
                              placeholder="Other side effects..."
                              value={draft.side_effects_text}
                              onChange={(e) => safeUpdate({ side_effects_text: e.target.value })}
                              className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
                            />
                          </div>
                        )}
                      </div>
                    </ConditionalCallout>
                  )}
                </QuestionRow>
              </SubSectionCard>

              <SubSectionCard
                title="Psychiatric History, Family & Lifestyle"
                subtitle="Counseling, comorbid depression/anxiety, family history, and substance use."
                icon={Brain}
              >
                <QuestionRow num="2.6" en="Received psychological counseling after diagnosis?" ar="هل تلقيت استشارة نفسية بعد التشخيص؟" langMode={langMode}>
                  <YesNoChoice
                    disabled={readOnly}
                    value={draft.psych_counseling}
                    onChange={(v) => safeUpdate({ psych_counseling: v })}
                    langMode={langMode}
                  />
                </QuestionRow>

                <QuestionRow num="2.7" en="Participated in psychosocial support program?" ar="هل شاركت في برنامج دعم نفسي واجتماعي؟" langMode={langMode}>
                  <YesNoChoice
                    disabled={readOnly}
                    value={draft.psychosocial_prog}
                    onChange={(v) => safeUpdate({ psychosocial_prog: v })}
                    langMode={langMode}
                  />
                  {String(draft.psychosocial_prog) === '0' && (
                    <ConditionalCallout title="Follow-up">
                      <div className="text-sm font-semibold text-slate-800">
                        Were you offered such support?
                      </div>
                      <YesNoChoice
                        disabled={readOnly}
                        value={draft.psychosocial_offered}
                        onChange={(v) => safeUpdate({ psychosocial_offered: v })}
                        langMode={langMode}
                      />
                    </ConditionalCallout>
                  )}
                </QuestionRow>

                <QuestionRow num="2.8" en="Diagnosed with Depression?" ar="هل تم تشخيصك بالاكتئاب؟" langMode={langMode}>
                  <ChoiceGrid
                    cols={3}
                    langMode={langMode}
                    disabled={readOnly}
                    value={draft.hx_depression}
                    onChange={(v) => safeUpdate({ hx_depression: v })}
                    options={[
                      { val: 1, en: 'Prior to BD', ar: 'قبل التشخيص' },
                      { val: 2, en: 'After BD', ar: 'بعد التشخيص' },
                      { val: 0, en: 'Never', ar: 'أبداً' },
                    ]}
                  />
                </QuestionRow>

                <QuestionRow num="2.9" en="Diagnosed with Anxiety?" ar="هل تم تشخيصك بالقلق؟" langMode={langMode}>
                  <ChoiceGrid
                    cols={3}
                    langMode={langMode}
                    disabled={readOnly}
                    value={draft.hx_anxiety}
                    onChange={(v) => safeUpdate({ hx_anxiety: v })}
                    options={[
                      { val: 1, en: 'Prior to BD', ar: 'قبل التشخيص' },
                      { val: 2, en: 'After BD', ar: 'بعد التشخيص' },
                      { val: 0, en: 'Never', ar: 'أبداً' },
                    ]}
                  />
                </QuestionRow>

                <QuestionRow num="2.10" en="Any 1st- or 2nd-degree relatives with a mood disorder?" ar="هل يوجد أقارب من الدرجة الأولى أو الثانية لديهم اضطراب مزاجي؟" langMode={langMode}>
                  <YesNoChoice
                    disabled={readOnly}
                    value={draft.fam_hx_mood}
                    onChange={(v) => safeUpdate({ fam_hx_mood: v })}
                    langMode={langMode}
                  />
                  {String(draft.fam_hx_mood) === '1' && (
                    <ConditionalCallout title="Family History Details (Up to 5 Relatives)">
                      {(draft.relatives || []).map((rel, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-white border border-slate-200 grid grid-cols-2 sm:grid-cols-6 gap-2 items-end"
                        >
                          <div>
                            <label className="text-[11px] font-semibold text-slate-500">Degree</label>
                            <select
                              disabled={readOnly}
                              value={rel.degree}
                              onChange={(e) => {
                                const next = [...draft.relatives];
                                next[idx] = { ...rel, degree: e.target.value };
                                safeUpdate({ relatives: next });
                              }}
                              className="w-full h-9 px-2 rounded-lg border border-slate-200 text-xs"
                            >
                              <option value="1st">1st</option>
                              <option value="2nd">2nd</option>
                            </select>
                          </div>
                          <div>
                            <label className="text-[11px] font-semibold text-slate-500">Side</label>
                            <select
                              disabled={readOnly}
                              value={rel.side}
                              onChange={(e) => {
                                const next = [...draft.relatives];
                                next[idx] = { ...rel, side: e.target.value };
                                safeUpdate({ relatives: next });
                              }}
                              className="w-full h-9 px-2 rounded-lg border border-slate-200 text-xs"
                            >
                              <option value="Maternal">Maternal</option>
                              <option value="Paternal">Paternal</option>
                              <option value="N/A">N/A</option>
                            </select>
                          </div>
                          <div>
                            <label className="text-[11px] font-semibold text-slate-500">Sex</label>
                            <select
                              disabled={readOnly}
                              value={rel.sex}
                              onChange={(e) => {
                                const next = [...draft.relatives];
                                next[idx] = { ...rel, sex: e.target.value };
                                safeUpdate({ relatives: next });
                              }}
                              className="w-full h-9 px-2 rounded-lg border border-slate-200 text-xs"
                            >
                              <option value="Male">Male</option>
                              <option value="Female">Female</option>
                            </select>
                          </div>
                          <div>
                            <label className="text-[11px] font-semibold text-slate-500">Age Diag</label>
                            <input
                              type="number"
                              disabled={readOnly}
                              value={rel.age_diag}
                              onChange={(e) => {
                                const next = [...draft.relatives];
                                next[idx] = { ...rel, age_diag: e.target.value };
                                safeUpdate({ relatives: next });
                              }}
                              className="w-full h-9 px-2 rounded-lg border border-slate-200 text-xs"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] font-semibold text-slate-500">Disorder</label>
                            <input
                              type="text"
                              disabled={readOnly}
                              maxLength={60}
                              value={rel.disorder}
                              onChange={(e) => {
                                const next = [...draft.relatives];
                                next[idx] = { ...rel, disorder: e.target.value };
                                safeUpdate({ relatives: next });
                              }}
                              className="w-full h-9 px-2 rounded-lg border border-slate-200 text-xs"
                            />
                          </div>
                          <button
                            type="button"
                            disabled={readOnly}
                            onClick={() =>
                              safeUpdate({
                                relatives: draft.relatives.filter((_, i) => i !== idx),
                              })
                            }
                            className="h-9 px-2 rounded-lg bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 disabled:opacity-40"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                      {!readOnly && (draft.relatives || []).length < 5 && (
                        <button
                          type="button"
                          onClick={() =>
                            safeUpdate({
                              relatives: [
                                ...(draft.relatives || []),
                                { degree: '1st', side: 'Maternal', sex: 'Female', age_diag: '', disorder: 'BD' },
                              ],
                            })
                          }
                          className="px-4 py-2 rounded-xl bg-white border border-teal-300 text-teal-800 text-xs font-semibold hover:bg-teal-50 inline-flex items-center gap-1.5"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Relative ({(draft.relatives || []).length}/5)
                        </button>
                      )}
                    </ConditionalCallout>
                  )}
                </QuestionRow>

                {String(draft.sex) === '2' && (
                  <QuestionRow num="2.11" en="Female-Only Reproductive History" ar="التاريخ الإنجابي (للإناث فقط)" langMode={langMode}>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-semibold text-slate-700 block mb-1">
                          Parity (Births + Abortions)
                        </label>
                        <input
                          type="text"
                          disabled={readOnly}
                          maxLength={40}
                          placeholder="e.g., 3+1"
                          value={draft.female_parity}
                          onChange={(e) => safeUpdate({ female_parity: e.target.value })}
                          className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-slate-700 block mb-1">
                          Reached Menopause?
                        </label>
                        <YesNoChoice
                          disabled={readOnly}
                          value={draft.female_menopause}
                          onChange={(v) => safeUpdate({ female_menopause: v })}
                          langMode={langMode}
                        />
                      </div>
                    </div>
                    {String(draft.female_menopause) === '1' && (
                      <ConditionalCallout title="Follow-up: Menopause">
                        <label className="text-xs font-semibold text-slate-700 block mb-1">
                          Age at Menopause
                        </label>
                        <input
                          type="number"
                          disabled={readOnly}
                          value={draft.female_menopause_age}
                          onChange={(e) => safeUpdate({ female_menopause_age: e.target.value })}
                          className="w-full sm:w-40 h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
                        />
                      </ConditionalCallout>
                    )}
                  </QuestionRow>
                )}

                <QuestionRow num="2.12" en="Smoking Status" ar="حالة التدخين" langMode={langMode}>
                  <ChoiceGrid
                    cols={3}
                    langMode={langMode}
                    disabled={readOnly}
                    value={draft.smoking_status}
                    onChange={(v) => safeUpdate({ smoking_status: v })}
                    options={[
                      { val: 1, en: 'Current smoker', ar: 'مدخن حالي' },
                      { val: 2, en: 'Ex-smoker', ar: 'مدخن سابق' },
                      { val: 0, en: 'Never', ar: 'غير مدخن' },
                    ]}
                  />
                  {(String(draft.smoking_status) === '1' || String(draft.smoking_status) === '2') && (
                    <ConditionalCallout title="Follow-up: Smoking">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="text-xs font-semibold text-slate-700 block mb-1">
                            Cigarettes / day
                          </label>
                          <input
                            type="number"
                            disabled={readOnly}
                            value={draft.smoking_cigs_day}
                            onChange={(e) => safeUpdate({ smoking_cigs_day: e.target.value })}
                            className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-slate-700 block mb-1">
                            Started after BD diagnosis?
                          </label>
                          <YesNoChoice
                            disabled={readOnly}
                            value={draft.smoking_after_diag}
                            onChange={(v) => safeUpdate({ smoking_after_diag: v })}
                            langMode={langMode}
                          />
                        </div>
                      </div>
                    </ConditionalCallout>
                  )}
                </QuestionRow>

                <QuestionRow num="2.13" en="Alcohol Consumption" ar="تناول الكحول" langMode={langMode}>
                  <YesNoChoice
                    disabled={readOnly}
                    value={draft.alcohol_use}
                    onChange={(v) => safeUpdate({ alcohol_use: v })}
                    langMode={langMode}
                  />
                </QuestionRow>

                <QuestionRow num="2.14" en="Other Substance Use" ar="استخدام مواد أخرى" langMode={langMode}>
                  <YesNoChoice
                    disabled={readOnly}
                    value={draft.other_substances}
                    onChange={(v) => safeUpdate({ other_substances: v })}
                    langMode={langMode}
                  />
                </QuestionRow>
              </SubSectionCard>
            </>
          )}

          {/* STEP 3: MEDICAL COMORBIDITIES */}
          {step === 3 && (
            <>
              <SubSectionCard
                title="6 Core Chronic Conditions"
                subtitle="Indicate presence and duration for each core condition."
                icon={Stethoscope}
              >
                {CORE_COMORBIDITIES.map((c) => (
                  <div
                    key={c.key}
                    className="py-4 px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{c.en}</div>
                      {langMode !== 'en' && (
                        <div dir="rtl" className="text-xs text-teal-800 mt-0.5 text-right">
                          {c.ar}
                        </div>
                      )}
                    </div>
                    <div className="inline-flex rounded-xl bg-slate-100 p-1 shrink-0">
                      {[
                        { val: 0, label: 'No' },
                        { val: 1, label: '≤ 6 mo' },
                        { val: 2, label: '> 6 mo' },
                      ].map((opt) => {
                        const active = (draft.core_comorb?.[c.key] ?? 0) === opt.val;
                        return (
                          <button
                            key={opt.val}
                            type="button"
                            disabled={readOnly}
                            onClick={() =>
                              safeUpdate({
                                core_comorb: { ...draft.core_comorb, [c.key]: opt.val },
                              })
                            }
                            className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition disabled:opacity-60 ${
                              active
                                ? 'bg-teal-700 text-white shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
                <QuestionRow num="3.7" en="Other Chronic Diseases (Optional)" ar="أمراض مزمنة أخرى (اختياري)" langMode={langMode}>
                  <input
                    type="text"
                    disabled={readOnly}
                    maxLength={300}
                    value={draft.other_chronic_text}
                    onChange={(e) => safeUpdate({ other_chronic_text: e.target.value })}
                    placeholder="Leave blank if none"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm disabled:bg-slate-50"
                  />
                </QuestionRow>
              </SubSectionCard>

              <SubSectionCard
                title="Extended Medical & Psychiatric Checklist"
                subtitle="Expand relevant organ systems to record additional history."
                icon={ListChecks}
              >
                <div className="p-4 space-y-2.5">
                  {EXTENDED_COMORBIDITY_GROUPS.map((g) => {
                    const isOpen = openComorbGroup === g.id;
                    const selectedInGroup = g.items.filter((it) =>
                      (draft.ext_comorb || []).includes(it.key)
                    ).length;
                    return (
                      <div key={g.id} className="border border-slate-200 rounded-xl overflow-hidden">
                        <button
                          type="button"
                          onClick={() => setOpenComorbGroup(isOpen ? null : g.id)}
                          className="w-full px-4 py-3 bg-slate-50/80 flex items-center justify-between text-left"
                        >
                          <div>
                            <span className="text-sm font-bold text-slate-800">{g.title}</span>
                            {langMode !== 'en' && (
                              <span className="text-xs text-teal-800 ml-2">({g.titleAr})</span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            {selectedInGroup > 0 && (
                              <span className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 text-xs font-bold">
                                {selectedInGroup}
                              </span>
                            )}
                            <ChevronRight
                              className={`w-4 h-4 text-slate-500 transition-transform ${
                                isOpen ? 'rotate-90' : ''
                              }`}
                            />
                          </div>
                        </button>
                        {isOpen && (
                          <div className="p-3 bg-white grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {g.items.map((it) => {
                              const checked = (draft.ext_comorb || []).includes(it.key);
                              return (
                                <label
                                  key={it.key}
                                  className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-100 hover:bg-slate-50 cursor-pointer"
                                >
                                  <input
                                    type="checkbox"
                                    disabled={readOnly}
                                    checked={checked}
                                    onChange={() => {
                                      const arr = draft.ext_comorb || [];
                                      safeUpdate({
                                        ext_comorb: checked
                                          ? arr.filter((x) => x !== it.key)
                                          : [...arr, it.key],
                                      });
                                    }}
                                    className="mt-0.5 w-4 h-4 accent-teal-700"
                                  />
                                  <div>
                                    <div className="text-xs font-medium text-slate-800">{it.en}</div>
                                    {langMode !== 'en' && (
                                      <div dir="rtl" className="text-[11px] text-slate-500 text-right">
                                        {it.ar}
                                      </div>
                                    )}
                                  </div>
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </SubSectionCard>
            </>
          )}

          {/* STEP 4: PSYCHOSOCIAL FACTORS */}
          {step === 4 && (
            <SubSectionCard
              title="Psychosocial Support & Stressors"
              subtitle="Perceived support, social/financial strain, and recent life events."
              icon={Heart}
            >
              <QuestionRow
                num="4.1"
                en="Do you feel supported by your family and friends?"
                ar="هل تشعر بالدعم من عائلتك وأصدقائك؟"
                langMode={langMode}
              >
                <ChoiceGrid
                  cols={3}
                  langMode={langMode}
                  disabled={readOnly}
                  value={draft.family_support}
                  onChange={(v) => safeUpdate({ family_support: v })}
                  options={[
                    { val: 5, en: '5 - Strongly Agree', ar: '5 - أوافق بشدة' },
                    { val: 4, en: '4 - Agree', ar: '4 - أوافق' },
                    { val: 3, en: '3 - Neutral', ar: '3 - محايد' },
                    { val: 2, en: '2 - Disagree', ar: '2 - لا أوافق' },
                    { val: 1, en: '1 - Strongly Disagree', ar: '1 - لا أوافق بشدة' },
                  ]}
                />
              </QuestionRow>

              <QuestionRow num="4.2" en="Current social problems causing major stress?" ar="مشاكل اجتماعية حالية تسبب ضغطاً كبيراً؟" langMode={langMode}>
                <YesNoChoice
                  disabled={readOnly}
                  value={draft.social_problems}
                  onChange={(v) => safeUpdate({ social_problems: v })}
                  langMode={langMode}
                />
              </QuestionRow>

              <QuestionRow num="4.3" en="Financial difficulties affecting wellbeing?" ar="صعوبات مالية تؤثر على حياتك ورفاهك؟" langMode={langMode}>
                <YesNoChoice
                  disabled={readOnly}
                  value={draft.financial_difficulties}
                  onChange={(v) => safeUpdate({ financial_difficulties: v })}
                  langMode={langMode}
                />
              </QuestionRow>

              <QuestionRow num="4.4" en="Experienced stressful life events recently?" ar="هل مررت بأحداث حياتية ضاغطة مؤخراً؟" langMode={langMode}>
                <YesNoChoice
                  disabled={readOnly}
                  value={draft.recent_stressful_events}
                  onChange={(v) => safeUpdate({ recent_stressful_events: v })}
                  langMode={langMode}
                />
                {String(draft.recent_stressful_events) === '1' && (
                  <ConditionalCallout title="Follow-up: Stressful Events">
                    <input
                      type="text"
                      disabled={readOnly}
                      maxLength={300}
                      placeholder="Briefly specify stressful event(s)..."
                      value={draft.stressful_events_spec}
                      onChange={(e) => safeUpdate({ stressful_events_spec: e.target.value })}
                      className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-sm"
                    />
                  </ConditionalCallout>
                )}
              </QuestionRow>
            </SubSectionCard>
          )}

          {/* STEP 5: CGI-BP CONTROL SCALE */}
          {step === 5 && (
            <>
              <div
                className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
                  cgi.controlBin === 1
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : cgi.controlBin === 0
                    ? 'bg-rose-50 border-rose-200 text-rose-900'
                    : 'bg-slate-100 border-slate-200 text-slate-700'
                }`}
              >
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider opacity-75">
                    Computed Degree of Control
                  </div>
                  <div className="text-base font-bold">{cgi.controlCatLabel}</div>
                </div>
                <span className="px-3 py-1.5 rounded-xl bg-white/80 text-xs font-bold border border-black/5">
                  {cgi.controlBinLabel}
                </span>
              </div>

              <SubSectionCard
                title="CGI-BP: Severity of Illness (1–7)"
                subtitle="Select the rating (1 = Normal to 7 = Very severely ill) for each dimension."
                icon={Activity}
              >
                {(
                  [
                    { num: '5.1', key: 'cgi_mania_sev', en: 'Severity of Illness — Mania', ar: 'شدة المرض — الهوس', req: false },
                    { num: '5.2', key: 'cgi_dep_sev', en: 'Severity of Illness — Depression', ar: 'شدة المرض — الاكتئاب', req: false },
                    { num: '5.3', key: 'cgi_overall_sev', en: 'Severity of Illness — Overall Bipolar Illness (Primary)', ar: 'شدة المرض — اضطراب ثنائي القطب بشكل عام', req: true },
                  ] as const
                ).map((scale) => {
                  const selectedAnchor = CGI_SEV_ANCHORS.find(
                    (a) => String(a.score) === String(draft[scale.key])
                  );
                  return (
                    <QuestionRow
                      key={scale.key}
                      num={scale.num}
                      en={scale.en}
                      ar={scale.ar}
                      langMode={langMode}
                      required={scale.req}
                    >
                      <div dir="ltr" className="grid grid-cols-7 gap-1.5 sm:gap-2">
                        {CGI_SEV_ANCHORS.map((a) => {
                          const active = String(draft[scale.key]) === String(a.score);
                          return (
                            <button
                              key={a.score}
                              type="button"
                              disabled={readOnly}
                              onClick={() => safeUpdate({ [scale.key]: String(a.score) })}
                              className={`h-12 rounded-xl font-bold text-base border transition disabled:opacity-60 ${
                                active
                                  ? 'bg-teal-700 text-white border-teal-700 shadow-sm'
                                  : 'bg-white text-slate-700 border-slate-200 hover:border-teal-400 hover:bg-teal-50/40'
                              }`}
                            >
                              {a.score}
                            </button>
                          );
                        })}
                      </div>
                      <div className="mt-2.5 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-700 flex items-center justify-between gap-2">
                        {selectedAnchor ? (
                          <>
                            <span>
                              <strong className="text-teal-800">
                                {selectedAnchor.score} — {selectedAnchor.label}:
                              </strong>{' '}
                              {selectedAnchor.desc}
                            </span>
                            {langMode !== 'en' && (
                              <span dir="rtl" className="text-teal-800 font-semibold shrink-0">
                                {selectedAnchor.ar}
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="text-slate-400">
                            Tap a number (1–7) to view clinical anchor description.
                          </span>
                        )}
                      </div>
                    </QuestionRow>
                  );
                })}
              </SubSectionCard>

              <SubSectionCard
                title="CGI-BP: Change from Preceding Phase"
                subtitle="Rate clinical change compared to the patient's preceding phase (0 = N/A)."
                icon={RefreshCw}
              >
                <QuestionRow
                  num="5.4"
                  en="Change from Preceding Phase — Overall Bipolar Illness"
                  ar="التغيير مقارنة بالمرحلة السابقة — بشكل عام"
                  langMode={langMode}
                >
                  <div dir="ltr" className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                    {CGI_CHG_ANCHORS.map((a) => {
                      const active = String(draft.cgi_overall_chg) === String(a.score);
                      return (
                        <button
                          key={a.score}
                          type="button"
                          disabled={readOnly}
                          onClick={() => safeUpdate({ cgi_overall_chg: String(a.score) })}
                          className={`h-11 rounded-xl font-bold text-sm border transition disabled:opacity-60 ${
                            active
                              ? 'bg-slate-800 text-white border-slate-800'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                          }`}
                        >
                          {a.score}
                        </button>
                      );
                    })}
                  </div>
                  {(() => {
                    const chgAnchor = CGI_CHG_ANCHORS.find(
                      (a) => String(a.score) === String(draft.cgi_overall_chg)
                    );
                    return chgAnchor ? (
                      <div className="mt-2.5 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-700">
                        <strong>
                          {chgAnchor.score} — {chgAnchor.label}:
                        </strong>{' '}
                        {chgAnchor.desc}
                      </div>
                    ) : null;
                  })()}
                </QuestionRow>
              </SubSectionCard>
            </>
          )}

          {/* STEP 6: MMAS-8 ADHERENCE */}
          {step === 6 && (
            <>
              <div
                className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
                  mmas.cat === 3
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : mmas.cat === 2
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : mmas.cat === 1
                    ? 'bg-rose-50 border-rose-200 text-rose-900'
                    : 'bg-slate-100 border-slate-200 text-slate-700'
                }`}
              >
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider opacity-75">
                    MMAS-8 Medication Adherence
                  </div>
                  <div className="text-base font-bold">{mmas.label}</div>
                </div>
                <span className="px-3.5 py-1.5 rounded-xl bg-white/80 text-sm font-bold border border-black/5">
                  {mmas.total !== null ? `${mmas.total} / 8` : '— / 8'}
                </span>
              </div>

              <SubSectionCard
                title="Morisky Medication Adherence Scale (MMAS-8)"
                subtitle="Choose guided 8-item calculation or direct numeric entry from licensed paper forms."
                icon={CheckCircle2}
              >
                <div className="p-5 bg-slate-50/50">
                  <div className="inline-flex rounded-xl bg-slate-200/70 p-1">
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => safeUpdate({ mmas_mode: 'guided' })}
                      className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
                        draft.mmas_mode === 'guided' ? 'bg-white text-teal-800 shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      Guided 8-Item Calculator
                    </button>
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => safeUpdate({ mmas_mode: 'direct' })}
                      className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
                        draft.mmas_mode === 'direct' ? 'bg-white text-teal-800 shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      Direct Paper Score Entry
                    </button>
                  </div>
                </div>

                {draft.mmas_mode === 'direct' ? (
                  <QuestionRow
                    num="6.1"
                    en="Enter MMAS-8 Total Score (0.00 – 8.00)"
                    ar="أدخل مجموع نقاط مقياس الالتزام الدوائي (0 – 8)"
                    langMode={langMode}
                  >
                    <input
                      type="number"
                      disabled={readOnly}
                      step="0.25"
                      min="0"
                      max="8"
                      value={draft.mmas_direct_score}
                      onChange={(e) => safeUpdate({ mmas_direct_score: e.target.value })}
                      className="w-full sm:w-48 h-12 px-4 rounded-xl border border-slate-200 text-lg font-bold text-teal-900 disabled:bg-slate-50"
                    />
                  </QuestionRow>
                ) : (
                  MMAS8_ITEMS.map((it, idx) => (
                    <QuestionRow key={it.id} num={`6.${idx + 1}`} en={it.en} ar={it.ar} langMode={langMode}>
                      {it.type === 'yn' ? (
                        <ChoiceGrid
                          cols={2}
                          langMode={langMode}
                          disabled={readOnly}
                          value={draft.mmas_items?.[it.id]}
                          onChange={(v) =>
                            safeUpdate({ mmas_items: { ...draft.mmas_items, [it.id]: v } })
                          }
                          options={[
                            { val: 'yes', en: 'Yes', ar: 'نعم' },
                            { val: 'no', en: 'No', ar: 'لا' },
                          ]}
                        />
                      ) : (
                        <ChoiceGrid
                          cols={3}
                          langMode={langMode}
                          disabled={readOnly}
                          value={draft.mmas_items?.[it.id]}
                          onChange={(v) =>
                            safeUpdate({ mmas_items: { ...draft.mmas_items, [it.id]: v } })
                          }
                          options={MMAS8_Q8_OPTS}
                        />
                      )}
                    </QuestionRow>
                  ))
                )}
              </SubSectionCard>
            </>
          )}

          {/* STEP 7: QoL.BD 56-ITEM SCALE */}
          {step === 7 && (
            <div className="space-y-5">
              <SubSectionCard
                title="Optional QoL.BD Domains"
                subtitle="Enable Work and/or Education domains only if currently applicable."
                icon={Layers}
              >
                <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-800">
                      Engaged in paid or voluntary work?
                    </div>
                    <YesNoChoice
                      disabled={readOnly}
                      value={draft.qol_work_engaged}
                      onChange={(v) => safeUpdate({ qol_work_engaged: v })}
                      langMode={langMode}
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-800">
                      Engaged in educational activities?
                    </div>
                    <YesNoChoice
                      disabled={readOnly}
                      value={draft.qol_edu_engaged}
                      onChange={(v) => safeUpdate({ qol_edu_engaged: v })}
                      langMode={langMode}
                    />
                  </div>
                </div>
              </SubSectionCard>

              <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    QoL.BD Domain Navigator ({qol.coreAnswered}/48 Core Items)
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAllQolDomains(!showAllQolDomains)}
                    className="text-xs font-semibold text-teal-700 hover:text-teal-900"
                  >
                    {showAllQolDomains ? 'Switch to One Domain at a Time' : 'Show All Domains'}
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeQolDomains.map((dom, idx) => {
                    const cnt = dom.items.filter((it) => draft.qol_items?.[it.id]).length;
                    const active = !showAllQolDomains && safeDomainIdx === idx;
                    return (
                      <button
                        key={dom.key}
                        type="button"
                        onClick={() => {
                          setShowAllQolDomains(false);
                          setActiveQolDomainIdx(idx);
                        }}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition flex items-center gap-1.5 ${
                          active
                            ? 'bg-teal-700 text-white border-teal-700'
                            : cnt === 4
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-teal-400'
                        }`}
                      >
                        <span>{dom.name.replace(' (Optional)', '')}</span>
                        <span className="text-[10px] opacity-80">{cnt === 4 ? '✓' : `${cnt}/4`}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="sticky top-16 z-10 bg-slate-900 text-white rounded-xl px-4 py-2.5 shadow-sm flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-teal-300">Past 7 Days Scale:</span>
                <span>1 = Strongly Disagree • 2 = Disagree • 3 = Neutral • 4 = Agree • 5 = Strongly Agree</span>
              </div>

              {showAllQolDomains ? (
                <div className="space-y-5">
                  {activeQolDomains.map((dom, idx) => renderDomainCard(dom, idx))}
                </div>
              ) : (
                <>
                  {renderDomainCard(activeQolDomains[safeDomainIdx], safeDomainIdx)}
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      disabled={safeDomainIdx === 0}
                      onClick={() => setActiveQolDomainIdx((i) => Math.max(0, i - 1))}
                      className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold disabled:opacity-40"
                    >
                      ← Previous Domain
                    </button>
                    <span className="text-xs font-semibold text-slate-500">
                      Domain {safeDomainIdx + 1} of {activeQolDomains.length}
                    </span>
                    <button
                      type="button"
                      disabled={safeDomainIdx >= activeQolDomains.length - 1}
                      onClick={() =>
                        setActiveQolDomainIdx((i) => Math.min(activeQolDomains.length - 1, i + 1))
                      }
                      className="px-4 py-2 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold disabled:opacity-40"
                    >
                      Next Domain →
                    </button>
                  </div>
                </>
              )}

              <div className="p-4 rounded-2xl bg-teal-50/70 border border-teal-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-teal-900">Overall QoL.BD 12-Domain Core Score</div>
                  <div className="text-xs text-teal-700">Auto-computed from all 48 core items</div>
                </div>
                <div className="flex items-center gap-4 text-sm font-bold text-teal-950">
                  <span>Total: {qol.coreTotal ?? '—'} / 240</span>
                  <span>Mean: {qol.coreMean ?? '—'} / 5.00</span>
                </div>
              </div>
            </div>
          )}

          {/* STICKY STEP FOOTER */}
          <div className="sticky bottom-4 z-20 bg-white/95 backdrop-blur-xs rounded-2xl p-3.5 border border-slate-200 shadow-md flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => goToStep(Math.max(0, step - 1))}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs sm:text-sm font-semibold flex items-center gap-1.5 disabled:opacity-40 hover:bg-slate-50"
            >
              <ChevronLeft className="w-4 h-4" /> Previous Step
            </button>

            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
              {readOnly ? (
                <span className="text-amber-700 font-medium flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5" /> Completed (Read-Only)
                </span>
              ) : isSavingCloud ? (
                <span className="text-teal-700 font-medium">Syncing to Cloud Firestore...</span>
              ) : lastSavedTime ? (
                <span className="text-emerald-700 font-medium flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Synced {lastSavedTime}
                </span>
              ) : (
                <span>Cloud auto-save active</span>
              )}
            </div>

            {step < 7 ? (
              <button
                type="button"
                disabled={step === 0 && !gatePassed}
                onClick={() => goToStep(Math.min(7, step + 1))}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 disabled:opacity-40 shadow-xs"
              >
                Next Step <ChevronRight className="w-4 h-4" />
              </button>
            ) : readOnly ? (
              <button
                type="button"
                onClick={onExit}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs sm:text-sm font-semibold"
              >
                Done Viewing
              </button>
            ) : (
              <button
                type="button"
                disabled={isDuplicateId}
                onClick={() => onFinish('completed')}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 disabled:opacity-40 shadow-xs"
              >
                <CheckCircle2 className="w-4 h-4" /> Complete & Save Participant
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
