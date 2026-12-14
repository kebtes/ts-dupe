import React, { useEffect, useState } from 'react';
import { Check, Pencil, RefreshCw, X } from 'lucide-react';
import { TrainingData } from '../../types';
import { AccordionItem, AccordionGroup } from '../ui/Accordion';
import { updateTrainingOverview, type TrainingOverviewPayload } from '../../api/trainings';
import { buildOverviewContext, rememberWorkspaceOverview } from '../../workspace/overview';

interface OverviewTabProps {
  data: TrainingData;
  onUpdateData?: (updated: any) => void;
}

const inputClass =
  'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500';

const splitList = (value: string): string[] =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const formatList = (items: Array<{ name?: string }> | undefined): string =>
  (items || [])
    .map((item) => item?.name || '')
    .filter(Boolean)
    .join(', ');

interface OverviewForm {
  trainingTags: string;
  country: string;
  region: string;
  zone: string;
  startDate: string;
  endDate: string;
  trainingType: string;
  totalParticipants: string;
  malePct: string;
  femalePct: string;
  ageGroups: string;
  economicBackgrounds: string;
  academicQualifications: string;
  trainingPurposes: string;
  certificateDescription: string;
}

const buildForm = (training: any): OverviewForm => {
  const genders = training.genderPercentages || [];
  const male = genders.find((g: any) => String(g.gender).toUpperCase() === 'MALE');
  const female = genders.find((g: any) => String(g.gender).toUpperCase() === 'FEMALE');
  return {
    trainingTags: formatList(training.trainingTags),
    country: training.zones?.[0]?.region?.country?.name || '',
    region: training.zones?.[0]?.region?.name || '',
    zone: training.zones?.[0]?.name || '',
    startDate: training.startDate || '',
    endDate: training.endDate || '',
    trainingType: training.trainingType?.name || '',
    totalParticipants:
      training.totalParticipants !== undefined && training.totalParticipants !== null
        ? String(training.totalParticipants)
        : '',
    malePct: male ? String(male.percentage) : '',
    femalePct: female ? String(female.percentage) : '',
    ageGroups: formatList(training.ageGroups),
    economicBackgrounds: formatList(training.economicBackgrounds),
    academicQualifications: formatList(training.academicQualifications),
    trainingPurposes: formatList(training.trainingPurposes),
    certificateDescription: training.certificateDescription || '',
  };
};

export const OverviewTab: React.FC<OverviewTabProps> = ({ data, onUpdateData }) => {
  const { training } = data;
  const trainingId = training.id;
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<OverviewForm>(() => buildForm(training));

  useEffect(() => {
    if (!isEditing) setForm(buildForm(training));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [training]);

  const update = (key: keyof OverviewForm, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    try {
      const payload: TrainingOverviewPayload = {
        training_tags: splitList(form.trainingTags),
        country: form.country.trim() || null,
        region: form.region.trim() || null,
        zone: form.zone.trim() || null,
        start_date: form.startDate || null,
        end_date: form.endDate || null,
        training_type: form.trainingType.trim() || null,
        total_participants: Number(form.totalParticipants) || 0,
        gender_percentages: [
          { gender: 'MALE', percentage: Number(form.malePct) || 0 },
          { gender: 'FEMALE', percentage: Number(form.femalePct) || 0 },
        ],
        age_groups: splitList(form.ageGroups),
        economic_backgrounds: splitList(form.economicBackgrounds),
        academic_qualifications: splitList(form.academicQualifications),
        training_purposes: splitList(form.trainingPurposes),
        certificate_description: form.certificateDescription.trim() || null,
      };
      const updated = await updateTrainingOverview(trainingId, payload);
      onUpdateData?.(updated);
      rememberWorkspaceOverview(trainingId, buildOverviewContext(updated));
      setForm(buildForm(updated.training));
      setIsEditing(false);
    } catch (err: any) {
      setError(err.message || 'Failed to save training Overview.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="px-[7%] py-10 mb-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-md md:text-xl text-black mb-1 font-semibold">Overview</h1>
          <h2 className="text-md md:text-lg text-gray-500 font-normal">
            A concise summary of the course, outlining its purpose, scope, and key features
          </h2>
        </div>
        <div className="flex items-center gap-2 self-start md:self-auto">
          {isEditing ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setForm(buildForm(training));
                  setIsEditing(false);
                  setError(null);
                }}
                className="border border-gray-300 text-gray-700 px-4 py-2.5 rounded-md text-sm font-semibold flex items-center justify-center gap-2 hover:bg-gray-50 transition-colors"
              >
                <X className="w-4 h-4" />
                <span>Cancel</span>
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                className="bg-brand hover:bg-blue-700 text-white px-4 py-2.5 rounded-md text-sm font-semibold flex items-center justify-center gap-2 transition-all shadow-sm disabled:opacity-50"
              >
                {isSaving ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>{isSaving ? 'Saving...' : 'Save Changes'}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                setForm(buildForm(training));
                setIsEditing(true);
              }}
              className="border border-gray-300 text-gray-700 px-4 py-2.5 rounded-md text-sm font-semibold flex items-center justify-center gap-2 hover:bg-gray-50 transition-colors"
            >
              <Pencil className="w-4 h-4" />
              <span>Edit</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      <AccordionGroup className="space-y-4">
        {/* Basic Information */}
        <AccordionItem title="Basic Information" defaultOpen={true}>
          <div className="space-y-4">
            <div>
              <h3 className="text-gray-700 font-medium mb-1">Title:</h3>
              <p className="text-gray-600 text-sm md:text-base">{training.title}</p>
            </div>
            <div>
              <h3 className="text-gray-700 font-medium mb-1">Rationale:</h3>
              <p className="text-gray-600 text-sm md:text-base leading-relaxed">
                {training.rationale}
              </p>
            </div>
            <div>
              <h3 className="text-gray-700 font-medium mb-1">Training Tags:</h3>
              {isEditing ? (
                <input
                  type="text"
                  value={form.trainingTags}
                  onChange={(e) => update('trainingTags', e.target.value)}
                  placeholder="e.g. Product Specific, Data Induction"
                  className={inputClass}
                />
              ) : (
                <div className="flex flex-wrap gap-2 pt-1">
                  {(training.trainingTags || []).length > 0 ? (
                    training.trainingTags!.map((tag) => (
                      <span
                        key={tag.id || tag.name}
                        className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200"
                      >
                        {tag.name}
                      </span>
                    ))
                  ) : (
                    <p className="text-gray-600 text-sm md:text-base">—</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </AccordionItem>

        {/* Location */}
        <AccordionItem title="Location">
          <div className="space-y-4">
            {isEditing ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <h3 className="text-gray-700 font-medium mb-1">Country:</h3>
                  <input type="text" value={form.country} onChange={(e) => update('country', e.target.value)} className={inputClass} />
                </div>
                <div>
                  <h3 className="text-gray-700 font-medium mb-1">Region:</h3>
                  <input type="text" value={form.region} onChange={(e) => update('region', e.target.value)} className={inputClass} />
                </div>
                <div>
                  <h3 className="text-gray-700 font-medium mb-1">Zone:</h3>
                  <input type="text" value={form.zone} onChange={(e) => update('zone', e.target.value)} className={inputClass} />
                </div>
              </div>
            ) : (
              <>
                <div>
                  <h3 className="text-gray-700 font-medium mb-1">Countries:</h3>
                  <p className="text-gray-600 text-sm md:text-base">
                    {training.zones?.[0]?.region?.country?.name || '—'}
                  </p>
                </div>
                <div>
                  <h3 className="text-gray-700 font-medium mb-1">Regions:</h3>
                  <p className="text-gray-600 text-sm md:text-base">
                    {training.zones?.[0]?.region?.name || '—'}
                  </p>
                </div>
                <div>
                  <h3 className="text-gray-700 font-medium mb-1">Zones:</h3>
                  <p className="text-gray-600 text-sm md:text-base">
                    {training.zones?.map((z) => z.name).join(', ') || '—'}
                  </p>
                </div>
              </>
            )}
          </div>
        </AccordionItem>

        {/* Training Details */}
        <AccordionItem title="Training Details">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <h3 className="text-gray-700 font-medium mb-1">Duration:</h3>
              <p className="text-gray-600 text-sm md:text-base">
                {training.duration} {training.durationType?.toLowerCase() || 'months'}
              </p>
            </div>
            <div>
              <h3 className="text-gray-700 font-medium mb-1">Delivery Method:</h3>
              <p className="text-gray-600 text-sm md:text-base capitalize">
                {training.deliveryMethod?.toLowerCase() || 'Blended'}
              </p>
            </div>
            <div>
              <h3 className="text-gray-700 font-medium mb-1">Start Date:</h3>
              {isEditing ? (
                <input type="date" value={form.startDate} onChange={(e) => update('startDate', e.target.value)} className={inputClass} />
              ) : (
                <p className="text-gray-600 text-sm md:text-base">{training.startDate || '—'}</p>
              )}
            </div>
            <div>
              <h3 className="text-gray-700 font-medium mb-1">End Date:</h3>
              {isEditing ? (
                <input type="date" value={form.endDate} onChange={(e) => update('endDate', e.target.value)} className={inputClass} />
              ) : (
                <p className="text-gray-600 text-sm md:text-base">{training.endDate || '—'}</p>
              )}
            </div>
            <div>
              <h3 className="text-gray-700 font-medium mb-1">Training Type:</h3>
              {isEditing ? (
                <input type="text" value={form.trainingType} onChange={(e) => update('trainingType', e.target.value)} className={inputClass} />
              ) : (
                <p className="text-gray-600 text-sm md:text-base">{training.trainingType?.name || '—'}</p>
              )}
            </div>
          </div>
        </AccordionItem>

        {/* Target Audience */}
        <AccordionItem title="Target Audience">
          <div className="space-y-4">
            <div>
              <h3 className="text-gray-700 font-medium mb-1">Total Participants:</h3>
              {isEditing ? (
                <input type="number" min={0} value={form.totalParticipants} onChange={(e) => update('totalParticipants', e.target.value)} className={inputClass} />
              ) : (
                <p className="text-gray-600 text-sm md:text-base">{training.totalParticipants || 0}</p>
              )}
            </div>
            <div>
              <h3 className="text-gray-700 font-medium mb-1">Gender Distribution:</h3>
              {isEditing ? (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-gray-600 mb-1">Male (%)</label>
                    <input type="number" min={0} max={100} value={form.malePct} onChange={(e) => update('malePct', e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-600 mb-1">Female (%)</label>
                    <input type="number" min={0} max={100} value={form.femalePct} onChange={(e) => update('femalePct', e.target.value)} className={inputClass} />
                  </div>
                </div>
              ) : (
                <p className="text-gray-600 text-sm md:text-base">
                  {(training.genderPercentages || [])
                    .map((g) => `${g.gender.charAt(0) + g.gender.slice(1).toLowerCase()} (${g.percentage}%)`)
                    .join(', ') || '—'}
                </p>
              )}
            </div>
            <div>
              <h3 className="text-gray-700 font-medium mb-1">Age Groups:</h3>
              {isEditing ? (
                <input type="text" value={form.ageGroups} onChange={(e) => update('ageGroups', e.target.value)} className={inputClass} />
              ) : (
                <p className="text-gray-600 text-sm md:text-base">
                  {(training.ageGroups || []).map((a) => a.name).join(', ') || '—'}
                </p>
              )}
            </div>
            <div>
              <h3 className="text-gray-700 font-medium mb-1">Economic Backgrounds:</h3>
              {isEditing ? (
                <input type="text" value={form.economicBackgrounds} onChange={(e) => update('economicBackgrounds', e.target.value)} className={inputClass} />
              ) : (
                <p className="text-gray-600 text-sm md:text-base">
                  {(training.economicBackgrounds || []).map((e) => e.name).join(', ') || 'None'}
                </p>
              )}
            </div>
            <div>
              <h3 className="text-gray-700 font-medium mb-1">Academic Qualifications:</h3>
              {isEditing ? (
                <input type="text" value={form.academicQualifications} onChange={(e) => update('academicQualifications', e.target.value)} className={inputClass} />
              ) : (
                <p className="text-gray-600 text-sm md:text-base">
                  {(training.academicQualifications || []).map((q) => q.name).join(', ') || '—'}
                </p>
              )}
            </div>
          </div>
        </AccordionItem>

        {/* Purpose of the training */}
        <AccordionItem title="Purpose of the training">
          <div className="space-y-4">
            <div>
              <h3 className="text-gray-700 font-medium mb-1">Training Purpose:</h3>
              {isEditing ? (
                <input type="text" value={form.trainingPurposes} onChange={(e) => update('trainingPurposes', e.target.value)} className={inputClass} />
              ) : (
                <p className="text-gray-600 text-sm md:text-base">
                  {(training.trainingPurposes || []).map((p) => p.name).join(', ') || '—'}
                </p>
              )}
            </div>
            <div>
              <h3 className="text-gray-700 font-medium mb-1">Certificate Description:</h3>
              {isEditing ? (
                <textarea
                  rows={3}
                  value={form.certificateDescription}
                  onChange={(e) => update('certificateDescription', e.target.value)}
                  className={inputClass}
                />
              ) : (
                <p className="text-gray-600 text-sm md:text-base">{training.certificateDescription || '—'}</p>
              )}
            </div>
          </div>
        </AccordionItem>
      </AccordionGroup>
    </div>
  );
};
