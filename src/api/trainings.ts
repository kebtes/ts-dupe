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
}

export function mapBackendTrainingToCanvas(t: any): any {
  const objectives = (t.trainingProfile?.objectives || []).map((o: any, idx: number) => ({
    id: o.id || `obj-${idx}`,
    definition: typeof o === 'string' ? o : o.definition || '',
  }));

  return {
    training: {
      id: t.id,
      title: t.title,
      rationale: t.rationale || '',
      executiveSummary: t.executiveSummary || '',
      deliveryMethod: t.deliveryMethod || 'BLENDED',
      duration: t.duration ?? 4,
      durationType: t.durationType || 'WEEKS',
      totalParticipants: t.totalParticipants ?? 0,
      attendanceRequirementPercentage: t.attendanceRequirementPercentage ?? 80,
      assessmentResultPercentage: t.assessmentResultPercentage ?? 70,
      trainingType: { name: 'Curriculum Builder Training' },
    },
    trainingProfile: {
      scope: t.trainingProfile?.scope || '',
      professionalBackground: t.trainingProfile?.professionalBackground || '',
      objectives,
      attendanceRequirementPercentage: t.attendanceRequirementPercentage ?? 80,
      assessmentResultPercentage: t.assessmentResultPercentage ?? 70,
    },
    audienceProfile: {
      learnerLevel: t.audienceProfile?.learnerLevel || { name: 'Intermediate' },
      certifications: t.audienceProfile?.certifications || 'None',
      licenses: t.audienceProfile?.licenses || 'None',
    },
    modules: t.modules || [],
    contents: t.contents || [],
    assessments: t.assessments || [],
    surveys: t.surveys || [],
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
