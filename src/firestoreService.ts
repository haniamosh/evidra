import type { User } from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  writeBatch,
  Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  BOOTSTRAP_PI_EMAIL,
  DEFAULT_SITES,
  DEFAULT_STUDY_TITLE,
  STUDY_ID,
} from './clinicalData';
import type {
  MemberRole,
  MemberStatus,
  ParticipantRecord,
  ResearcherMember,
  SiteConfig,
  StrobeLog,
  UserProfile,
} from './types';

// ============================================================================
// VALIDATION-SYNCHRONIZED SANITIZERS (MATCHES firebase-blueprint.json VERBATIM)
// ============================================================================

const clampStr = (v: unknown, max: number): string =>
  String(v ?? '').trim().slice(0, max);

const clampRawStr = (v: unknown, max: number): string =>
  String(v ?? '').slice(0, max);

export const sanitizeId = (id: string): string =>
  id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128) || `id_${Date.now()}`;

export const sanitizeCode = (code: string): string =>
  code.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 16) || 'JUH';

export const sanitizePtId = (ptId: string): string => {
  const cleaned = ptId.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
  return cleaned.length >= 2 ? cleaned : `PT-${Date.now().toString(36).slice(-4).toUpperCase()}`;
};

export function emailToInviteId(email: string): string {
  const normalized = email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
  return `inv_${normalized}`.slice(0, 128);
}

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

// ============================================================================
// PARTICIPANT SERIALIZER / DESERIALIZER (DE-IDENTIFIED SPLIT-COLLECTION)
// ============================================================================

export function toFirestoreParticipant(
  r: ParticipantRecord,
  actorUid: string,
  isCreate: boolean
): Record<string, unknown> {
  const safeId = sanitizeId(r.id);
  const payload: Record<string, unknown> = {
    pt_id: sanitizePtId(r.pt_id),
    study_phase: r.study_phase === 'pilot' ? 'pilot' : 'main',
    site_code: sanitizeCode(r.site_code),
    status: r.status === 'completed' ? 'completed' : 'draft',
    interviewer: clampRawStr(r.interviewer, 100),
    interview_date: clampRawStr(r.interview_date, 20),
    interview_time: clampRawStr(r.interview_time, 20),
    updatedBy: actorUid,
    updatedAt: serverTimestamp(),
    gate: {
      inc_age18: Boolean(r.inc_age18),
      inc_bd_confirmed: Boolean(r.inc_bd_confirmed),
      inc_clinic: Boolean(r.inc_clinic),
      inc_capacity: Boolean(r.inc_capacity),
      exc_no_psychosis: Boolean(r.exc_no_psychosis),
      exc_no_cognitive: Boolean(r.exc_no_cognitive),
      exc_lang_ok: Boolean(r.exc_lang_ok),
      consent_agreed: clampRawStr(r.consent_agreed, 10),
    },
    demographics: {
      sex: r.sex === '' ? '' : Number(r.sex),
      age: clampRawStr(r.age, 12),
      city: clampRawStr(r.city, 80),
      region_current: r.region_current === '' ? '' : Number(r.region_current),
      region_origin: r.region_origin === '' ? '' : Number(r.region_origin),
      marital_status: r.marital_status === '' ? '' : Number(r.marital_status),
      spouse_edu: r.spouse_edu === '' ? '' : Number(r.spouse_edu),
      living_status: r.living_status === '' ? '' : Number(r.living_status),
      literacy: r.literacy === '' ? '' : Number(r.literacy),
      education: r.education === '' ? '' : Number(r.education),
      employment: r.employment === '' ? '' : Number(r.employment),
      current_job: clampRawStr(r.current_job, 120),
      lost_job: r.lost_job === '' ? '' : Number(r.lost_job),
      lost_job_fin: r.lost_job_fin === '' ? '' : Number(r.lost_job_fin),
      changed_job: r.changed_job === '' ? '' : Number(r.changed_job),
      changed_job_fin: r.changed_job_fin === '' ? '' : Number(r.changed_job_fin),
      income_jod: r.income_jod === '' ? '' : Number(r.income_jod),
      insurance: r.insurance === '' ? '' : Number(r.insurance),
      children_u18: clampRawStr(r.children_u18, 12),
    },
    clinical: {
      bd_type: r.bd_type === '' ? '' : Number(r.bd_type),
      age_first_symptoms: clampRawStr(r.age_first_symptoms, 12),
      date_first_symptoms: clampRawStr(r.date_first_symptoms, 20),
      age_first_pres: clampRawStr(r.age_first_pres, 12),
      date_first_pres: clampRawStr(r.date_first_pres, 20),
      age_diagnosis: clampRawStr(r.age_diagnosis, 12),
      date_diagnosis: clampRawStr(r.date_diagnosis, 20),
      age_first_tx: clampRawStr(r.age_first_tx, 12),
      date_first_tx: clampRawStr(r.date_first_tx, 20),
      hx_recurrence: r.hx_recurrence === '' ? '' : Number(r.hx_recurrence),
      relapses_12m: clampRawStr(r.relapses_12m, 12),
      last_relapse_date: clampRawStr(r.last_relapse_date, 20),
      ever_hospitalized: r.ever_hospitalized === '' ? '' : Number(r.ever_hospitalized),
      num_hospitalizations: clampRawStr(r.num_hospitalizations, 12),
      on_bd_meds: r.on_bd_meds === '' ? '' : Number(r.on_bd_meds),
      meds_list: (Array.isArray(r.meds_list) ? r.meds_list : [])
        .map((m) => clampStr(m, 50))
        .slice(0, 15),
      meds_duration_months: clampRawStr(r.meds_duration_months, 12),
      med_regularity: r.med_regularity === '' ? '' : Number(r.med_regularity),
      had_side_effects: r.had_side_effects === '' ? '' : Number(r.had_side_effects),
      side_effects_tags: (Array.isArray(r.side_effects_tags) ? r.side_effects_tags : [])
        .map((t) => clampStr(t, 50))
        .slice(0, 15),
      side_effects_text: clampRawStr(r.side_effects_text, 300),
      psych_counseling: r.psych_counseling === '' ? '' : Number(r.psych_counseling),
      psychosocial_prog: r.psychosocial_prog === '' ? '' : Number(r.psychosocial_prog),
      psychosocial_offered: r.psychosocial_offered === '' ? '' : Number(r.psychosocial_offered),
      hx_depression: r.hx_depression === '' ? '' : Number(r.hx_depression),
      hx_anxiety: r.hx_anxiety === '' ? '' : Number(r.hx_anxiety),
      fam_hx_mood: r.fam_hx_mood === '' ? '' : Number(r.fam_hx_mood),
      relatives: (Array.isArray(r.relatives) ? r.relatives : []).slice(0, 5).map((rel) => ({
        degree: clampStr(rel.degree, 20),
        side: clampStr(rel.side, 20),
        sex: clampStr(rel.sex, 20),
        age_diag: clampRawStr(rel.age_diag, 12),
        disorder: clampStr(rel.disorder, 60),
      })),
      female_parity: clampRawStr(r.female_parity, 40),
      female_menopause: r.female_menopause === '' ? '' : Number(r.female_menopause),
      female_menopause_age: clampRawStr(r.female_menopause_age, 12),
      smoking_status: r.smoking_status === '' ? '' : Number(r.smoking_status),
      smoking_cigs_day: clampRawStr(r.smoking_cigs_day, 12),
      smoking_after_diag: r.smoking_after_diag === '' ? '' : Number(r.smoking_after_diag),
      alcohol_use: r.alcohol_use === '' ? '' : Number(r.alcohol_use),
      other_substances: r.other_substances === '' ? '' : Number(r.other_substances),
    },
    comorbidities: {
      core_comorb: {
        arthritis: Number(r.core_comorb?.arthritis ?? 0),
        diabetes: Number(r.core_comorb?.diabetes ?? 0),
        migraine: Number(r.core_comorb?.migraine ?? 0),
        heart: Number(r.core_comorb?.heart ?? 0),
        hypertension: Number(r.core_comorb?.hypertension ?? 0),
        low_back_pain: Number(r.core_comorb?.low_back_pain ?? 0),
      },
      other_chronic_text: clampRawStr(r.other_chronic_text, 300),
      ext_comorb: (Array.isArray(r.ext_comorb) ? r.ext_comorb : [])
        .map((e) => clampStr(e, 40))
        .slice(0, 35),
    },
    psychosocial: {
      family_support: r.family_support === '' ? '' : Number(r.family_support),
      social_problems: r.social_problems === '' ? '' : Number(r.social_problems),
      financial_difficulties: r.financial_difficulties === '' ? '' : Number(r.financial_difficulties),
      recent_stressful_events:
        r.recent_stressful_events === '' ? '' : Number(r.recent_stressful_events),
      stressful_events_spec: clampRawStr(r.stressful_events_spec, 300),
    },
    scales: {
      cgi_mania_sev: r.cgi_mania_sev === '' ? '' : String(r.cgi_mania_sev),
      cgi_dep_sev: r.cgi_dep_sev === '' ? '' : String(r.cgi_dep_sev),
      cgi_overall_sev: r.cgi_overall_sev === '' ? '' : String(r.cgi_overall_sev),
      cgi_overall_chg: r.cgi_overall_chg === '' ? '' : String(r.cgi_overall_chg),
      mmas_mode: r.mmas_mode === 'direct' ? 'direct' : 'guided',
      mmas_direct_score: clampRawStr(r.mmas_direct_score, 12),
      mmas_items: r.mmas_items || {},
      qol_work_engaged: r.qol_work_engaged === '' ? '' : Number(r.qol_work_engaged),
      qol_edu_engaged: r.qol_edu_engaged === '' ? '' : Number(r.qol_edu_engaged),
      qol_items: r.qol_items || {},
    },
  };

  if (isCreate) {
    payload.id = safeId;
    payload.study_id = STUDY_ID;
    payload.createdBy = actorUid;
    payload.createdAt = serverTimestamp();
  }

  return payload;
}

export function fromFirestoreParticipant(
  docId: string,
  data: Record<string, any>
): ParticipantRecord {
  const g = data.gate || {};
  const d = data.demographics || {};
  const c = data.clinical || {};
  const cm = data.comorbidities || {};
  const p = data.psychosocial || {};
  const s = data.scales || {};

  return {
    id: data.id || docId,
    createdAt: tsToIso(data.createdAt),
    updatedAt: tsToIso(data.updatedAt),
    createdBy: data.createdBy || '',
    updatedBy: data.updatedBy || '',
    status: data.status === 'completed' ? 'completed' : 'draft',
    study_phase: data.study_phase === 'pilot' ? 'pilot' : 'main',
    site_code: data.site_code || 'JUH',
    pt_id: data.pt_id || '',
    interviewer: data.interviewer || '',
    interview_date: data.interview_date || '',
    interview_time: data.interview_time || '',

    inc_age18: Boolean(g.inc_age18),
    inc_bd_confirmed: Boolean(g.inc_bd_confirmed),
    inc_clinic: Boolean(g.inc_clinic),
    inc_capacity: Boolean(g.inc_capacity),
    exc_no_psychosis: Boolean(g.exc_no_psychosis),
    exc_no_cognitive: Boolean(g.exc_no_cognitive),
    exc_lang_ok: Boolean(g.exc_lang_ok),
    consent_agreed: g.consent_agreed ?? '',

    pii_address: '', // Loaded on-demand from private_pii/address for authorized owner/PI
    sex: d.sex ?? '',
    age: d.age ?? '',
    city: d.city ?? '',
    region_current: d.region_current ?? '',
    region_origin: d.region_origin ?? '',
    marital_status: d.marital_status ?? '',
    spouse_edu: d.spouse_edu ?? '',
    living_status: d.living_status ?? '',
    literacy: d.literacy ?? '',
    education: d.education ?? '',
    employment: d.employment ?? '',
    current_job: d.current_job ?? '',
    lost_job: d.lost_job ?? '',
    lost_job_fin: d.lost_job_fin ?? '',
    changed_job: d.changed_job ?? '',
    changed_job_fin: d.changed_job_fin ?? '',
    income_jod: d.income_jod ?? '',
    insurance: d.insurance ?? '',
    children_u18: d.children_u18 ?? '',

    bd_type: c.bd_type ?? '',
    age_first_symptoms: c.age_first_symptoms ?? '',
    date_first_symptoms: c.date_first_symptoms ?? '',
    age_first_pres: c.age_first_pres ?? '',
    date_first_pres: c.date_first_pres ?? '',
    age_diagnosis: c.age_diagnosis ?? '',
    date_diagnosis: c.date_diagnosis ?? '',
    age_first_tx: c.age_first_tx ?? '',
    date_first_tx: c.date_first_tx ?? '',
    hx_recurrence: c.hx_recurrence ?? '',
    relapses_12m: c.relapses_12m ?? '',
    last_relapse_date: c.last_relapse_date ?? '',
    ever_hospitalized: c.ever_hospitalized ?? '',
    num_hospitalizations: c.num_hospitalizations ?? '',
    on_bd_meds: c.on_bd_meds ?? '',
    meds_list: Array.isArray(c.meds_list) ? c.meds_list : [],
    meds_duration_months: c.meds_duration_months ?? '',
    med_regularity: c.med_regularity ?? '',
    had_side_effects: c.had_side_effects ?? '',
    side_effects_tags: Array.isArray(c.side_effects_tags) ? c.side_effects_tags : [],
    side_effects_text: c.side_effects_text ?? '',
    psych_counseling: c.psych_counseling ?? '',
    psychosocial_prog: c.psychosocial_prog ?? '',
    psychosocial_offered: c.psychosocial_offered ?? '',
    hx_depression: c.hx_depression ?? '',
    hx_anxiety: c.hx_anxiety ?? '',
    fam_hx_mood: c.fam_hx_mood ?? '',
    relatives: Array.isArray(c.relatives) ? c.relatives : [],
    female_parity: c.female_parity ?? '',
    female_menopause: c.female_menopause ?? '',
    female_menopause_age: c.female_menopause_age ?? '',
    smoking_status: c.smoking_status ?? '',
    smoking_cigs_day: c.smoking_cigs_day ?? '',
    smoking_after_diag: c.smoking_after_diag ?? '',
    alcohol_use: c.alcohol_use ?? '',
    other_substances: c.other_substances ?? '',

    core_comorb: {
      arthritis: cm.core_comorb?.arthritis ?? 0,
      diabetes: cm.core_comorb?.diabetes ?? 0,
      migraine: cm.core_comorb?.migraine ?? 0,
      heart: cm.core_comorb?.heart ?? 0,
      hypertension: cm.core_comorb?.hypertension ?? 0,
      low_back_pain: cm.core_comorb?.low_back_pain ?? 0,
    },
    other_chronic_text: cm.other_chronic_text ?? '',
    ext_comorb: Array.isArray(cm.ext_comorb) ? cm.ext_comorb : [],

    family_support: p.family_support ?? '',
    social_problems: p.social_problems ?? '',
    financial_difficulties: p.financial_difficulties ?? '',
    recent_stressful_events: p.recent_stressful_events ?? '',
    stressful_events_spec: p.stressful_events_spec ?? '',

    cgi_mania_sev: s.cgi_mania_sev ?? '',
    cgi_dep_sev: s.cgi_dep_sev ?? '',
    cgi_overall_sev: s.cgi_overall_sev ?? '',
    cgi_overall_chg: s.cgi_overall_chg ?? '',

    mmas_mode: s.mmas_mode === 'direct' ? 'direct' : 'guided',
    mmas_direct_score: s.mmas_direct_score ?? '',
    mmas_items: s.mmas_items || {},

    qol_work_engaged: s.qol_work_engaged ?? '',
    qol_edu_engaged: s.qol_edu_engaged ?? '',
    qol_items: s.qol_items || {},
  };
}

// ============================================================================
// AUTH, USER PROFILE & RESEARCH TEAM BOOTSTRAP
// ============================================================================

export async function syncUserAndMembership(user: User): Promise<{
  profile: UserProfile;
  member: ResearcherMember | null;
}> {
  const uid = user.uid;
  const email = (user.email || '').trim().toLowerCase();
  const displayName = clampStr(user.displayName || email.split('@')[0] || 'Researcher', 100);
  const photoURL = clampStr(user.photoURL || '', 500);

  // 1. Sync Private User Profile (/users/{uid})
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  let profile: UserProfile;
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid,
        displayName,
        email,
        photoURL,
        defaultInterviewer: displayName,
        defaultSite: 'JUH',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      profile = {
        uid,
        displayName,
        email,
        photoURL,
        defaultInterviewer: displayName,
        defaultSite: 'JUH',
      };
    } else {
      const data = snap.data();
      profile = {
        uid,
        displayName: data.displayName || displayName,
        email: data.email || email,
        photoURL: data.photoURL || photoURL,
        defaultInterviewer: data.defaultInterviewer || displayName,
        defaultSite: data.defaultSite || 'JUH',
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  // 2. Check / Initialize Research Membership (/researchers/{uid})
  const memberPath = `researchers/${uid}`;
  const memberRef = doc(db, 'researchers', uid);
  const isBootstrapPi = email === BOOTSTRAP_PI_EMAIL;
  let member: ResearcherMember | null = null;

  try {
    const mSnap = await getDoc(memberRef);
    if (mSnap.exists()) {
      const mData = mSnap.data();
      // If pending, check if PI has since invited their email!
      if (mData.status === 'pending' && email) {
        const invId = emailToInviteId(email);
        try {
          const invSnap = await getDoc(doc(db, 'team_invites', invId));
          if (invSnap.exists() && invSnap.data().email === email) {
            const invitedRole: MemberRole = invSnap.data().role === 'pi' ? 'pi' : 'researcher';
            await updateDoc(memberRef, {
              role: invitedRole,
              status: 'approved',
              inviteId: invId,
              updatedAt: serverTimestamp(),
            });
            member = {
              uid,
              displayName: mData.displayName || displayName,
              contactEmail: mData.contactEmail || email,
              role: invitedRole,
              status: 'approved',
              inviteId: invId,
            };
          }
        } catch {
          // Invite doesn't exist or not readable; remain pending
        }
      }

      if (!member) {
        member = {
          uid,
          displayName: mData.displayName || displayName,
          contactEmail: mData.contactEmail || email,
          role: mData.role === 'pi' ? 'pi' : 'researcher',
          status: mData.status as MemberStatus,
          inviteId: mData.inviteId || '',
        };
      }
    } else if (isBootstrapPi) {
      await setDoc(memberRef, {
        study_id: STUDY_ID,
        uid,
        displayName,
        contactEmail: email,
        role: 'pi',
        status: 'approved',
        inviteId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      member = {
        uid,
        displayName,
        contactEmail: email,
        role: 'pi',
        status: 'approved',
        inviteId: '',
      };
    } else if (email) {
      // Check if pre-invited by PI
      const invId = emailToInviteId(email);
      let matchedInviteRole: MemberRole | null = null;
      try {
        const invSnap = await getDoc(doc(db, 'team_invites', invId));
        if (invSnap.exists() && invSnap.data().email === email) {
          matchedInviteRole = invSnap.data().role === 'pi' ? 'pi' : 'researcher';
        }
      } catch {
        // No invite found
      }

      if (matchedInviteRole) {
        await setDoc(memberRef, {
          study_id: STUDY_ID,
          uid,
          displayName,
          contactEmail: email,
          role: matchedInviteRole,
          status: 'approved',
          inviteId: invId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        member = {
          uid,
          displayName,
          contactEmail: email,
          role: matchedInviteRole,
          status: 'approved',
          inviteId: invId,
        };
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, memberPath);
  }

  // 3. Ensure /study_config/default exists if user is PI/Admin
  if (member && (member.role === 'pi' || isBootstrapPi)) {
    const cfgPath = 'study_config/default';
    const cfgRef = doc(db, 'study_config', 'default');
    try {
      const cfgSnap = await getDoc(cfgRef);
      if (!cfgSnap.exists()) {
        await setDoc(cfgRef, {
          studyTitle: DEFAULT_STUDY_TITLE,
          defaultSite: 'JUH',
          cgiCutoff: 2,
          sites: DEFAULT_SITES,
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, cfgPath);
    }
  }

  return { profile, member };
}

export async function requestTeamAccess(user: User): Promise<ResearcherMember> {
  const uid = user.uid;
  const email = (user.email || '').trim().toLowerCase();
  const displayName = clampStr(user.displayName || email.split('@')[0] || 'Researcher', 100);
  const path = `researchers/${uid}`;

  try {
    await setDoc(doc(db, 'researchers', uid), {
      study_id: STUDY_ID,
      uid,
      displayName,
      contactEmail: email,
      role: 'researcher',
      status: 'pending',
      inviteId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      uid,
      displayName,
      contactEmail: email,
      role: 'researcher',
      status: 'pending',
      inviteId: '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveUserPreferences(
  uid: string,
  prefs: { defaultInterviewer: string; defaultSite: string; displayName?: string; photoURL?: string }
) {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...(prefs.displayName !== undefined ? { displayName: clampStr(prefs.displayName, 100) } : {}),
      ...(prefs.photoURL !== undefined ? { photoURL: clampStr(prefs.photoURL, 500) } : {}),
      defaultInterviewer: clampStr(prefs.defaultInterviewer, 100),
      defaultSite: sanitizeCode(prefs.defaultSite),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveStudyConfig(
  actorUid: string,
  config: { studyTitle: string; defaultSite: string; cgiCutoff: number; sites: SiteConfig[] }
) {
  const path = 'study_config/default';
  const ref = doc(db, 'study_config', 'default');
  const sanitizedSites = config.sites.slice(0, 20).map((s) => ({
    code: sanitizeCode(s.code),
    name: clampStr(s.name, 100),
    nameAr: clampStr(s.nameAr || '', 100),
    prefix: sanitizeCode(s.prefix || s.code),
    builtIn: Boolean(s.builtIn),
  }));

  try {
    const snap = await getDoc(ref);
    const payload = {
      studyTitle: clampStr(config.studyTitle || DEFAULT_STUDY_TITLE, 120),
      defaultSite: sanitizeCode(config.defaultSite),
      cgiCutoff: config.cgiCutoff === 3 ? 3 : 2,
      sites: sanitizedSites.length ? sanitizedSites : DEFAULT_SITES,
      updatedBy: actorUid,
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ============================================================================
// TEAM INVITES & MEMBER MANAGEMENT (PI / ADMIN)
// ============================================================================

export async function inviteColleague(
  emailRaw: string,
  role: MemberRole,
  note: string,
  piUid: string
) {
  const email = emailRaw.trim().toLowerCase();
  const invId = emailToInviteId(email);
  const path = `team_invites/${invId}`;
  try {
    await setDoc(doc(db, 'team_invites', invId), {
      study_id: STUDY_ID,
      email: clampStr(email, 200),
      role: role === 'pi' ? 'pi' : 'researcher',
      note: clampStr(note, 120),
      invitedBy: piUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteTeamInvite(inviteId: string) {
  const path = `team_invites/${inviteId}`;
  try {
    await deleteDoc(doc(db, 'team_invites', inviteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateResearcherMember(
  uid: string,
  patch: { status?: MemberStatus; role?: MemberRole; displayName?: string }
) {
  const path = `researchers/${uid}`;
  try {
    await updateDoc(doc(db, 'researchers', uid), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteResearcherMember(uid: string) {
  const path = `researchers/${uid}`;
  try {
    await deleteDoc(doc(db, 'researchers', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// PARTICIPANT CRUD & PII-ISOLATED ADDRESS SUBCOLLECTION
// ============================================================================

export async function createParticipantRecord(
  record: ParticipantRecord,
  actorUid: string
): Promise<void> {
  const safeId = sanitizeId(record.id);
  const path = `participants/${safeId}`;
  try {
    const payload = toFirestoreParticipant({ ...record, id: safeId }, actorUid, true);
    await setDoc(doc(db, 'participants', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateParticipantRecord(
  record: ParticipantRecord,
  actorUid: string
): Promise<void> {
  const safeId = sanitizeId(record.id);
  const path = `participants/${safeId}`;
  try {
    const payload = toFirestoreParticipant({ ...record, id: safeId }, actorUid, false);
    await updateDoc(doc(db, 'participants', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function getParticipantPiiAddress(participantId: string): Promise<string> {
  const safeId = sanitizeId(participantId);
  const path = `participants/${safeId}/private_pii/address`;
  try {
    const snap = await getDoc(doc(db, 'participants', safeId, 'private_pii', 'address'));
    return snap.exists() ? String(snap.data().pii_address || '') : '';
  } catch {
    // Non-owner colleagues are intentionally denied access to private PII; return empty gracefully
    return '';
  }
}

export async function saveParticipantPiiAddress(
  participantId: string,
  piiAddress: string,
  actorUid: string
): Promise<void> {
  const safeId = sanitizeId(participantId);
  const path = `participants/${safeId}/private_pii/address`;
  const ref = doc(db, 'participants', safeId, 'private_pii', 'address');
  const cleaned = clampRawStr(piiAddress, 300);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      if (snap.data().pii_address === cleaned) return;
      await updateDoc(ref, {
        pii_address: cleaned,
        updatedAt: serverTimestamp(),
      });
    } else if (cleaned.trim().length > 0) {
      await setDoc(ref, {
        pii_address: cleaned,
        ownerId: actorUid,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteParticipantRecord(participantId: string): Promise<void> {
  const safeId = sanitizeId(participantId);
  const piiRef = doc(db, 'participants', safeId, 'private_pii', 'address');
  const path = `participants/${safeId}`;
  try {
    // Clean up PII subcollection first while parent still exists (Master Gate requirement)
    try {
      const piiSnap = await getDoc(piiRef);
      if (piiSnap.exists()) {
        await deleteDoc(piiRef);
      }
    } catch {
      // Ignore if no PII doc or no PII access
    }
    await deleteDoc(doc(db, 'participants', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// STROBE LOGS & BATCH IMPORT / RESET
// ============================================================================

export async function createStrobeLog(
  entry: { site_code: string; interviewer: string; outcome: string },
  actorUid: string
): Promise<void> {
  const logId = `st_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `strobe_logs/${logId}`;
  try {
    await setDoc(doc(db, 'strobe_logs', logId), {
      id: logId,
      study_id: STUDY_ID,
      site_code: sanitizeCode(entry.site_code),
      interviewer: clampRawStr(entry.interviewer, 100),
      outcome: entry.outcome,
      loggedBy: actorUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function batchImportRecordsAndStrobe(
  recordsToCreate: ParticipantRecord[],
  recordsToOverwrite: ParticipantRecord[],
  strobeLogsToCreate: StrobeLog[],
  actorUid: string
): Promise<void> {
  const path = 'participants (batch)';
  try {
    const ops: Array<(b: ReturnType<typeof writeBatch>) => void> = [];

    recordsToCreate.forEach((r) => {
      const safeId = sanitizeId(r.id);
      const ref = doc(db, 'participants', safeId);
      const payload = toFirestoreParticipant({ ...r, id: safeId }, actorUid, true);
      ops.push((b) => b.set(ref, payload));
    });

    recordsToOverwrite.forEach((r) => {
      const safeId = sanitizeId(r.id);
      const ref = doc(db, 'participants', safeId);
      const payload = toFirestoreParticipant({ ...r, id: safeId }, actorUid, false);
      ops.push((b) => b.update(ref, payload));
    });

    strobeLogsToCreate.forEach((l) => {
      const safeId = sanitizeId(l.id);
      const ref = doc(db, 'strobe_logs', safeId);
      ops.push((b) =>
        b.set(ref, {
          id: safeId,
          study_id: STUDY_ID,
          site_code: sanitizeCode(l.site_code),
          interviewer: clampRawStr(l.interviewer, 100),
          outcome: l.outcome,
          loggedBy: actorUid,
          createdAt: serverTimestamp(),
        })
      );
    });

    // Commit in safe chunks of 400 (Firestore batch limit is 500)
    for (let i = 0; i < ops.length; i += 400) {
      const batch = writeBatch(db);
      ops.slice(i, i + 400).forEach((fn) => fn(batch));
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function clearAllCloudStudyData(
  participantIds: string[],
  strobeLogIds: string[]
): Promise<void> {
  const path = 'participants & strobe_logs (batch delete)';
  try {
    // Delete any PII subcollection docs first
    for (const pid of participantIds) {
      const safeId = sanitizeId(pid);
      try {
        const piiRef = doc(db, 'participants', safeId, 'private_pii', 'address');
        const snap = await getDoc(piiRef);
        if (snap.exists()) {
          await deleteDoc(piiRef);
        }
      } catch {
        // Skip if absent
      }
    }

    const refs = [
      ...participantIds.map((id) => doc(db, 'participants', sanitizeId(id))),
      ...strobeLogIds.map((id) => doc(db, 'strobe_logs', sanitizeId(id))),
    ];

    for (let i = 0; i < refs.length; i += 400) {
      const batch = writeBatch(db);
      refs.slice(i, i + 400).forEach((ref) => batch.delete(ref));
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
