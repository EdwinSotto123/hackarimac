import React, { useEffect, useState } from 'react';
import { Loader2, X, Activity, AlertCircle, Thermometer, Zap, MapPin } from 'lucide-react';
// import { getBodyPartInfo } from '../services/geminiService'; // TODO: Implementar si se necesita
import type { ZoneInfo } from '../utils/zoneMapping';

interface InfoPanelProps {
  selectedPart: string | null;
  zoneInfo?: ZoneInfo;
  onClose: () => void;
}

export const InfoPanel: React.FC<InfoPanelProps> = ({ selectedPart, zoneInfo, onClose }) => {
  const [analysis, setAnalysis] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [selectedSymptom, setSelectedSymptom] = useState<string | null>(null);

  // Reset state when part changes
  useEffect(() => {
    setAnalysis("");
    setSelectedSymptom(null);
  }, [selectedPart]);

  const handleSymptomClick = async (symptom: string) => {
    if (!selectedPart) return;
    setSelectedSymptom(symptom);
    setLoading(true);
    
    // TODO: Implementar análisis con Gemini si se necesita
    // const result = await getBodyPartInfo(selectedPart, symptom);
    const result = `Información sobre ${symptom} en ${selectedPart}. Esta funcionalidad se puede activar con Gemini API.`;
    setAnalysis(result);
    setLoading(false);
  };

  if (!selectedPart) {
    return null; // Hide if nothing selected to keep UI clean
  }

  const symptoms = [
    { label: "Dolor / Pinchazos", icon: Zap, id: "Dolor agudo o punzante" },
    { label: "Inflamación", icon: Activity, id: "Inflamación visible" },
    { label: "Enrojecimiento", icon: Thermometer, id: "Enrojecimiento o calor" },
    { label: "Rigidez", icon: AlertCircle, id: "Rigidez o dificultad de movimiento" },
  ];

  return (
    <div className="absolute top-20 right-4 md:right-8 bg-white/95 backdrop-blur-lg p-6 rounded-2xl shadow-2xl max-w-sm w-full border border-slate-200 animate-slide-in z-20">
      <div className="flex justify-between items-center mb-4 border-b border-slate-100 pb-3">
        <div className="flex-1">
            <span className="text-xs font-bold text-blue-600 uppercase tracking-wider">Zona Seleccionada</span>
            <h2 className="text-2xl font-extrabold text-slate-800 leading-none">{selectedPart}</h2>
            
            {/* Información detallada de la zona */}
            {zoneInfo && (
              <div className="mt-2 space-y-1">
                <div className="flex items-center gap-2 text-xs">
                  <MapPin size={12} className="text-slate-400" />
                  <span className="text-slate-600">
                    <span className="font-semibold">Lado:</span> {zoneInfo.side === 'central' ? 'Central' : zoneInfo.side.charAt(0).toUpperCase() + zoneInfo.side.slice(1)}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <Activity size={12} className="text-slate-400" />
                  <span className="text-slate-600">
                    <span className="font-semibold">Posición:</span> {zoneInfo.position.charAt(0).toUpperCase() + zoneInfo.position.slice(1)}
                  </span>
                </div>
              </div>
            )}
        </div>
        <button 
          onClick={onClose}
          className="p-2 hover:bg-slate-100 rounded-full transition-colors"
        >
          <X size={20} className="text-slate-400 hover:text-slate-600" />
        </button>
      </div>

      {!selectedSymptom ? (
        <div className="space-y-3">
            <p className="text-slate-600 text-sm mb-4">¿Qué sientes en esta zona?</p>
            <div className="grid grid-cols-2 gap-2">
                {symptoms.map((s) => (
                    <button
                        key={s.id}
                        onClick={() => handleSymptomClick(s.id)}
                        className="flex flex-col items-center justify-center p-3 gap-2 bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-200 rounded-xl transition-all group"
                    >
                        <s.icon size={24} className="text-slate-400 group-hover:text-blue-500" />
                        <span className="text-xs font-medium text-slate-600 group-hover:text-blue-700 text-center">{s.label}</span>
                    </button>
                ))}
            </div>
        </div>
      ) : (
        <div className="min-h-[150px]">
             <div className="flex items-center gap-2 mb-3 text-sm text-blue-600 bg-blue-50 px-3 py-1.5 rounded-lg w-fit">
                <Activity size={14} />
                <span>Reporte: {selectedSymptom}</span>
             </div>

            {loading ? (
                <div className="flex flex-col items-center justify-center h-40 gap-3">
                    <Loader2 className="animate-spin text-blue-500" size={32} />
                    <span className="text-sm font-medium text-slate-400">Analizando posibles causas...</span>
                </div>
            ) : (
                <div className="prose prose-sm text-slate-700 leading-relaxed">
                    <div className="whitespace-pre-line text-sm">{analysis}</div>
                    
                    <button 
                        onClick={() => setSelectedSymptom(null)}
                        className="mt-4 w-full py-2 text-xs font-bold text-slate-500 hover:text-slate-800 border-t border-slate-100"
                    >
                        SELECCIONAR OTRO SÍNTOMA
                    </button>
                </div>
            )}
        </div>
      )}
    </div>
  );
};