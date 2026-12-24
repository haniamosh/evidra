export type StudyPhase = 'main' | 'pilot';
export type RecordStatus = 'draft' | 'completed';
export type LangMode = 'both' | 'en' | 'ar';
export type MemberRole = 'pi' | 'researcher';
export type MemberStatus = 'approved' | 'pending' | 'revoked';

export interface SiteConfig {
  code: string;
  name: string;
  nameAr: string;
  prefix: string;
  builtIn: boolean;
}

export interface RelativeEntry {
  degree: string;
  side: string;
  sex: string;
  age_diag: string;
  disorder: string;
}

export interface CoreComorbidities {
  arthritis: number;
  diabetes: number;
  migraine: number;
  heart: number;
  hypertension: number;
  low_back_pain: number;
  [key: string]: number;
}

export interface ParticipantRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
  updatedBy?: string;
  status: RecordStatus;
  study_phase: StudyPhase;
  site_code: string;
  pt_id: string;
  interviewer: string;
  interview_date: string;
  interview_time: string;

  // Gate 0
  inc_age18: boolean;
  inc_bd_confirmed: boolean;
  inc_clinic: boolean;
  inc_capacity: boolean;
  exc_no_psychosis: boolean;
  exc_no_cognitive: boolean;
  exc_lang_ok: boolean;
  consent_agreed: string;

  // Section 1: Demographics
  pii_address: string;
  sex: string | number;
  age: string;
  city: string;
  region_current: string | number;
  region_origin: string | number;
  marital_status: string | number;
  spouse_edu: string | number;
  living_status: string | number;
  literacy: string | number;
  education: string | number;
  employment: string | number;
  current_job: string;
  lost_job: string | number;
  lost_job_fin: string | number;
  changed_job: string | number;
  changed_job_fin: string | number;
  income_jod: string | number;
  insurance: string | number;
  children_u18: string;

  // Section 2: Bipolar Timeline & Clinical
  bd_type: string | number;
  age_first_symptoms: string;
  date_first_symptoms: string;
  age_first_pres: string;
  date_first_pres: string;
  age_diagnosis: string;
  date_diagnosis: string;
  age_first_tx: string;
  date_first_tx: string;
  hx_recurrence: string | number;
  relapses_12m: string;
  last_relapse_date: string;
  ever_hospitalized: string | number;
  num_hospitalizations: string;
  on_bd_meds: string | number;
  meds_list: string[];
  meds_duration_months: string;
  med_regularity: string | number;
  had_side_effects: string | number;
  side_effects_tags: string[];
  side_effects_text: string;
  psych_counseling: string | number;
  psychosocial_prog: string | number;
  psychosocial_offered: string | number;
  hx_depression: string | number;
  hx_anxiety: string | number;
  fam_hx_mood: string | number;
  relatives: RelativeEntry[];
  female_parity: string;
  female_menopause: string | number;
  female_menopause_age: string;
  smoking_status: string | number;
  smoking_cigs_day: string;
  smoking_after_diag: string | number;
  alcohol_use: string | number;
  other_substances: string | number;

  // Section 3: Comorbidities
  core_comorb: CoreComorbidities;
  other_chronic_text: string;
  ext_comorb: string[];

  // Section 4: Psychosocial
  family_support: string | number;
  social_problems: string | number;
  financial_difficulties: string | number;
  recent_stressful_events: string | number;
  stressful_events_spec: string;

  // Section 5: CGI-BP
  cgi_mania_sev: string | number;
  cgi_dep_sev: string | number;
  cgi_overall_sev: string | number;
  cgi_overall_chg: string | number;

  // Section 6: MMAS-8
  mmas_mode: 'guided' | 'direct';
  mmas_direct_score: string;
  mmas_items: Record<string, string | number>;

  // Section 7: QoL.BD
  qol_work_engaged: string | number;
  qol_edu_engaged: string | number;
  qol_items: Record<string, number>;
}

export interface StrobeLog {
  id: string;
  timestamp: string;
  site_code: string;
  interviewer: string;
  outcome: string;
  loggedBy?: string;
}

export interface StudySettings {
  studyTitle: string;
  defaultInterviewer: string;
  defaultSite: string;
  cgiCutoff: number;
}

export interface ResearcherMember {
  uid: string;
  displayName: string;
  contactEmail: string;
  role: MemberRole;
  status: MemberStatus;
  inviteId: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface TeamInvite {
  id: string;
  email: string;
  role: MemberRole;
  note: string;
  invitedBy: string;
  createdAt?: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  defaultInterviewer: string;
  defaultSite: string;
}
