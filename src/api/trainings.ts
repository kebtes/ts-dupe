const API_BASE = (import.meta as any).env?.VITE_API_BASE || 'http://127.0.0.1:8002';
const COMPANY_ID = (import.meta as any).env?.VITE_COMPANY_ID || '816e9eab-f109-4de2-b7aa-154f8cb2ac67';
const USER_ROLE = (import.meta as any).env?.VITE_USER_ROLE || 'admin';
const USER_ID = (import.meta as any).env?.VITE_USER_ID || 'designer-1';

const DEFAULT_HEADERS = {
  'Content-Type': 'application/json',
  'Authorization': 'Bearer dev-token',
  'X-TSP-User-ID': USER_ID,
  'X-TSP-Company-ID': COMPANY_ID,
  'X-TSP-Role': USER_ROLE,
};

export type DeliveryMethod = 'ONLINE' | 'OFFLINE' | 'BLENDED';
export type DurationType = 'MINUTES' | 'HOURS' | 'DAYS' | 'WEEKS' | 'MONTHS';
export type LearnerLevel = 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';

export interface TrainingSummary {
  id: string;
  title: string;
  delivery_method: string;
  duration?: number | null;
  duration_type: string;
}

export interface TrainingBasics {
  title: string;
  rationale: string;
  executive_summary: string;
  delivery_method: DeliveryMethod;
  duration: number;
  duration_type: DurationType;
  // Training Profile / Audience Profile fields. Optional and never sent by
  // the create flow: creation fills the Overview only, and both profiles
  // stay empty until they are generated or edited from their tabs.
  scope?: string;
  professional_background?: string;
  attendance_requirement_percentage?: number;
  assessment_result_percentage?: number;
  objectives?: string[];
  learner_level?: LearnerLevel;
  certifications?: string;
  licenses?: string;
  // Fields optionally returned by the AI basics suggester.
  training_tags?: string[];
  country?: string;
  region?: string;
  zone?: string;
  start_date?: string;
  end_date?: string;
  training_type?: string;
  total_participants?: number;
  gender_percentages?: Array<{ gender: string; percentage: number }>;
  age_groups?: string[];
  economic_backgrounds?: string[];
  academic_qualifications?: string[];
  training_purposes?: string[];
  certificate_description?: string;
}

/**
 * Create Training now persists all 14 Overview fields together with the basic
 * fields. The same values are also sent as AI generation context.
 */
export type CreateTrainingPayload = TrainingBasics;

export interface TrainingOverviewPayload {
  training_tags?: string[];
  country?: string | null;
  region?: string | null;
  zone?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  training_type?: string | null;
  total_participants?: number | null;
  gender_percentages?: Array<{ gender: string; percentage: number }>;
  age_groups?: string[];
  economic_backgrounds?: string[];
  academic_qualifications?: string[];
  training_purposes?: string[];
  certificate_description?: string | null;
}

type NamedItem = { id: string; name: string; description: string };

function hasValue(value: any): boolean {
  return value !== undefined && value !== null && value !== '' && !(Array.isArray(value) && value.length === 0);
}

function toNamedItems(value: any): NamedItem[] {
  if (!hasValue(value)) return [];
  const source = Array.isArray(value) ? value : [value];
  return source
    .map((item: any, idx: number) => {
      if (typeof item === 'string') {
        return { id: `item-${idx}`, name: item, description: '' };
      }
      if (item && typeof item === 'object') {
        const name = item.name || item.title || '';
        if (!name) return null;
        return {
          id: item.id || `item-${idx}`,
          name,
          description: item.description || '',
        };
      }
      return null;
    })
    .filter((item): item is NamedItem => item !== null);
}

function toAgeGroups(value: any): Array<{ id: string; name: string; range: string; description?: string }> {
  if (!hasValue(value)) return [];
  const source = Array.isArray(value) ? value : [value];
  return source
    .map((item: any, idx: number) => {
      if (typeof item === 'string') {
        const name = item.trim();
        return {
          id: `age-${idx}`,
          name,
          range: name.replace(/[^\d\u2013\u2014-]/g, '').trim(),
          description: '',
        };
      }
      const name = item?.name || item?.range || '';
      return {
        id: item?.id || `age-${idx}`,
        name,
        range: item?.range || '',
        description: item?.description || '',
      };
    })
    .filter((item) => item.name);
}

function buildZones(country?: string, region?: string, zone?: string) {
  if (!country && !region && !zone) return undefined;
  return [
    {
      id: 'zone-1',
      name: zone || '',
      description: '',
      region: {
        id: 'region-1',
        name: region || '',
        country: { id: 'country-1', name: country || '' },
      },
    },
  ];
}

export function mapBackendTrainingToCanvas(t: any): any {
  const objectives = (t.trainingProfile?.objectives || t.objectives?.specificObjectives || []).map(
    (o: any, idx: number) => ({
      id: o.id || `obj-${idx}`,
      definition: typeof o === 'string' ? o : o.definition || '',
    })
  );
  const trainingTags = toNamedItems(t.trainingTags || t.training_tags);
  const zones =
    hasValue(t.zones) ? t.zones : buildZones(t.country || t.countryName, t.region || t.regionName, t.zone || t.zoneName);
  const rawTrainingType = t.trainingType || t.training_type;
  const trainingType = hasValue(rawTrainingType)
    ? typeof rawTrainingType === 'string'
      ? { id: 'training-type', name: rawTrainingType, description: '' }
      : rawTrainingType
    : undefined;

  return {
    training: {
      id: t.id,
      title: t.title,
      rationale: t.rationale || '',
      executiveSummary: t.executiveSummary || '',
      deliveryMethod: t.deliveryMethod || 'BLENDED',
      duration: t.duration ?? 4,
      durationType: t.durationType || 'WEEKS',
      totalParticipants: t.totalParticipants ?? t.total_participants ?? 0,
      // No invented threshold defaults: empty stays empty.
      attendanceRequirementPercentage: t.attendanceRequirementPercentage ?? null,
      assessmentResultPercentage: t.assessmentResultPercentage ?? null,
      trainingType,
      trainingTags,
      zones,
      startDate: t.startDate || t.start_date || '',
      endDate: t.endDate || t.end_date || '',
      genderPercentages: t.genderPercentages || t.gender_percentages || [],
      ageGroups: toAgeGroups(t.ageGroups || t.age_groups),
      economicBackgrounds: toNamedItems(t.economicBackgrounds || t.economic_backgrounds),
      academicQualifications: toNamedItems(t.academicQualifications || t.academic_qualifications),
      trainingPurposes: toNamedItems(t.trainingPurposes || t.training_purposes),
      certificateDescription: t.certificateDescription ?? t.certificate_description ?? '',
    },
    trainingProfile: {
      ...(t.trainingProfile || {}),
      scope: t.trainingProfile?.scope || '',
      professionalBackground: t.trainingProfile?.professionalBackground || '',
      objectives,
      attendanceRequirementPercentage:
        t.trainingProfile?.attendanceRequirementPercentage ?? t.attendanceRequirementPercentage,
      assessmentResultPercentage:
        t.trainingProfile?.assessmentResultPercentage ?? t.assessmentResultPercentage,
    },
    audienceProfile: {
      ...(t.audienceProfile || {}),
      // No invented defaults: an absent profile value stays empty so the
      // tab reads as unfilled until it is generated or edited.
      learnerLevel: t.audienceProfile?.learnerLevel || null,
      certifications: t.audienceProfile?.certifications || null,
      licenses: t.audienceProfile?.licenses || null,
    },
    objectives: {
      generalObjective:
        t.objectives?.generalObjective ||
        (hasValue(t.objectives?.general_objective) ? { id: 'general-objective', definition: t.objectives.general_objective } : null),
      specificObjectives: objectives,
    },
    modules: t.modules || [],
    contents: t.contents || [],
    assessments: t.assessments || [],
    surveys: t.surveys || [],
  };
}

/**
 * Turn the backend's structured validation payload into a readable message.
 * FastAPI returns `errors: [{loc, msg, type}]`; the service wraps the same
 * shape in its standard error body. Unknown fields never reach the UI as a
 * bare "Failed to create training (422)".
 */
export function formatValidationErrors(err: any, fallback: string): string {
  const details: any[] = [];
  if (Array.isArray(err?.errors)) details.push(...err.errors);
  if (Array.isArray(err?.detail)) details.push(...err.detail);

  const seen = new Set<string>();
  const messages: string[] = [];
  for (const detail of details) {
    if (!detail || typeof detail !== 'object') continue;
    const raw = String(detail.msg || detail.message || '').trim();
    if (!raw) continue;
    const message = raw.replace(/^Value error,\s*/i, '');
    const location = Array.isArray(detail.loc)
      ? detail.loc.filter((part: any) => !['body', 'query', 'path'].includes(part))
      : [];
    const field = location
      .filter((part: any) => typeof part === 'string')
      .map((part: string) => part.replace(/_/g, ' '))
      .join(' → ');
    const line = field ? `${field}: ${message}` : message;
    if (seen.has(line)) continue;
    seen.add(line);
    messages.push(line);
  }

  if (messages.length > 0) return messages.join('; ');
  return String(err?.message || err?.detail || fallback);
}

export async function listTrainings(): Promise<TrainingSummary[]> {
  const res = await fetch(`${API_BASE}/v1/trainings`, {
    headers: DEFAULT_HEADERS,
  });
  if (!res.ok) {
    throw new Error(`Failed to list trainings (${res.status})`);
  }
  const json = await res.json();
  return json.trainings || [];
}

export async function getTrainingDetail(trainingId: string): Promise<any> {
  const res = await fetch(`${API_BASE}/v1/trainings/${encodeURIComponent(trainingId)}`, {
    headers: DEFAULT_HEADERS,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.message || err?.detail || `Failed to load training (${res.status})`);
  }
  const json = await res.json();
  return mapBackendTrainingToCanvas(json.training);
}

export async function suggestTrainingBasics(input: {
  topic: string;
  delivery_method?: DeliveryMethod;
  duration?: number;
  duration_type?: DurationType;
  target_audience?: string;
}): Promise<TrainingBasics> {
  const res = await fetch(`${API_BASE}/v1/trainings/suggest-basics`, {
    method: 'POST',
    headers: DEFAULT_HEADERS,
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.message || err?.detail || `Failed to suggest basics (${res.status})`);
  }
  const json = await res.json();
  return json.data;
}

export async function createTraining(input: CreateTrainingPayload): Promise<any> {
  const res = await fetch(`${API_BASE}/v1/trainings`, {
    method: 'POST',
    headers: DEFAULT_HEADERS,
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(formatValidationErrors(err, `Failed to create training (${res.status})`));
  }
  const json = await res.json();
  return mapBackendTrainingToCanvas(json.training);
}

export async function updateTrainingOverview(
  trainingId: string,
  input: TrainingOverviewPayload
): Promise<any> {
  const res = await fetch(`${API_BASE}/v1/trainings/${encodeURIComponent(trainingId)}`, {
    method: 'PATCH',
    headers: DEFAULT_HEADERS,
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      formatValidationErrors(err, `Failed to save training Overview (${res.status})`)
    );
  }
  const json = await res.json();
  return mapBackendTrainingToCanvas(json.training);
}

export async function saveTrainingModules(trainingId: string, modules: any[]): Promise<any[]> {
  const payload = {
    modules: modules.map((m) => ({
      id: m.id,
      title: m.title || m.name || 'Untitled Module',
      description: m.description || '',
      lessons: (m.lessons || []).map((l: any) => ({
        id: l.id,
        title: l.title || l.name || 'Untitled Lesson',
        objective: l.objective || '',
        duration: Number(l.duration) || 45,
        duration_type: l.duration_type || 'MINUTES',
      })),
    })),
  };
  const res = await fetch(`${API_BASE}/v1/trainings/${encodeURIComponent(trainingId)}/modules`, {
    method: 'POST',
    headers: DEFAULT_HEADERS,
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.message || err?.detail || `Failed to save modules (${res.status})`);
  }
  const json = await res.json();
  return json.modules || [];
}

export async function saveTrainingContent(
  trainingId: string,
  content: {
    name: string;
    description: string;
    file_type: 'PDF' | 'LINK' | 'VIDEO';
    level: 'MODULE' | 'LESSON' | 'ASSESSMENT';
    module_id?: string;
    lesson_id?: string;
  }
): Promise<any> {
  const res = await fetch(`${API_BASE}/v1/trainings/${encodeURIComponent(trainingId)}/contents`, {
    method: 'POST',
    headers: DEFAULT_HEADERS,
    body: JSON.stringify(content),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.message || err?.detail || `Failed to save content (${res.status})`);
  }
  const json = await res.json();
  return json.content;
}

export interface SaveTrainingProfilePayload {
  scope: string;
  professional_background: string;
  attendance_requirement_percentage: number;
  assessment_result_percentage: number;
  keywords: string[];
  alignment_standards: string[];
  delivery_tools: string[];
  tech_requirements: string[];
  prior_knowledge: string[];
  learning_styles: string[];
  objectives: string[];
}

export async function saveTrainingProfile(
  trainingId: string,
  input: SaveTrainingProfilePayload
): Promise<any> {
  const res = await fetch(`${API_BASE}/v1/trainings/${encodeURIComponent(trainingId)}/profile`, {
    method: 'POST',
    headers: DEFAULT_HEADERS,
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(formatValidationErrors(err, `Failed to save training profile (${res.status})`));
  }
  const json = await res.json();
  return json.training_profile;
}

export interface SaveAudienceProfilePayload {
  learner_level: string;
  education_level: string;
  language: string;
  work_experience: string;
  certifications: string;
  licenses: string;
  specific_courses: string[];
  specific_prerequisites: string[];
}

export async function saveAudienceProfile(
  trainingId: string,
  input: SaveAudienceProfilePayload
): Promise<any> {
  const res = await fetch(`${API_BASE}/v1/trainings/${encodeURIComponent(trainingId)}/audience-profile`, {
    method: 'POST',
    headers: DEFAULT_HEADERS,
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(formatValidationErrors(err, `Failed to save audience profile (${res.status})`));
  }
  const json = await res.json();
  return json.audience_profile;
}
