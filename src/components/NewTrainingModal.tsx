import React, { useState } from 'react';
import { Sparkles, X, RefreshCw, Plus } from 'lucide-react';
import {
  createTraining,
  suggestTrainingBasics,
  DeliveryMethod,
  DurationType,
  LearnerLevel,
  TrainingBasics,
} from '../api/trainings';
import {
  mergeOverviewIntoCanvas,
  rememberWorkspaceOverview,
  type WorkspaceOverview,
} from '../workspace/overview';

interface NewTrainingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (trainingData: any) => void;
}

const inputClass =
  'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500';
const labelClass = 'block text-xs font-semibold text-gray-700 mb-1';
const hintClass = 'text-[11px] text-gray-400 mt-1';

const splitList = (value: string): string[] =>
  value
    .split(/[,\n]/)
    .map((item) => item.trim())
    .filter(Boolean);

const Field: React.FC<{
  label: string;
  required?: boolean;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}> = ({ label, required, hint, className = '', children }) => (
  <div className={className}>
    <label className={labelClass}>
      {label}
      {required ? ' *' : ''}
    </label>
    {children}
    {hint && <p className={hintClass}>{hint}</p>}
  </div>
);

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
  const [suggestedBasics, setSuggestedBasics] = useState<TrainingBasics | null>(null);

  // Basic Information
  const [title, setTitle] = useState('');
  const [rationale, setRationale] = useState('');
  const [trainingTags, setTrainingTags] = useState('');

  // Location
  const [country, setCountry] = useState('Ethiopia');
  const [region, setRegion] = useState('Addis Ababa City Administration');
  const [zone, setZone] = useState('Bole Sub City');

  // Training Details
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('BLENDED');
  const [duration, setDuration] = useState<number>(4);
  const [durationType, setDurationType] = useState<DurationType>('WEEKS');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [trainingType, setTrainingType] = useState('Short Term Training');

  // Target Audience
  const [totalParticipants, setTotalParticipants] = useState<number>(30);
  const [malePct, setMalePct] = useState<number>(50);
  const [femalePct, setFemalePct] = useState<number>(50);
  const [ageGroups, setAgeGroups] = useState('25-29 Years, 30-35 Years, 18–24 Years');
  const [economicBackgrounds, setEconomicBackgrounds] = useState('None');
  const [academicQualifications, setAcademicQualifications] = useState('Bachelor’s Degree, Diploma');

  // Purpose of the training
  const [trainingPurposes, setTrainingPurposes] = useState('Skill Development');
  const [certificateDescription, setCertificateDescription] = useState('');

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
      setSuggestedBasics(suggested);
      setTitle(suggested.title || '');
      setRationale(suggested.rationale || suggested.executive_summary || '');
      setDeliveryMethod(suggested.delivery_method || 'BLENDED');
      setDuration(suggested.duration || 4);
      setDurationType(suggested.duration_type || 'WEEKS');
    } catch (err: any) {
      setError(err.message || 'Failed to generate training basics.');
    } finally {
      setIsSuggesting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      setError('Training Title is required.');
      return;
    }
    if (!rationale.trim()) {
      setError('Rationale is required.');
      return;
    }

    // Scope, objectives, and the other fields that the Overview page does not
    // show are still needed by the backend. Reuse the AI draft when available,
    // otherwise derive sensible values from the Overview fields.
    const basics = suggestedBasics;
    const objectives = basics?.objectives?.length ? basics.objectives : [rationale.trim()];
    const scope = basics?.scope || rationale.trim();

    setIsCreating(true);
    setError(null);
    try {
      // Overview values are persisted with the training and also cached in the
      // workspace so the next AI generation can use them immediately.
      const overview: WorkspaceOverview = {
        title: title.trim(),
        rationale: rationale.trim(),
        executive_summary: (basics?.executive_summary || rationale.trim()).trim(),
        scope,
        delivery_method: deliveryMethod,
        duration: Number(duration) || 4,
        duration_type: durationType,
        training_tags: splitList(trainingTags),
        country: country.trim(),
        region: region.trim(),
        zone: zone.trim(),
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        training_type: trainingType.trim() || 'Short Term Training',
        total_participants: Number(totalParticipants) || 0,
        gender_percentages: [
          { gender: 'MALE', percentage: Number(malePct) || 0 },
          { gender: 'FEMALE', percentage: Number(femalePct) || 0 },
        ],
        age_groups: splitList(ageGroups),
        economic_backgrounds: splitList(economicBackgrounds),
        academic_qualifications: splitList(academicQualifications),
        training_purposes: splitList(trainingPurposes),
        certificate_description: certificateDescription.trim() || undefined,
      };

      const created = await createTraining({
        ...overview,
        title: title.trim(),
        rationale: rationale.trim(),
        executive_summary: basics?.executive_summary || rationale.trim(),
        scope,
        professional_background: basics?.professional_background || '',
        delivery_method: deliveryMethod,
        duration: Number(duration) || 4,
        duration_type: durationType,
        attendance_requirement_percentage: basics?.attendance_requirement_percentage ?? 80,
        assessment_result_percentage: basics?.assessment_result_percentage ?? 70,
        objectives,
        learner_level: (basics?.learner_level || 'Intermediate') as LearnerLevel,
        certifications: basics?.certifications || 'None',
        licenses: basics?.licenses || 'None',
      });
      const canvas = mergeOverviewIntoCanvas(created, overview);
      rememberWorkspaceOverview(canvas.training.id, overview);
      onCreated(canvas);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to create training.');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-gray-50">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Create New Training</h2>
            <p className="text-xs text-gray-500">
              Enter the details shown on the Overview page. The Curriculum Builder can also draft the basics for you.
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

        <form onSubmit={handleSubmit} className="p-6 space-y-6 overflow-y-auto">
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

          {/* Basic Information */}
          <section className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">Basic Information</h3>
            <Field label="Training Title" required>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Applied FastAPI & PostgreSQL Engineering"
                className={inputClass}
              />
            </Field>
            <Field label="Rationale" required>
              <textarea
                rows={3}
                required
                value={rationale}
                onChange={(e) => setRationale(e.target.value)}
                placeholder="Why this training exists and the problem it solves..."
                className={inputClass}
              />
            </Field>
            <Field label="Training Tags" hint="Separate multiple tags with commas.">
              <input
                type="text"
                value={trainingTags}
                onChange={(e) => setTrainingTags(e.target.value)}
                placeholder="e.g. Product Specific, Data Induction"
                className={inputClass}
              />
            </Field>
          </section>

          {/* Location */}
          <section className="space-y-4 pt-2 border-t border-gray-200">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">Location</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Field label="Country">
                <input
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="e.g. Ethiopia"
                  className={inputClass}
                />
              </Field>
              <Field label="Region">
                <input
                  type="text"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  placeholder="e.g. Addis Ababa City Administration"
                  className={inputClass}
                />
              </Field>
              <Field label="Zone">
                <input
                  type="text"
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                  placeholder="e.g. Bole Sub City"
                  className={inputClass}
                />
              </Field>
            </div>
          </section>

          {/* Training Details */}
          <section className="space-y-4 pt-2 border-t border-gray-200">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">Training Details</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Delivery Method">
                <select
                  value={deliveryMethod}
                  onChange={(e) => setDeliveryMethod(e.target.value as DeliveryMethod)}
                  className={inputClass}
                >
                  <option value="BLENDED">BLENDED</option>
                  <option value="ONLINE">ONLINE (Remote)</option>
                  <option value="OFFLINE">OFFLINE (In-Person)</option>
                </select>
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Duration">
                  <input
                    type="number"
                    min={1}
                    step="0.5"
                    value={duration}
                    onChange={(e) => setDuration(Number(e.target.value))}
                    className={inputClass}
                  />
                </Field>
                <Field label="Unit">
                  <select
                    value={durationType}
                    onChange={(e) => setDurationType(e.target.value as DurationType)}
                    className={inputClass}
                  >
                    <option value="HOURS">HOURS</option>
                    <option value="DAYS">DAYS</option>
                    <option value="WEEKS">WEEKS</option>
                    <option value="MONTHS">MONTHS</option>
                  </select>
                </Field>
              </div>
              <Field label="Start Date">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="End Date">
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Training Type" className="md:col-span-2">
                <input
                  type="text"
                  value={trainingType}
                  onChange={(e) => setTrainingType(e.target.value)}
                  placeholder="e.g. Short Term Training"
                  className={inputClass}
                />
              </Field>
            </div>
          </section>

          {/* Target Audience */}
          <section className="space-y-4 pt-2 border-t border-gray-200">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">Target Audience</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Field label="Total Participants">
                <input
                  type="number"
                  min={0}
                  value={totalParticipants}
                  onChange={(e) => setTotalParticipants(Number(e.target.value))}
                  className={inputClass}
                />
              </Field>
              <Field label="Male (%)">
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={malePct}
                  onChange={(e) => setMalePct(Number(e.target.value))}
                  className={inputClass}
                />
              </Field>
              <Field label="Female (%)">
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={femalePct}
                  onChange={(e) => setFemalePct(Number(e.target.value))}
                  className={inputClass}
                />
              </Field>
            </div>
            <Field label="Age Groups" hint="Separate multiple groups with commas.">
              <input
                type="text"
                value={ageGroups}
                onChange={(e) => setAgeGroups(e.target.value)}
                placeholder="e.g. 25-29 Years, 30-35 Years"
                className={inputClass}
              />
            </Field>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Economic Backgrounds" hint="Separate multiple values with commas.">
                <input
                  type="text"
                  value={economicBackgrounds}
                  onChange={(e) => setEconomicBackgrounds(e.target.value)}
                  placeholder="e.g. None"
                  className={inputClass}
                />
              </Field>
              <Field label="Academic Qualifications" hint="Separate multiple values with commas.">
                <input
                  type="text"
                  value={academicQualifications}
                  onChange={(e) => setAcademicQualifications(e.target.value)}
                  placeholder="e.g. Bachelor’s Degree, Diploma"
                  className={inputClass}
                />
              </Field>
            </div>
          </section>

          {/* Purpose of the training */}
          <section className="space-y-4 pt-2 border-t border-gray-200">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
              Purpose of the training
            </h3>
            <Field label="Training Purposes" hint="Separate multiple purposes with commas.">
              <input
                type="text"
                value={trainingPurposes}
                onChange={(e) => setTrainingPurposes(e.target.value)}
                placeholder="e.g. Skill Development"
                className={inputClass}
              />
            </Field>
            <Field label="Certificate Description">
              <textarea
                rows={2}
                value={certificateDescription}
                onChange={(e) => setCertificateDescription(e.target.value)}
                placeholder="Describe the certificate awarded on completion..."
                className={inputClass}
              />
            </Field>
          </section>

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
