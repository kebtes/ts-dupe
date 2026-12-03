import React, { useEffect, useState } from 'react';
import { TrainingData } from '../../types';
import { AccordionItem, AccordionGroup } from '../ui/Accordion';
import { Sparkles, RefreshCw, Layers } from 'lucide-react';
import {
  generateTabDraft,
  getCachedDraft,
  TabDraftResponse,
  AudienceProfileDraftData,
} from '../../api/tabs';
import { AiDraftCard, AiErrorBanner } from '../ui/AiDraftCard';

interface AudienceProfileTabProps {
  data: TrainingData;
  suggestedDraft?: any;
  onDismissDraft?: () => void;
  onPersistProfile?: (draft: AudienceProfileDraftData) => Promise<void>;
  onApplyBothProfiles?: () => Promise<void>;
  bothProfilesReady?: boolean;
}

const asList = (value: any): string[] =>
  Array.isArray(value)
    ? value.map((item) => (typeof item === 'string' ? item : item?.name)).filter(Boolean)
    : [];

export const AudienceProfileTab: React.FC<AudienceProfileTabProps> = ({
  data,
  suggestedDraft,
  onDismissDraft,
  onPersistProfile,
  onApplyBothProfiles,
  bothProfilesReady = false,
}) => {
  const { audienceProfile, training } = data as any;
  const trainingId = training?.id || 'd734b694-0802-4a4a-8a51-eaa693a10abd';

  const [aiDraft, setAiDraft] = useState<TabDraftResponse<AudienceProfileDraftData> | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (suggestedDraft && suggestedDraft.learner_level) {
      setAiDraft({
        status: 'success',
        tab: 'audience-profile',
        data: suggestedDraft,
        model: 'gemma4:31b-cloud',
      });
    }
  }, [suggestedDraft]);

  useEffect(() => {
    getCachedDraft<AudienceProfileDraftData>('audience-profile', trainingId).then((draft) => {
      if (draft && draft.data?.learner_level) {
        setAiDraft(draft);
      }
    });
  }, [trainingId]);

  const handleGenerate = async () => {
    setIsGenerating(true);
    setErrorMessage(null);
    try {
      const response = await generateTabDraft<AudienceProfileDraftData>(
        'audience-profile',
        trainingId
      );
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
      }
      setAiDraft(null);
      if (onDismissDraft) onDismissDraft();
    } catch (err: any) {
      setErrorMessage(err.message || 'Could not save the Audience Profile. Nothing was changed.');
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
  const specificCourses = asList(audienceProfile?.specificCourses);
  const specificPrerequisites = asList(audienceProfile?.specificPrerequisites);

  return (
    <div className="px-[7%] py-10 mb-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
        <div>
          <h1 className="text-md md:text-xl text-black mb-1 font-semibold">Audience Profile</h1>
          <h2 className="text-md md:text-lg text-gray-500 font-normal">
            A concise summary of the course audience, outlining their learning level and prerequisites
          </h2>
        </div>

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
          <span>{isGenerating ? 'Generating Audience...' : 'Suggest with AI'}</span>
        </button>
      </div>

      {errorMessage && (
        <AiErrorBanner message={errorMessage} onDismiss={() => setErrorMessage(null)} />
      )}

      {draft && (
        <AiDraftCard
          title="Suggested Audience Profile"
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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <h4 className="font-semibold text-gray-700 text-xs uppercase tracking-wider mb-1">
                  Learner Level
                </h4>
                <p className="text-gray-700 font-semibold">{draft.learner_level || '—'}</p>
              </div>
              <div>
                <h4 className="font-semibold text-gray-700 text-xs uppercase tracking-wider mb-1">
                  Education Level
                </h4>
                <p className="text-gray-700 font-semibold">{draft.education_level || '—'}</p>
              </div>
              <div>
                <h4 className="font-semibold text-gray-700 text-xs uppercase tracking-wider mb-1">
                  Language
                </h4>
                <p className="text-gray-700 font-semibold">{draft.language || '—'}</p>
              </div>
              <div>
                <h4 className="font-semibold text-gray-700 text-xs uppercase tracking-wider mb-1">
                  Work Experience
                </h4>
                <p className="text-gray-700 font-semibold">{draft.work_experience || '—'}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <h4 className="font-semibold text-gray-700 text-xs uppercase tracking-wider mb-1">
                  Certifications
                </h4>
                <p className="text-gray-700">{draft.certifications || 'None'}</p>
              </div>
              <div>
                <h4 className="font-semibold text-gray-700 text-xs uppercase tracking-wider mb-1">
                  Licenses
                </h4>
                <p className="text-gray-700">{draft.licenses || 'None'}</p>
              </div>
            </div>

            <div>
              <h4 className="font-semibold text-gray-700 text-xs uppercase tracking-wider mb-1">
                Specific Courses
              </h4>
              {asList(draft.specific_courses).length > 0 ? (
                <ul className="list-disc list-inside space-y-1 text-gray-700">
                  {asList(draft.specific_courses).map((course, idx) => (
                    <li key={`${course}-${idx}`}>{course}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-gray-500 italic text-xs">None specified</p>
              )}
            </div>

            <div>
              <h4 className="font-semibold text-gray-700 text-xs uppercase tracking-wider mb-1">
                Specific Prerequisites
              </h4>
              {asList(draft.specific_prerequisites).length > 0 ? (
                <ul className="list-disc list-inside space-y-1 text-gray-700">
                  {asList(draft.specific_prerequisites).map((requirement, idx) => (
                    <li key={`${requirement}-${idx}`}>{requirement}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-gray-500 italic text-xs">None specified</p>
              )}
            </div>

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

      <AccordionGroup className="space-y-4">
        {/* Learner Characteristics */}
        <AccordionItem title="Learner Characteristics" defaultOpen={true}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-gray-700 font-medium mb-1">Learner Level:</h3>
              <p className="text-gray-900 font-semibold text-base">
                {audienceProfile?.learnerLevel?.name || 'Advanced'}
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
                {audienceProfile?.educationLevel?.name || 'Bachelor’s Degree'}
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
                {audienceProfile?.language?.name || 'English'}
              </p>
            </div>

            <div>
              <h3 className="text-gray-700 font-medium mb-1">Work Experience:</h3>
              <p className="text-gray-900 font-semibold text-base">
                {audienceProfile?.workExperience?.name || 'No Work Experience'}
              </p>
            </div>
          </div>
        </AccordionItem>

        {/* Prerequisites */}
        <AccordionItem title="Prerequisites">
          <div className="space-y-4">
            <div>
              <h3 className="text-gray-700 font-medium mb-1">Specific Courses:</h3>
              {specificCourses.length > 0 ? (
                <ul className="list-disc list-inside text-gray-600 text-sm md:text-base">
                  {specificCourses.map((course, idx) => (
                    <li key={`${course}-${idx}`}>{course}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-gray-500 text-sm italic">None specified</p>
              )}
            </div>

            <div>
              <h3 className="text-gray-700 font-medium mb-1">Specific Prerequisites:</h3>
              {specificPrerequisites.length > 0 ? (
                <ul className="list-disc list-inside text-gray-600 text-sm md:text-base">
                  {specificPrerequisites.map((prerequisite, idx) => (
                    <li key={`${prerequisite}-${idx}`}>{prerequisite}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-gray-500 text-sm italic">None specified</p>
              )}
            </div>

            <div>
              <h3 className="text-gray-700 font-medium mb-1">Certifications & Licenses:</h3>
              <p className="text-gray-600 text-sm md:text-base">
                {audienceProfile?.certifications || 'None'}
                {audienceProfile?.licenses && audienceProfile.licenses !== 'None'
                  ? ` · ${audienceProfile.licenses}`
                  : ''}
              </p>
            </div>
          </div>
        </AccordionItem>
      </AccordionGroup>
    </div>
  );
};
