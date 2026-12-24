import React, { useState, useEffect, useRef, useCallback } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  Timestamp,
  where,
} from 'firebase/firestore';
import {
  Activity,
  BarChart3,
  Brain,
  CheckCircle2,
  ClipboardList,
  Cloud,
  Database,
  LogOut,
  Users,
} from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import {
  BOOTSTRAP_PI_EMAIL,
  createEmptyRecord,
  DEFAULT_SITES,
  DEFAULT_STUDY_TITLE,
  generateDemoDataset,
  MAIN_INTERVIEWERS,
  STROBE_OUTCOMES,
  STUDY_ID,
} from './clinicalData';
import { exportCohortBackupToExcel, exportSinglePatientToExcel } from './excelExport';
import {
  batchImportRecordsAndStrobe,
  clearAllCloudStudyData,
  createParticipantRecord,
  createStrobeLog,
  deleteParticipantRecord,
  deleteResearcherMember,
  deleteTeamInvite,
  fromFirestoreParticipant,
  getParticipantPiiAddress,
  inviteColleague,
  requestTeamAccess,
  saveParticipantPiiAddress,
  saveStudyConfig,
  saveUserPreferences,
  syncUserAndMembership,
  updateParticipantRecord,
  updateResearcherMember,
} from './firestoreService';
import type {
  LangMode,
  MemberRole,
  ParticipantRecord,
  ResearcherMember,
  SiteConfig,
  StrobeLog,
  StudyPhase,
  StudySettings,
  TeamInvite,
  UserProfile,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { OperationsDashboard } from './components/OperationsDashboard';
import { InterviewWizard } from './components/InterviewWizard';
import { RegistryView } from './components/RegistryView';
import { AnalyticsView } from './components/AnalyticsView';
import { SyncExportView } from './components/SyncExportView';

function BDControlApp() {
  // Auth & Team Membership State
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [member, setMember] = useState<ResearcherMember | null>(null);
  const [authError, setAuthError] = useState('');
  const [requestingAccess, setRequestingAccess] = useState(false);

  // Shared Firestore State
  const [sites, setSites] = useState<SiteConfig[]>(DEFAULT_SITES);
  const [studyTitle, setStudyTitle] = useState(DEFAULT_STUDY_TITLE);
  const [cgiCutoff, setCgiCutoff] = useState(2);
  const [records, setRecords] = useState<ParticipantRecord[]>([]);
  const [strobeLogs, setStrobeLogs] = useState<StrobeLog[]>([]);
  const [teamMembers, setTeamMembers] = useState<ResearcherMember[]>([]);
  const [teamInvites, setTeamInvites] = useState<TeamInvite[]>([]);

  // Local UI Navigation & Draft State
  const [activeTab, setActiveTab] = useState<'dashboard' | 'interview' | 'registry' | 'analytics' | 'sync'>('dashboard');
  const [activeDraft, setActiveDraft] = useState<ParticipantRecord | null>(null);
  const [wizardStep, setWizardStep] = useState(0);
  const [langMode, setLangMode] = useState<LangMode>(() => {
    try {
      const saved = localStorage.getItem('bd_control_lang_mode');
      if (saved === 'en' || saved === 'ar' || saved === 'both') return saved;
    } catch {
      // Ignore storage restrictions
    }
    return 'both';
  });
  const [lastSavedTime, setLastSavedTime] = useState('');
  const [isSavingCloud, setIsSavingCloud] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);
  const [leaveDraftModal, setLeaveDraftModal] = useState<{
    targetTab: 'dashboard' | 'interview' | 'registry' | 'analytics' | 'sync';
  } | null>(null);
  const [leavingBusy, setLeavingBusy] = useState(false);

  // Refs for debounced cloud autosave without keystroke write storms
  const draftRef = useRef<ParticipantRecord | null>(null);
  const dirtyRef = useRef(false);
  const piiDirtyRef = useRef(false);
  const draftPersistedRef = useRef(false);
  const draftTouchedRef = useRef(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isAdmin = Boolean(
    user &&
      user.emailVerified &&
      ((user.email || '').toLowerCase() === BOOTSTRAP_PI_EMAIL ||
        (member?.role === 'pi' && member?.status === 'approved'))
  );
  const isApproved = Boolean(isAdmin || member?.status === 'approved');

  const savedDefaultInterviewer = profile?.defaultInterviewer || '';
  const validDefaultInterviewer = (MAIN_INTERVIEWERS as readonly string[]).includes(
    savedDefaultInterviewer
  )
    ? savedDefaultInterviewer
    : '';

  const settings: StudySettings = {
    studyTitle,
    defaultInterviewer: validDefaultInterviewer,
    defaultSite: profile?.defaultSite || 'JUH',
    cgiCutoff,
  };

  const showToast = useCallback((msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('bd_control_lang_mode', langMode);
    } catch {
      // Ignore
    }
  }, [langMode]);

  // 1. Firebase Auth Listener & Membership Bootstrap
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setAuthError('');
      if (!firebaseUser) {
        setUser(null);
        setProfile(null);
        setMember(null);
        setRecords([]);
        setStrobeLogs([]);
        setTeamMembers([]);
        setTeamInvites([]);
        setActiveDraft(null);
        setAuthReady(true);
        return;
      }

      setUser(firebaseUser);
      try {
        const res = await syncUserAndMembership(firebaseUser);
        setProfile(res.profile);
        setMember(res.member);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Unable to load researcher profile.');
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  // 2. Live Listener for Own Membership Doc (auto-unlocks pending colleagues when PI approves!)
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;
    const path = `researchers/${uid}`;
    const unsub = onSnapshot(
      doc(db, 'researchers', uid),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setMember({
            uid: d.uid || uid,
            displayName: d.displayName || '',
            contactEmail: d.contactEmail || '',
            role: d.role === 'pi' ? 'pi' : 'researcher',
            status: d.status,
            inviteId: d.inviteId || '',
          });
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, path);
      }
    );
    return unsub;
  }, [authReady, uid]);

  // 3. Live Shared Study Data Listeners (Gated strictly on authReady && isApproved)
  useEffect(() => {
    if (!authReady || !uid || !isApproved) return;

    const unsubs: Array<() => void> = [];

    // 3a. Shared Study Config
    const cfgPath = 'study_config/default';
    unsubs.push(
      onSnapshot(
        doc(db, 'study_config', 'default'),
        (snap) => {
          if (snap.exists()) {
            const d = snap.data();
            if (Array.isArray(d.sites) && d.sites.length) setSites(d.sites);
            if (typeof d.cgiCutoff === 'number') setCgiCutoff(d.cgiCutoff);
            if (typeof d.studyTitle === 'string' && d.studyTitle) setStudyTitle(d.studyTitle);
          }
        },
        (error) => {
          handleFirestoreError(error, OperationType.GET, cfgPath);
        }
      )
    );

    // 3b. Shared Clinical Participants (bounded query matching Pillar 8 security rule)
    const partPath = 'participants';
    const partQ = query(
      collection(db, partPath),
      where('study_id', '==', STUDY_ID),
      limit(600)
    );
    unsubs.push(
      onSnapshot(
        partQ,
        (snap) => {
          const loaded = snap.docs
            .map((d) => fromFirestoreParticipant(d.id, d.data()))
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setRecords(loaded);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, partPath);
        }
      )
    );

    // 3c. Shared STROBE Screening Logs (bounded query matching Pillar 8)
    const strobePath = 'strobe_logs';
    const strobeQ = query(
      collection(db, strobePath),
      where('study_id', '==', STUDY_ID),
      limit(1000)
    );
    unsubs.push(
      onSnapshot(
        strobeQ,
        (snap) => {
          const loaded: StrobeLog[] = snap.docs
            .map((d) => {
              const data = d.data();
              const ts =
                data.createdAt instanceof Timestamp
                  ? data.createdAt.toDate().toISOString()
                  : new Date().toISOString();
              return {
                id: data.id || d.id,
                timestamp: ts,
                site_code: data.site_code || 'JUH',
                interviewer: data.interviewer || '',
                outcome: data.outcome || 'consented',
                loggedBy: data.loggedBy || '',
              };
            })
            .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
          setStrobeLogs(loaded);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, strobePath);
        }
      )
    );

    // 3d. PI/Admin-only Team Management Listeners
    if (isAdmin) {
      const membersPath = 'researchers';
      unsubs.push(
        onSnapshot(
          query(collection(db, membersPath), where('study_id', '==', STUDY_ID), limit(100)),
          (snap) => {
            setTeamMembers(
              snap.docs.map((d) => {
                const data = d.data();
                return {
                  uid: data.uid || d.id,
                  displayName: data.displayName || 'Researcher',
                  contactEmail: data.contactEmail || '',
                  role: data.role === 'pi' ? 'pi' : 'researcher',
                  status: data.status || 'pending',
                  inviteId: data.inviteId || '',
                };
              })
            );
          },
          (error) => {
            handleFirestoreError(error, OperationType.LIST, membersPath);
          }
        )
      );

      const invitesPath = 'team_invites';
      unsubs.push(
        onSnapshot(
          query(collection(db, invitesPath), where('study_id', '==', STUDY_ID), limit(100)),
          (snap) => {
            setTeamInvites(
              snap.docs.map((d) => {
                const data = d.data();
                return {
                  id: d.id,
                  email: data.email || '',
                  role: data.role === 'pi' ? 'pi' : 'researcher',
                  note: data.note || '',
                  invitedBy: data.invitedBy || '',
                };
              })
            );
          },
          (error) => {
            handleFirestoreError(error, OperationType.LIST, invitesPath);
          }
        )
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, uid, isApproved, isAdmin]);

  // Flush debounced draft save to Cloud Firestore
  const flushDraftSave = useCallback(async () => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const current = draftRef.current;
    if (!current || !uid) return;
    if (!dirtyRef.current && !piiDirtyRef.current) return;

    const shouldSaveMain = dirtyRef.current;
    const shouldSavePii = piiDirtyRef.current;
    dirtyRef.current = false;
    piiDirtyRef.current = false;

    setIsSavingCloud(true);
    try {
      if (!draftPersistedRef.current) {
        await createParticipantRecord(current, uid);
        draftPersistedRef.current = true;
      } else if (shouldSaveMain) {
        await updateParticipantRecord(current, uid);
      }
      if (shouldSavePii) {
        await saveParticipantPiiAddress(current.id, current.pii_address, uid);
      }
      setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    } catch (err) {
      dirtyRef.current = shouldSaveMain;
      piiDirtyRef.current = shouldSavePii;
      showToast('Failed to sync draft to cloud. Please check permissions or connection.', 'error');
      throw err;
    } finally {
      setIsSavingCloud(false);
    }
  }, [uid, showToast]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  // Auth Actions
  const handleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      if (err?.code === 'auth/popup-closed-by-user') return;
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed. Please try again.');
    }
  };

  const handleSignOut = async () => {
    await flushDraftSave();
    await signOut(auth);
  };

  const handleRequestAccess = async () => {
    if (!user) return;
    setRequestingAccess(true);
    setAuthError('');
    try {
      const m = await requestTeamAccess(user);
      setMember(m);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not send request.');
    } finally {
      setRequestingAccess(false);
    }
  };

  // Interview Lifecycle Actions
  const startNewInterview = async (phase: StudyPhase = 'main', siteOverride?: string) => {
    if (!uid) return;
    await flushDraftSave();
    const site = siteOverride || settings.defaultSite || 'JUH';
    const newRec = createEmptyRecord(
      site,
      phase,
      sites,
      records,
      settings.defaultInterviewer,
      uid
    );
    draftRef.current = newRec;
    dirtyRef.current = false;
    piiDirtyRef.current = false;
    draftPersistedRef.current = false;
    draftTouchedRef.current = false;
    setActiveDraft(newRec);
    setWizardStep(0);
    setActiveTab('interview');
    setLastSavedTime('');
  };

  const openExistingInterview = async (rec: ParticipantRecord) => {
    await flushDraftSave();
    let piiAddr = '';
    if (isAdmin || rec.createdBy === uid) {
      piiAddr = await getParticipantPiiAddress(rec.id);
    }
    const hydrated: ParticipantRecord = { ...rec, pii_address: piiAddr };
    draftRef.current = hydrated;
    dirtyRef.current = false;
    piiDirtyRef.current = false;
    draftPersistedRef.current = true;
    draftTouchedRef.current = false;
    setActiveDraft(hydrated);
    setWizardStep(hydrated.consent_agreed === 'yes' ? 1 : 0);
    setActiveTab('interview');
  };

  const updateActiveDraft = (patch: Partial<ParticipantRecord>) => {
    draftTouchedRef.current = true;
    setActiveDraft((prev) => {
      if (!prev) return prev;
      const updated: ParticipantRecord = {
        ...prev,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      draftRef.current = updated;

      const keys = Object.keys(patch);
      if (keys.includes('pii_address')) {
        piiDirtyRef.current = true;
      }
      if (keys.some((k) => k !== 'pii_address')) {
        dirtyRef.current = true;
      }

      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        void flushDraftSave();
      }, 1500);

      return updated;
    });
  };

  const finishInterview = async (targetStatus: 'completed' | 'draft' = 'completed') => {
    if (!activeDraft || !uid) return;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const finalized: ParticipantRecord = {
      ...activeDraft,
      status: targetStatus,
      updatedAt: new Date().toISOString(),
    };
    draftRef.current = finalized;
    dirtyRef.current = false;
    setIsSavingCloud(true);
    try {
      if (!draftPersistedRef.current) {
        await createParticipantRecord(finalized, uid);
        draftPersistedRef.current = true;
      } else {
        await updateParticipantRecord(finalized, uid);
      }
      if (piiDirtyRef.current) {
        piiDirtyRef.current = false;
        await saveParticipantPiiAddress(finalized.id, finalized.pii_address, uid);
      }
      showToast(
        targetStatus === 'completed'
          ? `Synced completed record ${finalized.pt_id} to Cloud Firestore`
          : `Saved draft ${finalized.pt_id}`
      );
      draftRef.current = null;
      draftPersistedRef.current = false;
      draftTouchedRef.current = false;
      setActiveDraft(null);
      setActiveTab('registry');
    } finally {
      setIsSavingCloud(false);
    }
  };

  const addStrobeEntry = async (entry: { site_code: string; interviewer: string; outcome: string }) => {
    if (!uid) return;
    await createStrobeLog(entry, uid);
    showToast(
      `Synced STROBE screening: ${
        STROBE_OUTCOMES.find((o) => o.id === entry.outcome)?.label || entry.outcome
      }`
    );
  };

  const handleLoadDemo = async () => {
    if (!uid) return;
    const demo = generateDemoDataset(sites, records, uid);
    await batchImportRecordsAndStrobe(demo.records, [], demo.strobeLogs, uid);
    showToast('Loaded 25 synthetic Jordan clinical records + STROBE logs into Cloud Firestore.');
  };

  const handleDeleteRecord = (rec: ParticipantRecord) => {
    if (!isAdmin && (!uid || rec.createdBy !== uid)) {
      showToast('Only the Admin (PI) can delete records created by other team members.', 'error');
      return;
    }
    setConfirmDialog({
      title: `Delete ${rec.pt_id}?`,
      message:
        'This permanently removes this participant record from shared Cloud Firestore storage for all team members.',
      onConfirm: async () => {
        const isActiveUnpersisted = activeDraft?.id === rec.id && !draftPersistedRef.current;
        if (!isActiveUnpersisted) {
          await deleteParticipantRecord(rec.id);
        }
        if (activeDraft?.id === rec.id) {
          if (saveTimerRef.current) {
            clearTimeout(saveTimerRef.current);
            saveTimerRef.current = null;
          }
          dirtyRef.current = false;
          piiDirtyRef.current = false;
          draftPersistedRef.current = false;
          draftTouchedRef.current = false;
          draftRef.current = null;
          setActiveDraft(null);
          if (activeTab === 'interview') {
            setActiveTab('registry');
          }
        }
        setConfirmDialog(null);
        showToast(`Deleted ${rec.pt_id}.`);
      },
    });
  };

  const handleResetAll = () => {
    if (!isAdmin) return;
    setConfirmDialog({
      title: 'Clear All Shared Cloud Study Data?',
      message:
        'All participant interviews and STROBE screening logs in Cloud Firestore will be permanently erased for the entire research team. Export a JSON backup first if needed.',
      onConfirm: async () => {
        await clearAllCloudStudyData(
          records.map((r) => r.id),
          strobeLogs.map((l) => l.id)
        );
        draftRef.current = null;
        draftPersistedRef.current = false;
        draftTouchedRef.current = false;
        setActiveDraft(null);
        setConfirmDialog(null);
        showToast('Cleared all shared study data from Cloud Firestore.');
      },
    });
  };

  const requestLeaveInterview = (
    targetTab: 'dashboard' | 'interview' | 'registry' | 'analytics' | 'sync'
  ) => {
    if (activeDraft && activeDraft.status === 'draft') {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      if (draftTouchedRef.current) {
        setLeaveDraftModal({ targetTab });
        return;
      }
      // Untouched draft (user only looked around without clicking/entering anything): leave quietly
      dirtyRef.current = false;
      piiDirtyRef.current = false;
      draftRef.current = null;
      draftPersistedRef.current = false;
      draftTouchedRef.current = false;
      setActiveDraft(null);
      setActiveTab(targetTab);
      return;
    }
    if (activeTab === 'interview') {
      void flushDraftSave();
    }
    setActiveTab(targetTab);
  };

  const handleLeaveSaveAsDraft = async () => {
    if (!leaveDraftModal || !activeDraft) return;
    setLeavingBusy(true);
    try {
      if (!draftPersistedRef.current) {
        dirtyRef.current = true;
      }
      await flushDraftSave();
      const ptId = activeDraft.pt_id;
      const nextTab = leaveDraftModal.targetTab;
      draftRef.current = null;
      draftPersistedRef.current = false;
      draftTouchedRef.current = false;
      setActiveDraft(null);
      setLeaveDraftModal(null);
      setActiveTab(nextTab);
      showToast(`Saved ${ptId} in Incomplete Drafts.`);
    } finally {
      setLeavingBusy(false);
    }
  };

  const handleLeaveDeleteDraft = async () => {
    if (!leaveDraftModal || !activeDraft) return;
    if (!isAdmin && (!uid || activeDraft.createdBy !== uid)) {
      showToast('Only the Admin (PI) can delete records created by other team members.', 'error');
      return;
    }
    setLeavingBusy(true);
    try {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const ptId = activeDraft.pt_id;
      const recId = activeDraft.id;
      const nextTab = leaveDraftModal.targetTab;
      const wasPersisted = draftPersistedRef.current;
      dirtyRef.current = false;
      piiDirtyRef.current = false;
      if (wasPersisted) {
        await deleteParticipantRecord(recId);
      }
      draftRef.current = null;
      draftPersistedRef.current = false;
      draftTouchedRef.current = false;
      setActiveDraft(null);
      setLeaveDraftModal(null);
      setActiveTab(nextTab);
      showToast(`Deleted incomplete draft ${ptId}.`);
    } finally {
      setLeavingBusy(false);
    }
  };

  const handleExportPatientExcel = async (rec: ParticipantRecord) => {
    try {
      await exportSinglePatientToExcel(rec, sites, settings);
      showToast(`Exported structured Excel Case Report for ${rec.pt_id}.`);
    } catch (err) {
      showToast(
        err instanceof Error ? `Excel export failed: ${err.message}` : 'Excel export failed.',
        'error'
      );
    }
  };

  const handleExportCohortExcel = async (subset: ParticipantRecord[], label: string) => {
    if (!subset.length) {
      showToast('No patient records available to export.', 'error');
      return;
    }
    try {
      await exportCohortBackupToExcel(subset, strobeLogs, sites, settings, label);
      showToast(`Exported organized Excel backup (${subset.length} patients across 9 sheets).`);
    } catch (err) {
      showToast(
        err instanceof Error ? `Excel export failed: ${err.message}` : 'Excel export failed.',
        'error'
      );
    }
  };

  // Gate the app until authenticated & approved on the research team
  if (!authReady || !user || !isApproved) {
    return (
      <AuthGate
        user={user}
        member={member}
        authLoading={!authReady}
        authError={authError}
        requestingAccess={requestingAccess}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onRequestAccess={handleRequestAccess}
      />
    );
  }

  const pendingRequestCount = isAdmin
    ? teamMembers.filter((m) => m.status === 'pending').length
    : 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      {/* TOP APP BAR */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-teal-700 text-white flex items-center justify-center shadow-xs shrink-0">
                <Brain className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 truncate">
                    Evidra
                  </h1>
                  <span className="hidden sm:inline-block px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-bold shrink-0">
                    IRB-JUH
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 truncate hidden sm:block">
                  {studyTitle} • Multi-Site Clinical Research Suite
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                <Cloud className="w-3.5 h-3.5 text-emerald-600" />
                {isSavingCloud ? 'Syncing...' : 'Cloud Synced'}
              </span>

              {pendingRequestCount > 0 && (
                <button
                  onClick={() =>
                    activeTab === 'interview' ? requestLeaveInterview('sync') : setActiveTab('sync')
                  }
                  className="px-3 py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-semibold flex items-center gap-1.5"
                >
                  <Users className="w-3.5 h-3.5" /> {pendingRequestCount} pending
                </button>
              )}

              <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Researcher'}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full border border-slate-200 object-cover"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-teal-100 text-teal-800 text-xs font-bold flex items-center justify-center">
                    {(user.displayName || user.email || 'R')[0].toUpperCase()}
                  </div>
                )}
                <div className="hidden lg:block leading-tight max-w-[140px]">
                  <div className="text-xs font-bold text-slate-800 truncate">
                    {user.displayName || 'Researcher'}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">
                    {isAdmin ? 'PI / Admin' : 'Researcher'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  title="Sign out"
                  className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* PRIMARY NAVIGATION TABS */}
          <nav className="flex overflow-x-auto gap-1 -mb-px no-scrollbar">
            {(
              [
                { id: 'dashboard', label: 'Operations', icon: Activity },
                { id: 'interview', label: activeDraft ? 'Resume Interview' : 'New Interview', icon: ClipboardList },
                {
                  id: 'registry',
                  label: `Registry (${records.filter((r) => r.status === 'completed').length})`,
                  icon: Users,
                },
                { id: 'analytics', label: 'Analytics', icon: BarChart3 },
                { id: 'sync', label: 'Team, Sync & SPSS/R', icon: Database },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    if (tab.id === 'interview' && !activeDraft) {
                      void startNewInterview('main');
                    } else if (activeTab === 'interview' && tab.id !== 'interview') {
                      requestLeaveInterview(tab.id);
                    } else {
                      setActiveTab(tab.id);
                    }
                  }}
                  className={`px-4 py-3 text-xs sm:text-sm font-semibold whitespace-nowrap border-b-2 transition flex items-center gap-2 ${
                    active
                      ? 'border-teal-700 text-teal-800 bg-teal-50/40'
                      : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-4 h-4" /> {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* MAIN CONTENT AREA */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'dashboard' && (
          <OperationsDashboard
            records={records}
            sites={sites}
            onStartNew={() => void startNewInterview('main')}
            onLoadDemo={() => void handleLoadDemo()}
            onGoRegistry={() => setActiveTab('registry')}
          />
        )}

        {activeTab === 'interview' && activeDraft && (
          <InterviewWizard
            key={activeDraft.id}
            draft={activeDraft}
            updateDraft={updateActiveDraft}
            step={wizardStep}
            setStep={setWizardStep}
            langMode={langMode}
            setLangMode={setLangMode}
            sites={sites}
            existingRecords={records}
            cgiCutoff={cgiCutoff}
            lastSavedTime={lastSavedTime}
            isSavingCloud={isSavingCloud}
            readOnly={activeDraft.status === 'completed' && !isAdmin}
            canEditPii={Boolean(isAdmin || !activeDraft.createdBy || activeDraft.createdBy === uid)}
            onAddStrobe={(entry) => void addStrobeEntry(entry)}
            onFinish={(status) => void finishInterview(status)}
            onFlushSave={() => void flushDraftSave()}
            onExit={() => requestLeaveInterview('dashboard')}
            onExportPatientExcel={handleExportPatientExcel}
            onDiscardDraft={
              isAdmin || (Boolean(uid) && activeDraft.createdBy === uid)
                ? (rec) => {
                    handleDeleteRecord(rec);
                  }
                : undefined
            }
          />
        )}

        {activeTab === 'registry' && (
          <RegistryView
            records={records}
            cgiCutoff={cgiCutoff}
            currentUid={uid || ''}
            isAdmin={isAdmin}
            onEdit={(rec) => void openExistingInterview(rec)}
            onStartNew={() => void startNewInterview('main')}
            onDelete={handleDeleteRecord}
            onExportPatientExcel={handleExportPatientExcel}
            onExportCohortExcel={handleExportCohortExcel}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsView
            records={records}
            sites={sites}
            cgiCutoff={cgiCutoff}
            onLoadDemo={() => void handleLoadDemo()}
          />
        )}

        {activeTab === 'sync' && (
          <SyncExportView
            records={records}
            strobeLogs={strobeLogs}
            sites={sites}
            settings={settings}
            isAdmin={isAdmin}
            currentUid={uid || ''}
            teamMembers={teamMembers}
            teamInvites={teamInvites}
            onSaveUserPrefs={async (prefs) => {
              if (!uid) return;
              await saveUserPreferences(uid, prefs);
              setProfile((prev) => (prev ? { ...prev, ...prefs } : prev));
              showToast('Saved your collector preferences.');
            }}
            onSaveStudyConfig={async (cfg) => {
              if (!uid) return;
              await saveStudyConfig(uid, cfg);
              showToast('Updated shared study settings in Cloud Firestore.');
            }}
            onMergeBatch={async (cleanNew, overwrites, newStrobe) => {
              if (!uid) return;
              await batchImportRecordsAndStrobe(cleanNew, overwrites, newStrobe, uid);
              showToast(
                `Imported ${cleanNew.length} new records, ${overwrites.length} updates, and ${newStrobe.length} STROBE entries to Cloud Firestore.`
              );
            }}
            onInviteColleague={async (email, role, note) => {
              if (!uid) return;
              await inviteColleague(email, role, note, uid);
              showToast(`Invited ${email} to the research team.`);
            }}
            onDeleteInvite={async (inviteId) => {
              await deleteTeamInvite(inviteId);
              showToast('Removed invitation.');
            }}
            onUpdateMember={async (targetUid, patch) => {
              await updateResearcherMember(targetUid, patch);
              showToast('Updated researcher membership.');
            }}
            onRemoveMember={async (targetUid) => {
              await deleteResearcherMember(targetUid);
              showToast('Removed researcher from team.');
            }}
            onLoadDemo={() => void handleLoadDemo()}
            onResetData={handleResetAll}
            onExportCohortExcel={handleExportCohortExcel}
            showToast={showToast}
          />
        )}
      </main>

      {/* TOAST NOTIFICATION */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg text-sm font-semibold flex items-center gap-2 border ${
            toast.type === 'error'
              ? 'bg-rose-900 text-white border-rose-700'
              : 'bg-slate-900 text-white border-slate-700'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
          <span>{toast.msg}</span>
        </div>
      )}

      {/* LEAVE INCOMPLETE INTERVIEW MODAL (SAVE AS DRAFT vs DELETE) */}
      {leaveDraftModal && activeDraft && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Leave Incomplete Interview ({activeDraft.pt_id})?
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              This interview hasn&apos;t been completed yet. Would you like to save it in{' '}
              <strong className="text-slate-800">Incomplete Drafts</strong> to finish later, or delete it now?
            </p>
            <div className="flex flex-col sm:flex-row justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={leavingBusy}
                onClick={() => setLeaveDraftModal(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
              >
                Continue Interview
              </button>
              {(isAdmin || (Boolean(uid) && activeDraft.createdBy === uid)) && (
                <button
                  type="button"
                  disabled={leavingBusy}
                  onClick={() => void handleLeaveDeleteDraft()}
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {leavingBusy ? 'Deleting...' : 'Delete Draft'}
                </button>
              )}
              <button
                type="button"
                disabled={leavingBusy}
                onClick={() => void handleLeaveSaveAsDraft()}
                className="px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold disabled:opacity-50"
              >
                {leavingBusy ? 'Saving...' : 'Save as Incomplete Draft'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRMATION MODAL */}
      {confirmDialog && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <h3 className="text-base font-bold text-slate-900">{confirmDialog.title}</h3>
            <p className="text-sm text-slate-600">{confirmDialog.message}</p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setConfirmDialog(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={confirmDialog.onConfirm}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BDControlApp />
    </ErrorBoundary>
  );
}
