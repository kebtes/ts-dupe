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
  scope: string;
  professional_background: string;
  delivery_method: DeliveryMethod;
  duration: number;
  duration_type: DurationType;
  attendance_requirement_percentage: number;
  assessment_result_percentage: number;
  objectives: string[];
  learner_level: LearnerLevel;
  certifications: string;
  licenses: string;
  // Fields surfaced on the Overview page. They are optional so existing
  // callers keep working, but the create-training flow always sends them.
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
      attendanceRequirementPercentage: t.attendanceRequirementPercentage ?? 80,
      assessmentResultPercentage: t.assessmentResultPercentage ?? 70,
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
        t.trainingProfile?.attendanceRequirementPercentage ?? t.attendanceRequirementPercentage ?? 80,
      assessmentResultPercentage:
        t.trainingProfile?.assessmentResultPercentage ?? t.assessmentResultPercentage ?? 70,
    },
    audienceProfile: {
      ...(t.audienceProfile || {}),
      learnerLevel: t.audienceProfile?.learnerLevel || { name: t.learner_level || 'Intermediate' },
      certifications: t.audienceProfile?.certifications || 'None',
      licenses: t.audienceProfile?.licenses || 'None',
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
 * When the backend returns a freshly created training, some Overview fields
 * may not be echoed back yet. Fill any gaps with the values the user entered
 * in the create flow so the Overview tab renders immediately.
 */
function applyBasicsToCanvas(mapped: any, input: TrainingBasics): any {
  const training = { ...(mapped.training || {}) };

  if (hasValue(input.training_tags)) {
    training.trainingTags = toNamedItems(input.training_tags);
  }
  if (input.country || input.region || input.zone) {
    if (!hasValue(training.zones)) {
      training.zones = buildZones(input.country, input.region, input.zone);
    }
  }
  if (hasValue(input.start_date) && !training.startDate) training.startDate = input.start_date;
  if (hasValue(input.end_date) && !training.endDate) training.endDate = input.end_date;
  if (hasValue(input.training_type)) {
    training.trainingType = {
      ...(training.trainingType || {}),
      id: training.trainingType?.id || 'training-type',
      name: input.training_type,
      description: training.trainingType?.description || '',
    };
  }
  if (hasValue(input.total_participants) && !training.totalParticipants) {
    training.totalParticipants = input.total_participants;
  }
  if (hasValue(input.gender_percentages) && !hasValue(training.genderPercentages)) {
    training.genderPercentages = input.gender_percentages;
  }
  if (hasValue(input.age_groups) && !hasValue(training.ageGroups)) {
    training.ageGroups = toAgeGroups(input.age_groups);
  }
  if (hasValue(input.economic_backgrounds) && !hasValue(training.economicBackgrounds)) {
    training.economicBackgrounds = toNamedItems(input.economic_backgrounds);
  }
  if (hasValue(input.academic_qualifications) && !hasValue(training.academicQualifications)) {
    training.academicQualifications = toNamedItems(input.academic_qualifications);
  }
  if (hasValue(input.training_purposes) && !hasValue(training.trainingPurposes)) {
    training.trainingPurposes = toNamedItems(input.training_purposes);
  }
  if (hasValue(input.certificate_description) && !training.certificateDescription) {
    training.certificateDescription = input.certificate_description;
  }

  const trainingProfile = { ...(mapped.trainingProfile || {}) };
  if (hasValue(input.scope) && !trainingProfile.scope) trainingProfile.scope = input.scope;
  if (hasValue(input.professional_background) && !trainingProfile.professionalBackground) {
    trainingProfile.professionalBackground = input.professional_background;
  }
  if (!hasValue(trainingProfile.attendanceRequirementPercentage)) {
    trainingProfile.attendanceRequirementPercentage = input.attendance_requirement_percentage;
  }
  if (!hasValue(trainingProfile.assessmentResultPercentage)) {
    trainingProfile.assessmentResultPercentage = input.assessment_result_percentage;
  }
  const specificObjectives = (input.objectives || []).map((definition, idx) => ({
    id: `obj-${idx}`,
    definition,
  }));
  if (!hasValue(trainingProfile.objectives) && specificObjectives.length > 0) {
    trainingProfile.objectives = specificObjectives;
  }

  const objectives = { ...(mapped.objectives || {}) };
  if (!hasValue(objectives.specificObjectives) && specificObjectives.length > 0) {
    objectives.specificObjectives = specificObjectives;
  }

  return {
    ...mapped,
    training,
    trainingProfile,
    objectives,
  };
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

export async function createTraining(input: TrainingBasics): Promise<any> {
  const res = await fetch(`${API_BASE}/v1/trainings`, {
    method: 'POST',
    headers: DEFAULT_HEADERS,
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.message || err?.detail || `Failed to create training (${res.status})`);
  }
  const json = await res.json();
  return applyBasicsToCanvas(mapBackendTrainingToCanvas(json.training), input);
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
