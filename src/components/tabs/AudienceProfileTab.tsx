import React, { useEffect, useState } from 'react';
import { TrainingData } from '../../types';
import { AccordionItem, AccordionGroup } from '../ui/Accordion';
import { Check, Pencil, Sparkles, X, Loader2 } from 'lucide-react';
import { AiDraftCard } from '../ui/AiDraftCard';
import { saveAudienceProfile } from '../../api/trainings';

interface AudienceProfileTabProps {
  data: TrainingData;
  onUpdateData?: (updated: any) => void;
  suggestedDraft?: any;
  onDismissDraft?: () => void;
  onOpenCopilot?: () => void;
}

interface AudienceFormState {
  learnerLevel: string;
  educationLevel: string;
  language: string;
  workExperience: string;
  specificPrerequisites: string;
  certifications: string;
  licenses: string;
}

const inputClass =
  'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500';

const LEARNER_LEVELS: Array<{ name: string; description: string }> = [
  { name: 'Beginner', description: 'Has basic understanding and requires guidance.' },
  { name: 'Intermediate', description: 'Can apply knowledge with some supervision.' },
  { name: 'Advanced', description: 'Has deep understanding and performs tasks independently.' },
  { name: 'Expert', description: 'Masters complex concepts and can mentor others.' },
];

const splitLines = (value: string): string[] =>
  value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

const buildNamedItem = (current: any, name: string, id: string) => {
  const trimmed = name.trim();
  if (!trimmed) return null;
  return {
    ...(current && typeof current === 'object' ? current : {}),
    id: (current && typeof current === 'object' && current.id) || id,
    name: trimmed,
    description:
      current && typeof current === 'object' && current.name === trimmed ? current.description || '' : '',
  };
};

export const AudienceProfileTab: React.FC<AudienceProfileTabProps> = ({ data, onUpdateData, suggestedDraft, onDismissDraft, onOpenCopilot }) => {
  const { audienceProfile } = data as any;
  const [aiDraft, setAiDraft] = useState<any | null>(null);

  const buildAudienceForm = (): AudienceFormState => ({
    learnerLevel: audienceProfile?.learnerLevel?.name || 'Advanced',
    educationLevel: audienceProfile?.educationLevel?.name || 'Bachelor’s Degree',
    language: audienceProfile?.language?.name || audienceProfile?.languages?.[0]?.name || 'English',
    workExperience: audienceProfile?.workExperience?.name || 'No Work Experience',
    specificPrerequisites: (audienceProfile?.specificPrerequisites || [])
      .map((prerequisite: any) => (typeof prerequisite === 'string' ? prerequisite : prerequisite?.name))
      .filter(Boolean)
      .join('\n'),
    certifications:
      audienceProfile?.certifications && audienceProfile.certifications !== 'None'
        ? audienceProfile.certifications
        : '',
    licenses:
      audienceProfile?.licenses && audienceProfile.licenses !== 'None' ? audienceProfile.licenses : '',
  });

  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState<AudienceFormState>(() => buildAudienceForm());
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (suggestedDraft && typeof suggestedDraft === 'object') {
      setAiDraft(suggestedDraft);
    }
  }, [suggestedDraft]);

  const updateForm = (key: keyof AudienceFormState, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const startEditing = () => {
    setForm(buildAudienceForm());
    setIsEditing(true);
  };

  const buildUpdatedAudienceProfile = (d: any) => {
    const ap = audienceProfile || {};
    const existingPrerequisites = ap.specificPrerequisites || [];
    const learnerLevelName = d.learner_level || form.learnerLevel || ap.learnerLevel?.name || 'Beginner';
    const learnerLevel = {
      ...(ap.learnerLevel || {}),
      id: ap.learnerLevel?.id || 'learner-level',
      name: learnerLevelName,
      description:
        ap.learnerLevel?.name === learnerLevelName
          ? ap.learnerLevel?.description || ''
          : LEARNER_LEVELS.find((level) => level.name === learnerLevelName)?.description || '',
    };

    const prereqs = Array.isArray(d.specific_prerequisites)
      ? d.specific_prerequisites
      : splitLines(form.specificPrerequisites);

    return {
      ...ap,
      learnerLevel,
      educationLevel: buildNamedItem(ap.educationLevel, d.education_level ?? form.educationLevel, 'education-level'),
      language: buildNamedItem(ap.language, d.language ?? form.language, 'language'),
      workExperience: buildNamedItem(ap.workExperience, d.work_experience ?? form.workExperience, 'work-experience'),
      specificPrerequisites: prereqs.map((name: any, idx: number) => {
        const current = existingPrerequisites[idx];
        const n = typeof name === 'string' ? name : name?.name;
        if (!n) return null;
        if (typeof current === 'string') return n;
        return { ...(current || {}), id: current?.id || `prereq-${idx}`, name: n };
      }).filter(Boolean),
      certifications: (d.certifications ?? form.certifications).toString().trim() || null,
      licenses: (d.licenses ?? form.licenses).toString().trim() || null,
    };
  };

  const handleSave = async () => {
    const updated = buildUpdatedAudienceProfile({});
    const trainingId = (data as any)?.training?.id;
    setIsSaving(true);
    setSaveError(null);
    try {
      await saveAudienceProfile(trainingId, {
        learner_level: updated?.learnerLevel?.name || form.learnerLevel || 'Beginner',
        education_level: updated?.educationLevel?.name || '',
        language: updated?.language?.name || '',
        work_experience: updated?.workExperience?.name || '',
        certifications: (updated?.certifications || 'None').toString(),
        licenses: (updated?.licenses || 'None').toString(),
        specific_courses: (updated?.specificCourses || []).map((c: any) => typeof c === 'string' ? c : c?.name).filter(Boolean),
        specific_prerequisites: (updated?.specificPrerequisites || []).map((p: any) => typeof p === 'string' ? p : p?.name).filter(Boolean),
      });
      onUpdateData?.({ ...data, audienceProfile: updated });
      setIsEditing(false);
    } catch (err: any) {
      setSaveError(err.message || 'Failed to save Audience Profile.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleApplyDraft = () => {
    if (!aiDraft) return;
    const updated = buildUpdatedAudienceProfile(aiDraft);
    onUpdateData?.({ ...data, audienceProfile: updated });
    setAiDraft(null);
    if (onDismissDraft) onDismissDraft();
  };

  return (
    <div className="px-[7%] py-10 mb-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-md md:text-xl text-black mb-1 font-semibold">Audience Profile</h1>
          <h2 className="text-md md:text-lg text-gray-500 font-normal">
            A concise summary of the course audience, outlining their learning level and prerequisites
          </h2>
        </div>

        <div className="flex items-center gap-2 self-start md:self-auto">
          {isEditing ? (
            <>
              <button
                onClick={() => setIsEditing(false)}
                className="border border-gray-300 text-gray-700 px-4 py-2.5 rounded-md text-sm font-semibold flex items-center justify-center gap-2 hover:bg-gray-50 transition-colors"
              >
                <X className="w-4 h-4" />
                <span>Cancel</span>
              </button>
              <button
                onClick={handleSave}
                disabled={isSaving}
                className="bg-brand hover:bg-blue-700 text-white px-4 py-2.5 rounded-md text-sm font-semibold flex items-center justify-center gap-2 transition-all shadow-sm disabled:opacity-50"
              >
                {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                <span>{isSaving ? 'Saving...' : 'Save Changes'}</span>
              </button>
            </>
          ) : (
            <>
              <button
                onClick={startEditing}
                className="border border-gray-300 text-gray-700 px-4 py-2.5 rounded-md text-sm font-semibold flex items-center justify-center gap-2 hover:bg-gray-50 transition-colors"
              >
                <Pencil className="w-4 h-4" />
                <span>Edit</span>
              </button>
              <button
                onClick={() => onOpenCopilot && onOpenCopilot()}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-md text-sm font-semibold flex items-center justify-center gap-2 transition-all shadow-sm"
              >
                <Sparkles className="w-4 h-4 text-cyan-200" />
                <span>Edit with Copilot</span>
              </button>
            </>
          )}
        </div>
      </div>

      {saveError && (
        <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{saveError}</div>
      )}

      {aiDraft && (
        <div className="mb-4">
          <AiDraftCard
            title="Suggested Audience Profile Updates"
            model={(aiDraft as any).model || 'gemma4:31b-cloud'}
            isLoading={false}
            onApply={handleApplyDraft}
            onDismiss={() => { setAiDraft(null); if (onDismissDraft) onDismissDraft(); }}
            onRegenerate={() => {}}
          >
            <div className="space-y-2 text-sm text-gray-700">
              {aiDraft.learner_level && <div><span className="font-semibold">Learner Level:</span> {aiDraft.learner_level}</div>}
              {aiDraft.education_level && <div><span className="font-semibold">Education Level:</span> {aiDraft.education_level}</div>}
              {aiDraft.language && <div><span className="font-semibold">Language:</span> {aiDraft.language}</div>}
              {aiDraft.work_experience && <div><span className="font-semibold">Work Experience:</span> {aiDraft.work_experience}</div>}
              {Array.isArray(aiDraft.specific_prerequisites) && aiDraft.specific_prerequisites.length > 0 && <div><span className="font-semibold">Prerequisites:</span> {aiDraft.specific_prerequisites.join(', ')}</div>}
              {aiDraft.certifications && <div><span className="font-semibold">Certifications:</span> {aiDraft.certifications}</div>}
              {aiDraft.licenses && <div><span className="font-semibold">Licenses:</span> {aiDraft.licenses}</div>}
            </div>
          </AiDraftCard>
        </div>
      )}

      <AccordionGroup className="space-y-4">
        {/* Learner Characteristics */}
        <AccordionItem title="Learner Characteristics" defaultOpen={true}>
          {isEditing ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="text-gray-700 font-medium mb-1">Learner Level:</h3>
                <select
                  value={form.learnerLevel}
                  onChange={(e) => updateForm('learnerLevel', e.target.value)}
                  className={inputClass}
                >
                  {LEARNER_LEVELS.map((level) => (
                    <option key={level.name} value={level.name}>
                      {level.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <h3 className="text-gray-700 font-medium mb-1">Education Level:</h3>
                <input
                  type="text"
                  value={form.educationLevel}
                  onChange={(e) => updateForm('educationLevel', e.target.value)}
                  placeholder="e.g. Bachelor’s Degree"
                  className={inputClass}
                />
              </div>

              <div>
                <h3 className="text-gray-700 font-medium mb-1">Language:</h3>
                <input
                  type="text"
                  value={form.language}
                  onChange={(e) => updateForm('language', e.target.value)}
                  placeholder="e.g. English"
                  className={inputClass}
                />
              </div>

              <div>
                <h3 className="text-gray-700 font-medium mb-1">Work Experience:</h3>
                <input
                  type="text"
                  value={form.workExperience}
                  onChange={(e) => updateForm('workExperience', e.target.value)}
                  placeholder="e.g. No Work Experience"
                  className={inputClass}
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="text-gray-700 font-medium mb-1">Learner Level:</h3>
                <p className="text-gray-900 font-semibold text-base">
                  {audienceProfile?.learnerLevel?.name || (
                    <span className="text-gray-400 italic font-normal">Not set yet</span>
                  )}
                </p>
                {audienceProfile?.learnerLevel?.description && (
                  <p className="text-gray-500 text-sm mt-0.5">
                    {audienceProfile.learnerLevel.description}
                  </p>
                )}
              </div>

              <div>
                <h3 className="text-gray-700 font-medium mb-1">Education Level:</h3>
                <p className="text-gray-900 font-semibold text-base">
                  {audienceProfile?.educationLevel?.name || (
                    <span className="text-gray-400 italic font-normal">Not set yet</span>
                  )}
                </p>
                {audienceProfile?.educationLevel?.description && (
                  <p className="text-gray-500 text-sm mt-0.5 line-clamp-2">
                    {audienceProfile.educationLevel.description}
                  </p>
                )}
              </div>

              <div>
                <h3 className="text-gray-700 font-medium mb-1">Language:</h3>
                <p className="text-gray-900 font-semibold text-base">
                  {audienceProfile?.language?.name ||
                    audienceProfile?.languages?.[0]?.name || (
                      <span className="text-gray-400 italic font-normal">Not set yet</span>
                    )}
                </p>
              </div>

              <div>
                <h3 className="text-gray-700 font-medium mb-1">Work Experience:</h3>
                <p className="text-gray-900 font-semibold text-base">
                  {audienceProfile?.workExperience?.name || (
                    <span className="text-gray-400 italic font-normal">Not set yet</span>
                  )}
                </p>
              </div>
            </div>
          )}
        </AccordionItem>

        {/* Prerequisites */}
        <AccordionItem title="Prerequisites">
          {isEditing ? (
            <div className="space-y-4">
              <div>
                <h3 className="text-gray-700 font-medium mb-1">Specific Prerequisites:</h3>
                <textarea
                  rows={4}
                  value={form.specificPrerequisites}
                  onChange={(e) => updateForm('specificPrerequisites', e.target.value)}
                  placeholder={'Basic Python programming\nFamiliarity with SQL'}
                  className={inputClass}
                />
                <p className="text-[11px] text-gray-400 mt-1">One prerequisite per line.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <h3 className="text-gray-700 font-medium mb-1">Certifications:</h3>
                  <input
                    type="text"
                    value={form.certifications}
                    onChange={(e) => updateForm('certifications', e.target.value)}
                    placeholder="e.g. None"
                    className={inputClass}
                  />
                </div>
                <div>
                  <h3 className="text-gray-700 font-medium mb-1">Licenses:</h3>
                  <input
                    type="text"
                    value={form.licenses}
                    onChange={(e) => updateForm('licenses', e.target.value)}
                    placeholder="e.g. None"
                    className={inputClass}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <h3 className="text-gray-700 font-medium mb-1">Specific Prerequisites:</h3>
                {audienceProfile?.specificPrerequisites && audienceProfile.specificPrerequisites.length > 0 ? (
                  <ul className="list-disc list-inside text-gray-600 text-sm md:text-base">
                    {audienceProfile.specificPrerequisites.map((p: any, idx: number) => (
                      <li key={idx}>{typeof p === 'string' ? p : p.name}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-gray-500 text-sm italic">None specified</p>
                )}
              </div>

              <div>
                <h3 className="text-gray-700 font-medium mb-1">Certifications &amp; Licenses:</h3>
                <p className="text-gray-500 text-sm italic">
                  {audienceProfile?.certifications || audienceProfile?.licenses
                    ? [audienceProfile?.certifications, audienceProfile?.licenses]
                        .filter((value: any) => value && value !== 'None')
                        .join(', ') || 'None specified'
                    : 'None specified'}
                </p>
              </div>
            </div>
          )}
        </AccordionItem>
      </AccordionGroup>
    </div>
  );
};
