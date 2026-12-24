import type { ParticipantRecord, SiteConfig, StrobeLog, StudyPhase } from './types';

// ============================================================================
// 1. PROTOCOL CONSTANTS, SITES, & VALIDATED CLINICAL SCALE DEFINITIONS
// ============================================================================

export const STUDY_ID = 'bd-control-jordan';
export const BOOTSTRAP_PI_EMAIL = 'noobyesnoob@gmail.com';
export const DEFAULT_STUDY_TITLE = 'Degree of Control in Bipolar Patients';
export const TARGET_SAMPLE_SIZE = 200;

export const MAIN_INTERVIEWERS = [
  'Dr Tala Darabkeh',
  'Dr Mohammad Hanaktah',
  'Hani Al-Emoush',
  'Ali Hwarat',
  'Rawan Wraikat',
] as const;

export const LEGACY_DEMO_INTERVIEWERS = [
  'Dr. Tariq Al-Masri',
  'Lina Haddad',
  'Omar Al-Zoubi',
  'Rana Khoury',
] as const;

export const DEFAULT_SITES: SiteConfig[] = [
  { code: 'JUH', name: 'Jordan University Hospital (JUH)', nameAr: 'مستشفى الجامعة الأردنية', prefix: 'JUH', builtIn: true },
  { code: 'MOH', name: 'MoH Psychiatric Clinics', nameAr: 'عيادات الطب النفسي - وزارة الصحة', prefix: 'MOH', builtIn: true },
];

export const JORDAN_CITIES = [
  'Amman', 'Zarqa', 'Irbid', 'Russeifa', 'Aqaba', 'Madaba',
  'Al-Salt', 'Jerash', 'Ajloun', 'Karak', 'Mafraq', "Ma'an", 'Tafilah',
];

export const REGIONS = [
  { val: 1, en: 'Central', ar: 'الوسط' },
  { val: 2, en: 'Western', ar: 'الغرب' },
  { val: 3, en: 'Eastern', ar: 'الشرق' },
  { val: 4, en: 'Northern', ar: 'الشمال' },
  { val: 5, en: 'Southern', ar: 'الجنوب' },
];

export const MEDICATION_OPTIONS = [
  { val: 'Lithium', en: 'Lithium' },
  { val: 'Valproate', en: 'Valproate' },
  { val: 'Lamotrigine', en: 'Lamotrigine' },
  { val: 'Carbamazepine', en: 'Carbamazepine' },
  { val: 'Quetiapine', en: 'Quetiapine' },
  { val: 'Olanzapine', en: 'Olanzapine' },
  { val: 'Risperidone', en: 'Risperidone' },
  { val: 'Aripiprazole', en: 'Aripiprazole' },
  { val: 'Antidepressants', en: 'Antidepressants' },
  { val: 'Other', en: 'Other' },
];

export const SIDE_EFFECT_TAGS = [
  { val: 'Weight gain', en: 'Weight gain' },
  { val: 'Sedation', en: 'Sedation / Drowsiness' },
  { val: 'Tremor', en: 'Tremor' },
  { val: 'GI upset', en: 'GI Upset' },
  { val: 'Cognitive dulling', en: 'Cognitive Dulling' },
  { val: 'Dry mouth', en: 'Dry Mouth' },
  { val: 'Metabolic', en: 'Metabolic / Lipids' },
  { val: 'EPS', en: 'Extrapyramidal' },
  { val: 'Other', en: 'Other' },
];

export const CORE_COMORBIDITIES = [
  { key: 'arthritis', en: 'Arthritis', ar: 'التهاب المفاصل' },
  { key: 'diabetes', en: 'Diabetes', ar: 'السكري' },
  { key: 'migraine', en: 'Migraine', ar: 'الشقيقة (الصداع النصفي)' },
  { key: 'heart', en: 'Heart problems', ar: 'مشاكل القلب' },
  { key: 'hypertension', en: 'High blood pressure', ar: 'ارتفاع ضغط الدم' },
  { key: 'low_back_pain', en: 'Low back pain', ar: 'آلام أسفل الظهر' },
];

export const EXTENDED_COMORBIDITY_GROUPS = [
  {
    id: 'neuro',
    title: 'Neurologic & Sensory',
    titleAr: 'الأعصاب والحواس',
    items: [
      { key: 'headaches', en: 'Frequent/severe headaches', ar: 'صداع متكرر أو شديد' },
      { key: 'syncope', en: 'Fainting, dizzy episodes, or syncope', ar: 'إغماء أو دوخة متكررة' },
      { key: 'stroke_tia', en: 'Stroke, TIA, or head injury', ar: 'جلطة دماغية أو إصابة رأس' },
      { key: 'epilepsy', en: 'Epilepsy, seizures, or neurologic disorders', ar: 'صرع أو نوبات تشنجية' },
      { key: 'vision', en: 'Eye or vision problems', ar: 'مشاكل في النظر أو العين' },
      { key: 'ent', en: 'ENT problems / hearing loss', ar: 'مشاكل الأنف والأذن والحنجرة' },
    ],
  },
  {
    id: 'cardiopulm',
    title: 'Cardiopulmonary & Vascular',
    titleAr: 'القلب والجهاز التنفسي',
    items: [
      { key: 'allergies', en: 'Allergies or anaphylaxis', ar: 'حساسية شديدة' },
      { key: 'asthma_copd', en: 'Shortness of breath, asthma, or COPD', ar: 'ربو أو ضيق تنفس مزمن' },
      { key: 'tb', en: 'Tuberculosis or positive TB test', ar: 'السل أو فحص إيجابي للسل' },
      { key: 'clot_pe', en: 'Aneurysm, blood clot, or PE', ar: 'تجلطات دموية أو تمدد أوعية' },
      { key: 'palpitations', en: 'Murmurs or palpitations', ar: 'خفقان أو مشاكل صمامات القلب' },
    ],
  },
  {
    id: 'gi_endo',
    title: 'GI, Renal, Endocrine & MSK',
    titleAr: 'الهضمي والغدد والكلى',
    items: [
      { key: 'gi', en: 'Gastrointestinal disorders', ar: 'اضطرابات الجهاز الهضمي' },
      { key: 'liver', en: 'Liver disease', ar: 'أمراض الكبد' },
      { key: 'hernia', en: 'Intestinal or hernia problems', ar: 'مشاكل الأمعاء أو الفتق' },
      { key: 'renal', en: 'Urinary / kidney disorders', ar: 'أمراض الكلى والمسالك البولية' },
      { key: 'thyroid_endo', en: 'Thyroid or endocrine disorders', ar: 'اضطرابات الغدة الدرقية والغدد الصماء' },
      { key: 'joint_injury', en: 'Joint or back injury', ar: 'إصابة سابقة في المفاصل أو الظهر' },
      { key: 'rheum', en: 'Rheumatologic disorder', ar: 'أمراض روماتيزمية' },
    ],
  },
  {
    id: 'heme_other',
    title: 'Hematology, Oncology & Other',
    titleAr: 'الدم والأورام وأخرى',
    items: [
      { key: 'anemia', en: 'Anemia', ar: 'فقر الدم' },
      { key: 'transfusion', en: 'History of blood transfusion', ar: 'نقل دم سابق' },
      { key: 'infectious', en: 'Chronic infectious disease', ar: 'أمراض معدية مزمنة' },
      { key: 'skin', en: 'Skin or nail disorders', ar: 'أمراض الجلد أو الأظافر' },
      { key: 'cancer', en: 'History of cancer', ar: 'تاريخ مرضي للأورام' },
    ],
  },
  {
    id: 'psych_hist',
    title: 'Recent Psychiatric & Behavioral',
    titleAr: 'التاريخ النفسي الحديث',
    items: [
      { key: 'psychotherapy_2y', en: 'Psychotherapy / counseling (last 2 yrs)', ar: 'علاج نفسي كلامي (آخر سنتين)' },
      { key: 'eating_disorder', en: 'Eating disorder symptoms', ar: 'أعراض اضطرابات الأكل' },
      { key: 'self_harm_2y', en: 'Self-injury or suicidal behavior (last 2 yrs)', ar: 'إيذاء النفس أو سلوك انتحاري (آخر سنتين)' },
      { key: 'substance_prob', en: 'Alcohol or drug-related problems', ar: 'مشاكل متعلقة بالكحول أو المواد' },
      { key: 'mental_consult', en: 'Requested mental health consultation', ar: 'رغبة في استشارة نفسية إضافية' },
    ],
  },
];

export const CGI_SEV_ANCHORS = [
  { score: 1, label: 'Normal, not ill', desc: 'Euthymic, no current mood symptoms', ar: 'طبيعي، غير مريض' },
  { score: 2, label: 'Minimally ill', desc: 'Borderline/subthreshold symptoms, minimal impairment', ar: 'أعراض طفيفة جداً' },
  { score: 3, label: 'Mildly ill', desc: 'Mild mood symptoms, mild functional impact', ar: 'مريض بشكل خفيف' },
  { score: 4, label: 'Moderately ill', desc: 'Clear mood episode with noticeable functional impairment', ar: 'مريض بشكل متوسط' },
  { score: 5, label: 'Markedly ill', desc: 'Marked symptoms causing substantial interference', ar: 'مريض بشكل ملحوظ' },
  { score: 6, label: 'Severely ill', desc: 'Severe symptoms, major disruption of daily life', ar: 'مريض بشكل شديد' },
  { score: 7, label: 'Very severely ill', desc: 'Among the most extremely ill patients', ar: 'شديد جداً' },
];

export const CGI_CHG_ANCHORS = [
  { score: 0, label: 'N/A', desc: 'Not applicable / first visit' },
  { score: 1, label: 'Very much improved', desc: 'Complete or near-complete remission' },
  { score: 2, label: 'Much improved', desc: 'Substantial clinical improvement' },
  { score: 3, label: 'Minimally improved', desc: 'Slight symptom reduction' },
  { score: 4, label: 'No change', desc: 'Unchanged from preceding phase' },
  { score: 5, label: 'Minimally worse', desc: 'Slight worsening of symptoms' },
  { score: 6, label: 'Much worse', desc: 'Clinically significant worsening' },
  { score: 7, label: 'Very much worse', desc: 'Severe relapse / deterioration' },
];

export const MMAS8_ITEMS = [
  { id: 'q1', type: 'yn' as const, reverse: false, en: 'Do you sometimes forget to take your bipolar medication?', ar: 'هل تنسى أحياناً تناول أدوية اضطراب ثنائي القطب؟' },
  { id: 'q2', type: 'yn' as const, reverse: false, en: 'Over the past 2 weeks, were there any days when you did not take your medication?', ar: 'خلال الأسبوعين الماضيين، هل مرت أيام لم تتناول فيها دواءك؟' },
  { id: 'q3', type: 'yn' as const, reverse: false, en: 'Have you ever cut back or stopped taking your medication without telling your doctor because you felt worse?', ar: 'هل قمت بتقليل أو إيقاف دوائك دون إخبار الطبيب لأنك شعرت بتحسن أقل أو آثار جانبية؟' },
  { id: 'q4', type: 'yn' as const, reverse: false, en: 'When you travel or leave home, do you sometimes forget to bring along your medication?', ar: 'عند السفر أو الخروج من المنزل، هل تنسى أحياناً أخذ دوائك معك؟' },
  { id: 'q5', type: 'yn' as const, reverse: true, en: 'Did you take all your prescribed medication yesterday?', ar: 'هل تناولت جميع أدويتك الموصوفة يوم أمس؟' },
  { id: 'q6', type: 'yn' as const, reverse: false, en: 'When you feel like your symptoms are under control, do you sometimes stop taking your medication?', ar: 'عندما تشعر أن أعراضك تحت السيطرة، هل تتوقف أحياناً عن تناول الدواء؟' },
  { id: 'q7', type: 'yn' as const, reverse: false, en: 'Do you ever feel hassled about sticking to your treatment plan?', ar: 'هل تشعر أحياناً بالانزعاج أو الضيق من الالتزام اليومي بخطتك العلاجية؟' },
  { id: 'q8', type: 'likert' as const, reverse: false, en: 'How often do you have difficulty remembering to take all your medication?', ar: 'كم مرة تواجه صعوبة في تذكر تناول جميع أدويتك؟' },
];

export const MMAS8_Q8_OPTS = [
  { val: 1.0, en: 'Never / Rarely', ar: 'أبداً / نادراً' },
  { val: 0.75, en: 'Once in a while', ar: 'بين الحين والآخر' },
  { val: 0.5, en: 'Sometimes', ar: 'أحياناً' },
  { val: 0.25, en: 'Usually', ar: 'غالباً' },
  { val: 0.0, en: 'All the time', ar: 'طوال الوقت' },
];

export const QOLBD_DOMAINS = [
  {
    key: 'physical', name: 'Physical', ar: 'الصحة الجسدية', core: true,
    items: [
      { id: 'qol_01', en: 'Had plenty of energy', ar: 'كان لدي طاقة كافية ووفيرة' },
      { id: 'qol_02', en: 'Had the right amount of exercise for me', ar: 'مارست القدر المناسب لي من النشاط البدني' },
      { id: 'qol_03', en: 'Felt physically well', ar: 'شعرت بصحة جسدية جيدة' },
      { id: 'qol_04', en: 'Been content with my sex life', ar: 'كنت راضياً عن حياتي الزوجية / الجنسية' },
    ],
  },
  {
    key: 'sleep', name: 'Sleep', ar: 'النوم', core: true,
    items: [
      { id: 'qol_05', en: 'Woken up feeling refreshed', ar: 'استيقظت وأنا أشعر بالانتعاش والراحة' },
      { id: 'qol_06', en: 'Had no problems getting out of bed', ar: 'لم أواجه صعوبة في النهوض من السرير' },
      { id: 'qol_07', en: 'Had about the right amount of sleep for me', ar: 'حصلت على ساعات نوم مناسبة لي' },
      { id: 'qol_08', en: 'Kept a routine in my sleep-wake schedule', ar: 'حافظت على روتين منتظم في أوقات النوم والاستيقاظ' },
    ],
  },
  {
    key: 'mood', name: 'Mood', ar: 'المزاج', core: true,
    items: [
      { id: 'qol_09', en: 'Felt happy', ar: 'شعرت بالسعادة' },
      { id: 'qol_10', en: 'Enjoyed things as much as I usually do', ar: 'استمتعت بالأشياء كما أعتاد عادةً' },
      { id: 'qol_11', en: 'Felt able to cope', ar: 'شعرت بالقدرة على التكيف والتعامل مع الأمور' },
      { id: 'qol_12', en: 'Felt emotionally balanced', ar: 'شعرت بالتوازن العاطفي والمزاجي' },
    ],
  },
  {
    key: 'cognition', name: 'Cognition', ar: 'الإدراك والتركيز', core: true,
    items: [
      { id: 'qol_13', en: 'Thought clearly', ar: 'فكرت بوضوح' },
      { id: 'qol_14', en: 'Had good concentration', ar: 'كان تركيزي جيداً' },
      { id: 'qol_15', en: 'Had no difficulties with my memory', ar: 'لم أواجه صعوبات في الذاكرة' },
      { id: 'qol_16', en: 'Made plans without difficulty', ar: 'وضعت خططي دون صعوبة' },
    ],
  },
  {
    key: 'leisure', name: 'Leisure', ar: 'أوقات الفراغ', core: true,
    items: [
      { id: 'qol_17', en: 'Enjoyed my leisure activities', ar: 'استمتعت بأنشطة أوقات الفراغ' },
      { id: 'qol_18', en: 'Been interested in my leisure activities', ar: 'كنت مهتماً بهواياتي وأنشطة فراغي' },
      { id: 'qol_19', en: 'Had fun during my leisure activities', ar: 'شعرت بالمرح أثناء أنشطة أوقات الفراغ' },
      { id: 'qol_20', en: 'Expressed my creativity', ar: 'عبّرت عن إبداعي' },
    ],
  },
  {
    key: 'social', name: 'Social', ar: 'العلاقات الاجتماعية', core: true,
    items: [
      { id: 'qol_21', en: 'Enjoyed spending time with other people', ar: 'استمتعت بقضاء الوقت مع الآخرين' },
      { id: 'qol_22', en: 'Been interested in my social relationships', ar: 'كنت مهتماً بعلاقاتي الاجتماعية' },
      { id: 'qol_23', en: 'Had meaningful friendships', ar: 'كانت لدي صداقات هادفة وحقيقية' },
      { id: 'qol_24', en: 'Been able to share feelings or problems with a friend', ar: 'تمكنت من مشاركة مشاعري أو مشاكلي مع صديق' },
    ],
  },
  {
    key: 'spirituality', name: 'Spirituality', ar: 'الجانب الروحاني', core: true,
    items: [
      { id: 'qol_25', en: 'Been satisfied with the spiritual side of my life', ar: 'كنت راضياً عن الجانب الروحاني في حياتي' },
      { id: 'qol_26', en: 'Expressed my spirituality as I wish', ar: 'عبّرت عن روحانيتي كما أرغب' },
      { id: 'qol_27', en: 'Practised my spirituality as I wish', ar: 'مارست عباداتي وشعائري كما أرغب' },
      { id: 'qol_28', en: 'Kept routine in my spiritual life', ar: 'حافظت على انتظام في حياتي الروحانية' },
    ],
  },
  {
    key: 'finance', name: 'Finance', ar: 'الوضع المالي', core: true,
    items: [
      { id: 'qol_29', en: 'Had enough money for basic needs', ar: 'كان لدي ما يكفي من المال للاحتياجات الأساسية' },
      { id: 'qol_30', en: 'Had enough money for extras', ar: 'كان لدي ما يكفي من المال للكماليات' },
      { id: 'qol_31', en: 'Felt secure about my current financial situation', ar: 'شعرت بالأمان تجاه وضعي المالي الحالي' },
      { id: 'qol_32', en: 'Had no difficulties with debts', ar: 'لم أواجه صعوبات تتعلق بالديون' },
    ],
  },
  {
    key: 'household', name: 'Household', ar: 'شؤون المنزل', core: true,
    items: [
      { id: 'qol_33', en: 'Done my daily household chores', ar: 'أنجزت أعمالي المنزلية اليومية' },
      { id: 'qol_34', en: 'Been organized around my home', ar: 'كنت منظماً في منزلي' },
      { id: 'qol_35', en: 'Kept my home tidy', ar: 'حافظت على ترتيب منزلي' },
      { id: 'qol_36', en: 'Kept my home clean', ar: 'حافظت على نظافة منزلي' },
    ],
  },
  {
    key: 'self_esteem', name: 'Self-Esteem', ar: 'تقدير الذات', core: true,
    items: [
      { id: 'qol_37', en: 'Felt respected', ar: 'شعرت بالاحترام من الآخرين' },
      { id: 'qol_38', en: 'Felt accepted by others', ar: 'شعرت بالقبول من الآخرين' },
      { id: 'qol_39', en: 'Felt as worthwhile as other people', ar: 'شعرت أن لي قيمة مثل بقية الناس' },
      { id: 'qol_40', en: 'Felt able to cope with stigma', ar: 'شعرت بالقدرة على التعامل مع الوصمة الاجتماعية' },
    ],
  },
  {
    key: 'independence', name: 'Independence', ar: 'الاستقلالية', core: true,
    items: [
      { id: 'qol_41', en: 'Had a sense of freedom', ar: 'شعرت بقدر من الحرية' },
      { id: 'qol_42', en: 'Felt safe in my home environment', ar: 'شعرت بالأمان في بيئة منزلي' },
      { id: 'qol_43', en: 'Traveled around freely (driving / public transport)', ar: 'تنقلت بحرية (القيادة أو المواصلات العامة)' },
      { id: 'qol_44', en: 'Felt others have allowed me my independence', ar: 'شعرت أن الآخرين يحترمون استقلاليتي' },
    ],
  },
  {
    key: 'identity', name: 'Identity', ar: 'الهوية والذات', core: true,
    items: [
      { id: 'qol_45', en: 'Had a strong sense of self', ar: 'كان لدي إحساس قوي بذاتي' },
      { id: 'qol_46', en: "Had a stable sense of what I'm really like", ar: 'كان لدي تصور مستقر عن حقيقتي وشخصيتي' },
      { id: 'qol_47', en: "Had a clear idea of what I want and don't want", ar: 'كانت لدي فكرة واضحة عما أريده وما لا أريده' },
      { id: 'qol_48', en: 'Had control over my life', ar: 'شعرت بالتحكم والسيطرة على حياتي' },
    ],
  },
  {
    key: 'work', name: 'Work (Optional)', ar: 'العمل (اختياري)', core: false,
    items: [
      { id: 'qol_49', en: 'Been confident in my abilities at work', ar: 'كنت واثقاً بقدراتي في العمل' },
      { id: 'qol_50', en: 'Met demands at work', ar: 'أنجزت متطلبات العمل المطلوبة مني' },
      { id: 'qol_51', en: 'Been satisfied with the quality of my work', ar: 'كنت راضياً عن جودة عملي' },
      { id: 'qol_52', en: 'Been reliable at work', ar: 'كنت موضع ثقة واعتماد في عملي' },
    ],
  },
  {
    key: 'education', name: 'Education (Optional)', ar: 'التعليم (اختياري)', core: false,
    items: [
      { id: 'qol_53', en: 'Enjoyed my educational activities', ar: 'استمتعت بأنشطتي الدراسية والتعليمية' },
      { id: 'qol_54', en: 'Felt confident about finishing my educational activities', ar: 'كنت واثقاً من قدرتي على إتمام دراستي' },
      { id: 'qol_55', en: 'Performed to my usual standards educationally', ar: 'أديت دراسياً وفق مستواي المعتاد' },
      { id: 'qol_56', en: 'Organized my educational activities adequately', ar: 'نظمت أنشطتي الدراسية بشكل جيد' },
    ],
  },
];

export const STROBE_OUTCOMES = [
  { id: 'consented', label: 'Eligible & Consented', color: 'bg-emerald-600 hover:bg-emerald-700 text-white' },
  { id: 'refused', label: 'Refused Consent', color: 'bg-amber-600 hover:bg-amber-700 text-white' },
  { id: 'excl_age', label: 'Excluded: <18 yrs', color: 'bg-slate-700 hover:bg-slate-800 text-white' },
  { id: 'excl_psychosis', label: 'Excluded: Acute Psychosis', color: 'bg-rose-700 hover:bg-rose-800 text-white' },
  { id: 'excl_cognitive', label: 'Excluded: Severe Cognitive', color: 'bg-rose-600 hover:bg-rose-700 text-white' },
  { id: 'excl_lang', label: 'Excluded: Language Barrier', color: 'bg-slate-600 hover:bg-slate-700 text-white' },
  { id: 'excl_not_bd', label: 'Excluded: Not BD I/II', color: 'bg-slate-500 hover:bg-slate-600 text-white' },
];

// ============================================================================
// 2. AUTO-ID GENERATOR, SCORING ENGINES & STATISTICAL UTILITIES
// ============================================================================

export function generateNextId(
  siteCode: string,
  _phase: StudyPhase,
  sites: SiteConfig[],
  existingRecords: ParticipantRecord[]
): string {
  const siteObj = sites.find((s) => s.code === siteCode) || sites[0];
  const prefix = (siteObj?.prefix || siteCode || 'SITE')
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
  let maxNum = 0;
  const regex = new RegExp(`^${prefix}-(\\d+)$`, 'i');
  existingRecords.forEach((r) => {
    const m = (r.pt_id || '').match(regex);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > maxNum) maxNum = n;
    }
  });
  return `${prefix}-${String(maxNum + 1).padStart(3, '0')}`;
}

export function createEmptyRecord(
  siteCode: string,
  phase: StudyPhase,
  sites: SiteConfig[],
  existingRecords: ParticipantRecord[],
  defaultInterviewer = '',
  creatorUid = ''
): ParticipantRecord {
  const now = new Date();
  return {
    id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    createdBy: creatorUid,
    updatedBy: creatorUid,
    status: 'draft',
    study_phase: phase,
    site_code: siteCode,
    pt_id: generateNextId(siteCode, phase, sites, existingRecords),
    interviewer: defaultInterviewer,
    interview_date: now.toISOString().slice(0, 10),
    interview_time: now.toTimeString().slice(0, 5),

    // Gate 0
    inc_age18: false,
    inc_bd_confirmed: false,
    inc_clinic: false,
    inc_capacity: false,
    exc_no_psychosis: false,
    exc_no_cognitive: false,
    exc_lang_ok: false,
    consent_agreed: '',

    // Section 1: Demographics
    pii_address: '',
    sex: '',
    age: '',
    city: '',
    region_current: '',
    region_origin: '',
    marital_status: '',
    spouse_edu: '',
    living_status: '',
    literacy: '',
    education: '',
    employment: '',
    current_job: '',
    lost_job: '',
    lost_job_fin: '',
    changed_job: '',
    changed_job_fin: '',
    income_jod: '',
    insurance: '',
    children_u18: '',

    // Section 2: Bipolar Timeline & Clinical
    bd_type: '',
    age_first_symptoms: '',
    date_first_symptoms: '',
    age_first_pres: '',
    date_first_pres: '',
    age_diagnosis: '',
    date_diagnosis: '',
    age_first_tx: '',
    date_first_tx: '',
    hx_recurrence: '',
    relapses_12m: '',
    last_relapse_date: '',
    ever_hospitalized: '',
    num_hospitalizations: '',
    on_bd_meds: '',
    meds_list: [],
    meds_duration_months: '',
    med_regularity: '',
    had_side_effects: '',
    side_effects_tags: [],
    side_effects_text: '',
    psych_counseling: '',
    psychosocial_prog: '',
    psychosocial_offered: '',
    hx_depression: '',
    hx_anxiety: '',
    fam_hx_mood: '',
    relatives: [],
    female_parity: '',
    female_menopause: '',
    female_menopause_age: '',
    smoking_status: '',
    smoking_cigs_day: '',
    smoking_after_diag: '',
    alcohol_use: '',
    other_substances: '',

    // Section 3: Comorbidities
    core_comorb: {
      arthritis: 0,
      diabetes: 0,
      migraine: 0,
      heart: 0,
      hypertension: 0,
      low_back_pain: 0,
    },
    other_chronic_text: '',
    ext_comorb: [],

    // Section 4: Psychosocial
    family_support: '',
    social_problems: '',
    financial_difficulties: '',
    recent_stressful_events: '',
    stressful_events_spec: '',

    // Section 5: CGI-BP
    cgi_mania_sev: '',
    cgi_dep_sev: '',
    cgi_overall_sev: '',
    cgi_overall_chg: '',

    // Section 6: MMAS-8
    mmas_mode: 'guided',
    mmas_direct_score: '',
    mmas_items: {},

    // Section 7: QoL.BD
    qol_work_engaged: '',
    qol_edu_engaged: '',
    qol_items: {},
  };
}

export function computeDelays(r: ParticipantRecord) {
  const num = (v: unknown) =>
    v !== '' && v !== null && v !== undefined && !isNaN(parseFloat(String(v)))
      ? parseFloat(String(v))
      : null;
  const age = num(r.age);
  const sym = num(r.age_first_symptoms);
  const pres = num(r.age_first_pres);
  const diag = num(r.age_diagnosis);
  const tx = num(r.age_first_tx);

  const warnings: string[] = [];
  if (age !== null) {
    if (sym !== null && sym > age) warnings.push('Age at first symptoms exceeds current age.');
    if (pres !== null && pres > age) warnings.push('Age at first presentation exceeds current age.');
    if (diag !== null && diag > age) warnings.push('Age at BD diagnosis exceeds current age.');
    if (tx !== null && tx > age) warnings.push('Age at first treatment exceeds current age.');
  }
  if (sym !== null && pres !== null && pres < sym) warnings.push('First presentation is earlier than first symptoms.');
  if (pres !== null && diag !== null && diag < pres) warnings.push('Confirmed diagnosis is earlier than first presentation.');
  if (sym !== null && diag !== null && diag < sym) warnings.push('Confirmed diagnosis is earlier than first symptoms.');
  if (sym !== null && tx !== null && tx < sym) warnings.push('First mood stabilizer is earlier than first symptoms.');

  const diffYrs = (a: number | null, b: number | null) =>
    a !== null && b !== null && b >= a ? +(b - a).toFixed(1) : null;
  const presDelayYrs = diffYrs(sym, pres);
  const diagDelayYrs = diffYrs(sym, diag);
  const txDelayYrs = diffYrs(sym, tx);
  const illnessDurYrs = diffYrs(sym, age);

  return {
    presDelayYrs,
    presDelayMonths: presDelayYrs !== null ? Math.round(presDelayYrs * 12) : null,
    diagDelayYrs,
    diagDelayMonths: diagDelayYrs !== null ? Math.round(diagDelayYrs * 12) : null,
    txDelayYrs,
    txDelayMonths: txDelayYrs !== null ? Math.round(txDelayYrs * 12) : null,
    illnessDurYrs,
    warnings,
  };
}

export function computeCGIBP(r: ParticipantRecord, cutoff = 2) {
  const overall = parseInt(String(r.cgi_overall_sev), 10);
  if (isNaN(overall)) {
    return { controlCat: null, controlCatLabel: 'Not Rated', controlBin: null, controlBinLabel: 'Pending' };
  }
  let controlCat = 3;
  let controlCatLabel = 'Poorly Controlled (≥4)';
  if (overall <= 2) {
    controlCat = 1;
    controlCatLabel = 'Controlled / Remitted (≤2)';
  } else if (overall === 3) {
    controlCat = 2;
    controlCatLabel = 'Partially Controlled (3)';
  }
  const controlBin = overall <= cutoff ? 1 : 0;
  const controlBinLabel =
    controlBin === 1 ? `Controlled (≤${cutoff})` : `Poorly Controlled (≥${cutoff + 1})`;
  return { controlCat, controlCatLabel, controlBin, controlBinLabel };
}

export function computeMMAS8(r: ParticipantRecord) {
  let total: number | null = null;
  if (r.mmas_mode === 'direct') {
    const val = parseFloat(String(r.mmas_direct_score));
    if (!isNaN(val) && val >= 0 && val <= 8) total = +val.toFixed(2);
  } else {
    const items = r.mmas_items || {};
    const answeredCount = MMAS8_ITEMS.filter(
      (it) => items[it.id] !== undefined && items[it.id] !== ''
    ).length;
    if (answeredCount === 8) {
      let sum = 0;
      MMAS8_ITEMS.forEach((it) => {
        if (it.type === 'yn') {
          if (it.reverse) {
            if (items[it.id] === 'yes') sum += 1;
          } else {
            if (items[it.id] === 'no') sum += 1;
          }
        } else {
          sum += parseFloat(String(items[it.id])) || 0;
        }
      });
      total = +sum.toFixed(2);
    }
  }
  if (total === null) return { total: null, cat: null, label: 'Incomplete' };
  if (total === 8) return { total, cat: 3, label: 'High Adherence (=8)' };
  if (total >= 6) return { total, cat: 2, label: 'Medium Adherence (6 to <8)' };
  return { total, cat: 1, label: 'Low Adherence (<6)' };
}

export function computeQoLBD(r: ParticipantRecord) {
  const items = r.qol_items || {};
  const domainScores: Record<string, number | null> = {};
  let coreAnswered = 0;
  let coreSum = 0;

  QOLBD_DOMAINS.forEach((dom) => {
    const vals = dom.items
      .map((it) => parseInt(String(items[it.id]), 10))
      .filter((v) => !isNaN(v));
    if (dom.core) coreAnswered += vals.length;
    if (vals.length === 4) {
      const s = vals.reduce((a, b) => a + b, 0);
      domainScores[dom.key] = s;
      if (dom.core) coreSum += s;
    } else {
      domainScores[dom.key] = null;
    }
  });

  const coreComplete = coreAnswered === 48;
  return {
    domainScores,
    coreAnswered,
    coreComplete,
    coreTotal: coreComplete ? coreSum : null,
    coreMean: coreComplete ? +(coreSum / 48).toFixed(2) : null,
  };
}

export function calcMeanSD(arr: number[]) {
  const valid = arr.filter((v) => typeof v === 'number' && !isNaN(v));
  if (!valid.length) return { mean: null, sd: null };
  const mean = valid.reduce((a, b) => a + b, 0) / valid.length;
  const variance =
    valid.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / Math.max(1, valid.length - 1);
  return { mean: +mean.toFixed(1), sd: +Math.sqrt(variance).toFixed(1) };
}

export function calcMedianIQR(arr: number[]) {
  const valid = arr.filter((v) => typeof v === 'number' && !isNaN(v)).sort((a, b) => a - b);
  if (!valid.length) return { median: null, q1: null, q3: null };
  const pct = (p: number) => {
    const idx = (valid.length - 1) * p;
    const lo = Math.floor(idx);
    const hi = Math.ceil(idx);
    return +(valid[lo] + (valid[hi] - valid[lo]) * (idx - lo)).toFixed(1);
  };
  return { median: pct(0.5), q1: pct(0.25), q3: pct(0.75) };
}

export interface PotentialDuplicate {
  record: ParticipantRecord;
  level: 'high' | 'moderate';
  score: number;
  matchedFields: string[];
}

export function findPotentialDuplicates(
  target: ParticipantRecord,
  existingRecords: ParticipantRecord[]
): PotentialDuplicate[] {
  const num = (v: unknown): number | null => {
    if (v === '' || v === null || v === undefined) return null;
    const n = parseFloat(String(v));
    return Number.isNaN(n) ? null : n;
  };
  const norm = (v: unknown): string => String(v ?? '').trim().toLowerCase();

  const tSex = norm(target.sex);
  const tAge = num(target.age);

  // Require at least Sex + Age before running duplicate detection to prevent noise
  if (!tSex || tAge === null) return [];

  const tCity = norm(target.city);
  const tSite = norm(target.site_code);
  const tMarital = norm(target.marital_status);
  const tEdu = norm(target.education);
  const tBdType = norm(target.bd_type);
  const tSymAge = num(target.age_first_symptoms);
  const tDiagAge = num(target.age_diagnosis);
  const tTxAge = num(target.age_first_tx);

  const matches: PotentialDuplicate[] = [];

  for (const r of existingRecords) {
    if (r.id === target.id) continue;

    const rSex = norm(r.sex);
    const rAge = num(r.age);
    if (!rSex || rAge === null) continue;
    if (rSex !== tSex) continue;

    const ageDiff = Math.abs(tAge - rAge);
    if (ageDiff > 1) continue;

    let score = 20; // Exact sex match
    const matchedFields: string[] = [tSex === '1' ? 'Male' : 'Female'];
    let extraSignals = 0;
    let timelineMatched = false;

    if (ageDiff === 0) {
      score += 25;
      matchedFields.push(`Age ${tAge}`);
    } else {
      score += 10;
      matchedFields.push(`Age ~${rAge}`);
    }

    const rCity = norm(r.city);
    if (tCity && rCity && tCity === rCity) {
      score += 15;
      extraSignals++;
      matchedFields.push(`City: ${r.city}`);
    }

    const rSite = norm(r.site_code);
    if (tSite && rSite && tSite === rSite) {
      score += 10;
      extraSignals++;
      matchedFields.push(`Site: ${r.site_code}`);
    }

    const rMarital = norm(r.marital_status);
    if (tMarital && rMarital && tMarital === rMarital) {
      score += 10;
      extraSignals++;
      matchedFields.push('Same Marital Status');
    }

    const rEdu = norm(r.education);
    if (tEdu && rEdu && tEdu === rEdu) {
      score += 5;
      extraSignals++;
      matchedFields.push('Same Education');
    }

    const rBdType = norm(r.bd_type);
    if (tBdType && rBdType && tBdType === rBdType) {
      score += 15;
      extraSignals++;
      matchedFields.push(tBdType === '1' ? 'BD I' : tBdType === '2' ? 'BD II' : 'BD Unspecified');
    }

    const rSymAge = num(r.age_first_symptoms);
    if (tSymAge !== null && rSymAge !== null && Math.abs(tSymAge - rSymAge) <= 1) {
      score += 20;
      extraSignals++;
      timelineMatched = true;
      matchedFields.push(`1st Symptoms ~${rSymAge}y`);
    }

    const rDiagAge = num(r.age_diagnosis);
    if (tDiagAge !== null && rDiagAge !== null && Math.abs(tDiagAge - rDiagAge) <= 1) {
      score += 25;
      extraSignals++;
      timelineMatched = true;
      matchedFields.push(`Diag. Age ~${rDiagAge}y`);
    }

    const rTxAge = num(r.age_first_tx);
    if (tTxAge !== null && rTxAge !== null && Math.abs(tTxAge - rTxAge) <= 1) {
      score += 15;
      extraSignals++;
      timelineMatched = true;
      matchedFields.push(`1st Tx ~${rTxAge}y`);
    }

    // Thresholds tuned for hospital cohorts:
    // - Moderate: exact age + at least 2 extra signals (score >= 65), OR ±1y age + timeline match (score >= 70)
    // - High: score >= 85 with exact age + timeline match, OR score >= 85 with 4+ matching signals
    const isHigh =
      (ageDiff === 0 && timelineMatched && score >= 80) ||
      (ageDiff === 0 && extraSignals >= 4 && score >= 85) ||
      (timelineMatched && extraSignals >= 4 && score >= 85);

    const isModerate =
      !isHigh &&
      ((ageDiff === 0 && extraSignals >= 2 && score >= 65) ||
        (ageDiff === 1 && timelineMatched && extraSignals >= 3 && score >= 70));

    if (isHigh || isModerate) {
      matches.push({
        record: r,
        level: isHigh ? 'high' : 'moderate',
        score,
        matchedFields,
      });
    }
  }

  return matches.sort((a, b) => b.score - a.score);
}

// ============================================================================
// 3. DEMO DATASET GENERATOR (25 REALISTIC JORDAN CLINICAL RECORDS + STROBE)
// ============================================================================

export function generateDemoDataset(
  sites: SiteConfig[],
  existingRecords: ParticipantRecord[],
  creatorUid: string
): { records: ParticipantRecord[]; strobeLogs: StrobeLog[] } {
  const interviewers = [...MAIN_INTERVIEWERS];
  const cities = ['Amman', 'Irbid', 'Zarqa', 'Al-Salt', 'Madaba', 'Karak'];
  const medsPool = [
    ['Lithium', 'Quetiapine'],
    ['Valproate', 'Olanzapine'],
    ['Lamotrigine'],
    ['Lithium', 'Lamotrigine'],
    ['Valproate', 'Aripiprazole'],
  ];
  const records: ParticipantRecord[] = [];
  const strobeLogs: StrobeLog[] = [];
  const seedTag = Date.now().toString(36);

  for (let i = 0; i < 25; i++) {
    const site = i % 2 === 0 ? 'JUH' : 'MOH';
    const phase: StudyPhase = 'main';
    const rec = createEmptyRecord(
      site,
      phase,
      sites,
      [...existingRecords, ...records],
      interviewers[i % interviewers.length],
      creatorUid
    );
    rec.id = `rec_demo_${seedTag}_${i}`;

    const age = 22 + ((i * 7) % 40);
    const firstSym = Math.max(15, age - (4 + (i % 14)));
    const firstPres = +(firstSym + 0.5 + ((i * 3) % 4)).toFixed(1);
    const diagAge = Math.min(age, +(firstPres + 1 + ((i * 5) % 6)).toFixed(1));
    const txAge = Math.min(age, +(diagAge + (i % 2 === 0 ? 0.2 : 0.8)).toFixed(1));

    const controlled = i % 10 < 5;
    const cgiOverall = controlled ? (i % 2 === 0 ? 1 : 2) : i % 3 === 0 ? 3 : i % 2 === 0 ? 4 : 5;
    const mmasScore = controlled ? (i % 3 === 0 ? 8 : 7) : i % 2 === 0 ? 4.5 : 5.75;

    const qolItems: Record<string, number> = {};
    QOLBD_DOMAINS.filter((d) => d.core).forEach((dom, dIdx) => {
      dom.items.forEach((it, itIdx) => {
        const base = controlled ? 4 : 2;
        const jitter = ((i + dIdx + itIdx) % 3) - 1;
        qolItems[it.id] = Math.min(5, Math.max(1, base + (jitter > 0 ? 1 : jitter < 0 ? -1 : 0)));
      });
    });

    Object.assign(rec, {
      status: 'completed' as const,
      inc_age18: true,
      inc_bd_confirmed: true,
      inc_clinic: true,
      inc_capacity: true,
      exc_no_psychosis: true,
      exc_no_cognitive: true,
      exc_lang_ok: true,
      consent_agreed: 'yes',
      sex: i % 2 === 0 ? 2 : 1,
      age: String(age),
      city: cities[i % cities.length],
      region_current: (i % 5) + 1,
      region_origin: ((i + 1) % 5) + 1,
      marital_status: (i % 4) + 1,
      spouse_edu: (i % 4) + 1 === 2 ? (i % 4) + 2 : '',
      living_status: (i % 4) + 1,
      literacy: 1,
      education: (i % 3) + 3,
      employment: (i % 5) + 1,
      current_job: (i % 5) + 1 <= 2 ? 'Office Administrator' : '',
      lost_job: controlled ? 0 : 1,
      lost_job_fin: controlled ? '' : 1,
      changed_job: i % 3 === 0 ? 1 : 0,
      changed_job_fin: i % 3 === 0 ? 1 : '',
      income_jod: (i % 4) + 1,
      insurance: site === 'JUH' ? 3 : 1,
      children_u18: String(i % 4),
      bd_type: i % 3 === 0 ? 2 : 1,
      age_first_symptoms: String(firstSym),
      age_first_pres: String(firstPres),
      age_diagnosis: String(diagAge),
      age_first_tx: String(txAge),
      hx_recurrence: controlled ? i % 2 : 1,
      relapses_12m: controlled ? '0' : String((i % 3) + 1),
      ever_hospitalized: i % 2 === 0 ? 1 : 0,
      num_hospitalizations: i % 2 === 0 ? String((i % 3) + 1) : '',
      on_bd_meds: 1,
      meds_list: medsPool[i % medsPool.length],
      meds_duration_months: String(12 + i * 4),
      med_regularity: controlled ? 1 : 2,
      had_side_effects: i % 2,
      side_effects_tags: i % 2 ? ['Weight gain', 'Sedation'] : [],
      psych_counseling: i % 2,
      psychosocial_prog: i % 4 === 0 ? 1 : 0,
      psychosocial_offered: i % 4 === 0 ? '' : 0,
      hx_depression: i % 3,
      hx_anxiety: (i + 1) % 3,
      fam_hx_mood: i % 3 === 0 ? 1 : 0,
      relatives:
        i % 3 === 0
          ? [{ degree: '1st', side: 'Maternal', sex: 'Female', age_diag: '28', disorder: 'BD I' }]
          : [],
      smoking_status: i % 3 === 0 ? 1 : 0,
      smoking_cigs_day: i % 3 === 0 ? '20' : '',
      smoking_after_diag: i % 3 === 0 ? 1 : '',
      alcohol_use: 0,
      other_substances: 0,
      core_comorb: {
        arthritis: i % 6 === 0 ? 2 : 0,
        diabetes: i % 5 === 0 ? 2 : 0,
        migraine: i % 4 === 0 ? 2 : 0,
        heart: 0,
        hypertension: i % 4 === 1 ? 2 : 0,
        low_back_pain: i % 3 === 0 ? 1 : 0,
      },
      family_support: controlled ? 4 : 2,
      social_problems: controlled ? 0 : 1,
      financial_difficulties: i % 2,
      recent_stressful_events: controlled ? 0 : 1,
      cgi_mania_sev: String(Math.max(1, cgiOverall - 1)),
      cgi_dep_sev: String(cgiOverall),
      cgi_overall_sev: String(cgiOverall),
      cgi_overall_chg: controlled ? '2' : '4',
      mmas_mode: 'direct' as const,
      mmas_direct_score: String(mmasScore),
      qol_work_engaged: 0,
      qol_edu_engaged: 0,
      qol_items: qolItems,
    });

    records.push(rec);
    strobeLogs.push({
      id: `st_demo_c_${seedTag}_${i}`,
      timestamp: new Date(Date.now() - i * 3600000).toISOString(),
      site_code: site,
      interviewer: rec.interviewer,
      outcome: 'consented',
      loggedBy: creatorUid,
    });
  }

  const extraOutcomes = [
    'refused', 'refused', 'refused', 'refused', 'refused', 'refused',
    'excl_psychosis', 'excl_psychosis', 'excl_not_bd', 'excl_not_bd',
    'excl_age', 'excl_cognitive', 'excl_lang',
  ];
  extraOutcomes.forEach((out, idx) => {
    strobeLogs.push({
      id: `st_demo_e_${seedTag}_${idx}`,
      timestamp: new Date(Date.now() - (idx + 1) * 5400000).toISOString(),
      site_code: idx % 2 === 0 ? 'JUH' : 'MOH',
      interviewer: interviewers[idx % interviewers.length],
      outcome: out,
      loggedBy: creatorUid,
    });
  });

  return { records, strobeLogs };
}

// ============================================================================
// 4. SPSS v29 & R DATA EXPORT ENGINE (-99 MISSING, -88 N/A, ZERO PII)
// ============================================================================

export function csvEscape(v: unknown): string {
  if (v === null || v === undefined) return '';
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function downloadFile(content: string, filename: string, mime = 'text/csv;charset=utf-8;') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function buildNumericRow(r: ParticipantRecord, sites: SiteConfig[], cgiCutoff: number) {
  const miss = (v: unknown) => (v === '' || v === null || v === undefined ? -99 : Number(v));
  const cond = (isApp: boolean, v: unknown) => (!isApp ? -88 : miss(v));
  const siteIdx = Math.max(1, sites.findIndex((s) => s.code === r.site_code) + 1);
  const delays = computeDelays(r);
  const cgi = computeCGIBP(r, cgiCutoff);
  const mmas = computeMMAS8(r);
  const qol = computeQoLBD(r);

  const isMarried = String(r.marital_status) === '2';
  const isFemale = String(r.sex) === '2';
  const isSmoker = String(r.smoking_status) === '1' || String(r.smoking_status) === '2';
  const hasMeds = String(r.on_bd_meds) === '1';

  return {
    pt_id: r.pt_id,
    site_code: siteIdx,
    sex: miss(r.sex),
    age: miss(r.age),
    region_current: miss(r.region_current),
    region_origin: miss(r.region_origin),
    marital_status: miss(r.marital_status),
    spouse_edu: cond(isMarried, r.spouse_edu),
    living_status: miss(r.living_status),
    literacy: miss(r.literacy),
    education: miss(r.education),
    employment: miss(r.employment),
    lost_job: miss(r.lost_job),
    lost_job_fin: cond(String(r.lost_job) === '1', r.lost_job_fin),
    changed_job: miss(r.changed_job),
    changed_job_fin: cond(String(r.changed_job) === '1', r.changed_job_fin),
    income_jod: miss(r.income_jod),
    insurance: miss(r.insurance),
    children_u18: miss(r.children_u18),
    bd_type: miss(r.bd_type),
    age_first_symptoms: miss(r.age_first_symptoms),
    age_first_pres: miss(r.age_first_pres),
    age_diagnosis: miss(r.age_diagnosis),
    age_first_tx: miss(r.age_first_tx),
    pres_delay_months: delays.presDelayMonths ?? -99,
    diag_delay_months: delays.diagDelayMonths ?? -99,
    tx_delay_months: delays.txDelayMonths ?? -99,
    hx_recurrence: miss(r.hx_recurrence),
    relapses_12m: cond(String(r.hx_recurrence) === '1', r.relapses_12m),
    ever_hospitalized: miss(r.ever_hospitalized),
    num_hospitalizations: cond(String(r.ever_hospitalized) === '1', r.num_hospitalizations),
    on_bd_meds: miss(r.on_bd_meds),
    meds_duration_months: cond(hasMeds, r.meds_duration_months),
    med_regularity: cond(hasMeds, r.med_regularity),
    had_side_effects: cond(hasMeds, r.had_side_effects),
    psych_counseling: miss(r.psych_counseling),
    psychosocial_prog: miss(r.psychosocial_prog),
    psychosocial_offered: cond(String(r.psychosocial_prog) === '0', r.psychosocial_offered),
    hx_depression: miss(r.hx_depression),
    hx_anxiety: miss(r.hx_anxiety),
    fam_hx_mood: miss(r.fam_hx_mood),
    fam_relatives_cnt: String(r.fam_hx_mood) === '1' ? (r.relatives || []).length : -88,
    female_menopause: cond(isFemale, r.female_menopause),
    female_menopause_age: cond(isFemale && String(r.female_menopause) === '1', r.female_menopause_age),
    smoking_status: miss(r.smoking_status),
    smoking_cigs_day: cond(isSmoker, r.smoking_cigs_day),
    smoking_after_diag: cond(isSmoker, r.smoking_after_diag),
    alcohol_use: miss(r.alcohol_use),
    other_substances: miss(r.other_substances),
    comorb_arthritis: r.core_comorb?.arthritis ?? 0,
    comorb_diabetes: r.core_comorb?.diabetes ?? 0,
    comorb_migraine: r.core_comorb?.migraine ?? 0,
    comorb_heart: r.core_comorb?.heart ?? 0,
    comorb_hypertension: r.core_comorb?.hypertension ?? 0,
    comorb_low_back_pain: r.core_comorb?.low_back_pain ?? 0,
    family_support: miss(r.family_support),
    social_problems: miss(r.social_problems),
    financial_difficulties: miss(r.financial_difficulties),
    recent_stressful_events: miss(r.recent_stressful_events),
    cgi_bp_mania_sev: miss(r.cgi_mania_sev),
    cgi_bp_dep_sev: miss(r.cgi_dep_sev),
    cgi_bp_overall_sev: miss(r.cgi_overall_sev),
    cgi_bp_overall_chg: miss(r.cgi_overall_chg),
    control_cat: cgi.controlCat ?? -99,
    control_bin: cgi.controlBin ?? -99,
    mmas8_total: mmas.total ?? -99,
    mmas8_cat: mmas.cat ?? -99,
    qolbd_physical: qol.domainScores.physical ?? -99,
    qolbd_sleep: qol.domainScores.sleep ?? -99,
    qolbd_mood: qol.domainScores.mood ?? -99,
    qolbd_cognition: qol.domainScores.cognition ?? -99,
    qolbd_leisure: qol.domainScores.leisure ?? -99,
    qolbd_social: qol.domainScores.social ?? -99,
    qolbd_spirituality: qol.domainScores.spirituality ?? -99,
    qolbd_finance: qol.domainScores.finance ?? -99,
    qolbd_household: qol.domainScores.household ?? -99,
    qolbd_self_esteem: qol.domainScores.self_esteem ?? -99,
    qolbd_independence: qol.domainScores.independence ?? -99,
    qolbd_identity: qol.domainScores.identity ?? -99,
    qolbd_work: String(r.qol_work_engaged) === '1' ? (qol.domainScores.work ?? -99) : -88,
    qolbd_education: String(r.qol_edu_engaged) === '1' ? (qol.domainScores.education ?? -99) : -88,
    qolbd_total: qol.coreTotal ?? -99,
    qolbd_mean: qol.coreMean ?? -99,
  };
}

export function generateSPSSSyntax(sites: SiteConfig[], cgiCutoff: number): string {
  const siteLabels = sites.map((s, i) => `  ${i + 1} '${s.name.replace(/'/g, '')}'`).join('\n');
  return `* Degree of Control in Bipolar Patients (BD-Control Jordan) - SPSS v29 Variable & Value Labels.
* De-identified Statistical Export (IRB-JUH Compliant).

MISSING VALUES ALL (-99, -88).

VARIABLE LABELS
  pt_id 'De-identified Participant ID'
  site_code 'Participating Psychiatric Clinic'
  sex 'Participant Sex'
  age 'Age in Years'
  bd_type 'Bipolar Disorder Subtype'
  pres_delay_months 'Delay to First Presentation (Months)'
  diag_delay_months 'Delay to Confirmed BD Diagnosis (Months)'
  tx_delay_months 'Delay to First Mood Stabilizer (Months)'
  cgi_bp_overall_sev 'CGI-BP Overall Severity (1-7)'
  control_cat 'Degree of Control (3-Tier)'
  control_bin 'Binary Disease Control'
  mmas8_total 'MMAS-8 Total Adherence Score (0-8)'
  mmas8_cat 'MMAS-8 Adherence Tier'
  qolbd_total 'QoL.BD 12-Domain Core Total (48-240)'
  qolbd_mean 'QoL.BD 12-Domain Core Mean (1-5)'.

VALUE LABELS
  site_code
${siteLabels} /
  sex 1 'Male' 2 'Female' /
  bd_type 1 'Bipolar I' 2 'Bipolar II' 3 'Unspecified' /
  control_cat 1 'Controlled (<=2)' 2 'Partially Controlled (3)' 3 'Poorly Controlled (>=4)' /
  control_bin 1 'Controlled (<=${cgiCutoff})' 0 'Poorly Controlled (>=${cgiCutoff + 1})' /
  mmas8_cat 1 'Low (<6)' 2 'Medium (6 to <8)' 3 'High (=8)'.
EXECUTE.`;
}

export function generateRScript(): string {
  return `# Degree of Control in Bipolar Patients (BD-Control Jordan) - R Starter Import & Analysis Script
library(tidyverse)

df <- read_csv("BD_Control_Jordan_SPSS_R_Coded.csv", na = c("-99", "-88", ""))

df <- df %>%
  mutate(
    sex = factor(sex, levels = c(1, 2), labels = c("Male", "Female")),
    bd_type = factor(bd_type, levels = c(1, 2, 3), labels = c("BD I", "BD II", "Unspecified")),
    control_bin = factor(control_bin, levels = c(0, 1), labels = c("Poorly Controlled", "Controlled")),
    mmas8_cat = factor(mmas8_cat, levels = c(1, 2, 3), labels = c("Low", "Medium", "High"))
  )

# Summary of Primary Outcomes
summary(df %>% select(age, diag_delay_months, cgi_bp_overall_sev, mmas8_total, qolbd_mean))

# Logistic Regression: Predictors of Controlled BD
# model <- glm(control_bin ~ mmas8_total + diag_delay_months + age + sex + bd_type, data = df, family = binomial)
# summary(model)`;
}
