import React, { useState } from 'react';
import { Sparkles, X, RefreshCw, Plus } from 'lucide-react';
import {
  createTraining,
  suggestTrainingBasics,
  DeliveryMethod,
  DurationType,
  LearnerLevel,
} from '../api/trainings';

interface NewTrainingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (trainingData: any) => void;
}

export const NewTrainingModal: React.FC<NewTrainingModalProps> = ({
  isOpen,
  onClose,
  onCreated,
}) => {
  const [topic, setTopic] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [rationale, setRationale] = useState('');
  const [executiveSummary, setExecutiveSummary] = useState('');
  const [scope, setScope] = useState('');
  const [professionalBackground, setProfessionalBackground] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('BLENDED');
  const [duration, setDuration] = useState<number>(4);
  const [durationType, setDurationType] = useState<DurationType>('WEEKS');
  const [attendancePct, setAttendancePct] = useState<number>(80);
  const [assessmentPct, setAssessmentPct] = useState<number>(70);
  const [objectivesText, setObjectivesText] = useState('');
  const [learnerLevel, setLearnerLevel] = useState<LearnerLevel>('Intermediate');
  const [certifications, setCertifications] = useState('None');
  const [licenses, setLicenses] = useState('None');

  if (!isOpen) return null;

  const handleSuggestBasics = async () => {
    if (!topic.trim()) {
      setError('Enter a short training topic or idea first so the Curriculum Builder can draft the basics.');
      return;
    }
    setIsSuggesting(true);
    setError(null);
    try {
      const suggested = await suggestTrainingBasics({
        topic: topic.trim(),
        delivery_method: deliveryMethod,
        duration,
        duration_type: durationType,
        target_audience: targetAudience.trim() || undefined,
      });
      setTitle(suggested.title || '');
      setRationale(suggested.rationale || '');
      setExecutiveSummary(suggested.executive_summary || '');
      setScope(suggested.scope || '');
      setProfessionalBackground(suggested.professional_background || '');
      setDeliveryMethod(suggested.delivery_method || 'BLENDED');
      setDuration(suggested.duration || 4);
      setDurationType(suggested.duration_type || 'WEEKS');
      setAttendancePct(suggested.attendance_requirement_percentage ?? 80);
      setAssessmentPct(suggested.assessment_result_percentage ?? 70);
      setObjectivesText((suggested.objectives || []).join('\n'));
      setLearnerLevel(suggested.learner_level || 'Intermediate');
      setCertifications(suggested.certifications || 'None');
      setLicenses(suggested.licenses || 'None');
    } catch (err: any) {
      setError(err.message || 'Failed to generate training basics.');
    } finally {
      setIsSuggesting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const objectives = objectivesText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    if (!title.trim() || !scope.trim() || objectives.length === 0) {
      setError('Title, Scope, and at least one Course Objective are required.');
      return;
    }

    setIsCreating(true);
    setError(null);
    try {
      const created = await createTraining({
        title: title.trim(),
        rationale: rationale.trim() || executiveSummary.trim() || scope.trim(),
        executive_summary: executiveSummary.trim() || rationale.trim() || scope.trim(),
        scope: scope.trim(),
        professional_background: professionalBackground.trim(),
        delivery_method: deliveryMethod,
        duration: Number(duration) || 4,
        duration_type: durationType,
        attendance_requirement_percentage: Number(attendancePct) || 80,
        assessment_result_percentage: Number(assessmentPct) || 70,
        objectives,
        learner_level: learnerLevel,
        certifications: certifications.trim() || 'None',
        licenses: licenses.trim() || 'None',
      });
      onCreated(created);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to create training.');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-gray-50">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Create New Training</h2>
            <p className="text-xs text-gray-500">
              Let the Curriculum Builder fill in the basics, then test modules, content, and Copilot.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 p-1 rounded-md"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
          {/* AI Quick-Fill Section */}
          <div className="p-4 rounded-xl bg-gradient-to-r from-indigo-50 to-blue-50 border border-indigo-200 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-indigo-900">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              <span>Fill Basics with Curriculum Builder</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Training idea (e.g. 2-week FastAPI & SQL Bootcamp)"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full px-3 py-2 border border-indigo-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <input
                type="text"
                placeholder="Target audience (optional, e.g. Junior backend devs)"
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                className="w-full px-3 py-2 border border-indigo-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleSuggestBasics}
                disabled={isSuggesting}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50 transition-colors"
              >
                {isSuggesting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Drafting Basics...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Auto-Fill Basics with AI</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          {/* Overview Basics */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Training Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Applied FastAPI & PostgreSQL Engineering"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Delivery Method
              </label>
              <select
                value={deliveryMethod}
                onChange={(e) => setDeliveryMethod(e.target.value as DeliveryMethod)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
              >
                <option value="BLENDED">BLENDED</option>
                <option value="ONLINE">ONLINE (Remote)</option>
                <option value="OFFLINE">OFFLINE (In-Person)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Duration
                </label>
                <input
                  type="number"
                  min={1}
                  step="0.5"
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Unit
                </label>
                <select
                  value={durationType}
                  onChange={(e) => setDurationType(e.target.value as DurationType)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
                >
                  <option value="HOURS">HOURS</option>
                  <option value="DAYS">DAYS</option>
                  <option value="WEEKS">WEEKS</option>
                  <option value="MONTHS">MONTHS</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Rationale
              </label>
              <textarea
                rows={2}
                value={rationale}
                onChange={(e) => setRationale(e.target.value)}
                placeholder="Why this training exists..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Executive Summary
              </label>
              <textarea
                rows={2}
                value={executiveSummary}
                onChange={(e) => setExecutiveSummary(e.target.value)}
                placeholder="High-level summary of the program..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
            </div>
          </div>

          {/* Training Profile Basics */}
          <div className="space-y-3 pt-2 border-t border-gray-200">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
              Training Profile &amp; Objectives
            </h3>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Course Scope *
              </label>
              <textarea
                rows={2}
                required
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                placeholder="What topics and boundaries this training covers..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Course Objectives (one per line) *
              </label>
              <textarea
                rows={3}
                required
                value={objectivesText}
                onChange={(e) => setObjectivesText(e.target.value)}
                placeholder={"Build REST APIs with FastAPI\nDesign normalized PostgreSQL schemas"}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Learner Level
                </label>
                <select
                  value={learnerLevel}
                  onChange={(e) => setLearnerLevel(e.target.value as LearnerLevel)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                  <option value="Expert">Expert</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Attendance Threshold (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={attendancePct}
                  onChange={(e) => setAttendancePct(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Assessment Threshold (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={assessmentPct}
                  onChange={(e) => setAssessmentPct(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Professional Background
                </label>
                <input
                  type="text"
                  value={professionalBackground}
                  onChange={(e) => setProfessionalBackground(e.target.value)}
                  placeholder="e.g. Junior Developers"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Certifications
                </label>
                <input
                  type="text"
                  value={certifications}
                  onChange={(e) => setCertifications(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Licenses
                </label>
                <input
                  type="text"
                  value={licenses}
                  onChange={(e) => setLicenses(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCreating}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-brand text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
            >
              {isCreating ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Creating...</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>Create Training</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
