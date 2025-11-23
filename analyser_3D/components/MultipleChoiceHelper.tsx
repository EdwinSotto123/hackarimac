import React from 'react';
import { HelpCircle, ArrowRight } from 'lucide-react';

interface HelpOption {
  text: string;
  value: string;
}

interface MultipleChoiceHelperProps {
  options: HelpOption[];
  question: string;
  onSelect: (value: string) => void;
  onSkip: () => void;
}

export const MultipleChoiceHelper: React.FC<MultipleChoiceHelperProps> = ({
  options,
  question,
  onSelect,
  onSkip
}) => {
  return (
    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
      <div className="flex items-start gap-3 mb-3">
        <HelpCircle className="text-blue-600 flex-shrink-0 mt-0.5" size={20} />
        <div>
          <h4 className="font-medium text-blue-900 mb-1">Te ayudo con algunas opciones</h4>
          <p className="text-sm text-blue-700">{question}</p>
        </div>
      </div>

      <div className="grid gap-2 mb-3">
        {options.map((option, index) => (
          <button
            key={index}
            onClick={() => onSelect(option.value)}
            className="flex items-center justify-between p-3 bg-white border border-blue-200 rounded-lg hover:bg-blue-50 hover:border-blue-300 transition-colors text-left group"
          >
            <span className="text-slate-700 group-hover:text-blue-900">
              {option.text}
            </span>
            <ArrowRight 
              className="text-blue-400 group-hover:text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity" 
              size={16} 
            />
          </button>
        ))}
      </div>

      <button
        onClick={onSkip}
        className="text-sm text-slate-500 hover:text-slate-700 underline"
      >
        Prefiero escribir mi respuesta
      </button>
    </div>
  );
};
