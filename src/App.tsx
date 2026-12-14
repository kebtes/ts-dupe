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
  saveTrainingModules,
  type TrainingSummary,
} from './api/trainings';
import {
  buildOverviewContext,
  rememberWorkspaceOverview,
} from './workspace/overview';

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
      // Overview values are persisted now; the server copy is authoritative.
      // Refresh the transient AI context cache from it.
      setData(loaded);
      rememberWorkspaceOverview(trainingId, buildOverviewContext(loaded));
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
    rememberWorkspaceOverview(
      createdData.training.id,
      buildOverviewContext(createdData)
    );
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
    // Module drafts are written to the canvas AND persisted below. Queueing
    // them as a suggested draft too would show a second Apply card whose
    // apply saves the same modules again.
    if (cleanTab !== 'module') {
      setSuggestedDrafts((prev) => ({ ...prev, [cleanTab]: updatedDraft }));
    }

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
      const sections = Array.isArray(updatedDraft.sections)
        ? updatedDraft.sections
        : [{ title: 'Module Assessment', questions: updatedDraft.questions || [] }];
      const converted = sections.map((sec: any, idx: number) => {
        const questions = (sec.questions || []).map((q: any) => ({ ...q, sectionTitle: sec.title || sec.name }));
        const title = sec.title || sec.name || `Module ${idx + 1} Assessment`;
        return {
          id: `ass-ai-${idx}-${Date.now()}`,
          name: title,
          type: 'MCQ_QUIZ',
          target: 'INDIVIDUAL',
          weight: Math.round(100 / (sections.length || 1)),
          assignedTo: 'All Cohorts',
          cohort: 'Residency Cohort 1',
          approvalStatus: 'APPROVED',
          questions,
          mcqDetails: questions.length === 1 ? questions[0] : undefined,
        };
      });
      setData((prev: any) => ({ ...prev, assessments: converted }));
    } else if (cleanTab === 'training-profile' && updatedDraft && typeof updatedDraft === 'object') {
      setData((prev: any) => {
        const next = { ...prev };
        const tp = { ...(prev.trainingProfile || {}) };
        if (typeof updatedDraft.scope === 'string') tp.scope = updatedDraft.scope;
        if (Array.isArray(updatedDraft.keywords)) tp.keywords = updatedDraft.keywords;
        if (typeof updatedDraft.professional_background === 'string') tp.professionalBackground = updatedDraft.professional_background;
        if (updatedDraft.attendance_threshold !== undefined && updatedDraft.attendance_threshold !== null) tp.attendanceRequirementPercentage = updatedDraft.attendance_threshold;
        if (updatedDraft.assessment_threshold !== undefined && updatedDraft.assessment_threshold !== null) tp.assessmentResultPercentage = updatedDraft.assessment_threshold;
        if (Array.isArray(updatedDraft.alignment_standards)) {
          tp.alignmentsWithStandard = updatedDraft.alignment_standards.map((name: string, idx: number) => {
            const existing = (prev.trainingProfile?.alignmentsWithStandard || [])[idx] || {};
            return { ...existing, id: existing.id || `align-${idx}`, name, description: existing.description || name };
          });
        }
        if (Array.isArray(updatedDraft.prior_knowledge)) tp.priorKnowledgeList = updatedDraft.prior_knowledge;
        if (Array.isArray(updatedDraft.learning_styles)) {
          tp.learnerStylePreferences = updatedDraft.learning_styles.map((name: string, idx: number) => {
            const existing = (prev.trainingProfile?.learnerStylePreferences || [])[idx] || {};
            return { ...existing, id: existing.id || `style-${idx}`, name, description: existing.description || '' };
          });
        }
        if (Array.isArray(updatedDraft.delivery_tools)) {
          tp.deliveryTools = updatedDraft.delivery_tools.map((name: string, idx: number) => {
            const existing = (prev.trainingProfile?.deliveryTools || [])[idx] || {};
            return { ...existing, id: existing.id || `tool-${idx}`, name, description: existing.description || '' };
          });
        }
        if (Array.isArray(updatedDraft.tech_requirements)) {
          const reqs = updatedDraft.tech_requirements.map((name: string, idx: number) => {
            const existing = (prev.trainingProfile?.learnerTechnologicalRequirements || [])[idx] || {};
            return { ...existing, id: existing.id || `tech-${idx}`, name, description: existing.description || '' };
          });
          tp.learnerTechnologicalRequirements = reqs;
          if (!tp.instructorTechnologicalRequirements || tp.instructorTechnologicalRequirements.length === 0) {
            tp.instructorTechnologicalRequirements = reqs;
          }
        }
        next.trainingProfile = tp;
        if (Array.isArray(updatedDraft.objectives)) {
          const objs = updatedDraft.objectives.filter((o: any) => typeof o === 'string' && o.trim());
          const existingSpecific = prev.objectives?.specificObjectives || [];
          next.objectives = {
            ...(prev.objectives || {}),
            specificObjectives: objs.map((definition: string, idx: number) => ({
              ...(existingSpecific[idx] || {}),
              id: existingSpecific[idx]?.id || `obj-${idx}`,
              definition,
            })),
          };
        }
        return next;
      });
    } else if (cleanTab === 'audience-profile' && updatedDraft && typeof updatedDraft === 'object') {
      setData((prev: any) => {
        const next = { ...prev };
        const ap: any = { ...(prev.audienceProfile || {}) };
        if (typeof updatedDraft.learner_level === 'string') {
          ap.learnerLevel = { ...(ap.learnerLevel || {}), id: ap.learnerLevel?.id || 'learner-level', name: updatedDraft.learner_level, description: ap.learnerLevel?.name === updatedDraft.learner_level ? (ap.learnerLevel?.description || '') : '' };
        }
        const setNamed = (key: string, val: any, id: string) => {
          if (typeof val === 'string' && val.trim()) ap[key] = { ...(ap[key] || {}), id: ap[key]?.id || id, name: val.trim(), description: ap[key]?.name === val.trim() ? (ap[key]?.description || '') : '' };
        };
        setNamed('educationLevel', updatedDraft.education_level, 'education-level');
        setNamed('language', updatedDraft.language, 'language');
        setNamed('workExperience', updatedDraft.work_experience, 'work-experience');
        if (typeof updatedDraft.certifications === 'string') ap.certifications = updatedDraft.certifications;
        if (typeof updatedDraft.licenses === 'string') ap.licenses = updatedDraft.licenses;
        if (Array.isArray(updatedDraft.specific_prerequisites)) {
          const existing = ap.specificPrerequisites || [];
          ap.specificPrerequisites = updatedDraft.specific_prerequisites.filter(Boolean).map((name: string, idx: number) => {
            const cur = existing[idx];
            if (typeof cur === 'string') return name;
            return { ...(cur || {}), id: cur?.id || `prereq-${idx}`, name };
          });
        }
        next.audienceProfile = ap;
        return next;
      });
    }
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
        return <OverviewTab data={data} onUpdateData={setData} />;
      case 'training_profile':
        return (
          <TrainingProfileTab
            data={data}
            onUpdateData={setData}
            suggestedDraft={suggestedDrafts['training-profile']}
            onDismissDraft={() => setSuggestedDrafts((prev) => ({ ...prev, 'training-profile': null }))}
            onOpenCopilot={() => setIsCopilotOpen(true)}
          />
        );
      case 'audience_profile':
        return (
          <AudienceProfileTab
            data={data}
            onUpdateData={setData}
            suggestedDraft={suggestedDrafts['audience-profile']}
            onDismissDraft={() => setSuggestedDrafts((prev) => ({ ...prev, 'audience-profile': null }))}
            onOpenCopilot={() => setIsCopilotOpen(true)}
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
        return <OverviewTab data={data} onUpdateData={setData} />;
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
