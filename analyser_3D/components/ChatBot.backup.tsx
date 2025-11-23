import React, { useState, useEffect, useRef } from 'react';
import { Send, Bot, User, Loader2, MapPin, Plus, X, CheckCircle } from 'lucide-react';
import type { ZoneInfo } from '../utils/zoneMapping';

export interface Message {
    id: string;
    text: string;
    sender: 'bot' | 'user';
    timestamp: Date;
    requiresZoneSelection?: boolean;
    showComplaintForm?: boolean;
    showBodyPartButtons?: boolean;
}

export type ChatState = 
    | 'greeting'
    | 'asking_body_part_selection'
    | 'waiting_body_part_selection'
    | 'asking_initial_complaints'
    | 'waiting_zone_selection_multiple'
    | 'filling_complaint_form'
    | 'reviewing_complaints'
    | 'asking_duration'
    | 'waiting_duration'
    | 'physical_examination_instructions'
    | 'asking_palpation_result'
    | 'waiting_palpation_result'
    | 'asking_movement_test'
    | 'waiting_movement_test'
    | 'asking_additional_tests'
    | 'waiting_additional_tests'
    | 'asking_associated_symptoms'
    | 'waiting_associated_symptoms'
    | 'asking_fever'
    | 'waiting_fever'
    | 'asking_previous_episodes'
    | 'waiting_previous_episodes'
    | 'asking_medications'
    | 'waiting_medications'
    | 'asking_allergies'
    | 'waiting_allergies'
    | 'asking_medical_history'
    | 'waiting_medical_history'
    | 'generating_analysis'
    | 'showing_results';

interface Complaint {
    id: number;
    zone: string;
    symptoms: string[];
    customSymptom?: string;
}

const SYMPTOM_OPTIONS = [
    'Dolor',
    'Hinchazón',
    'Enrojecimiento',
    'Calor',
    'Rigidez',
    'Adormecimiento',
    'Hormigueo',
    'Debilidad',
    'Otro'
];

interface ChatBotProps {
    onRequestZoneSelection: () => void;
    onSelectBodyModel: (model: 'body' | 'head') => void;
    selectedZone?: string;
    zoneInfo?: ZoneInfo;
    onAnalysisComplete?: (data: any) => void;
}

export const ChatBot: React.FC<ChatBotProps> = ({ 
    onRequestZoneSelection,
    onSelectBodyModel,
    selectedZone,
    zoneInfo,
    onAnalysisComplete 
}) => {
    const [messages, setMessages] = useState<Message[]>([]);
    const [inputValue, setInputValue] = useState('');
    const [chatState, setChatState] = useState<ChatState>('greeting');
    const [isTyping, setIsTyping] = useState(false);
    
    const [complaints, setComplaints] = useState<Complaint[]>([]);
    const [currentComplaint, setCurrentComplaint] = useState<Complaint | null>(null);
    const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
    const [customSymptom, setCustomSymptom] = useState('');
    
    const [userResponses, setUserResponses] = useState({
        bodyPart: '',
        duration: '',
        palpationResult: '',
        movementTest: '',
        additionalTests: '',
        associatedSymptoms: '',
        fever: '',
        previousEpisodes: '',
        medications: '',
        allergies: '',
        medicalHistory: ''
    });
    
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    // Inicio automático
    useEffect(() => {
        if (chatState === 'greeting') {
            addBotMessage(
                "¡Hola! Soy tu asistente médico virtual. Voy a ayudarte a identificar tus malestares.\n\nPrimero, dime: ¿Tienes dolores o malestares en la cabeza o en el cuerpo?",
                1000,
                false,
                true
            );
            setChatState('asking_body_part_selection');
        }
    }, []);

    // Detectar cuando se selecciona una zona en el modelo 3D
    useEffect(() => {
        if (selectedZone && chatState === 'waiting_zone_selection_multiple') {
            // Crear nueva queja con la zona seleccionada
            const newComplaint: Complaint = {
                id: Date.now(),
                zone: selectedZone,
                symptoms: [],
                customSymptom: ''
            };
            
            setCurrentComplaint(newComplaint);
            setChatState('filling_complaint_form');
            
            addMessage({
                id: Date.now().toString(),
                text: `Zona seleccionada: ${selectedZone}`,
                sender: 'user',
                timestamp: new Date()
            });

            setTimeout(() => {
                addBotMessage(
                    `Perfecto, has seleccionado: ${selectedZone}\n\nAhora, indica qué malestares sientes en esta zona. Puedes seleccionar varios:`,
                    500,
                    false,
                    false,
                    true
                );
            }, 1000);
        }
    }, [selectedZone, chatState]);

    const addMessage = (message: Message) => {
        setMessages(prev => [...prev, message]);
    };

    const addBotMessage = (
        text: string, 
        delay: number = 0, 
        requiresZoneSelection: boolean = false,
        showBodyPartButtons: boolean = false,
        showComplaintForm: boolean = false
    ) => {
        setIsTyping(true);
        
        setTimeout(() => {
            setIsTyping(false);
            addMessage({
                id: Date.now().toString(),
                text,
                sender: 'bot',
                timestamp: new Date(),
                requiresZoneSelection,
                showBodyPartButtons,
                showComplaintForm
            });
        }, delay);
    };

    const handleBodyPartSelection = (part: 'head' | 'body') => {
        const partName = part === 'head' ? 'Cabeza' : 'Cuerpo';
        setUserResponses(prev => ({ ...prev, bodyPart: partName }));
        
        addMessage({
            id: Date.now().toString(),
            text: partName,
            sender: 'user',
            timestamp: new Date()
        });

        onSelectBodyModel(part);
        
        setTimeout(() => {
            addBotMessage(
                "Excelente. Ahora, indícame qué malestares sientes y dónde.\n\n📍 Haz click en el modelo 3D en cada zona donde sientas molestias. Puedes seleccionar múltiples zonas.",
                1500,
                true
            );
            setChatState('waiting_zone_selection_multiple');
        }, 1000);
    };

    const handleSymptomToggle = (symptom: string) => {
        setSelectedSymptoms(prev => {
            if (prev.includes(symptom)) {
                return prev.filter(s => s !== symptom);
            } else {
                return [...prev, symptom];
            }
        });
    };

    const handleSaveComplaint = () => {
        if (!currentComplaint || selectedSymptoms.length === 0) {
            return;
        }

        const finalSymptoms = selectedSymptoms.includes('Otro') && customSymptom
            ? [...selectedSymptoms.filter(s => s !== 'Otro'), customSymptom]
            : selectedSymptoms;

        const updatedComplaint: Complaint = {
            ...currentComplaint,
            symptoms: finalSymptoms,
            customSymptom: customSymptom
        };

        setComplaints(prev => [...prev, updatedComplaint]);
        
        // Mostrar resumen con lateralidad detallada
        const newCount = complaints.length + 1;
        addMessage({
            id: Date.now().toString(),
            text: `✅ Malestar ${newCount} registrado:\n📍 ${updatedComplaint.zone}\n🔹 ${finalSymptoms.join(', ')}`,
            sender: 'user',
            timestamp: new Date()
        });

        // Resetear
        setCurrentComplaint(null);
        setSelectedSymptoms([]);
        setCustomSymptom('');

        setTimeout(() => {
            addBotMessage(
                `Malestar guardado correctamente.\n\n💡 **Malestares registrados hasta ahora: ${newCount}**\n\n¿Hay otra zona donde sientas molestias?\n\n✅ Si hay más zonas, haz click en el modelo 3D\n❌ Si ya terminaste, escribe 'listo' o 'no'`,
                1000
            );
            setChatState('waiting_zone_selection_multiple');
        }, 500);
    };

    const handleFinishComplaints = () => {
        if (complaints.length === 0) {
            addBotMessage("Por favor, registra al menos un malestar antes de continuar.", 500);
            return;
        }

        setChatState('reviewing_complaints');
        
        const summary = complaints.map((c, i) => 
            `${i + 1}. **${c.zone}**\n   └─ ${c.symptoms.join(', ')}`
        ).join('\n\n');

        addMessage({
            id: Date.now().toString(),
            text: "Listo",
            sender: 'user',
            timestamp: new Date()
        });

        setTimeout(() => {
            addBotMessage(
                `✅ Perfecto, he registrado todos tus malestares.\n\n📋 **RESUMEN COMPLETO (${complaints.length} zona${complaints.length > 1 ? 's' : ''}):**\n\n${summary}\n\n━━━━━━━━━━━━━━━━━━━━━━━━━━\n\nAhora, basándome en estos malestares, voy a guiarte en una exploración física básica.`,
                1500
            );
            
            setTimeout(() => {
                startPhysicalExamination();
            }, 3000);
        }, 1000);
    };

    const startPhysicalExamination = () => {
        setChatState('physical_examination_instructions');
        
        const firstComplaint = complaints[0];
        
        addBotMessage(
            `🔍 **EXPLORACIÓN FÍSICA - ${firstComplaint.zone}**\n\nVamos a examinar la zona afectada. Sigue estas instrucciones:\n\n1️⃣ **Palpación (tacto):**\nCon cuidado, presiona suavemente la zona de ${firstComplaint.zone} con tus dedos.\n\n¿Qué sientes al hacer esto?\n- ¿Aumenta el dolor?\n- ¿Se siente duro o blando?\n- ¿Notas alguna protuberancia o irregularidad?`,
            2000
        );
        
        setChatState('asking_palpation_result');
    };

    const handleSendMessage = () => {
        if (!inputValue.trim()) return;

        addMessage({
            id: Date.now().toString(),
            text: inputValue,
            sender: 'user',
            timestamp: new Date()
        });

        processUserInput(inputValue);
        setInputValue('');
    };

    const processUserInput = (input: string) => {
        const inputLower = input.toLowerCase();

        // Detectar si el usuario quiere terminar de agregar malestares
        if (chatState === 'waiting_zone_selection_multiple' && 
            (inputLower.includes('listo') || inputLower.includes('no') || inputLower.includes('ya'))) {
            handleFinishComplaints();
            return;
        }

        switch (chatState) {
            case 'asking_palpation_result':
                setUserResponses(prev => ({ ...prev, palpationResult: input }));
                setChatState('waiting_palpation_result');
                
                addBotMessage(
                    `Gracias por esa información. Ahora:\n\n2️⃣ **Prueba de movimiento:**\n\nIntenta mover suavemente la zona afectada o la articulación cercana.\n\n¿Qué sucede?\n- ¿Puedes moverte con normalidad?\n- ¿El movimiento causa dolor?\n- ¿Sientes limitación o rigidez?`,
                    1500
                );
                setChatState('asking_movement_test');
                break;

            case 'asking_movement_test':
                setUserResponses(prev => ({ ...prev, movementTest: input }));
                setChatState('waiting_movement_test');
                
                addBotMessage(
                    `Entendido. Una más:\n\n3️⃣ **Comparación:**\n\nSi es posible, compara con el lado opuesto (si aplica).\n\n¿Notas alguna diferencia?\n- ¿Hay diferencia de tamaño?\n- ¿Diferencia de temperatura?\n- ¿Diferencia de color?`,
                    1500
                );
                setChatState('asking_additional_tests');
                break;

            case 'asking_additional_tests':
                setUserResponses(prev => ({ ...prev, additionalTests: input }));
                setChatState('waiting_additional_tests');
                
                addBotMessage(
                    "Perfecto. Ya tenemos información de la exploración física. Ahora algunas preguntas adicionales.\n\n¿Desde cuándo tienes estos malestares?",
                    1500
                );
                setChatState('asking_duration');
                break;

            case 'asking_duration':
                setUserResponses(prev => ({ ...prev, duration: input }));
                setChatState('waiting_duration');
                
                addBotMessage(
                    "¿Has notado otros síntomas? Por ejemplo: náuseas, vómitos, mareos, dificultad para respirar, sudoración, etc.",
                    1000
                );
                setChatState('asking_associated_symptoms');
                break;

            case 'asking_associated_symptoms':
                setUserResponses(prev => ({ ...prev, associatedSymptoms: input }));
                setChatState('waiting_associated_symptoms');
                
                addBotMessage(
                    "¿Has tenido fiebre o escalofríos en estos días?",
                    1000
                );
                setChatState('asking_fever');
                break;

            case 'asking_fever':
                setUserResponses(prev => ({ ...prev, fever: input }));
                setChatState('waiting_fever');
                
                addBotMessage(
                    "¿Es la primera vez que experimentas estos síntomas o ya te había pasado antes?",
                    1000
                );
                setChatState('asking_previous_episodes');
                break;

            case 'asking_previous_episodes':
                setUserResponses(prev => ({ ...prev, previousEpisodes: input }));
                setChatState('waiting_previous_episodes');
                
                addBotMessage(
                    "¿Estás tomando algún medicamento actualmente? Menciona cuáles.",
                    1000
                );
                setChatState('asking_medications');
                break;

            case 'asking_medications':
                setUserResponses(prev => ({ ...prev, medications: input }));
                setChatState('waiting_medications');
                
                addBotMessage(
                    "¿Tienes alergias conocidas a medicamentos, alimentos u otras sustancias?",
                    1000
                );
                setChatState('asking_allergies');
                break;

            case 'asking_allergies':
                setUserResponses(prev => ({ ...prev, allergies: input }));
                setChatState('waiting_allergies');
                
                addBotMessage(
                    "Por último, ¿tienes antecedentes médicos importantes? (diabetes, hipertensión, cirugías previas, etc.)",
                    1000
                );
                setChatState('asking_medical_history');
                break;

            case 'asking_medical_history':
                setUserResponses(prev => ({ ...prev, medicalHistory: input }));
                setChatState('waiting_medical_history');
                
                addBotMessage(
                    "Excelente. Tengo toda la información necesaria. Analizando...",
                    1000
                );
                setChatState('generating_analysis');
                
                setTimeout(() => {
                    generateAnalysis();
                }, 3000);
                break;

            default:
                break;
        }
    };

    const generateAnalysis = () => {
        const complaintsText = complaints.map((c, i) => 
            `${i + 1}. **${c.zone}:** ${c.symptoms.join(', ')}`
        ).join('\n');

        const summary = `
📋 **RESUMEN CLÍNICO COMPLETO**

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

**ZONA CORPORAL EVALUADA:** ${userResponses.bodyPart}

**MALESTARES REPORTADOS:**
${complaintsText}

**EXPLORACIÓN FÍSICA:**

🔍 **Palpación:**
${userResponses.palpationResult}

🏃 **Movimiento:**
${userResponses.movementTest}

⚖️ **Comparación:**
${userResponses.additionalTests}

**INFORMACIÓN ADICIONAL:**

⏰ **Tiempo de evolución:** ${userResponses.duration}
🤒 **Síntomas asociados:** ${userResponses.associatedSymptoms}
🌡️ **Fiebre:** ${userResponses.fever}
📅 **Episodios previos:** ${userResponses.previousEpisodes}
💊 **Medicación actual:** ${userResponses.medications}
🚫 **Alergias:** ${userResponses.allergies}
📋 **Antecedentes:** ${userResponses.medicalHistory}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🔍 **ANÁLISIS PRELIMINAR:**

Basándome en la exploración física y los hallazgos reportados, los síntomas en las zonas evaluadas requieren atención médica para un diagnóstico preciso.

**Hallazgos significativos de la exploración:**
${userResponses.palpationResult.toLowerCase().includes('dolor') || userResponses.palpationResult.toLowerCase().includes('duro') ? '⚠️ Sensibilidad a la palpación detectada\n' : ''}
${userResponses.movementTest.toLowerCase().includes('dolor') || userResponses.movementTest.toLowerCase().includes('limita') ? '⚠️ Limitación del movimiento reportada\n' : ''}
${userResponses.additionalTests.toLowerCase().includes('diferencia') || userResponses.additionalTests.toLowerCase().includes('hincha') ? '⚠️ Asimetría o cambios visibles\n' : ''}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📌 **RECOMENDACIONES:**

1. 👨‍⚕️ **Consulta médica:** Agenda cita con un profesional de la salud
2. 📸 **Documentación:** Toma fotos si hay cambios visibles
3. 📝 **Registro:** Anota cambios en los síntomas
4. 🚫 **Evita:** Automedicación sin supervisión médica

⚠️ **SEÑALES DE ALARMA - Busca atención INMEDIATA si:**
• Empeoramiento súbito
• Dolor intenso que no cede
• Fiebre alta persistente
• Dificultad para respirar
• Pérdida de movilidad completa

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

💡 **NOTA:** Este análisis es orientativo. La exploración física completa debe ser realizada por un profesional de la salud.

✅ Consulta completada - ${new Date().toLocaleString('es-ES')}
        `.trim();

        addBotMessage(summary, 500);
        setChatState('showing_results');

        if (onAnalysisComplete) {
            onAnalysisComplete({
                bodyPart: userResponses.bodyPart,
                complaints,
                physicalExam: {
                    palpation: userResponses.palpationResult,
                    movement: userResponses.movementTest,
                    comparison: userResponses.additionalTests
                },
                ...userResponses
            });
        }
    };

    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSendMessage();
        }
    };

    return (
        <div className="flex flex-col h-full bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            {/* Header */}
            <div className="bg-gradient-to-r from-blue-600 to-blue-500 p-4 flex items-center gap-3">
                <div className="bg-white/20 p-2 rounded-full">
                    <Bot className="text-white" size={24} />
                </div>
                <div>
                    <h3 className="text-white font-bold text-lg">Asistente Médico Virtual</h3>
                    <p className="text-blue-100 text-xs">Evaluación semiológica guiada</p>
                </div>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50 chat-scroll">
                {/* Summary Card - Shown during complaint collection */}
                {(chatState === 'waiting_zone_selection_multiple' || chatState === 'filling_complaint_form') && complaints.length > 0 && (
                    <div className="sticky top-0 z-10 bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-xl p-4 shadow-lg mb-4">
                        <div className="flex items-center justify-between mb-2">
                            <h4 className="font-bold text-blue-800 flex items-center gap-2">
                                📋 Malestares Registrados
                            </h4>
                            <span className="bg-blue-600 text-white px-3 py-1 rounded-full text-xs font-bold">
                                {complaints.length}
                            </span>
                        </div>
                        <div className="space-y-2 max-h-32 overflow-y-auto">
                            {complaints.map((complaint, index) => (
                                <div key={complaint.id} className="bg-white rounded-lg p-2 text-sm border border-blue-100">
                                    <div className="font-semibold text-slate-800">
                                        {index + 1}. {complaint.zone}
                                    </div>
                                    <div className="text-slate-600 text-xs mt-1">
                                        🔹 {complaint.symptoms.join(', ')}
                                    </div>
                                </div>
                            ))}
                        </div>
                        {chatState === 'waiting_zone_selection_multiple' && (
                            <button
                                onClick={handleFinishComplaints}
                                className="w-full mt-3 bg-gradient-to-r from-green-500 to-emerald-600 text-white py-2 px-4 rounded-lg font-semibold hover:from-green-600 hover:to-emerald-700 transition-all shadow-md flex items-center justify-center gap-2"
                            >
                                <CheckCircle size={18} />
                                Ya no tengo otros malestares
                            </button>
                        )}
                    </div>
                )}

                {messages.map((message) => (
                    <div key={message.id}>
                        <div className={`flex gap-3 ${message.sender === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                            {/* Avatar */}
                            <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                                message.sender === 'bot' ? 'bg-blue-100' : 'bg-slate-200'
                            }`}>
                                {message.sender === 'bot' ? (
                                    <Bot size={18} className="text-blue-600" />
                                ) : (
                                    <User size={18} className="text-slate-600" />
                                )}
                            </div>

                            {/* Message Bubble */}
                            <div className={`flex-1 max-w-[80%] ${message.sender === 'user' ? 'text-right' : 'text-left'}`}>
                                <div className={`inline-block p-3 rounded-2xl ${
                                    message.sender === 'bot'
                                        ? 'bg-white text-slate-800 shadow-sm'
                                        : 'bg-blue-600 text-white'
                                }`}>
                                    <p className="text-sm whitespace-pre-line">{message.text}</p>
                                </div>
                                
                                {message.requiresZoneSelection && (
                                    <div className="mt-2 flex items-center gap-2 text-xs text-blue-600">
                                        <MapPin size={14} />
                                        <span>Click en el modelo 3D</span>
                                    </div>
                                )}
                                
                                <p className="text-xs text-slate-400 mt-1">
                                    {message.timestamp.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
                                </p>
                            </div>
                        </div>

                        {/* Body Part Selection Buttons */}
                        {message.showBodyPartButtons && message.sender === 'bot' && (
                            <div className="mt-3 flex gap-3 justify-center">
                                <button
                                    onClick={() => handleBodyPartSelection('head')}
                                    className="px-6 py-3 bg-blue-600 text-white rounded-xl font-semibold hover:bg-blue-700 transition-colors shadow-md"
                                >
                                    🧠 Cabeza
                                </button>
                                <button
                                    onClick={() => handleBodyPartSelection('body')}
                                    className="px-6 py-3 bg-green-600 text-white rounded-xl font-semibold hover:bg-green-700 transition-colors shadow-md"
                                >
                                    🫁 Cuerpo
                                </button>
                            </div>
                        )}

                        {/* Complaint Form */}
                        {message.showComplaintForm && chatState === 'filling_complaint_form' && currentComplaint && (
                            <div className="mt-3 bg-white p-4 rounded-xl shadow-md border border-slate-200">
                                <div className="flex items-center justify-between mb-3">
                                    <h4 className="font-bold text-slate-800">Selecciona los malestares:</h4>
                                    {complaints.length > 0 && (
                                        <button
                                            onClick={handleFinishComplaints}
                                            className="px-3 py-1.5 bg-red-600 text-white rounded-lg text-xs font-semibold hover:bg-red-700 transition-colors flex items-center gap-1"
                                        >
                                            <X size={14} />
                                            Ya no tengo malestares
                                        </button>
                                    )}
                                </div>
                                <div className="grid grid-cols-2 gap-2 mb-3">
                                    {SYMPTOM_OPTIONS.map(symptom => (
                                        <button
                                            key={symptom}
                                            onClick={() => handleSymptomToggle(symptom)}
                                            className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                                                selectedSymptoms.includes(symptom)
                                                    ? 'bg-blue-600 text-white'
                                                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                            }`}
                                        >
                                            {selectedSymptoms.includes(symptom) && <CheckCircle size={14} className="inline mr-1" />}
                                            {symptom}
                                        </button>
                                    ))}
                                </div>
                                
                                {selectedSymptoms.includes('Otro') && (
                                    <input
                                        type="text"
                                        value={customSymptom}
                                        onChange={(e) => setCustomSymptom(e.target.value)}
                                        placeholder="Describe el síntoma..."
                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg mb-3 text-sm"
                                    />
                                )}

                                <button
                                    onClick={handleSaveComplaint}
                                    disabled={selectedSymptoms.length === 0}
                                    className="w-full bg-green-600 text-white py-2 rounded-lg font-semibold hover:bg-green-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
                                >
                                    Guardar Malestar
                                </button>
                            </div>
                        )}
                    </div>
                ))}

                {/* Typing Indicator */}
                {isTyping && (
                    <div className="flex gap-3">
                        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
                            <Bot size={18} className="text-blue-600" />
                        </div>
                        <div className="bg-white p-3 rounded-2xl shadow-sm">
                            <div className="flex gap-1">
                                <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                                <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                                <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                            </div>
                        </div>
                    </div>
                )}

                <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="p-4 bg-white border-t border-slate-200">
                {chatState === 'waiting_zone_selection_multiple' ? (
                    <div className="space-y-3">
                        <div className="flex items-center justify-center gap-2 text-blue-600 text-sm">
                            <MapPin size={16} className="animate-pulse" />
                            <span>Haz click en el modelo 3D para agregar más zonas</span>
                        </div>
                        <button
                            onClick={handleFinishComplaints}
                            disabled={complaints.length === 0}
                            className="w-full bg-gradient-to-r from-green-500 to-emerald-600 text-white py-3 px-4 rounded-lg font-semibold hover:from-green-600 hover:to-emerald-700 disabled:from-slate-300 disabled:to-slate-400 disabled:cursor-not-allowed transition-all shadow-md flex items-center justify-center gap-2"
                        >
                            <CheckCircle size={20} />
                            Ya no tengo otros malestares
                        </button>
                    </div>
                ) : chatState === 'showing_results' ? (
                    <div className="text-center text-slate-500 text-sm">
                        Consulta finalizada. ¡Cuídate! 💙
                    </div>
                ) : (
                    <div className="flex gap-2">
                        <input
                            ref={inputRef}
                            type="text"
                            value={inputValue}
                            onChange={(e) => setInputValue(e.target.value)}
                            onKeyPress={handleKeyPress}
                            placeholder="Escribe tu respuesta aquí..."
                            className="flex-1 px-4 py-2 border border-slate-300 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            disabled={isTyping || chatState === 'filling_complaint_form'}
                        />
                        <button
                            onClick={handleSendMessage}
                            disabled={!inputValue.trim() || isTyping || chatState === 'filling_complaint_form'}
                            className="bg-blue-600 text-white p-2 rounded-full hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
                        >
                            <Send size={20} />
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};
