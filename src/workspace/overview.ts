// Temporary Overview state for the active training workspace.
//
// The create-training endpoint persists only basic training fields. Everything
// else the designer enters on the Overview page (tags, location, schedule,
// audience, purpose, certificate, ...) lives in the frontend workspace and is
// sent as structured generation context to the AI endpoints. Nothing in this
// module writes to the database.

export interface WorkspaceGenderSplit {
  gender: 'MALE' | 'FEMALE';
  percentage: number;
}

export interface WorkspaceOverview {
  title?: string;
  rationale?: string;
  executive_summary?: string;
  scope?: string;
  delivery_method?: string;
  duration?: number;
  duration_type?: string;
  training_tags?: string[];
  country?: string;
  region?: string;
  zone?: string;
  start_date?: string;
  end_date?: string;
  training_type?: string;
  total_participants?: number;
  gender_percentages?: WorkspaceGenderSplit[];
  age_groups?: string[];
  economic_backgrounds?: string[];
  academic_qualifications?: string[];
  training_purposes?: string[];
  certificate_description?: string;
}

const WORKSPACE_OVERVIEWS = new Map<string, WorkspaceOverview>();

function cleanString(value: any): string | undefined {
  if (value === undefined || value === null) return undefined;
  const text = String(value).trim();
  return text || undefined;
}

function cleanNumber(value: any): number | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const num = Number(value);
  return Number.isFinite(num) ? num : undefined;
}

function names(value: any): string[] {
  if (!value) return [];
  const list = Array.isArray(value) ? value : [value];
  const result: string[] = [];
  for (const item of list) {
    const text =
      typeof item === 'string'
        ? cleanString(item)
        : cleanString(item?.name ?? item?.range ?? item?.title);
    if (text && !result.includes(text)) result.push(text);
  }
  return result;
}

function assign(target: WorkspaceOverview, key: keyof WorkspaceOverview, value: any) {
  if (value === undefined || value === null) return;
  if (Array.isArray(value)) {
    if (value.length === 0) return;
  } else if (typeof value === 'string' && !value.trim()) {
    return;
  }
  (target as any)[key] = value;
}

/**
 * Build the structured Overview context sent with AI generation requests.
 * It reads the active canvas (the App-level shared training state), so the
 * values survive navigation between workflow tabs.
 */
export function buildOverviewContext(data: any): WorkspaceOverview {
  const training = data?.training || {};
  const profile = data?.trainingProfile || {};
  const zones = Array.isArray(training.zones) ? training.zones : [];
  const zone = zones[0] || {};
  const region = zone.region || {};
  const country = region.country || {};

  const context: WorkspaceOverview = {};
  assign(context, 'title', cleanString(training.title));
  assign(context, 'rationale', cleanString(training.rationale));
  assign(context, 'executive_summary', cleanString(training.executiveSummary ?? training.executive_summary));
  assign(context, 'scope', cleanString(profile.scope ?? training.scope));
  assign(context, 'delivery_method', cleanString(training.deliveryMethod ?? training.delivery_method));
  assign(context, 'duration', cleanNumber(training.duration));
  assign(context, 'duration_type', cleanString(training.durationType ?? training.duration_type));
  assign(context, 'training_tags', names(training.trainingTags ?? training.training_tags));
  assign(context, 'country', cleanString(country.name ?? training.country));
  assign(context, 'region', cleanString(region.name ?? training.region));
  assign(context, 'zone', cleanString(zone.name ?? training.zone));
  assign(context, 'start_date', cleanString(training.startDate ?? training.start_date));
  assign(context, 'end_date', cleanString(training.endDate ?? training.end_date));
  assign(
    context,
    'training_type',
    cleanString(
      typeof training.trainingType === 'object'
        ? training.trainingType?.name
        : training.trainingType ?? training.training_type
    )
  );
  assign(context, 'total_participants', cleanNumber(training.totalParticipants ?? training.total_participants));

  const genderSource = training.genderPercentages ?? training.gender_percentages;
  if (Array.isArray(genderSource)) {
    const splits = genderSource
      .map((item: any) => {
        const gender = cleanString(item?.gender)?.toUpperCase();
        const percentage = cleanNumber(item?.percentage);
        if ((gender === 'MALE' || gender === 'FEMALE') && percentage !== undefined) {
          return { gender: gender as 'MALE' | 'FEMALE', percentage };
        }
        return null;
      })
      .filter((item: any): item is WorkspaceGenderSplit => item !== null);
    assign(context, 'gender_percentages', splits);
  }

  assign(context, 'age_groups', names(training.ageGroups ?? training.age_groups));
  assign(context, 'economic_backgrounds', names(training.economicBackgrounds ?? training.economic_backgrounds));
  assign(context, 'academic_qualifications', names(training.academicQualifications ?? training.academic_qualifications));
  assign(context, 'training_purposes', names(training.trainingPurposes ?? training.training_purposes));
  assign(context, 'certificate_description', cleanString(training.certificateDescription ?? training.certificate_description));

  return context;
}

function toNamedItems(value: any): Array<{ id: string; name: string; description: string }> {
  return names(value).map((name, idx) => ({ id: `overview-item-${idx}`, name, description: '' }));
}

function toAgeGroups(value: any): Array<{ id: string; name: string; range: string; description: string }> {
  return names(value).map((name, idx) => ({
    id: `overview-age-${idx}`,
    name,
    range: name.replace(/[^\d\u2013\u2014-]/g, '').trim(),
    description: '',
  }));
}

/** Merge a workspace Overview back into the canvas shape shown by the UI. */
export function mergeOverviewIntoCanvas(canvas: any, overview: WorkspaceOverview): any {
  if (!overview || Object.keys(overview).length === 0) return canvas;
  const training = { ...(canvas?.training || {}) };

  if (overview.title) training.title = overview.title;
  if (overview.rationale) training.rationale = overview.rationale;
  if (overview.executive_summary) training.executiveSummary = overview.executive_summary;
  if (overview.delivery_method) training.deliveryMethod = overview.delivery_method;
  if (overview.duration !== undefined) training.duration = overview.duration;
  if (overview.duration_type) training.durationType = overview.duration_type;
  if (overview.total_participants !== undefined) training.totalParticipants = overview.total_participants;
  if (overview.start_date) training.startDate = overview.start_date;
  if (overview.end_date) training.endDate = overview.end_date;
  if (overview.training_type) {
    training.trainingType = { id: 'training-type', name: overview.training_type, description: '' };
  }
  if (overview.training_tags?.length) training.trainingTags = toNamedItems(overview.training_tags);
  if (overview.gender_percentages?.length) training.genderPercentages = overview.gender_percentages;
  if (overview.age_groups?.length) training.ageGroups = toAgeGroups(overview.age_groups);
  if (overview.economic_backgrounds?.length) {
    training.economicBackgrounds = toNamedItems(overview.economic_backgrounds);
  }
  if (overview.academic_qualifications?.length) {
    training.academicQualifications = toNamedItems(overview.academic_qualifications);
  }
  if (overview.training_purposes?.length) {
    training.trainingPurposes = toNamedItems(overview.training_purposes);
  }
  if (overview.certificate_description) {
    training.certificateDescription = overview.certificate_description;
  }
  if (overview.country || overview.region || overview.zone) {
    training.zones = [
      {
        id: 'zone-1',
        name: overview.zone || '',
        description: '',
        region: {
          id: 'region-1',
          name: overview.region || '',
          country: { id: 'country-1', name: overview.country || '' },
        },
      },
    ];
  }

  // Note: no Training Profile / Audience Profile values are merged here.
  // Creation fills the Overview only; profiles stay empty on the canvas
  // until they are generated or edited from their tabs.
  return {
    ...canvas,
    training,
  };
}

/** Remember Overview values for a training for the lifetime of this page. */
export function rememberWorkspaceOverview(trainingId: string, overview: WorkspaceOverview): void {
  if (!trainingId) return;
  WORKSPACE_OVERVIEWS.set(trainingId, { ...overview });
}

export function getWorkspaceOverview(trainingId: string): WorkspaceOverview | undefined {
  return WORKSPACE_OVERVIEWS.get(trainingId);
}

export function clearWorkspaceOverview(trainingId: string): void {
  WORKSPACE_OVERVIEWS.delete(trainingId);
}

/** Resolve the Overview context for a generation request. */
export function resolveOverviewContext(trainingId: string, data: any): WorkspaceOverview {
  return getWorkspaceOverview(trainingId) || buildOverviewContext(data);
}
