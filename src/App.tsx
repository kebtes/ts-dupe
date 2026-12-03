import React, { useEffect, useState } from 'react';
import { MOCK_TRAINING_DATA } from './data/mockData';
import type { TabType } from './types';
import { Header } from './components/Header';
import { TabBar } from './components/TabBar';
import { OverviewTab } from './components/tabs/OverviewTab';
import { TrainingProfileTab } from './components/tabs/TrainingProfileTab';
import { AudienceProfileTab } from './components/tabs/AudienceProfileTab';
import { ModuleTab } from './components/tabs/ModuleTab';
import { SurveyTab } from './components/tabs/SurveyTab';
import { AssessmentTab } from './components/tabs/AssessmentTab';
import { ContentTab } from './components/tabs/ContentTab';
import { CurriculumCopilot } from './components/assistant/CurriculumCopilot';
import { NewTrainingModal } from './components/NewTrainingModal';
import {
  getTrainingDetail,
  listTrainings,
  saveAudienceProfile,
  saveTrainingModules,
  saveTrainingProfile,
  toAudienceProfileSavePayload,
  toTrainingProfileSavePayload,
  type TrainingSummary,
} from './api/trainings';

export function App() {
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [data, setData] = useState(MOCK_TRAINING_DATA as any);
  const [isCopilotOpen, setIsCopilotOpen] = useState(false);
  const [suggestedDrafts, setSuggestedDrafts] = useState<Record<string, any>>({});
  const [trainings, setTrainings] = useState<TrainingSummary[]>([]);
  const [isNewTrainingOpen, setIsNewTrainingOpen] = useState(false);

  useEffect(() => {
    listTrainings()
      .then((items) => setTrainings(items))
      .catch(() => {
        // Keep mock training when backend/DB is offline
      });
  }, []);

  const handleSelectTraining = async (trainingId: string) => {
    try {
      const loaded = await getTrainingDetail(trainingId);
      setData(loaded);
      setSuggestedDrafts({});
      setActiveTab('overview');
    } catch (err) {
      console.error('Failed to switch training:', err);
    }
  };

  const handleTrainingCreated = (createdData: any) => {
    setData(createdData);
    setSuggestedDrafts({});
    setActiveTab('overview');
    const summary: TrainingSummary = {
      id: createdData.training.id,
      title: createdData.training.title,
      delivery_method: createdData.training.deliveryMethod || 'BLENDED',
      duration: createdData.training.duration,
      duration_type: createdData.training.durationType || 'WEEKS',
    };
    setTrainings((prev) => [summary, ...prev.filter((t) => t.id !== summary.id)]);
  };

  const handleApplyDraftToCanvas = (tab: string, updatedDraft: any) => {
    const cleanTab = tab.replace('_', '-');

    // Profile drafts are staged for review only. Nothing is written to the
    // database until the designer presses Apply in the profile tab.
    const stagedTrainingProfile =
      updatedDraft?.training_profile ??
      (cleanTab === 'training-profile' ? updatedDraft : undefined);
    const stagedAudienceProfile =
      updatedDraft?.audience_profile ??
      (cleanTab === 'audience-profile' ? updatedDraft : undefined);

    if (stagedTrainingProfile || stagedAudienceProfile) {
      setSuggestedDrafts((prev) => ({
        ...prev,
        ...(stagedTrainingProfile ? { 'training-profile': stagedTrainingProfile } : {}),
        ...(stagedAudienceProfile ? { 'audience-profile': stagedAudienceProfile } : {}),
      }));
      return;
    }

    setSuggestedDrafts((prev) => ({ ...prev, [cleanTab]: updatedDraft }));

    if (cleanTab === 'module' && updatedDraft.modules) {
      const converted = updatedDraft.modules.map((m: any, idx: number) => ({
        id: m.id || `mod-ai-${idx}-${Date.now()}`,
        name: m.title || m.name,
        title: m.title || m.name,
        description: m.description,
        trainingTag: { name: 'AI Suggested' },
        practical_assignment: m.practical_assignment,
        topics: m.topics || (m.lessons ? [{ title: 'Core Lessons & Topics', order: 1, lessons: m.lessons }] : []),
        lessons: m.lessons || [],
      }));
      setData((prev: any) => ({ ...prev, modules: converted }));
      const tid = data?.training?.id;
      if (tid) {
        saveTrainingModules(tid, converted)
          .then((persisted) => {
            if (persisted && persisted.length > 0) {
              const merged = persisted.map((pm: any, idx: number) => ({
                ...converted[idx],
                ...pm,
                trainingTag: { name: 'Saved' },
              }));
              setData((prev: any) => ({ ...prev, modules: merged }));
            }
          })
          .catch((err) => {
            console.warn('Could not persist modules to DB:', err);
          });
      }
    } else if (cleanTab === 'survey' && (updatedDraft.sections || updatedDraft.questions)) {
      const rawSections = updatedDraft.sections || (updatedDraft.questions ? [{ title: 'Learner Experience Feedback', questions: updatedDraft.questions }] : []);
      const converted = rawSections.map((sec: any, idx: number) => ({
        id: sec.id || `survey-sec-${idx}-${Date.now()}`,
        name: sec.title || sec.name || `Section ${idx + 1}`,
        title: sec.title || sec.name || `Section ${idx + 1}`,
        type: sec.type || 'POST_TRAINING',
        description: sec.description || `${sec.questions?.length || 0}-question feedback section covering ${sec.title || 'learner experience'}.`,
        sectionCount: sec.questions?.length || 0,
        questions: (sec.questions || []).map((q: any) => ({
          prompt: q.prompt || q.question || q.title || 'Feedback question',
          question: q.prompt || q.question || q.title || 'Feedback question',
          type: q.type || 'MULTIPLE_CHOICE',
          options: q.options || [],
        })),
      }));
      setData((prev: any) => ({ ...prev, surveys: converted }));
    } else if (cleanTab === 'assessment' && (updatedDraft.sections || updatedDraft.questions)) {
      const allQuestions: any[] = [];
      if (Array.isArray(updatedDraft.sections)) {
        updatedDraft.sections.forEach((sec: any) => {
          (sec.questions || []).forEach((q: any) => {
            allQuestions.push({ ...q, sectionTitle: sec.title });
          });
        });
      } else if (Array.isArray(updatedDraft.questions)) {
        allQuestions.push(...updatedDraft.questions);
      }
      const converted = allQuestions.map((q: any, idx: number) => {
        const promptText = q.prompt || q.question || `Question ${idx + 1}`;
        return {
          id: `ass-ai-${idx}-${Date.now()}`,
          name: `AI Quiz: ${promptText.slice(0, 60)}${promptText.length > 60 ? '...' : ''}`,
          type: q.type || 'MCQ_QUIZ',
          target: 'INDIVIDUAL',
          weight: q.weight || Math.round(100 / (allQuestions.length || 1)),
          assignedTo: 'All Cohorts',
          cohort: 'Residency Cohort 1',
          approvalStatus: 'APPROVED',
          mcqDetails: q,
        };
      });
      setData((prev: any) => ({ ...prev, assessments: converted }));
    }
  };

  const mergeTrainingProfile = (prev: any, saved: any) => {
    const named = (items: any[]) =>
      (items || []).map((item: any, idx: number) =>
        typeof item === 'string'
          ? { id: `item-${idx}`, name: item, description: '' }
          : item
      );
    const firstObjective = saved?.objectives?.[0];
    const existingGeneral = prev?.objectives?.generalObjective;
    const previousProfileObjectives = prev?.trainingProfile?.objectives || [];
    const specificObjectives = previousProfileObjectives.filter(
      (objective: any) => objective?.objective_id
    );
    const savedGeneralObjectives = (saved?.objectives || []).map(
      (definition: string, idx: number) => ({
        id:
          previousProfileObjectives.find(
            (objective: any) => !objective?.objective_id && objective.definition === definition
          )?.id || `saved-objective-${idx}`,
        definition,
        objective_id: null,
      })
    );
    return {
      ...prev,
      trainingProfile: {
        ...prev?.trainingProfile,
        objectives: [...savedGeneralObjectives, ...specificObjectives],
        scope: saved?.scope ?? prev?.trainingProfile?.scope,
        professionalBackground:
          saved?.professional_background ?? prev?.trainingProfile?.professionalBackground,
        keywords: saved?.keywords || [],
        attendanceRequirementPercentage:
          saved?.attendance_threshold ??
          prev?.trainingProfile?.attendanceRequirementPercentage,
        assessmentResultPercentage:
          saved?.assessment_threshold ??
          prev?.trainingProfile?.assessmentResultPercentage,
        alignmentsWithStandard: named(saved?.alignment_standards),
        alignmentWithStandard: named(saved?.alignment_standards),
        priorKnowledgeList: saved?.prior_knowledge || [],
        priorKnowledge: saved?.prior_knowledge || [],
        learnerStylePreferences: named(saved?.learning_styles),
        learningStylePreferences: named(saved?.learning_styles),
        deliveryTools: named(saved?.delivery_tools),
        learnerTechnologicalRequirements: named(saved?.tech_requirements),
        technologicalRequirements: named(saved?.tech_requirements),
      },
      objectives: {
        ...prev?.objectives,
        generalObjective: firstObjective
          ? {
              id: existingGeneral?.id || 'general-objective',
              definition: firstObjective,
            }
          : existingGeneral || null,
      },
    };
  };

  const mergeAudienceProfile = (prev: any, saved: any) => ({
    ...prev,
    audienceProfile: {
      ...prev?.audienceProfile,
      learnerLevel: { name: saved?.learner_level || 'Intermediate' },
      educationLevel: saved?.education_level ? { name: saved.education_level } : null,
      workExperience: saved?.work_experience ? { name: saved.work_experience } : null,
      languages: saved?.language ? [{ name: saved.language }] : [],
      language: saved?.language ? { name: saved.language } : null,
      certifications: saved?.certifications || 'None',
      licenses: saved?.licenses || 'None',
      specificCourses: saved?.specific_courses || [],
      specificPrerequisites: saved?.specific_prerequisites || [],
    },
  });

  const handlePersistTrainingProfile = async (draft: any) => {
    const tid = data?.training?.id;
    if (!tid) throw new Error('No training is selected.');
    const saved = await saveTrainingProfile(tid, toTrainingProfileSavePayload(draft));
    setData((prev: any) => mergeTrainingProfile(prev, saved));
    setSuggestedDrafts((prev) => ({ ...prev, 'training-profile': null }));
  };

  const handlePersistAudienceProfile = async (draft: any) => {
    const tid = data?.training?.id;
    if (!tid) throw new Error('No training is selected.');
    const saved = await saveAudienceProfile(tid, toAudienceProfileSavePayload(draft));
    setData((prev: any) => mergeAudienceProfile(prev, saved));
    setSuggestedDrafts((prev) => ({ ...prev, 'audience-profile': null }));
  };

  const handleApplyBothProfiles = async () => {
    const tid = data?.training?.id;
    const trainingDraft = suggestedDrafts['training-profile'];
    const audienceDraft = suggestedDrafts['audience-profile'];
    if (!tid || !trainingDraft || !audienceDraft) return;
    const [savedTraining, savedAudience] = await Promise.all([
      saveTrainingProfile(tid, toTrainingProfileSavePayload(trainingDraft)),
      saveAudienceProfile(tid, toAudienceProfileSavePayload(audienceDraft)),
    ]);
    setData((prev: any) =>
      mergeAudienceProfile(mergeTrainingProfile(prev, savedTraining), savedAudience)
    );
    setSuggestedDrafts((prev) => ({ ...prev, 'training-profile': null, 'audience-profile': null }));
  };

  const handleModuleDataUpdate = (updatedData: any) => {
    setData(updatedData);
    const tid = updatedData?.training?.id;
    const mods = updatedData?.modules;
    if (tid && Array.isArray(mods) && mods.length > 0) {
      saveTrainingModules(tid, mods)
        .then((persisted) => {
          if (persisted && persisted.length > 0) {
            const merged = persisted.map((pm: any, idx: number) => ({
              ...mods[idx],
              ...pm,
            }));
            setData((prev: any) => ({ ...prev, modules: merged }));
          }
        })
        .catch((err) => {
          console.warn('Could not persist modules to DB:', err);
        });
    }
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'overview':
        return <OverviewTab data={data} />;
      case 'training_profile':
        return (
          <TrainingProfileTab
            data={data}
            onUpdateData={setData}
            suggestedDraft={suggestedDrafts['training-profile']}
            onDismissDraft={() => setSuggestedDrafts((prev) => ({ ...prev, 'training-profile': null }))}
            onPersistProfile={handlePersistTrainingProfile}
            onApplyBothProfiles={handleApplyBothProfiles}
            bothProfilesReady={Boolean(
              suggestedDrafts['training-profile'] && suggestedDrafts['audience-profile']
            )}
          />
        );
      case 'audience_profile':
        return (
          <AudienceProfileTab
            data={data}
            suggestedDraft={suggestedDrafts['audience-profile']}
            onDismissDraft={() => setSuggestedDrafts((prev) => ({ ...prev, 'audience-profile': null }))}
            onPersistProfile={handlePersistAudienceProfile}
            onApplyBothProfiles={handleApplyBothProfiles}
            bothProfilesReady={Boolean(
              suggestedDrafts['training-profile'] && suggestedDrafts['audience-profile']
            )}
          />
        );
      case 'module':
        return (
          <ModuleTab
            data={data}
            onUpdateData={handleModuleDataUpdate}
            onOpenCopilot={() => setIsCopilotOpen(true)}
            suggestedDraft={suggestedDrafts['module']}
            onDismissDraft={() => setSuggestedDrafts((prev) => ({ ...prev, module: null }))}
          />
        );
      case 'survey':
        return (
          <SurveyTab
            data={data}
            onUpdateData={setData}
            suggestedDraft={suggestedDrafts['survey']}
            onDismissDraft={() => setSuggestedDrafts((prev) => ({ ...prev, survey: null }))}
          />
        );
      case 'assessment':
        return (
          <AssessmentTab
            data={data}
            onUpdateData={setData}
            suggestedDraft={suggestedDrafts['assessment']}
            onDismissDraft={() => setSuggestedDrafts((prev) => ({ ...prev, assessment: null }))}
          />
        );
      case 'content':
        return <ContentTab data={data} onUpdateData={setData} />;
      default:
        return <OverviewTab data={data} />;
    }
  };

  return (
    <div className="min-h-screen bg-white text-gray-900 font-sans relative">
      <div className="opacity-100 transition-opacity duration-300 min-h-screen pb-16">
        {/* Top Header */}
        <Header
          title={data.training.title}
          trainings={trainings}
          currentTrainingId={data.training.id}
          onSelectTraining={handleSelectTraining}
          onOpenNewTraining={() => setIsNewTrainingOpen(true)}
          onBack={() => {
            console.log('Back clicked');
          }}
        />

        {/* Tab Navigation */}
        <TabBar activeTab={activeTab} onTabChange={setActiveTab} />

        {/* Active Tab View */}
        <main className="w-full">
          {renderTabContent()}
        </main>
      </div>

      {/* Interactive Curriculum Designer Copilot Drawer & Trigger */}
      <CurriculumCopilot
        activeTab={activeTab}
        trainingData={data}
        isOpen={isCopilotOpen}
        onToggleOpen={setIsCopilotOpen}
        onApplyDraftToCanvas={handleApplyDraftToCanvas}
      />

      {/* Create New Training Modal */}
      <NewTrainingModal
        isOpen={isNewTrainingOpen}
        onClose={() => setIsNewTrainingOpen(false)}
        onCreated={handleTrainingCreated}
      />
    </div>
  );
}

export default App;
