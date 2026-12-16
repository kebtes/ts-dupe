import React, { useState, useEffect } from 'react';
import { TrainingData } from '../../types';
import { AccordionItem, AccordionGroup } from '../ui/Accordion';
import { Sparkles, RefreshCw, Pencil, Check, X } from 'lucide-react';
import { generateTabDraft, getCachedDraft, TabDraftResponse, TrainingProfileDraftData } from '../../api/tabs';
import { resolveOverviewContext } from '../../workspace/overview';
import { AiDraftCard, AiErrorBanner } from '../ui/AiDraftCard';
import { saveTrainingProfile } from '../../api/trainings';

interface TrainingProfileTabProps {
  data: TrainingData;
  onUpdateData?: (updated: any) => void;
  suggestedDraft?: any;
  onDismissDraft?: () => void;
  onOpenCopilot?: () => void;
}

interface ProfileFormState {
  keywords: string;
  scope: string;
  attendance: string;
  assessment: string;
  professionalBackground: string;
  alignments: string;
  priorKnowledge: string;
  learningStyles: string;
  deliveryTools: string;
  learnerTech: string;
  instructorTech: string;
  generalObjective: string;
  specificObjectives: string;
}

const inputClass =
  'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500';
const lineHint = 'One per line. Use “Name — Description” to include a description.';

const splitLines = (value: string): string[] =>
  value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

const splitCsv = (value: string): string[] =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const formatNamedItems = (items: any[] = []): string =>
  (items || [])
    .filter((item) => item && (typeof item === 'string' ? item : item.name))
    .map((item) => {
      const name = (typeof item === 'string' ? item : item.name || '').trim();
      const description = (typeof item === 'string' ? '' : item.description || '').replace(/\s+/g, ' ').trim();
      return description && description.toLowerCase() !== name.toLowerCase()
        ? `${name} — ${description}`
        : name;
    })
    .join('\n');

const parseNamedLine = (line: string): { name: string; description: string } => {
  for (const separator of [' — ', ' – ', ' | ', ' - ']) {
    const index = line.indexOf(separator);
    if (index > 0) {
      return {
        name: line.slice(0, index).trim(),
        description: line.slice(index + separator.length).trim(),
      };
    }
  }
  return { name: line.trim(), description: '' };
};

const parseNamedItems = (value: string, existing: any[] = []): any[] =>
  splitLines(value).map((line, idx) => {
    const { name, description } = parseNamedLine(line);
    const current =
      (existing || []).find(
        (item) =>
          item &&
          typeof item === 'object' &&
          (item.name || '').trim().toLowerCase() === name.toLowerCase()
      ) || existing?.[idx];
    const base = current && typeof current === 'object' ? current : {};
    return {
      ...base,
      id: base.id || `item-${Date.now()}-${idx}`,
      name,
      description: description || base.description || '',
    };
  });

export const TrainingProfileTab: React.FC<TrainingProfileTabProps> = ({
  data,
  onUpdateData,
  suggestedDraft,
  onDismissDraft,
  onOpenCopilot,
}) => {
  const { trainingProfile, objectives, training } = data as any;
  const trainingId = training?.id || 'd734b694-0802-4a4a-8a51-eaa693a10abd';

  // No demo fallback: on a freshly created training the profile is empty and
  // the tab must read as unfilled until it is generated or edited.
  const [currentScope, setCurrentScope] = useState<string>(
    trainingProfile?.scope || ''
  );

  const [isGenerating, setIsGenerating] = useState(false);
  const [aiDraft, setAiDraft] = useState<TabDraftResponse<TrainingProfileDraftData> | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  const buildProfileForm = (): ProfileFormState => {
    const tp = trainingProfile || {};
    const generalObjective =
      typeof objectives?.generalObjective === 'string'
        ? objectives.generalObjective
        : objectives?.generalObjective?.definition || '';

    return {
      keywords: (tp.keywords || []).join(', '),
      scope: tp.scope || currentScope || '',
      attendance: String(tp.attendanceRequirementPercentage ?? tp.attendanceRequirement ?? 80),
      assessment: String(tp.assessmentResultPercentage ?? tp.assessmentResultRequirement ?? 90),
      professionalBackground: tp.professionalBackground || '',
      alignments: formatNamedItems(tp.alignmentsWithStandard || []),
      priorKnowledge: (tp.priorKnowledgeList || tp.priorKnowledge || []).join('\n'),
      learningStyles: formatNamedItems(tp.learnerStylePreferences || []),
      deliveryTools: formatNamedItems(tp.deliveryTools || []),
      learnerTech: formatNamedItems(tp.learnerTechnologicalRequirements || []),
      instructorTech: formatNamedItems(tp.instructorTechnologicalRequirements || []),
      generalObjective,
      specificObjectives: (objectives?.specificObjectives || [])
        .map((objective: any) => objective?.definition || '')
        .filter(Boolean)
        .join('\n'),
    };
  };

  const [form, setForm] = useState<ProfileFormState>(() => buildProfileForm());
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Keep the scope in sync when a different training is loaded or AI applies a draft.
  useEffect(() => {
    if (trainingProfile?.scope) {
      setCurrentScope(trainingProfile.scope);
    }
  }, [trainingProfile?.scope, trainingId]);

  const updateForm = (key: keyof ProfileFormState, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  // Sync draft from Copilot
  useEffect(() => {
    if (suggestedDraft && typeof suggestedDraft === 'object') {
      setAiDraft({
        status: 'success',
        tab: 'training-profile',
        data: suggestedDraft,
        model: 'gemma4:31b-cloud',
      });
    }
  }, [suggestedDraft]);

  // Check for cached draft on mount
  useEffect(() => {
    getCachedDraft<TrainingProfileDraftData>('training-profile', trainingId).then((draft) => {
      if (draft && draft.data?.scope) {
        setAiDraft(draft);
      }
    });
  }, [trainingId]);

  const handleGenerate = async () => {
    setIsGenerating(true);
    setErrorMessage(null);
    try {
      const response = await generateTabDraft<TrainingProfileDraftData>(
        'training-profile',
        trainingId,
        undefined,
        resolveOverviewContext(trainingId, data)
      );
      setAiDraft(response);
    } catch (err: any) {
      setErrorMessage(err.message || 'AI model unavailable. Try again in a moment.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleApplyDraft = () => {
    const d = aiDraft?.data;
    if (!d) return;
    if (typeof d.scope === 'string') {
      setCurrentScope(d.scope);
    }
    if (onUpdateData) {
      const next: any = { ...data, trainingProfile: { ...(data as any).trainingProfile } };
      const tp = next.trainingProfile;
      if (typeof d.scope === 'string') tp.scope = d.scope;
      if (Array.isArray(d.keywords)) tp.keywords = d.keywords;
      if (typeof d.professional_background === 'string') tp.professionalBackground = d.professional_background;
      if (d.attendance_threshold !== undefined && d.attendance_threshold !== null) tp.attendanceRequirementPercentage = d.attendance_threshold;
      if (d.assessment_threshold !== undefined && d.assessment_threshold !== null) tp.assessmentResultPercentage = d.assessment_threshold;
      if (Array.isArray(d.alignment_standards)) {
        const existing = ((data as any).trainingProfile?.alignmentsWithStandard || []) as any[];
        tp.alignmentsWithStandard = d.alignment_standards.map((name: string, idx: number) => ({
          ...(existing[idx] || {}), id: existing[idx]?.id || `align-${idx}`, name, description: existing[idx]?.description || name,
        }));
      }
      if (Array.isArray(d.prior_knowledge)) tp.priorKnowledgeList = d.prior_knowledge;
      if (Array.isArray(d.learning_styles)) {
        const existing = ((data as any).trainingProfile?.learnerStylePreferences || []) as any[];
        tp.learnerStylePreferences = d.learning_styles.map((name: string, idx: number) => ({
          ...(existing[idx] || {}), id: existing[idx]?.id || `style-${idx}`, name, description: existing[idx]?.description || '',
        }));
      }
      if (Array.isArray(d.delivery_tools)) {
        const existing = ((data as any).trainingProfile?.deliveryTools || []) as any[];
        tp.deliveryTools = d.delivery_tools.map((name: string, idx: number) => ({
          ...(existing[idx] || {}), id: existing[idx]?.id || `tool-${idx}`, name, description: existing[idx]?.description || '',
        }));
      }
      if (Array.isArray(d.tech_requirements)) {
        const existing = ((data as any).trainingProfile?.learnerTechnologicalRequirements || []) as any[];
        const reqs = d.tech_requirements.map((name: string, idx: number) => ({
          ...(existing[idx] || {}), id: existing[idx]?.id || `tech-${idx}`, name, description: existing[idx]?.description || '',
        }));
        tp.learnerTechnologicalRequirements = reqs;
      }
      if (Array.isArray(d.objectives)) {
        const objs = d.objectives.filter((o: any) => typeof o === 'string' && o.trim());
        const existingSpecific = ((data as any).objectives?.specificObjectives || []) as any[];
        next.objectives = {
          ...((data as any).objectives || {}),
          specificObjectives: objs.map((definition: string, idx: number) => ({
            ...(existingSpecific[idx] || {}), id: existingSpecific[idx]?.id || `obj-${idx}`, definition,
          })),
        };
      }
      onUpdateData(next);
    }
    setAiDraft(null);
    setIsEditing(false);
    if (onDismissDraft) onDismissDraft();
  };

  const startEditing = () => {
    setForm(buildProfileForm());
    setIsEditing(true);
    setErrorMessage(null);
  };

  const handleSave = async () => {
    const tp = trainingProfile || {};
    const updatedTrainingProfile = {
      ...tp,
      keywords: splitCsv(form.keywords),
      scope: form.scope.trim(),
      attendanceRequirementPercentage: Number(form.attendance) || 0,
      assessmentResultPercentage: Number(form.assessment) || 0,
      professionalBackground: form.professionalBackground.trim(),
      alignmentsWithStandard: parseNamedItems(form.alignments, tp.alignmentsWithStandard || []),
      priorKnowledgeList: splitLines(form.priorKnowledge),
      learnerStylePreferences: parseNamedItems(form.learningStyles, tp.learnerStylePreferences || []),
      deliveryTools: parseNamedItems(form.deliveryTools, tp.deliveryTools || []),
      learnerTechnologicalRequirements: parseNamedItems(
        form.learnerTech,
        tp.learnerTechnologicalRequirements || []
      ).map((req) => ({ ...req, technologicalRequirementType: 'LEARNER' })),
      instructorTechnologicalRequirements: parseNamedItems(
        form.instructorTech,
        tp.instructorTechnologicalRequirements || []
      ).map((req) => ({ ...req, technologicalRequirementType: 'INSTRUCTOR' })),
    };

    const existingGeneral = objectives?.generalObjective;
    const generalText = form.generalObjective.trim();
    const generalObjective = generalText
      ? {
          ...(existingGeneral && typeof existingGeneral === 'object' ? existingGeneral : {}),
          id:
            (existingGeneral && typeof existingGeneral === 'object' && existingGeneral.id) ||
            'general-objective',
          definition: generalText,
        }
      : existingGeneral;

    const existingSpecific = objectives?.specificObjectives || [];
    const specificObjectives = splitLines(form.specificObjectives).map((definition, idx) => ({
      ...(existingSpecific[idx] || {}),
      id: existingSpecific[idx]?.id || `obj-${idx}`,
      definition,
    }));

    const objectivesList = specificObjectives.map((o: any) => o.definition).filter(Boolean);
    if (generalObjective?.definition) objectivesList.unshift(generalObjective.definition);

    setIsSaving(true);
    setSaveError(null);
    try {
      await saveTrainingProfile(trainingId, {
        scope: updatedTrainingProfile.scope || '',
        professional_background: updatedTrainingProfile.professionalBackground || '',
        attendance_requirement_percentage: Number(updatedTrainingProfile.attendanceRequirementPercentage) || 0,
        assessment_result_percentage: Number(updatedTrainingProfile.assessmentResultPercentage) || 0,
        keywords: updatedTrainingProfile.keywords || [],
        alignment_standards: (updatedTrainingProfile.alignmentsWithStandard || []).map((x: any) => x.name).filter(Boolean),
        delivery_tools: (updatedTrainingProfile.deliveryTools || []).map((x: any) => x.name).filter(Boolean),
        tech_requirements: [
          ...(updatedTrainingProfile.learnerTechnologicalRequirements || []),
          ...(updatedTrainingProfile.instructorTechnologicalRequirements || []),
        ].map((x: any) => x.name).filter(Boolean),
        prior_knowledge: updatedTrainingProfile.priorKnowledgeList || [],
        learning_styles: (updatedTrainingProfile.learnerStylePreferences || []).map((x: any) => x.name).filter(Boolean),
        objectives: objectivesList,
      });
      setCurrentScope(updatedTrainingProfile.scope);
      onUpdateData?.({
        ...data,
        trainingProfile: updatedTrainingProfile,
        objectives: { ...(objectives || {}), generalObjective, specificObjectives },
      });
      setIsEditing(false);
    } catch (err: any) {
      setSaveError(err.message || 'Failed to save Training Profile.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="px-[7%] py-10 mb-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-md md:text-xl text-black mb-1 font-semibold">Training Profile</h1>
          <h2 className="text-md md:text-lg text-gray-500 font-normal">
            The Training Profile section is designed to provide a comprehensive overview of a training program.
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
                className="bg-brand hover:bg-blue-700 text-white px-4 py-2.5 rounded-md text-sm font-semibold flex items-center justify-center gap-2 transition-all shadow-sm"
              >
                <Check className="w-4 h-4" />
                <span>Save Changes</span>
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

              {/* Copilot Button */}
              <button
                onClick={() => { if (onOpenCopilot) { onOpenCopilot(); } else { handleGenerate(); } }}
                disabled={isGenerating}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-md text-sm font-semibold flex items-center justify-center gap-2 transition-all shadow-sm disabled:opacity-50"
              >
                {isGenerating ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4 text-cyan-200" />
                )}
                <span>{isGenerating ? 'Generating...' : 'Edit with Copilot'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Error banner if precondition/provider fails */}
      {errorMessage && (
        <AiErrorBanner message={errorMessage} onDismiss={() => setErrorMessage(null)} />
      )}

      {/* AI Draft Suggestion Box */}
      {aiDraft && aiDraft.data && (
        <AiDraftCard
          title="Suggested Training Profile Updates"
          model={aiDraft.model || 'gemma4:31b-cloud'}
          isLoading={isGenerating}
          onApply={handleApplyDraft}
          onDismiss={() => {
            setAiDraft(null);
            if (onDismissDraft) onDismissDraft();
          }}
          onRegenerate={handleGenerate}
        >
          <div className="space-y-2 text-sm text-gray-700">
            {aiDraft.data.scope && (
              <div>
                <h4 className="font-semibold text-gray-700 text-xs uppercase tracking-wider">Scope</h4>
                <p className="leading-relaxed whitespace-pre-line">{aiDraft.data.scope}</p>
              </div>
            )}
            {aiDraft.data.professional_background && (
              <div><span className="font-semibold">Competency Outcomes:</span> {aiDraft.data.professional_background}</div>
            )}
            {aiDraft.data.assessment_threshold !== undefined && aiDraft.data.assessment_threshold !== null && (
              <div><span className="font-semibold">Assessment Result Requirement:</span> {String(aiDraft.data.assessment_threshold)}%</div>
            )}
            {aiDraft.data.attendance_threshold !== undefined && aiDraft.data.attendance_threshold !== null && (
              <div><span className="font-semibold">Attendance Requirement:</span> {String(aiDraft.data.attendance_threshold)}%</div>
            )}
            {Array.isArray(aiDraft.data.alignment_standards) && aiDraft.data.alignment_standards.length > 0 && (
              <div><span className="font-semibold">Alignment with Standard:</span> {aiDraft.data.alignment_standards.join(', ')}</div>
            )}
            {Array.isArray(aiDraft.data.prior_knowledge) && aiDraft.data.prior_knowledge.length > 0 && (
              <div><span className="font-semibold">Prior Knowledge:</span> {aiDraft.data.prior_knowledge.join(', ')}</div>
            )}
            {Array.isArray(aiDraft.data.learning_styles) && aiDraft.data.learning_styles.length > 0 && (
              <div><span className="font-semibold">Learning Style Preferences:</span> {aiDraft.data.learning_styles.join(', ')}</div>
            )}
            {Array.isArray(aiDraft.data.delivery_tools) && aiDraft.data.delivery_tools.length > 0 && (
              <div><span className="font-semibold">Delivery Tools:</span> {aiDraft.data.delivery_tools.join(', ')}</div>
            )}
            {Array.isArray(aiDraft.data.tech_requirements) && aiDraft.data.tech_requirements.length > 0 && (
              <div><span className="font-semibold">Technological Requirements:</span> {aiDraft.data.tech_requirements.join(', ')}</div>
            )}
            {Array.isArray(aiDraft.data.objectives) && aiDraft.data.objectives.length > 0 && (
              <div>
                <span className="font-semibold">Training Objectives:</span>
                <ul className="list-disc list-inside mt-1">{aiDraft.data.objectives.map((o: string, i: number) => <li key={i}>{o}</li>)}</ul>
              </div>
            )}
            {Array.isArray(aiDraft.data.keywords) && aiDraft.data.keywords.length > 0 && (
              <div><span className="font-semibold">Keywords:</span> {aiDraft.data.keywords.join(', ')}</div>
            )}
          </div>
        </AiDraftCard>
      )}

      {/* Keywords section */}
      <div className="border-[0.5px] border-[#CED4DA] rounded-md p-6 bg-white mb-4">
        <h3 className="text-gray-900 font-semibold text-md md:text-lg mb-3">Keywords</h3>
        {isEditing ? (
          <div>
            <input
              type="text"
              value={form.keywords}
              onChange={(e) => updateForm('keywords', e.target.value)}
              placeholder="Comma-separated keywords (e.g. AI, ML)"
              className={inputClass}
            />
            <p className="text-[11px] text-gray-400 mt-1">Separate keywords with commas.</p>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {trainingProfile?.keywords?.map((kw: string, idx: number) => (
              <span
                key={idx}
                className="inline-flex items-center px-3 py-1 rounded-md text-sm font-medium bg-[#1D4ED8] text-white"
              >
                {kw}
              </span>
            )) || (
              <span className="text-gray-400 italic text-sm">Not set yet</span>
            )}
          </div>
        )}
      </div>

      <AccordionGroup className="space-y-4">
        {/* Scope */}
        <AccordionItem title="Scope" defaultOpen={true}>
          <div>
            <div className="flex items-center justify-between mb-1">
              <h4 className="text-gray-700 font-medium">Scope Description:</h4>
              {!isEditing && (
                <button
                  onClick={() => { if (onOpenCopilot) { onOpenCopilot(); } else { handleGenerate(); } }}
                  disabled={isGenerating}
                  className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold flex items-center gap-1"
                >
                  <Sparkles className="w-3 h-3" />
                  Refine with Copilot
                </button>
              )}
            </div>
            {isEditing ? (
              <textarea
                rows={5}
                value={form.scope}
                onChange={(e) => updateForm('scope', e.target.value)}
                placeholder="Describe what the training covers..."
                className={inputClass}
              />
            ) : (
              <p className="text-gray-600 text-sm md:text-base leading-relaxed whitespace-pre-line">
                {currentScope || (
                  <span className="text-gray-400 italic">
                    Not set yet — generate or edit this section.
                  </span>
                )}
              </p>
            )}
          </div>
        </AccordionItem>

        {/* Attendance Requirement */}
        <AccordionItem title="Attendance Requirement">
          <div>
            <h4 className="text-gray-700 font-medium mb-1">Minimum Attendance Percentage:</h4>
            {isEditing ? (
              <input
                type="number"
                min={0}
                max={100}
                value={form.attendance}
                onChange={(e) => updateForm('attendance', e.target.value)}
                className={inputClass}
              />
            ) : (
              <p className="text-gray-600 text-sm md:text-base font-semibold">
                {trainingProfile?.attendanceRequirementPercentage ||
                trainingProfile?.attendanceRequirement ? (
                  `${trainingProfile?.attendanceRequirementPercentage ||
                    trainingProfile?.attendanceRequirement}%`
                ) : (
                  <span className="text-gray-400 italic">Not set yet</span>
                )}
              </p>
            )}
          </div>
        </AccordionItem>

        {/* Assessment Result Requirement */}
        <AccordionItem title="Assessment Result Requirement">
          <div>
            <h4 className="text-gray-700 font-medium mb-1">Minimum Passing Percentage:</h4>
            {isEditing ? (
              <input
                type="number"
                min={0}
                max={100}
                value={form.assessment}
                onChange={(e) => updateForm('assessment', e.target.value)}
                className={inputClass}
              />
            ) : (
              <p className="text-gray-600 text-sm md:text-base font-semibold">
                {trainingProfile?.assessmentResultPercentage ||
                trainingProfile?.assessmentResultRequirement ? (
                  `${trainingProfile?.assessmentResultPercentage ||
                    trainingProfile?.assessmentResultRequirement}%`
                ) : (
                  <span className="text-gray-400 italic">Not set yet</span>
                )}
              </p>
            )}
          </div>
        </AccordionItem>

        {/* Competency Outcomes */}
        <AccordionItem title="Competency Outcomes">
          <div>
            <h4 className="text-gray-700 font-medium mb-1">
              Competency Outcomes / Professional Background:
            </h4>
            {isEditing ? (
              <textarea
                rows={5}
                value={form.professionalBackground}
                onChange={(e) => updateForm('professionalBackground', e.target.value)}
                placeholder="Describe the competencies learners gain..."
                className={inputClass}
              />
            ) : (
              <p className="text-gray-600 text-sm md:text-base leading-relaxed">
                {trainingProfile?.professionalBackground || (
                  <span className="text-gray-400 italic">
                    Not set yet — generate or edit this section.
                  </span>
                )}
              </p>
            )}
          </div>
        </AccordionItem>

        {/* Alignment with Standard */}
        <AccordionItem title="Alignment with Standard">
          {isEditing ? (
            <div>
              <textarea
                rows={4}
                value={form.alignments}
                onChange={(e) => updateForm('alignments', e.target.value)}
                placeholder={'EDGE training standard guideline'}
                className={inputClass}
              />
              <p className="text-[11px] text-gray-400 mt-1">{lineHint}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {trainingProfile?.alignmentsWithStandard?.map((std: any) => (
                <div key={std.id} className="p-3 bg-gray-50 rounded-md border border-gray-100">
                  <p className="font-medium text-gray-900">{std.name}</p>
                  {std.description && std.description !== std.name && (
                    <p className="text-sm text-gray-500 mt-1">{std.description}</p>
                  )}
                </div>
              )) || <p className="text-gray-600 text-sm">EDGE training standard guideline</p>}
            </div>
          )}
        </AccordionItem>

        {/* Prior Knowledge */}
        <AccordionItem title="Prior Knowledge">
          {isEditing ? (
            <div>
              <textarea
                rows={4}
                value={form.priorKnowledge}
                onChange={(e) => updateForm('priorKnowledge', e.target.value)}
                placeholder={'AI and ML Basics'}
                className={inputClass}
              />
              <p className="text-[11px] text-gray-400 mt-1">One prerequisite per line.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {trainingProfile?.priorKnowledgeList?.map((pk: string, idx: number) => (
                <span
                  key={idx}
                  className="inline-block px-3 py-1 bg-gray-100 text-gray-800 rounded-md text-sm mr-2 mb-2"
                >
                  {pk}
                </span>
              )) || <p className="text-gray-600 text-sm">AI and ML Basics</p>}
            </div>
          )}
        </AccordionItem>

        {/* Learning Style Preferences */}
        <AccordionItem title="Learning Style Preferences">
          {isEditing ? (
            <div>
              <textarea
                rows={4}
                value={form.learningStyles}
                onChange={(e) => updateForm('learningStyles', e.target.value)}
                placeholder={'Reading/Writing — Learns best through reading texts and writing notes.'}
                className={inputClass}
              />
              <p className="text-[11px] text-gray-400 mt-1">{lineHint}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {trainingProfile?.learnerStylePreferences?.map((style: any) => (
                <div key={style.id} className="p-3 bg-gray-50 rounded-md border border-gray-100">
                  <p className="font-medium text-gray-900">{style.name}</p>
                  {style.description && (
                    <p className="text-sm text-gray-500 mt-1">{style.description}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </AccordionItem>

        {/* Delivery Tools */}
        <AccordionItem title="Delivery Tools">
          {isEditing ? (
            <div>
              <textarea
                rows={4}
                value={form.deliveryTools}
                onChange={(e) => updateForm('deliveryTools', e.target.value)}
                placeholder={'Instructor-Led Training (ILT) — Live instructor guiding the learning process.'}
                className={inputClass}
              />
              <p className="text-[11px] text-gray-400 mt-1">{lineHint}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {trainingProfile?.deliveryTools?.map((tool: any) => (
                <div key={tool.id} className="p-3 bg-gray-50 rounded-md border border-gray-100">
                  <p className="font-medium text-gray-900">{tool.name.trim()}</p>
                  {tool.description && (
                    <p className="text-sm text-gray-500 mt-1">{tool.description}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </AccordionItem>

        {/* Technological Requirements */}
        <AccordionItem title="Technological Requirements">
          {isEditing ? (
            <div className="space-y-4">
              <div>
                <h4 className="text-gray-700 font-medium mb-2">Learner Technological Requirements:</h4>
                <textarea
                  rows={4}
                  value={form.learnerTech}
                  onChange={(e) => updateForm('learnerTech', e.target.value)}
                  placeholder={'Laptop/Desktop Computer — Required for hands-on labs.'}
                  className={inputClass}
                />
                <p className="text-[11px] text-gray-400 mt-1">{lineHint}</p>
              </div>
              <div>
                <h4 className="text-gray-700 font-medium mb-2">
                  Instructor Technological Requirements:
                </h4>
                <textarea
                  rows={4}
                  value={form.instructorTech}
                  onChange={(e) => updateForm('instructorTech', e.target.value)}
                  placeholder={'Laptop/ Desktop Computer — Required for delivering sessions.'}
                  className={inputClass}
                />
                <p className="text-[11px] text-gray-400 mt-1">{lineHint}</p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <h4 className="text-gray-700 font-medium mb-2">Learner Technological Requirements:</h4>
                <div className="space-y-2">
                  {trainingProfile?.learnerTechnologicalRequirements?.map((req: any) => (
                    <div
                      key={req.id}
                      className="p-2.5 bg-gray-50 rounded border border-gray-100 text-sm text-gray-700"
                    >
                      <span className="font-semibold">{req.name}</span>
                      {req.description && req.description !== 'None' && ` - ${req.description}`}
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h4 className="text-gray-700 font-medium mb-2">
                  Instructor Technological Requirements:
                </h4>
                <div className="space-y-2">
                  {trainingProfile?.instructorTechnologicalRequirements?.map((req: any) => (
                    <div
                      key={req.id}
                      className="p-2.5 bg-gray-50 rounded border border-gray-100 text-sm text-gray-700"
                    >
                      <span className="font-semibold">{req.name}</span>
                      {req.description && req.description !== 'None' && ` - ${req.description}`}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </AccordionItem>

        {/* Training Objectives */}
        <AccordionItem title="Training Objectives">
          {isEditing ? (
            <div className="space-y-4">
              <div>
                <h4 className="text-gray-700 font-medium mb-1">General Objective:</h4>
                <textarea
                  rows={3}
                  value={form.generalObjective}
                  onChange={(e) => updateForm('generalObjective', e.target.value)}
                  placeholder="State the overall objective of the training..."
                  className={inputClass}
                />
              </div>
              <div>
                <h4 className="text-gray-700 font-medium mb-1">Specific Objectives:</h4>
                <textarea
                  rows={5}
                  value={form.specificObjectives}
                  onChange={(e) => updateForm('specificObjectives', e.target.value)}
                  placeholder={'Build REST APIs with FastAPI\nDesign normalized PostgreSQL schemas'}
                  className={inputClass}
                />
                <p className="text-[11px] text-gray-400 mt-1">One objective per line.</p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {objectives?.generalObjective && (
                <div>
                  <h4 className="text-gray-700 font-medium mb-1">General Objective:</h4>
                  <p className="text-gray-600 text-sm md:text-base leading-relaxed">
                    {typeof objectives.generalObjective === 'string'
                      ? objectives.generalObjective
                      : objectives.generalObjective.definition}
                  </p>
                </div>
              )}
              {objectives?.specificObjectives && objectives.specificObjectives.length > 0 && (
                <div>
                  <h4 className="text-gray-700 font-medium mb-2">Specific Objectives:</h4>
                  <ul className="list-disc list-inside space-y-2 text-gray-600 text-sm md:text-base">
                    {objectives.specificObjectives.map((obj: any, idx: number) => (
                      <li key={obj.id || idx} className="leading-relaxed">
                        {obj.definition}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </AccordionItem>
      </AccordionGroup>
    </div>
  );
};
