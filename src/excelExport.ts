import ExcelJS from 'exceljs';
import {
  buildNumericRow,
  calcMeanSD,
  CGI_CHG_ANCHORS,
  CGI_SEV_ANCHORS,
  computeCGIBP,
  computeDelays,
  computeMMAS8,
  computeQoLBD,
  CORE_COMORBIDITIES,
  EXTENDED_COMORBIDITY_GROUPS,
  MMAS8_ITEMS,
  MMAS8_Q8_OPTS,
  QOLBD_DOMAINS,
  REGIONS,
  STROBE_OUTCOMES,
} from './clinicalData';
import type { ParticipantRecord, SiteConfig, StrobeLog, StudySettings } from './types';

// ============================================================================
// CLINICAL CODE DECODERS & SAFE TEXT HELPERS
// ============================================================================

const EXCEL_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const COLORS = {
  tealDark: 'FF0F766E',
  tealMid: 'FF115E59',
  tealSoft: 'FFF0FDFA',
  tealBorder: 'FF99F6E4',
  slateDark: 'FF0F172A',
  slateHeader: 'FF1E293B',
  slateMuted: 'FF64748B',
  slateZebra: 'FFF8FAFC',
  slateBorder: 'FFE2E8F0',
  emeraldSoft: 'FFECFDF5',
  emeraldText: 'FF065F46',
  amberSoft: 'FFFFFBEB',
  amberText: 'FF92400E',
  roseSoft: 'FFFFF1F2',
  roseText: 'FF9F1239',
  white: 'FFFFFFFF',
};

/** Prevents Excel formula injection on user-entered free-text fields. */
function safeText(v: unknown): string {
  if (v === null || v === undefined) return '';
  const s = String(v).trim();
  if (!s) return '';
  if (/^[=+\-@\t\r]/.test(s)) return `'${s}`;
  return s;
}

function mapCode(val: string | number | undefined, table: Record<string, string>, fallback = 'Not recorded'): string {
  if (val === '' || val === null || val === undefined) return fallback;
  return table[String(val)] ?? String(val);
}

const YES_NO: Record<string, string> = { '1': 'Yes', '0': 'No', yes: 'Yes', no: 'No' };
const SEX_MAP: Record<string, string> = { '1': 'Male', '2': 'Female' };
const REGION_MAP: Record<string, string> = Object.fromEntries(
  REGIONS.map((r) => [String(r.val), r.en])
);
const MARITAL_MAP: Record<string, string> = {
  '1': 'Single',
  '2': 'Married',
  '3': 'Divorced',
  '4': 'Widowed',
};
const SPOUSE_EDU_MAP: Record<string, string> = {
  '1': 'Illiterate',
  '2': '1st–9th class',
  '3': '10th–12th class',
  '4': 'College',
  '5': 'University',
};
const LIVING_MAP: Record<string, string> = {
  '1': 'Living with spouse',
  '2': 'Living with other family',
  '3': 'Living with others',
  '4': 'Living alone',
};
const LITERACY_MAP: Record<string, string> = {
  '1': 'Can read & write',
  '2': 'Read only',
  '3': 'Cannot read/write',
};
const EDUCATION_MAP: Record<string, string> = {
  '1': 'No school',
  '2': '1st–9th class',
  '3': '10th–12th class',
  '4': 'College / Diploma',
  '5': 'University / Post-grad',
};
const EMPLOYMENT_MAP: Record<string, string> = {
  '1': 'Employed - Full time',
  '2': 'Employed - Part time',
  '3': 'Unemployed',
  '4': 'Housewife',
  '5': 'Retired',
};
const INCOME_MAP: Record<string, string> = {
  '1': '< 300 JOD',
  '2': '300 – 1000 JOD',
  '3': '1000 – 2000 JOD',
  '4': '≥ 2000 JOD',
};
const INSURANCE_MAP: Record<string, string> = {
  '1': 'Ministry of Health',
  '2': 'Military (RMS)',
  '3': 'University (JUH)',
  '4': 'Private',
  '5': 'Uninsured / Other',
};
const BD_TYPE_MAP: Record<string, string> = {
  '1': 'Bipolar I (BD I)',
  '2': 'Bipolar II (BD II)',
  '3': 'Unspecified',
};
const MED_REG_MAP: Record<string, string> = {
  '1': 'Always',
  '2': 'Sometimes',
  '3': 'Rarely',
  '4': 'Never',
};
const PSYCH_TIMING_MAP: Record<string, string> = {
  '0': 'Never',
  '1': 'Prior to BD',
  '2': 'After BD',
};
const SMOKING_MAP: Record<string, string> = {
  '0': 'Never',
  '1': 'Current smoker',
  '2': 'Ex-smoker',
};
const COMORB_DUR_MAP: Record<string, string> = {
  '0': 'No',
  '1': 'Yes (≤ 6 months)',
  '2': 'Yes (> 6 months)',
};
const FAMILY_SUPPORT_MAP: Record<string, string> = {
  '5': '5 - Strongly Agree',
  '4': '4 - Agree',
  '3': '3 - Neutral',
  '2': '2 - Disagree',
  '1': '1 - Strongly Disagree',
};
const QOL_LIKERT_MAP: Record<string, string> = {
  '1': '1 - Strongly Disagree',
  '2': '2 - Disagree',
  '3': '3 - Neutral',
  '4': '4 - Agree',
  '5': '5 - Strongly Agree',
};
const CGI_SEV_MAP: Record<string, string> = Object.fromEntries(
  CGI_SEV_ANCHORS.map((a) => [String(a.score), `${a.score} - ${a.label}`])
);
const CGI_CHG_MAP: Record<string, string> = Object.fromEntries(
  CGI_CHG_ANCHORS.map((a) => [String(a.score), `${a.score} - ${a.label}`])
);
const EXT_COMORB_MAP: Record<string, string> = Object.fromEntries(
  EXTENDED_COMORBIDITY_GROUPS.flatMap((g) => g.items.map((it) => [it.key, it.en]))
);
const STROBE_LABEL_MAP: Record<string, string> = Object.fromEntries(
  STROBE_OUTCOMES.map((o) => [o.id, o.label])
);

function getSiteName(code: string, sites: SiteConfig[]): string {
  const match = sites.find((s) => s.code === code);
  return match ? `${match.name} (${match.code})` : code || '—';
}

function formatRelativesSummary(r: ParticipantRecord): string {
  if (String(r.fam_hx_mood) !== '1') return 'N/A';
  if (!r.relatives || r.relatives.length === 0) return 'None listed';
  return r.relatives
    .map((rel, i) => {
      const parts = [
        rel.degree ? `${rel.degree} deg` : '',
        rel.side || '',
        rel.sex || '',
        rel.disorder || '',
        rel.age_diag ? `diag @ ${rel.age_diag}y` : '',
      ].filter(Boolean);
      return `#${i + 1}: ${parts.join(', ')}`;
    })
    .join(' | ');
}

function formatMmasItem(val: string | number | undefined, isQ8: boolean): string {
  if (val === '' || val === null || val === undefined) return 'Not recorded';
  if (isQ8) {
    const opt = MMAS8_Q8_OPTS.find((o) => String(o.val) === String(val));
    return opt ? `${opt.en} (${opt.val})` : String(val);
  }
  return mapCode(val, YES_NO);
}

function formatIsoShort(iso?: string): string {
  if (!iso) return '';
  return iso.replace('T', ' ').slice(0, 16);
}

async function triggerWorkbookDownload(workbook: ExcelJS.Workbook, filename: string) {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: EXCEL_MIME });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ============================================================================
// STYLING HELPERS FOR STRUCTURED WORKBOOK TEMPLATES
// ============================================================================

function styleSheetBanner(
  ws: ExcelJS.Worksheet,
  title: string,
  subtitle: string,
  colCount: number
) {
  ws.mergeCells(1, 1, 1, colCount);
  const titleCell = ws.getCell(1, 1);
  titleCell.value = title;
  titleCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: COLORS.white } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.tealDark } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(1).height = 30;

  ws.mergeCells(2, 1, 2, colCount);
  const subCell = ws.getCell(2, 1);
  subCell.value = subtitle;
  subCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: COLORS.tealMid } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.tealSoft } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(2).height = 20;
}

function styleTableHeader(row: ExcelJS.Row, fillArgb = COLORS.slateHeader) {
  row.height = 28;
  row.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.white } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fillArgb } };
    cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: COLORS.slateBorder } },
      bottom: { style: 'medium', color: { argb: COLORS.tealDark } },
      left: { style: 'thin', color: { argb: 'FF334155' } },
      right: { style: 'thin', color: { argb: 'FF334155' } },
    };
  });
}

function styleDataRow(row: ExcelJS.Row, isZebra: boolean) {
  row.height = 22;
  row.eachCell({ includeEmpty: true }, (cell) => {
    cell.font = { name: 'Calibri', size: 10, color: { argb: COLORS.slateDark } };
    if (isZebra) {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.slateZebra } };
    }
    cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: COLORS.slateBorder } },
      bottom: { style: 'thin', color: { argb: COLORS.slateBorder } },
      left: { style: 'thin', color: { argb: COLORS.slateBorder } },
      right: { style: 'thin', color: { argb: COLORS.slateBorder } },
    };
  });
}

function setupTabularSheet(
  wb: ExcelJS.Workbook,
  sheetName: string,
  bannerTitle: string,
  bannerSubtitle: string,
  columns: Array<{ header: string; width: number }>,
  rows: Array<Array<string | number>>
): ExcelJS.Worksheet {
  const ws = wb.addWorksheet(sheetName, {
    views: [{ state: 'frozen', xSplit: 1, ySplit: 3 }],
  });

  columns.forEach((col, idx) => {
    ws.getColumn(idx + 1).width = col.width;
  });

  styleSheetBanner(ws, bannerTitle, bannerSubtitle, columns.length);

  const headerRow = ws.getRow(3);
  columns.forEach((col, idx) => {
    headerRow.getCell(idx + 1).value = col.header;
  });
  styleTableHeader(headerRow);

  rows.forEach((rowValues, rIdx) => {
    const row = ws.getRow(4 + rIdx);
    rowValues.forEach((val, cIdx) => {
      row.getCell(cIdx + 1).value = val;
    });
    styleDataRow(row, rIdx % 2 === 1);
  });

  ws.autoFilter = {
    from: { row: 3, column: 1 },
    to: { row: Math.max(3, 3 + rows.length), column: columns.length },
  };

  return ws;
}

// ============================================================================
// 1. INDIVIDUAL PATIENT STRUCTURED CASE REPORT FORM (CRF) EXCEL TEMPLATE
// ============================================================================

export async function exportSinglePatientToExcel(
  r: ParticipantRecord,
  sites: SiteConfig[],
  settings: StudySettings
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = settings.studyTitle || 'Degree of Control in Bipolar Patients';
  wb.created = new Date();

  const delays = computeDelays(r);
  const cgi = computeCGIBP(r, settings.cgiCutoff);
  const mmas = computeMMAS8(r);
  const qol = computeQoLBD(r);
  const exportDate = new Date().toISOString().slice(0, 10);
  const exportTimestamp = new Date().toLocaleString();

  // --- SHEET 1: STRUCTURED CLINICAL CASE REPORT FORM ---
  const ws = wb.addWorksheet('Patient_Case_Report', {
    views: [{ state: 'frozen', ySplit: 3 }],
  });
  ws.getColumn(1).width = 38;
  ws.getColumn(2).width = 44;
  ws.getColumn(3).width = 36;

  styleSheetBanner(
    ws,
    `${settings.studyTitle} — Patient Case Report Form (${r.pt_id})`,
    `De-identified Clinical Record Backup (IRB-JUH Compliant; Street Address Excluded) • Exported ${exportTimestamp}`,
    3
  );

  const headRow = ws.getRow(3);
  headRow.getCell(1).value = 'Section / Clinical Field';
  headRow.getCell(2).value = 'Recorded Response';
  headRow.getCell(3).value = 'Code / Derived Clinical Context';
  styleTableHeader(headRow);

  let rowCursor = 4;

  const addSectionHeader = (title: string) => {
    ws.mergeCells(rowCursor, 1, rowCursor, 3);
    const cell = ws.getCell(rowCursor, 1);
    cell.value = title;
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: COLORS.tealMid } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.tealSoft } };
    cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    cell.border = {
      top: { style: 'medium', color: { argb: COLORS.tealDark } },
      bottom: { style: 'thin', color: { argb: COLORS.tealBorder } },
    };
    ws.getRow(rowCursor).height = 24;
    rowCursor++;
  };

  const addField = (label: string, value: string | number, context = '') => {
    const row = ws.getRow(rowCursor);
    row.getCell(1).value = label;
    row.getCell(2).value = value === '' ? 'Not recorded' : value;
    row.getCell(3).value = context;
    styleDataRow(row, rowCursor % 2 === 1);
    row.getCell(1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.slateDark } };
    row.getCell(3).font = { name: 'Calibri', size: 9, italic: true, color: { argb: COLORS.slateMuted } };
    rowCursor++;
  };

  // SECTION A: ADMINISTRATIVE & STUDY METADATA
  addSectionHeader('A. Administrative & Enrollment Metadata');
  addField('Participant ID', r.pt_id, `Database Doc ID: ${r.id}`);
  addField('Study Phase', r.study_phase === 'pilot' ? 'Pilot Phase' : 'Main Study', `Code: ${r.study_phase === 'pilot' ? 2 : 1}`);
  addField('Participating Clinic / Site', getSiteName(r.site_code, sites), `Site Code: ${r.site_code}`);
  addField('Record Status', r.status === 'completed' ? 'Completed (Finalized)' : 'Draft (In Progress)', '');
  addField('Data Collector / Interviewer', safeText(r.interviewer) || 'Not recorded', '');
  addField('Interview Date & Time', `${r.interview_date || '—'} ${r.interview_time || ''}`.trim(), '');
  addField('Created / Last Updated (UTC)', `${formatIsoShort(r.createdAt)} / ${formatIsoShort(r.updatedAt)}`, 'Cloud Firestore timestamps');

  // SECTION B: GATE 0 ELIGIBILITY & CONSENT
  addSectionHeader('B. Gate 0 — Eligibility & Informed Consent');
  addField('Inclusion: Age ≥ 18 years', r.inc_age18 ? 'Yes' : 'No', '');
  addField('Inclusion: Confirmed BD I / II (DSM-5 / ICD-11)', r.inc_bd_confirmed ? 'Yes' : 'No', '');
  addField('Inclusion: Attending participating outpatient clinic', r.inc_clinic ? 'Yes' : 'No', '');
  addField('Inclusion: Able to provide informed consent', r.inc_capacity ? 'Yes' : 'No', '');
  addField('Exclusion Cleared: No acute psychosis', r.exc_no_psychosis ? 'Yes (Cleared)' : 'No', '');
  addField('Exclusion Cleared: No severe cognitive impairment', r.exc_no_cognitive ? 'Yes (Cleared)' : 'No', '');
  addField('Exclusion Cleared: Speaks Arabic or English', r.exc_lang_ok ? 'Yes (Cleared)' : 'No', '');
  addField('Informed Consent Agreed', mapCode(r.consent_agreed, YES_NO), '');

  // SECTION 1: DEMOGRAPHICS
  addSectionHeader('1. Socio-Demographics');
  addField('Sex', mapCode(r.sex, SEX_MAP), `Code: ${r.sex || '-99'}`);
  addField('Age (Years)', r.age || 'Not recorded', '');
  addField('City / Governorate', safeText(r.city) || 'Not recorded', '');
  addField('Current Region', mapCode(r.region_current, REGION_MAP), `Code: ${r.region_current || '-99'}`);
  addField('Region of Origin', mapCode(r.region_origin, REGION_MAP), `Code: ${r.region_origin || '-99'}`);
  addField('Marital Status', mapCode(r.marital_status, MARITAL_MAP), `Code: ${r.marital_status || '-99'}`);
  addField(
    'Spouse Education',
    String(r.marital_status) === '2' ? mapCode(r.spouse_edu, SPOUSE_EDU_MAP) : 'N/A (Not Married)',
    String(r.marital_status) === '2' ? `Code: ${r.spouse_edu || '-99'}` : 'Code: -88'
  );
  addField('Living Arrangement', mapCode(r.living_status, LIVING_MAP), `Code: ${r.living_status || '-99'}`);
  addField('Literacy', mapCode(r.literacy, LITERACY_MAP), `Code: ${r.literacy || '-99'}`);
  addField('Highest Education Level', mapCode(r.education, EDUCATION_MAP), `Code: ${r.education || '-99'}`);
  addField('Employment Status', mapCode(r.employment, EMPLOYMENT_MAP), `Code: ${r.employment || '-99'}`);
  addField('Current Occupation / Job', safeText(r.current_job) || 'Not recorded', '');
  addField('Lost Job Due to BD', mapCode(r.lost_job, YES_NO), '');
  addField(
    'Financial Impact of Job Loss',
    String(r.lost_job) === '1' ? mapCode(r.lost_job_fin, YES_NO) : 'N/A',
    ''
  );
  addField('Changed Job Due to BD', mapCode(r.changed_job, YES_NO), '');
  addField(
    'Financial Impact of Job Change',
    String(r.changed_job) === '1' ? mapCode(r.changed_job_fin, YES_NO) : 'N/A',
    ''
  );
  addField('Monthly Household Income (JOD)', mapCode(r.income_jod, INCOME_MAP), `Code: ${r.income_jod || '-99'}`);
  addField('Health Insurance Coverage', mapCode(r.insurance, INSURANCE_MAP), `Code: ${r.insurance || '-99'}`);
  addField('Children Under 18 Years', r.children_u18 || 'Not recorded', '');

  // SECTION 2: BIPOLAR TIMELINE & CLINICAL HISTORY
  addSectionHeader('2. Bipolar Disorder Timeline, Computed Delays & Clinical History');
  addField('Bipolar Disorder Subtype', mapCode(r.bd_type, BD_TYPE_MAP), `Code: ${r.bd_type || '-99'}`);
  addField('Age at First Symptoms (Years)', r.age_first_symptoms || 'Not recorded', r.date_first_symptoms ? `Date: ${r.date_first_symptoms}` : '');
  addField('Age at First Clinical Presentation (Years)', r.age_first_pres || 'Not recorded', r.date_first_pres ? `Date: ${r.date_first_pres}` : '');
  addField('Age at Confirmed BD Diagnosis (Years)', r.age_diagnosis || 'Not recorded', r.date_diagnosis ? `Date: ${r.date_diagnosis}` : '');
  addField('Age at First Mood Stabilizer / Treatment (Years)', r.age_first_tx || 'Not recorded', r.date_first_tx ? `Date: ${r.date_first_tx}` : '');
  addField(
    'Computed Presentation Delay',
    delays.presDelayMonths !== null ? `${delays.presDelayMonths} months (${delays.presDelayYrs} yrs)` : 'Not computable',
    'First presentation minus first symptoms'
  );
  addField(
    'Computed Diagnostic Delay',
    delays.diagDelayMonths !== null ? `${delays.diagDelayMonths} months (${delays.diagDelayYrs} yrs)` : 'Not computable',
    'Confirmed diagnosis minus first symptoms'
  );
  addField(
    'Computed Treatment Delay',
    delays.txDelayMonths !== null ? `${delays.txDelayMonths} months (${delays.txDelayYrs} yrs)` : 'Not computable',
    'First treatment minus first symptoms'
  );
  addField(
    'Computed Illness Duration',
    delays.illnessDurYrs !== null ? `${delays.illnessDurYrs} years` : 'Not computable',
    'Current age minus age at first symptoms'
  );
  addField('History of Recurrence / Relapses', mapCode(r.hx_recurrence, YES_NO), '');
  addField(
    'Relapses in Past 12 Months',
    String(r.hx_recurrence) === '1' ? r.relapses_12m || 'Not recorded' : 'N/A',
    r.last_relapse_date ? `Last relapse: ${r.last_relapse_date}` : ''
  );
  addField('Ever Hospitalized for BD', mapCode(r.ever_hospitalized, YES_NO), '');
  addField(
    'Lifetime Psychiatric Hospitalizations',
    String(r.ever_hospitalized) === '1' ? r.num_hospitalizations || 'Not recorded' : 'N/A',
    ''
  );
  addField('Currently Taking Prescribed BD Medications', mapCode(r.on_bd_meds, YES_NO), '');
  addField(
    'Current BD Medications',
    String(r.on_bd_meds) === '1' ? (r.meds_list?.join(', ') || 'None selected') : 'N/A',
    ''
  );
  addField(
    'Duration on Current Regimen (Months)',
    String(r.on_bd_meds) === '1' ? r.meds_duration_months || 'Not recorded' : 'N/A',
    ''
  );
  addField(
    'Self-Reported Medication Regularity',
    String(r.on_bd_meds) === '1' ? mapCode(r.med_regularity, MED_REG_MAP) : 'N/A',
    ''
  );
  addField(
    'Medication Side Effects Experienced',
    String(r.on_bd_meds) === '1' ? mapCode(r.had_side_effects, YES_NO) : 'N/A',
    r.side_effects_tags?.length ? `Tags: ${r.side_effects_tags.join(', ')}` : ''
  );
  if (r.side_effects_text) {
    addField('Additional Side Effects Notes', safeText(r.side_effects_text), '');
  }
  addField('Psychotherapy / Psychological Counseling', mapCode(r.psych_counseling, YES_NO), '');
  addField('Psychosocial Rehabilitation Program', mapCode(r.psychosocial_prog, YES_NO), '');
  addField(
    'Psychosocial Program Previously Offered',
    String(r.psychosocial_prog) === '0' ? mapCode(r.psychosocial_offered, YES_NO) : 'N/A',
    ''
  );
  addField('History of Depression', mapCode(r.hx_depression, PSYCH_TIMING_MAP), '');
  addField('History of Anxiety Disorder', mapCode(r.hx_anxiety, PSYCH_TIMING_MAP), '');
  addField('Family History of Mood Disorders', mapCode(r.fam_hx_mood, YES_NO), '');
  addField('Affected Relatives Details', formatRelativesSummary(r), '');
  if (String(r.sex) === '2') {
    addField('Female Parity (Obstetric History)', safeText(r.female_parity) || 'Not recorded', 'Female-specific');
    addField('Menopause Status', mapCode(r.female_menopause, YES_NO), 'Female-specific');
    addField(
      'Age at Menopause',
      String(r.female_menopause) === '1' ? r.female_menopause_age || 'Not recorded' : 'N/A',
      'Female-specific'
    );
  }
  addField('Smoking Status', mapCode(r.smoking_status, SMOKING_MAP), '');
  addField(
    'Cigarettes per Day',
    String(r.smoking_status) === '1' || String(r.smoking_status) === '2'
      ? r.smoking_cigs_day || 'Not recorded'
      : 'N/A',
    ''
  );
  addField(
    'Started Smoking After BD Diagnosis',
    String(r.smoking_status) === '1' || String(r.smoking_status) === '2'
      ? mapCode(r.smoking_after_diag, YES_NO)
      : 'N/A',
    ''
  );
  addField('Alcohol Consumption', mapCode(r.alcohol_use, YES_NO), '');
  addField('Other Substance Use', mapCode(r.other_substances, YES_NO), '');

  // SECTION 3: MEDICAL COMORBIDITIES
  addSectionHeader('3. Medical Comorbidities');
  CORE_COMORBIDITIES.forEach((c) => {
    const val = r.core_comorb?.[c.key] ?? 0;
    addField(`Core Comorbidity: ${c.en}`, mapCode(val, COMORB_DUR_MAP), `Code: ${val}`);
  });
  addField('Other Chronic Conditions (Free Text)', safeText(r.other_chronic_text) || 'None reported', '');
  addField(
    'Extended Comorbidities Selected',
    r.ext_comorb?.length
      ? r.ext_comorb.map((k) => EXT_COMORB_MAP[k] || k).join('; ')
      : 'None selected',
    `${r.ext_comorb?.length || 0} selected`
  );

  // SECTION 4: PSYCHOSOCIAL FACTORS
  addSectionHeader('4. Psychosocial Determinants');
  addField('Perceived Family Support', mapCode(r.family_support, FAMILY_SUPPORT_MAP), `Code: ${r.family_support || '-99'}`);
  addField('Social / Interpersonal Problems', mapCode(r.social_problems, YES_NO), '');
  addField('Financial Difficulties', mapCode(r.financial_difficulties, YES_NO), '');
  addField('Recent Stressful Life Events', mapCode(r.recent_stressful_events, YES_NO), '');
  addField('Stressful Events Details', safeText(r.stressful_events_spec) || 'None recorded', '');

  // SECTION 5: CGI-BP CONTROL ASSESSMENT
  addSectionHeader('5. Clinical Global Impression — Bipolar (CGI-BP)');
  addField('CGI-BP Severity — Mania', mapCode(r.cgi_mania_sev, CGI_SEV_MAP), '');
  addField('CGI-BP Severity — Depression', mapCode(r.cgi_dep_sev, CGI_SEV_MAP), '');
  addField('CGI-BP Severity — Overall Bipolar Illness (Primary)', mapCode(r.cgi_overall_sev, CGI_SEV_MAP), '');
  addField('CGI-BP Change from Preceding Phase', mapCode(r.cgi_overall_chg, CGI_CHG_MAP), '');
  addField('Derived 3-Tier Control Category', cgi.controlCatLabel, `Code: ${cgi.controlCat ?? '-99'}`);
  addField(
    `Derived Binary Control (Cutoff ≤ ${settings.cgiCutoff})`,
    cgi.controlBinLabel,
    `Code: ${cgi.controlBin ?? '-99'}`
  );

  // SECTION 6: MMAS-8 MEDICATION ADHERENCE
  addSectionHeader('6. Morisky Medication Adherence Scale (MMAS-8)');
  addField('Entry Mode', r.mmas_mode === 'direct' ? 'Direct Total Score' : 'Guided 8-Item Entry', '');
  MMAS8_ITEMS.forEach((item, idx) => {
    addField(
      `MMAS-8 Q${idx + 1}: ${item.en}`,
      r.mmas_mode === 'direct'
        ? 'Entered via direct total score'
        : formatMmasItem(r.mmas_items?.[item.id], item.type === 'likert'),
      ''
    );
  });
  addField('MMAS-8 Total Score (0–8)', mmas.total !== null ? mmas.total : 'Incomplete', '');
  addField('MMAS-8 Adherence Tier', mmas.label, `Code: ${mmas.cat ?? '-99'}`);

  // SECTION 7: QoL.BD DOMAIN SUMMARY
  addSectionHeader('7. Quality of Life in Bipolar Disorder (QoL.BD) — Domain Scores');
  QOLBD_DOMAINS.forEach((dom) => {
    const score = qol.domainScores[dom.key];
    const notApplicable =
      (!dom.core && dom.key === 'work' && String(r.qol_work_engaged) !== '1') ||
      (!dom.core && dom.key === 'education' && String(r.qol_edu_engaged) !== '1');
    addField(
      `QoL.BD Domain: ${dom.name} (${dom.core ? 'Core' : 'Optional'})`,
      notApplicable ? 'Not Applicable' : score !== null ? `${score} / 20` : 'Incomplete',
      dom.ar
    );
  });
  addField(
    'QoL.BD 12-Domain Core Total (48–240)',
    qol.coreTotal !== null ? qol.coreTotal : `Incomplete (${qol.coreAnswered}/48 answered)`,
    ''
  );
  addField(
    'QoL.BD 12-Domain Core Mean (1.00–5.00)',
    qol.coreMean !== null ? qol.coreMean : 'Incomplete',
    ''
  );

  // --- SHEET 2: COMPLETE 56-ITEM QoL.BD TABLE ---
  const qolRows: Array<Array<string | number>> = [];
  QOLBD_DOMAINS.forEach((dom) => {
    dom.items.forEach((it) => {
      const val = r.qol_items?.[it.id];
      qolRows.push([
        dom.name,
        dom.core ? 'Core' : 'Optional',
        it.id.toUpperCase(),
        it.en,
        it.ar,
        val !== undefined ? Number(val) : '',
        val !== undefined ? mapCode(val, QOL_LIKERT_MAP, '') : 'Not answered',
      ]);
    });
  });

  setupTabularSheet(
    wb,
    'QoL_BD_56_Items',
    `${r.pt_id} — Quality of Life in Bipolar Disorder (QoL.BD 56-Item Responses)`,
    `Core Answered: ${qol.coreAnswered}/48 • Core Total: ${qol.coreTotal ?? 'Incomplete'} • Core Mean: ${qol.coreMean ?? 'Incomplete'}`,
    [
      { header: 'Domain', width: 18 },
      { header: 'Type', width: 11 },
      { header: 'Item ID', width: 11 },
      { header: 'Statement (English)', width: 46 },
      { header: 'Statement (Arabic)', width: 38 },
      { header: 'Score (1–5)', width: 12 },
      { header: 'Likert Label', width: 22 },
    ],
    qolRows
  );

  const safePtId = (r.pt_id || r.id).replace(/[^a-zA-Z0-9_-]/g, '_');
  await triggerWorkbookDownload(wb, `BD_Patient_${safePtId}_${exportDate}.xlsx`);
}

// ============================================================================
// 2. FULL MULTI-SHEET STUDY BACKUP EXCEL WORKBOOK TEMPLATE
// ============================================================================

export async function exportCohortBackupToExcel(
  records: ParticipantRecord[],
  strobeLogs: StrobeLog[],
  sites: SiteConfig[],
  settings: StudySettings,
  scopeLabel = 'Full_Database_Backup'
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = settings.studyTitle || 'Degree of Control in Bipolar Patients';
  wb.created = new Date();

  const exportDate = new Date().toISOString().slice(0, 10);
  const exportTimestamp = new Date().toLocaleString();
  const completed = records.filter((r) => r.status === 'completed');
  const drafts = records.filter((r) => r.status !== 'completed');
  const mainCompleted = completed.filter((r) => r.study_phase === 'main');
  const pilotCompleted = completed.filter((r) => r.study_phase === 'pilot');

  const ratedCgi = completed.filter((r) => computeCGIBP(r, settings.cgiCutoff).controlBin !== null);
  const controlledCnt = ratedCgi.filter((r) => computeCGIBP(r, settings.cgiCutoff).controlBin === 1).length;
  const controlPct = ratedCgi.length ? `${Math.round((controlledCnt / ratedCgi.length) * 100)}%` : 'N/A';
  const mmasStats = calcMeanSD(
    completed.map((r) => computeMMAS8(r).total).filter((v): v is number => v !== null)
  );
  const qolStats = calcMeanSD(
    completed.map((r) => computeQoLBD(r).coreMean).filter((v): v is number => v !== null)
  );

  // --------------------------------------------------------------------------
  // SHEET 0: EXECUTIVE BACKUP COVER & DIRECTORY
  // --------------------------------------------------------------------------
  const cover = wb.addWorksheet('00_Backup_Summary', {
    views: [{ showGridLines: true }],
  });
  cover.getColumn(1).width = 34;
  cover.getColumn(2).width = 36;
  cover.getColumn(3).width = 48;

  styleSheetBanner(
    cover,
    `${settings.studyTitle} — Structured Excel Database Backup`,
    `Exported ${exportTimestamp} • Scope: ${scopeLabel.replace(/_/g, ' ')} • De-Identified (IRB-JUH Compliant; Street Address PII Excluded)`,
    3
  );

  const metaHead = cover.getRow(4);
  metaHead.getCell(1).value = 'Backup Overview Metric';
  metaHead.getCell(2).value = 'Value';
  metaHead.getCell(3).value = 'Notes';
  styleTableHeader(metaHead);

  const summaryRows: Array<[string, string | number, string]> = [
    ['Study Name', settings.studyTitle, 'BD-Control Jordan Research Suite'],
    ['Backup Export Timestamp', exportTimestamp, 'Snapshot of Cloud Firestore records'],
    ['Total Patient Records Included', records.length, `${completed.length} Completed • ${drafts.length} Drafts`],
    ['Main Study (Completed)', mainCompleted.length, 'Target N = 385'],
    ['Pilot Phase (Completed)', pilotCompleted.length, 'Target N = 35'],
    ['CGI-BP Binary Control Cutoff', `≤ ${settings.cgiCutoff}`, `Controlled rate among rated completed: ${controlPct} (${controlledCnt}/${ratedCgi.length})`],
    ['Mean MMAS-8 Score (Completed)', mmasStats.mean !== null ? `${mmasStats.mean} ± ${mmasStats.sd}` : 'N/A', 'Scale range 0–8'],
    ['Mean QoL.BD Core Score (Completed)', qolStats.mean !== null ? `${qolStats.mean} ± ${qolStats.sd}` : 'N/A', 'Scale range 1–5'],
    ['STROBE Screening Log Entries', strobeLogs.length, 'Included in 07_STROBE_Screening_Log'],
  ];

  summaryRows.forEach((vals, idx) => {
    const row = cover.getRow(5 + idx);
    row.getCell(1).value = vals[0];
    row.getCell(2).value = vals[1];
    row.getCell(3).value = vals[2];
    styleDataRow(row, idx % 2 === 1);
    row.getCell(1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.slateDark } };
  });

  // Site Breakdown sub-table
  const siteStartRow = 16;
  const siteHead = cover.getRow(siteStartRow);
  siteHead.getCell(1).value = 'Participating Clinic / Site';
  siteHead.getCell(2).value = 'Total Records (Completed / Draft)';
  siteHead.getCell(3).value = 'Main Completed / Pilot Completed';
  styleTableHeader(siteHead, COLORS.tealDark);

  sites.forEach((site, idx) => {
    const sRecs = records.filter((r) => r.site_code === site.code);
    const sComp = sRecs.filter((r) => r.status === 'completed');
    const sDraft = sRecs.length - sComp.length;
    const sMain = sComp.filter((r) => r.study_phase === 'main').length;
    const sPilot = sComp.filter((r) => r.study_phase === 'pilot').length;
    const row = cover.getRow(siteStartRow + 1 + idx);
    row.getCell(1).value = `${site.name} (${site.code})`;
    row.getCell(2).value = `${sRecs.length} (${sComp.length} completed, ${sDraft} draft)`;
    row.getCell(3).value = `${sMain} Main / ${sPilot} Pilot`;
    styleDataRow(row, idx % 2 === 1);
  });

  // Workbook Sheet Guide
  const guideStartRow = siteStartRow + sites.length + 3;
  const guideHead = cover.getRow(guideStartRow);
  guideHead.getCell(1).value = 'Worksheet Tab';
  guideHead.getCell(2).value = 'Contents';
  guideHead.getCell(3).value = 'Primary Purpose';
  styleTableHeader(guideHead);

  const guideItems: Array<[string, string, string]> = [
    ['01_Patient_Overview', 'Master summary row per participant', 'Quick lookup of status, collector, eligibility, and headline scores'],
    ['02_Demographics', 'Complete Section 1 socio-demographics', 'Human-readable decoded demographic and socioeconomic profile'],
    ['03_Bipolar_Clinical', 'Timeline, computed delays, meds, history', 'Full clinical history, delays, pharmacotherapy, relatives, substance use'],
    ['04_Comorbidities_Psychosocial', 'Core 6 + Extended comorbidities & psychosocial', 'Chronic medical conditions and social/financial stressors'],
    ['05_CGI_BP_&_MMAS8', 'CGI-BP severity/change & MMAS-8 all 8 items', 'Primary control outcome & medication adherence item-level backup'],
    ['06_QoL_BD_56_Items', '14 QoL.BD domain scores + all 56 raw items', 'Complete item-by-item quality of life backup (zero data loss)'],
    ['07_STROBE_Screening_Log', 'Clinic recruitment & exclusion audit log', 'STROBE flow diagram backup across all clinics'],
    ['08_SPSS_Numeric_Backup', 'Numeric-coded dataset (-99 Missing, -88 N/A)', 'Direct import into SPSS v29, R, or Stata'],
  ];

  guideItems.forEach((vals, idx) => {
    const row = cover.getRow(guideStartRow + 1 + idx);
    row.getCell(1).value = vals[0];
    row.getCell(2).value = vals[1];
    row.getCell(3).value = vals[2];
    styleDataRow(row, idx % 2 === 1);
    row.getCell(1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.tealMid } };
  });

  // --------------------------------------------------------------------------
  // SHEET 1: PATIENT OVERVIEW & HEADLINE OUTCOMES
  // --------------------------------------------------------------------------
  setupTabularSheet(
    wb,
    '01_Patient_Overview',
    `${settings.studyTitle} — Master Patient Overview (${records.length} Patients)`,
    `Includes all records in backup scope with headline clinical outcomes • Exported ${exportTimestamp}`,
    [
      { header: 'Participant ID', width: 16 },
      { header: 'Status', width: 13 },
      { header: 'Study Phase', width: 13 },
      { header: 'Site', width: 24 },
      { header: 'Interviewer / Collector', width: 22 },
      { header: 'Interview Date', width: 14 },
      { header: 'Interview Time', width: 13 },
      { header: 'Gate 0 Eligible & Consented', width: 22 },
      { header: 'Sex', width: 11 },
      { header: 'Age (yrs)', width: 11 },
      { header: 'City', width: 16 },
      { header: 'BD Subtype', width: 18 },
      { header: 'Diag. Delay (mo)', width: 16 },
      { header: 'CGI-BP Overall', width: 22 },
      { header: 'Control Category (3-Tier)', width: 26 },
      { header: `Binary Control (≤${settings.cgiCutoff})`, width: 22 },
      { header: 'MMAS-8 Score', width: 14 },
      { header: 'Adherence Tier', width: 24 },
      { header: 'QoL.BD Core Total', width: 17 },
      { header: 'QoL.BD Core Mean', width: 17 },
      { header: 'Last Updated (UTC)', width: 18 },
    ],
    records.map((r) => {
      const d = computeDelays(r);
      const cgi = computeCGIBP(r, settings.cgiCutoff);
      const m = computeMMAS8(r);
      const q = computeQoLBD(r);
      const gateOk =
        r.inc_age18 &&
        r.inc_bd_confirmed &&
        r.inc_clinic &&
        r.inc_capacity &&
        r.exc_no_psychosis &&
        r.exc_no_cognitive &&
        r.exc_lang_ok &&
        r.consent_agreed === 'yes';
      return [
        r.pt_id,
        r.status === 'completed' ? 'Completed' : 'Draft',
        r.study_phase === 'pilot' ? 'Pilot' : 'Main Study',
        getSiteName(r.site_code, sites),
        safeText(r.interviewer),
        r.interview_date || '',
        r.interview_time || '',
        gateOk ? 'Yes (Consented)' : r.consent_agreed === 'no' ? 'Refused' : 'Incomplete',
        mapCode(r.sex, SEX_MAP, ''),
        r.age ? Number(r.age) : '',
        safeText(r.city),
        mapCode(r.bd_type, BD_TYPE_MAP, ''),
        d.diagDelayMonths ?? '',
        mapCode(r.cgi_overall_sev, CGI_SEV_MAP, ''),
        cgi.controlCatLabel,
        cgi.controlBinLabel,
        m.total ?? '',
        m.label,
        q.coreTotal ?? '',
        q.coreMean ?? '',
        formatIsoShort(r.updatedAt),
      ];
    })
  );

  // --------------------------------------------------------------------------
  // SHEET 2: COMPLETE DEMOGRAPHICS (SECTION 1)
  // --------------------------------------------------------------------------
  setupTabularSheet(
    wb,
    '02_Demographics',
    `${settings.studyTitle} — Section 1: Socio-Demographics`,
    'Human-readable decoded demographic and socioeconomic profile per patient (street address PII excluded)',
    [
      { header: 'Participant ID', width: 16 },
      { header: 'Status', width: 12 },
      { header: 'Phase', width: 12 },
      { header: 'Site', width: 10 },
      { header: 'Sex', width: 11 },
      { header: 'Age (yrs)', width: 11 },
      { header: 'City', width: 16 },
      { header: 'Current Region', width: 16 },
      { header: 'Region of Origin', width: 16 },
      { header: 'Marital Status', width: 16 },
      { header: 'Spouse Education', width: 18 },
      { header: 'Living Status', width: 22 },
      { header: 'Literacy', width: 18 },
      { header: 'Education Level', width: 22 },
      { header: 'Employment Status', width: 22 },
      { header: 'Current Job / Occupation', width: 24 },
      { header: 'Lost Job Due to BD', width: 18 },
      { header: 'Job Loss Fin. Impact', width: 18 },
      { header: 'Changed Job Due to BD', width: 20 },
      { header: 'Job Change Fin. Impact', width: 20 },
      { header: 'Monthly Income (JOD)', width: 20 },
      { header: 'Insurance Coverage', width: 20 },
      { header: 'Children < 18 yrs', width: 16 },
    ],
    records.map((r) => [
      r.pt_id,
      r.status === 'completed' ? 'Completed' : 'Draft',
      r.study_phase === 'pilot' ? 'Pilot' : 'Main',
      r.site_code,
      mapCode(r.sex, SEX_MAP, ''),
      r.age ? Number(r.age) : '',
      safeText(r.city),
      mapCode(r.region_current, REGION_MAP, ''),
      mapCode(r.region_origin, REGION_MAP, ''),
      mapCode(r.marital_status, MARITAL_MAP, ''),
      String(r.marital_status) === '2' ? mapCode(r.spouse_edu, SPOUSE_EDU_MAP, '') : 'N/A',
      mapCode(r.living_status, LIVING_MAP, ''),
      mapCode(r.literacy, LITERACY_MAP, ''),
      mapCode(r.education, EDUCATION_MAP, ''),
      mapCode(r.employment, EMPLOYMENT_MAP, ''),
      safeText(r.current_job),
      mapCode(r.lost_job, YES_NO, ''),
      String(r.lost_job) === '1' ? mapCode(r.lost_job_fin, YES_NO, '') : 'N/A',
      mapCode(r.changed_job, YES_NO, ''),
      String(r.changed_job) === '1' ? mapCode(r.changed_job_fin, YES_NO, '') : 'N/A',
      mapCode(r.income_jod, INCOME_MAP, ''),
      mapCode(r.insurance, INSURANCE_MAP, ''),
      r.children_u18 !== '' ? Number(r.children_u18) : '',
    ])
  );

  // --------------------------------------------------------------------------
  // SHEET 3: BIPOLAR TIMELINE, DELAYS & CLINICAL HISTORY (SECTION 2)
  // --------------------------------------------------------------------------
  setupTabularSheet(
    wb,
    '03_Bipolar_Clinical',
    `${settings.studyTitle} — Section 2: Bipolar Timeline, Delays & Clinical History`,
    'Includes illness onset ages, computed delays, relapses, hospitalizations, pharmacotherapy, family history, and lifestyle factors',
    [
      { header: 'Participant ID', width: 16 },
      { header: 'BD Subtype', width: 18 },
      { header: 'Age 1st Symptoms', width: 16 },
      { header: 'Date 1st Symptoms', width: 16 },
      { header: 'Age 1st Presentation', width: 18 },
      { header: 'Date 1st Presentation', width: 18 },
      { header: 'Age at Diagnosis', width: 16 },
      { header: 'Date at Diagnosis', width: 16 },
      { header: 'Age 1st Treatment', width: 17 },
      { header: 'Date 1st Treatment', width: 17 },
      { header: 'Pres. Delay (mo)', width: 15 },
      { header: 'Diag. Delay (mo)', width: 15 },
      { header: 'Tx Delay (mo)', width: 14 },
      { header: 'Illness Dur. (yrs)', width: 16 },
      { header: 'Hx Recurrence', width: 14 },
      { header: 'Relapses (12m)', width: 14 },
      { header: 'Last Relapse Date', width: 16 },
      { header: 'Ever Hospitalized', width: 16 },
      { header: '# Hospitalizations', width: 17 },
      { header: 'On BD Meds', width: 13 },
      { header: 'Current Medications', width: 30 },
      { header: 'Meds Duration (mo)', width: 17 },
      { header: 'Med Regularity', width: 15 },
      { header: 'Side Effects', width: 13 },
      { header: 'Side Effect Tags', width: 28 },
      { header: 'Side Effects Notes', width: 26 },
      { header: 'Psychotherapy', width: 14 },
      { header: 'Psychosocial Prog.', width: 17 },
      { header: 'Program Offered', width: 15 },
      { header: 'Hx Depression', width: 15 },
      { header: 'Hx Anxiety', width: 14 },
      { header: 'Family Hx Mood', width: 15 },
      { header: 'Affected Relatives', width: 34 },
      { header: 'Female Parity', width: 16 },
      { header: 'Menopause', width: 13 },
      { header: 'Menopause Age', width: 14 },
      { header: 'Smoking Status', width: 16 },
      { header: 'Cigs / Day', width: 12 },
      { header: 'Smoked After Diag.', width: 17 },
      { header: 'Alcohol Use', width: 13 },
      { header: 'Other Substances', width: 16 },
    ],
    records.map((r) => {
      const d = computeDelays(r);
      const isFemale = String(r.sex) === '2';
      const isSmoker = String(r.smoking_status) === '1' || String(r.smoking_status) === '2';
      return [
        r.pt_id,
        mapCode(r.bd_type, BD_TYPE_MAP, ''),
        r.age_first_symptoms || '',
        r.date_first_symptoms || '',
        r.age_first_pres || '',
        r.date_first_pres || '',
        r.age_diagnosis || '',
        r.date_diagnosis || '',
        r.age_first_tx || '',
        r.date_first_tx || '',
        d.presDelayMonths ?? '',
        d.diagDelayMonths ?? '',
        d.txDelayMonths ?? '',
        d.illnessDurYrs ?? '',
        mapCode(r.hx_recurrence, YES_NO, ''),
        String(r.hx_recurrence) === '1' ? r.relapses_12m || '' : 'N/A',
        r.last_relapse_date || '',
        mapCode(r.ever_hospitalized, YES_NO, ''),
        String(r.ever_hospitalized) === '1' ? r.num_hospitalizations || '' : 'N/A',
        mapCode(r.on_bd_meds, YES_NO, ''),
        String(r.on_bd_meds) === '1' ? (r.meds_list || []).join(', ') : 'N/A',
        String(r.on_bd_meds) === '1' ? r.meds_duration_months || '' : 'N/A',
        String(r.on_bd_meds) === '1' ? mapCode(r.med_regularity, MED_REG_MAP, '') : 'N/A',
        String(r.on_bd_meds) === '1' ? mapCode(r.had_side_effects, YES_NO, '') : 'N/A',
        String(r.had_side_effects) === '1' ? (r.side_effects_tags || []).join(', ') : '',
        safeText(r.side_effects_text),
        mapCode(r.psych_counseling, YES_NO, ''),
        mapCode(r.psychosocial_prog, YES_NO, ''),
        String(r.psychosocial_prog) === '0' ? mapCode(r.psychosocial_offered, YES_NO, '') : 'N/A',
        mapCode(r.hx_depression, PSYCH_TIMING_MAP, ''),
        mapCode(r.hx_anxiety, PSYCH_TIMING_MAP, ''),
        mapCode(r.fam_hx_mood, YES_NO, ''),
        formatRelativesSummary(r),
        isFemale ? safeText(r.female_parity) : 'N/A',
        isFemale ? mapCode(r.female_menopause, YES_NO, '') : 'N/A',
        isFemale && String(r.female_menopause) === '1' ? r.female_menopause_age || '' : 'N/A',
        mapCode(r.smoking_status, SMOKING_MAP, ''),
        isSmoker ? r.smoking_cigs_day || '' : 'N/A',
        isSmoker ? mapCode(r.smoking_after_diag, YES_NO, '') : 'N/A',
        mapCode(r.alcohol_use, YES_NO, ''),
        mapCode(r.other_substances, YES_NO, ''),
      ];
    })
  );

  // --------------------------------------------------------------------------
  // SHEET 4: COMORBIDITIES & PSYCHOSOCIAL FACTORS (SECTIONS 3 & 4)
  // --------------------------------------------------------------------------
  setupTabularSheet(
    wb,
    '04_Comorbidities_Psychosocial',
    `${settings.studyTitle} — Sections 3 & 4: Medical Comorbidities & Psychosocial Determinants`,
    '6 Core chronic conditions, extended medical/psychiatric review, and psychosocial stressors per patient',
    [
      { header: 'Participant ID', width: 16 },
      ...CORE_COMORBIDITIES.map((c) => ({ header: c.en, width: 18 })),
      { header: 'Other Chronic Conditions', width: 28 },
      { header: 'Extended Comorbidities Count', width: 16 },
      { header: 'Extended Comorbidities List', width: 42 },
      { header: 'Family Support', width: 22 },
      { header: 'Social Problems', width: 15 },
      { header: 'Financial Difficulties', width: 18 },
      { header: 'Recent Stressful Events', width: 20 },
      { header: 'Stressful Events Details', width: 34 },
    ],
    records.map((r) => [
      r.pt_id,
      ...CORE_COMORBIDITIES.map((c) => mapCode(r.core_comorb?.[c.key] ?? 0, COMORB_DUR_MAP)),
      safeText(r.other_chronic_text),
      (r.ext_comorb || []).length,
      (r.ext_comorb || []).map((k) => EXT_COMORB_MAP[k] || k).join('; '),
      mapCode(r.family_support, FAMILY_SUPPORT_MAP, ''),
      mapCode(r.social_problems, YES_NO, ''),
      mapCode(r.financial_difficulties, YES_NO, ''),
      mapCode(r.recent_stressful_events, YES_NO, ''),
      safeText(r.stressful_events_spec),
    ])
  );

  // --------------------------------------------------------------------------
  // SHEET 5: CGI-BP & MMAS-8 SCALES (SECTIONS 5 & 6)
  // --------------------------------------------------------------------------
  setupTabularSheet(
    wb,
    '05_CGI_BP_&_MMAS8',
    `${settings.studyTitle} — Sections 5 & 6: CGI-BP Control & MMAS-8 Adherence`,
    `CGI-BP clinical severity ratings, binary control (cutoff ≤ ${settings.cgiCutoff}), and item-level MMAS-8 adherence backup`,
    [
      { header: 'Participant ID', width: 16 },
      { header: 'CGI-BP Mania Sev.', width: 22 },
      { header: 'CGI-BP Depression Sev.', width: 22 },
      { header: 'CGI-BP Overall Sev.', width: 22 },
      { header: 'CGI-BP Overall Change', width: 22 },
      { header: 'Control Tier (3-Cat)', width: 26 },
      { header: `Binary Control (≤${settings.cgiCutoff})`, width: 22 },
      { header: 'MMAS-8 Entry Mode', width: 16 },
      ...MMAS8_ITEMS.map((_, idx) => ({ header: `MMAS Q${idx + 1}`, width: 15 })),
      { header: 'MMAS-8 Total (0–8)', width: 17 },
      { header: 'MMAS-8 Adherence Tier', width: 25 },
    ],
    records.map((r) => {
      const cgi = computeCGIBP(r, settings.cgiCutoff);
      const m = computeMMAS8(r);
      return [
        r.pt_id,
        mapCode(r.cgi_mania_sev, CGI_SEV_MAP, ''),
        mapCode(r.cgi_dep_sev, CGI_SEV_MAP, ''),
        mapCode(r.cgi_overall_sev, CGI_SEV_MAP, ''),
        mapCode(r.cgi_overall_chg, CGI_CHG_MAP, ''),
        cgi.controlCatLabel,
        cgi.controlBinLabel,
        r.mmas_mode === 'direct' ? 'Direct Score' : 'Guided 8-Item',
        ...MMAS8_ITEMS.map((item) =>
          r.mmas_mode === 'direct'
            ? 'Direct'
            : formatMmasItem(r.mmas_items?.[item.id], item.type === 'likert')
        ),
        m.total ?? '',
        m.label,
      ];
    })
  );

  // --------------------------------------------------------------------------
  // SHEET 6: QoL.BD DOMAIN SCORES & ALL 56 ITEMS (SECTION 7)
  // --------------------------------------------------------------------------
  const allQolItems = QOLBD_DOMAINS.flatMap((d) =>
    d.items.map((it) => ({ id: it.id, header: `${it.id.toUpperCase()} (${d.name})` }))
  );

  setupTabularSheet(
    wb,
    '06_QoL_BD_56_Items',
    `${settings.studyTitle} — Section 7: QoL.BD Domain Scores & Complete 56-Item Backup`,
    'Includes all 12 core domains, optional Work/Education domains, Core Total/Mean, and every raw item response (1–5)',
    [
      { header: 'Participant ID', width: 16 },
      { header: 'Core Items Answered', width: 18 },
      { header: 'QoL.BD Core Total', width: 17 },
      { header: 'QoL.BD Core Mean', width: 17 },
      { header: 'Work Engaged', width: 14 },
      { header: 'Education Engaged', width: 17 },
      ...QOLBD_DOMAINS.map((d) => ({ header: `${d.name} (/20)`, width: 15 })),
      ...allQolItems.map((it) => ({ header: it.header, width: 18 })),
    ],
    records.map((r) => {
      const q = computeQoLBD(r);
      return [
        r.pt_id,
        `${q.coreAnswered}/48`,
        q.coreTotal ?? '',
        q.coreMean ?? '',
        mapCode(r.qol_work_engaged, YES_NO, ''),
        mapCode(r.qol_edu_engaged, YES_NO, ''),
        ...QOLBD_DOMAINS.map((d) => q.domainScores[d.key] ?? ''),
        ...allQolItems.map((it) =>
          r.qol_items?.[it.id] !== undefined ? Number(r.qol_items[it.id]) : ''
        ),
      ];
    })
  );

  // --------------------------------------------------------------------------
  // SHEET 7: STROBE SCREENING FLOW LOG
  // --------------------------------------------------------------------------
  setupTabularSheet(
    wb,
    '07_STROBE_Screening_Log',
    `${settings.studyTitle} — STROBE Recruitment & Exclusion Screening Log (${strobeLogs.length} Entries)`,
    'Complete chronological screening audit trail across all participating clinics',
    [
      { header: 'Log ID', width: 22 },
      { header: 'Timestamp (UTC)', width: 20 },
      { header: 'Site', width: 26 },
      { header: 'Interviewer / Collector', width: 24 },
      { header: 'Screening Outcome', width: 30 },
      { header: 'Outcome Code', width: 18 },
    ],
    strobeLogs.map((l) => [
      l.id,
      formatIsoShort(l.timestamp),
      getSiteName(l.site_code, sites),
      safeText(l.interviewer),
      STROBE_LABEL_MAP[l.outcome] || l.outcome,
      l.outcome,
    ])
  );

  // --------------------------------------------------------------------------
  // SHEET 8: SPSS / R NUMERIC-CODED BACKUP (-99 MISSING / -88 N/A)
  // --------------------------------------------------------------------------
  if (records.length > 0) {
    const numericRows = records.map((r) => buildNumericRow(r, sites, settings.cgiCutoff));
    const numKeys = Object.keys(numericRows[0]) as Array<keyof (typeof numericRows)[0]>;
    setupTabularSheet(
      wb,
      '08_SPSS_Numeric_Backup',
      `${settings.studyTitle} — SPSS v29 & R Numeric-Coded Dataset Backup`,
      'Standardized numeric coding (-99 = Missing, -88 = Not Applicable) matching the study codebook',
      numKeys.map((k) => ({ header: String(k), width: Math.max(14, String(k).length + 3) })),
      numericRows.map((row) => numKeys.map((k) => row[k]))
    );
  }

  const safeScope = scopeLabel.replace(/[^a-zA-Z0-9_-]/g, '_');
  await triggerWorkbookDownload(wb, `BD_Control_Jordan_${safeScope}_${exportDate}.xlsx`);
}
