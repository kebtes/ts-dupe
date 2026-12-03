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
  const profile = t.trainingProfile || {};
  const audience = t.audienceProfile || {};
  const objectives = (profile.objectives || []).map((o: any, idx: number) => ({
    id: o.id || `obj-${idx}`,
    definition: typeof o === 'string' ? o : o.definition || '',
    objective_id: typeof o === 'string' ? null : o.objective_id || null,
  }));
  const named = (items: any[]) =>
    (items || []).map((item: any, idx: number) =>
      typeof item === 'string'
        ? { id: `item-${idx}`, name: item, description: '' }
        : item
    );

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
      scope: profile.scope || '',
      professionalBackground: profile.professionalBackground || '',
      keywords: profile.keywords || [],
      objectives,
      attendanceRequirementPercentage:
        profile.attendanceRequirementPercentage ?? t.attendanceRequirementPercentage ?? 80,
      assessmentResultPercentage:
        profile.assessmentResultPercentage ?? t.assessmentResultPercentage ?? 70,
      alignmentsWithStandard: named(
        profile.alignmentsWithStandard || profile.alignmentWithStandard
      ),
      alignmentWithStandard: named(
        profile.alignmentsWithStandard || profile.alignmentWithStandard
      ),
      priorKnowledgeList: profile.priorKnowledgeList || profile.priorKnowledge || [],
      priorKnowledge: profile.priorKnowledgeList || profile.priorKnowledge || [],
      learnerStylePreferences: named(
        profile.learnerStylePreferences || profile.learningStylePreferences
      ),
      learningStylePreferences: named(
        profile.learnerStylePreferences || profile.learningStylePreferences
      ),
      deliveryTools: named(profile.deliveryTools),
      learnerTechnologicalRequirements: named(
        profile.learnerTechnologicalRequirements
      ),
      instructorTechnologicalRequirements: named(
        profile.instructorTechnologicalRequirements
      ),
      technologicalRequirements: named(
        profile.technologicalRequirements ||
          [
            ...(profile.learnerTechnologicalRequirements || []),
            ...(profile.instructorTechnologicalRequirements || []),
          ]
      ),
    },
    objectives: {
      generalObjective:
        (t.objectives?.generalObjective as any) ||
        objectives.find((o: any) => !o.objective_id) ||
        objectives[0] ||
        null,
      specificObjectives:
        (t.objectives?.specificObjectives as any) ||
        objectives.filter((o: any) => o.objective_id),
    },
    audienceProfile: {
      learnerLevel: audience.learnerLevel || { name: 'Intermediate' },
      educationLevel: audience.educationLevel || null,
      workExperience: audience.workExperience || null,
      languages: audience.languages || [],
      language: audience.languages?.[0] || null,
      certifications: audience.certifications || 'None',
      licenses: audience.licenses || 'None',
      specificCourses: audience.specificCourses || [],
      specificPrerequisites: audience.specificPrerequisites || [],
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

export interface TrainingProfileSavePayload {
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

export interface AudienceProfileSavePayload {
  learner_level: string;
  education_level: string;
  language: string;
  work_experience: string;
  certifications: string;
  licenses: string;
  specific_courses: string[];
  specific_prerequisites: string[];
}

export function toTrainingProfileSavePayload(
  draft: any
): TrainingProfileSavePayload {
  return {
    scope: draft?.scope || '',
    professional_background: draft?.professional_background || '',
    attendance_requirement_percentage: Number(draft?.attendance_threshold ?? 80),
    assessment_result_percentage: Number(draft?.assessment_threshold ?? 70),
    keywords: draft?.keywords || [],
    alignment_standards: draft?.alignment_standards || [],
    delivery_tools: draft?.delivery_tools || [],
    tech_requirements: draft?.tech_requirements || [],
    prior_knowledge: draft?.prior_knowledge || [],
    learning_styles: draft?.learning_styles || [],
    objectives: draft?.objectives || [],
  };
}

export function toAudienceProfileSavePayload(
  draft: any
): AudienceProfileSavePayload {
  return {
    learner_level: draft?.learner_level || 'Intermediate',
    education_level: draft?.education_level || '',
    language: draft?.language || '',
    work_experience: draft?.work_experience || '',
    certifications: draft?.certifications || 'None',
    licenses: draft?.licenses || 'None',
    specific_courses: draft?.specific_courses || [],
    specific_prerequisites: draft?.specific_prerequisites || [],
  };
}

export async function saveTrainingProfile(
  trainingId: string,
  profile: TrainingProfileSavePayload
): Promise<any> {
  const res = await fetch(`${API_BASE}/v1/trainings/${encodeURIComponent(trainingId)}/profile`, {
    method: 'POST',
    headers: DEFAULT_HEADERS,
    body: JSON.stringify(profile),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      err?.message || err?.detail || `Failed to save Training Profile (${res.status})`
    );
  }
  const json = await res.json();
  return json.training_profile;
}

export async function saveAudienceProfile(
  trainingId: string,
  profile: AudienceProfileSavePayload
): Promise<any> {
  const res = await fetch(
    `${API_BASE}/v1/trainings/${encodeURIComponent(trainingId)}/audience-profile`,
    {
      method: 'POST',
      headers: DEFAULT_HEADERS,
      body: JSON.stringify(profile),
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      err?.message || err?.detail || `Failed to save Audience Profile (${res.status})`
    );
  }
  const json = await res.json();
  return json.audience_profile;
}
