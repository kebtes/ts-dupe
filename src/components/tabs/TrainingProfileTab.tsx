import React, { useState, useEffect } from 'react';
import { TrainingData } from '../../types';
import { AccordionItem, AccordionGroup } from '../ui/Accordion';
import { Sparkles, RefreshCw, Layers } from 'lucide-react';
import { generateTabDraft, getCachedDraft, TabDraftResponse, TrainingProfileDraftData } from '../../api/tabs';
import { AiDraftCard, AiErrorBanner } from '../ui/AiDraftCard';

interface TrainingProfileTabProps {
  data: TrainingData;
  onUpdateData?: (updated: any) => void;
  suggestedDraft?: any;
  onDismissDraft?: () => void;
  onPersistProfile?: (draft: TrainingProfileDraftData) => Promise<void>;
  onApplyBothProfiles?: () => Promise<void>;
  bothProfilesReady?: boolean;
}

const asList = (value: any): string[] =>
  Array.isArray(value) ? value.map((item) => (typeof item === 'string' ? item : item?.name)).filter(Boolean) : [];

export const TrainingProfileTab: React.FC<TrainingProfileTabProps> = ({
  data,
  onUpdateData,
  suggestedDraft,
  onDismissDraft,
  onPersistProfile,
  onApplyBothProfiles,
  bothProfilesReady = false,
}) => {
  const { trainingProfile, objectives, training } = data as any;
  const trainingId = training?.id || 'd734b694-0802-4a4a-8a51-eaa693a10abd';

  const [currentScope, setCurrentScope] = useState<string>(
    trainingProfile?.scope ||
      'The AI/ML Residency Program is a two-month, project-based training program designed to provide participants with practical experience in the end-to-end development, deployment, and optimization of machine learning models and AI systems.'
  );

  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [aiDraft, setAiDraft] = useState<TabDraftResponse<TrainingProfileDraftData> | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Sync a staged Copilot draft into the review card. It is not persisted
  // until the designer presses Apply.
  useEffect(() => {
    if (suggestedDraft && (suggestedDraft.scope || suggestedDraft.keywords)) {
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

  useEffect(() => {
    if (trainingProfile?.scope) {
      setCurrentScope(trainingProfile.scope);
    }
  }, [trainingProfile?.scope]);

  const handleGenerate = async () => {
    setIsGenerating(true);
    setErrorMessage(null);
    try {
      const response = await generateTabDraft<TrainingProfileDraftData>('training-profile', trainingId);
      setAiDraft(response);
    } catch (err: any) {
      setErrorMessage(err.message || 'AI model unavailable. Try again in a moment.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleApplyDraft = async () => {
    if (!aiDraft?.data) return;
    setIsSaving(true);
    setErrorMessage(null);
    try {
      if (onPersistProfile) {
        await onPersistProfile(aiDraft.data);
      } else if (onUpdateData) {
        setCurrentScope(aiDraft.data.scope);
        onUpdateData({
          ...data,
          trainingProfile: {
            ...trainingProfile,
            scope: aiDraft.data.scope,
          },
        });
      }
      setAiDraft(null);
      if (onDismissDraft) onDismissDraft();
    } catch (err: any) {
      setErrorMessage(err.message || 'Could not save the Training Profile. Nothing was changed.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleApplyBoth = async () => {
    if (!onApplyBothProfiles) return;
    setIsSaving(true);
    setErrorMessage(null);
    try {
      await onApplyBothProfiles();
      setAiDraft(null);
      if (onDismissDraft) onDismissDraft();
    } catch (err: any) {
      setErrorMessage(err.message || 'Could not save both profiles. Nothing was changed.');
    } finally {
      setIsSaving(false);
    }
  };

  const draft = aiDraft?.data;
  const draftList = (key: keyof TrainingProfileDraftData) => asList((draft as any)?.[key]);

  const generalObjectives: string[] = (trainingProfile?.objectives || [])
    .filter((objective: any) => !objective?.objective_id)
    .map((objective: any) => objective?.definition)
    .filter(Boolean);
  if (generalObjectives.length === 0) {
    const fallback =
      typeof objectives?.generalObjective === 'string'
        ? objectives.generalObjective
        : objectives?.generalObjective?.definition;
    if (fallback) generalObjectives.push(fallback);
  }

  return (
    <div className="px-[7%] py-10 mb-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-md md:text-xl text-black mb-1 font-semibold">Training Profile</h1>
          <h2 className="text-md md:text-lg text-gray-500 font-normal">
            The Training Profile section is designed to provide a comprehensive overview of a training program.
          </h2>
        </div>

        {/* AI Generator Button */}
        <button
          onClick={handleGenerate}
          disabled={isGenerating || isSaving}
          className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-md text-sm font-semibold flex items-center justify-center gap-2 transition-all shadow-sm disabled:opacity-50 self-start md:self-auto"
        >
          {isGenerating ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4 text-cyan-200" />
          )}
          <span>{isGenerating ? 'Generating Profile...' : 'Suggest with AI'}</span>
        </button>
      </div>

      {/* Error banner if precondition/provider/save fails */}
      {errorMessage && (
        <AiErrorBanner message={errorMessage} onDismiss={() => setErrorMessage(null)} />
      )}

      {/* AI Draft Suggestion Box */}
      {draft && (
        <AiDraftCard
          title="Suggested Training Profile"
          model={aiDraft?.model || 'gemma4:31b-cloud'}
          isLoading={isGenerating || isSaving}
          onApply={handleApplyDraft}
          onDismiss={() => {
            setAiDraft(null);
            if (onDismissDraft) onDismissDraft();
          }}
          onRegenerate={handleGenerate}
        >
          <div className="space-y-4 text-sm">
            {draft.scope && (
              <div>
                <h4 className="font-semibold text-gray-700 text-xs uppercase tracking-wider mb-1">
                  Scope
                </h4>
                <p className="text-gray-700 leading-relaxed whitespace-pre-line">{draft.scope}</p>
              </div>
            )}

            {draftList('keywords').length > 0 && (
              <div>
                <h4 className="font-semibold text-gray-700 text-xs uppercase tracking-wider mb-1">
                  Keywords
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {draftList('keywords').map((keyword, idx) => (
                    <span
                      key={`${keyword}-${idx}`}
                      className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 text-xs font-medium"
                    >
                      {keyword}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {draft.professional_background && (
              <div>
                <h4 className="font-semibold text-gray-700 text-xs uppercase tracking-wider mb-1">
                  Competency Outcomes / Professional Background
                </h4>
                <p className="text-gray-700 leading-relaxed whitespace-pre-line">
                  {draft.professional_background}
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <h4 className="font-semibold text-gray-700 text-xs uppercase tracking-wider mb-1">
                  Attendance
                </h4>
                <p className="text-gray-700 font-semibold">{draft.attendance_threshold ?? 80}%</p>
              </div>
              <div>
                <h4 className="font-semibold text-gray-700 text-xs uppercase tracking-wider mb-1">
                  Assessment
                </h4>
                <p className="text-gray-700 font-semibold">{draft.assessment_threshold ?? 70}%</p>
              </div>
            </div>

            {[
              ['Alignment Standards', 'alignment_standards'],
              ['Delivery Tools', 'delivery_tools'],
              ['Technological Requirements', 'tech_requirements'],
              ['Prior Knowledge', 'prior_knowledge'],
              ['Learning Styles', 'learning_styles'],
            ].map(([label, key]) => {
              const values = draftList(key as keyof TrainingProfileDraftData);
              if (values.length === 0) return null;
              return (
                <div key={key}>
                  <h4 className="font-semibold text-gray-700 text-xs uppercase tracking-wider mb-1">
                    {label}
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {values.map((value, idx) => (
                      <span
                        key={`${value}-${idx}`}
                        className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-800 text-xs"
                      >
                        {value}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}

            {draftList('objectives').length > 0 && (
              <div>
                <h4 className="font-semibold text-gray-700 text-xs uppercase tracking-wider mb-1">
                  Objectives
                </h4>
                <ul className="list-disc list-inside space-y-1 text-gray-700">
                  {draftList('objectives').map((objective, idx) => (
                    <li key={`${objective}-${idx}`} className="leading-relaxed">
                      {objective}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {bothProfilesReady && onApplyBothProfiles && (
              <button
                type="button"
                onClick={handleApplyBoth}
                disabled={isSaving}
                className="mt-2 w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
              >
                <Layers className="w-3.5 h-3.5" />
                {isSaving ? 'Saving both profiles...' : 'Apply Both Profiles'}
              </button>
            )}
          </div>
        </AiDraftCard>
      )}

      {/* Keywords section */}
      <div className="border-[0.5px] border-[#CED4DA] rounded-md p-6 bg-white mb-4">
        <h3 className="text-gray-900 font-semibold text-md md:text-lg mb-3">Keywords</h3>
        <div className="flex flex-wrap gap-2">
          {trainingProfile?.keywords?.map((kw: string, idx: number) => (
            <span
              key={idx}
              className="inline-flex items-center px-3 py-1 rounded-md text-sm font-medium bg-[#1D4ED8] text-white"
            >
              {kw}
            </span>
          )) || (
            <>
              <span className="inline-flex items-center px-3 py-1 rounded-md text-sm font-medium bg-[#1D4ED8] text-white">
                AI
              </span>
              <span className="inline-flex items-center px-3 py-1 rounded-md text-sm font-medium bg-[#1D4ED8] text-white">
                ML
              </span>
            </>
          )}
        </div>
      </div>

      <AccordionGroup className="space-y-4">
        {/* Scope */}
        <AccordionItem title="Scope" defaultOpen={true}>
          <div>
            <div className="flex items-center justify-between mb-1">
              <h4 className="text-gray-700 font-medium">Scope Description:</h4>
              <button
                onClick={handleGenerate}
                disabled={isGenerating || isSaving}
                className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3" />
                Refine with AI
              </button>
            </div>
            <p className="text-gray-600 text-sm md:text-base leading-relaxed whitespace-pre-line">
              {currentScope}
            </p>
          </div>
        </AccordionItem>

        {/* Attendance Requirement */}
        <AccordionItem title="Attendance Requirement">
          <div>
            <h4 className="text-gray-700 font-medium mb-1">Minimum Attendance Percentage:</h4>
            <p className="text-gray-600 text-sm md:text-base font-semibold">
              {trainingProfile?.attendanceRequirementPercentage ?? 80}%
            </p>
          </div>
        </AccordionItem>

        {/* Assessment Result Requirement */}
        <AccordionItem title="Assessment Result Requirement">
          <div>
            <h4 className="text-gray-700 font-medium mb-1">Minimum Passing Percentage:</h4>
            <p className="text-gray-600 text-sm md:text-base font-semibold">
              {trainingProfile?.assessmentResultPercentage ?? 70}%
            </p>
          </div>
        </AccordionItem>

        {/* Competency Outcomes */}
        <AccordionItem title="Competency Outcomes">
          <div>
            <h4 className="text-gray-700 font-medium mb-1">
              Competency Outcomes / Professional Background:
            </h4>
            <p className="text-gray-600 text-sm md:text-base leading-relaxed">
              {trainingProfile?.professionalBackground ||
                'Upon successful completion of Phase 1 of the AI/ML Residency Program, residents will be able to collaborate in engineering teams, build production-grade AI solutions, and deploy machine learning models.'}
            </p>
          </div>
        </AccordionItem>

        {/* Alignment with Standard */}
        <AccordionItem title="Alignment with Standard">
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
        </AccordionItem>

        {/* Prior Knowledge */}
        <AccordionItem title="Prior Knowledge">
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
        </AccordionItem>

        {/* Learning Style Preferences */}
        <AccordionItem title="Learning Style Preferences">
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
        </AccordionItem>

        {/* Delivery Tools */}
        <AccordionItem title="Delivery Tools">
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
        </AccordionItem>

        {/* Technological Requirements */}
        <AccordionItem title="Technological Requirements">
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
        </AccordionItem>

        {/* Training Objectives */}
        <AccordionItem title="Training Objectives">
          <div className="space-y-4">
            {generalObjectives.length > 0 && (
              <div>
                <h4 className="text-gray-700 font-medium mb-1">
                  General Objective{generalObjectives.length > 1 ? 's' : ''}:
                </h4>
                <ul className="list-disc list-inside space-y-2 text-gray-600 text-sm md:text-base">
                  {generalObjectives.map((objective, idx) => (
                    <li key={`general-${idx}`} className="leading-relaxed">
                      {objective}
                    </li>
                  ))}
                </ul>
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
        </AccordionItem>
      </AccordionGroup>
    </div>
  );
};
