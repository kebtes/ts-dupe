import React from 'react';
import { ChevronLeft, Plus } from 'lucide-react';
import type { TrainingSummary } from '../api/trainings';

interface HeaderProps {
  title: string;
  onBack?: () => void;
  trainings?: TrainingSummary[];
  currentTrainingId?: string;
  onSelectTraining?: (trainingId: string) => void;
  onOpenNewTraining?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  onBack,
  trainings = [],
  currentTrainingId,
  onSelectTraining,
  onOpenNewTraining,
}) => {
  return (
    <div className="bg-white md:px-8 px-4 py-6 flex flex-wrap items-center justify-between gap-3 border-b-[0.5px] border-[#CED4DA]">
      <div className="flex items-center gap-4">
        <button
          onClick={onBack}
          className="text-brand hover:text-blue-700 font-semibold text-lg flex items-center gap-1 transition-colors"
        >
          <ChevronLeft className="w-4 h-4 md:w-6 md:h-6" />
          <span className="text-xs md:text-lg">Back</span>
        </button>
        <h1 className="text-xs font-semibold md:text-base text-gray-900">{title}</h1>
      </div>
      <div className="flex items-center gap-2">
        {trainings.length > 0 && onSelectTraining && (
          <select
            value={currentTrainingId || ''}
            onChange={(e) => onSelectTraining(e.target.value)}
            className="px-3 py-1.5 border border-[#CED4DA] rounded-md text-xs md:text-sm bg-white text-gray-700 max-w-[240px] truncate"
            title="Switch training"
          >
            {!trainings.some((t) => t.id === currentTrainingId) && currentTrainingId && (
              <option value={currentTrainingId}>{title}</option>
            )}
            {trainings.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        )}
        {onOpenNewTraining && (
          <button
            type="button"
            onClick={onOpenNewTraining}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-brand text-white text-xs md:text-sm font-semibold hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>New Training</span>
          </button>
        )}
      </div>
    </div>
  );
};
