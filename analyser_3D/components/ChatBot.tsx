import React, { useState, useEffect, useRef } from "react";
import {
  Send,
  Bot,
  User,
  Loader2,
  MapPin,
  X,
  CheckCircle,
  Clock,
  Zap,
  Flame,
  Activity,
  AlertTriangle,
  FileText,
  Download,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { ZoneInfo } from "../utils/zoneMapping";
import { claudeSmartService } from "../services/claudeSmartService";
import { claudeService } from "../services/claudeService";
import { geminiService } from "../services/geminiService";
import { geminiPersonalizedService } from "../services/geminiPersonalizedService";
import type { ClaudeDecision } from "../services/claudeSmartService";
import { protocolManager } from "../utils/protocolManager";
import { shouldAdvanceState } from "../utils/claudeParser";

export interface Message {
  id: string;
  text: string;
  sender: "bot" | "user";
  timestamp: Date;
  showBodyPartButtons?: boolean;
  showComplaintForm?: boolean;
  showPainCharacteristics?: boolean;
  showIntensityScale?: boolean;
  showYesNoButtons?: boolean;
}

export type ChatState =
  | "greeting"
  | "waiting_body_part_selection"
  | "waiting_zone_selection_multiple"
  | "filling_complaint_form"
  | "reviewing_complaints"
  // APARICIÓN DEL DOLOR
  | "asking_pain_start_date"
  | "waiting_pain_start_date"
  | "asking_pain_onset_type"
  | "waiting_pain_onset_type"
  | "asking_activity_when_started"
  | "waiting_activity_when_started"
  | "asking_trigger"
  | "waiting_trigger"
  | "asking_previous_episodes"
  | "waiting_previous_episodes"
  | "asking_progression_speed"
  | "waiting_progression_speed"
  | "asking_evolution"
  | "waiting_evolution"
  // LOCALIZACIÓN
  | "asking_pain_location_type"
  | "waiting_pain_location_type"
  | "asking_pain_depth"
  | "waiting_pain_depth"
  // IRRADIACIÓN
  | "asking_radiation"
  | "waiting_radiation"
  | "asking_radiation_pattern"
  | "waiting_radiation_pattern"
  // CARACTERÍSTICAS
  | "asking_pain_quality"
  | "waiting_pain_quality"
  | "asking_pain_rhythm"
  | "waiting_pain_rhythm"
  // INTENSIDAD
  | "asking_pain_intensity_current"
  | "waiting_pain_intensity_current"
  | "asking_pain_intensity_max"
  | "waiting_pain_intensity_max"
  | "asking_functional_limitation"
  | "waiting_functional_limitation"
  // ATENUANTES Y AGRAVANTES
  | "asking_aggravating_factors"
  | "waiting_aggravating_factors"
  | "asking_relieving_factors"
  | "waiting_relieving_factors"
  // SÍNTOMAS ADICIONALES
  | "asking_additional_symptoms"
  | "waiting_additional_symptoms"
  | "asking_weight_loss"
  | "waiting_weight_loss"
  // EXAMEN FÍSICO
  | "physical_examination_instructions"
  | "asking_palpation_result"
  | "waiting_palpation_result"
  | "asking_movement_test"
  | "waiting_movement_test"
  | "asking_comparison_sides"
  | "waiting_comparison_sides"
  // FINALIZACIÓN
  | "generating_analysis"
  | "showing_results";

interface Complaint {
  id: number;
  zone: string;
  symptoms: string[];
  customSymptom?: string;
  clickPoint?: { x: number; y: number; z: number }; // Coordenadas del click
  // Semiología del dolor
  painData?: {
    // Aparición
    startDate?: string;
    onsetType?: string;
    activityWhenStarted?: string;
    trigger?: string;
    previousEpisodes?: string;
    progressionSpeed?: string;
    evolution?: string;
    // Localización
    locationType?: string;
    depth?: string;
    // Irradiación
    hasRadiation?: string;
    radiationPattern?: string;
    // Características
    painQuality?: string[];
    rhythm?: string;
    // Intensidad
    intensityCurrent?: number;
    intensityMax?: number;
    functionalLimitation?: string;
    // Atenuantes/Agravantes
    aggravatingFactors?: string;
    relievingFactors?: string;
    // Síntomas adicionales
    additionalSymptoms?: string;
    weightLoss?: string;
    // Examen físico
    palpationResult?: string;
    movementTest?: string;
    comparisonSides?: string;
  };
}

const SYMPTOM_OPTIONS = [
  "Dolor",
  "Hinchazón",
  "Enrojecimiento",
  "Calor",
  "Rigidez",
  "Adormecimiento",
  "Hormigueo",
  "Debilidad",
  "Otro",
];

const PAIN_QUALITIES = [
  {
    id: "opresivo",
    label: "Opresivo/Apretado",
    icon: "✊",
    description: "(como si apretaran)",
  },
  {
    id: "punzante",
    label: "Punzante",
    icon: "📍",
    description: "(como una aguja)",
  },
  {
    id: "quemante",
    label: "Quemante",
    icon: "🔥",
    description: "(como fuego)",
  },
  {
    id: "electrico",
    label: "Eléctrico",
    icon: "⚡",
    description: "(como toques)",
  },
  {
    id: "colico",
    label: "Cólico/Retorcijón",
    icon: "🌀",
    description: "(como retortijón)",
  },
  {
    id: "sordo",
    label: "Sordo/Mal definido",
    icon: "💭",
    description: "(molestia difusa)",
  },
  {
    id: "pulsatil",
    label: "Pulsátil",
    icon: "💓",
    description: "(como latidos)",
  },
  {
    id: "cortante",
    label: "Cortante",
    icon: "🔪",
    description: "(como cuchillo)",
  },
];

interface ChatBotProps {
  onRequestZoneSelection: () => void;
  onSelectBodyModel: (model: "body" | "head") => void;
  selectedZone?: string;
  zoneInfo?: ZoneInfo;
  onAnalysisComplete?: (data: any) => void;
  onSetCurrentAnalyzingZone?: (zone: string | null) => void;
  onSetCurrentClickPoint?: (
    point: { x: number; y: number; z: number } | null,
  ) => void;
  clickPoint?: { x: number; y: number; z: number };
  sessionId: string;
  accessCode: string;
}

export const ChatBot: React.FC<ChatBotProps> = ({
  onRequestZoneSelection,
  onSelectBodyModel,
  selectedZone,
  zoneInfo,
  onAnalysisComplete,
  onSetCurrentAnalyzingZone,
  onSetCurrentClickPoint,
  clickPoint,
  sessionId,
  accessCode,
}) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [chatState, setChatState] = useState<ChatState>("greeting");
  const [isTyping, setIsTyping] = useState(false);
  const [aiMode, setAiMode] = useState(true); // MODO IA: Activado por defecto para usar Agentes
  const [showDebug, setShowDebug] = useState(false); // Mostrar panel de debug

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [currentComplaint, setCurrentComplaint] = useState<Complaint | null>(
    null,
  );
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [customSymptom, setCustomSymptom] = useState("");
  const [currentComplaintIndex, setCurrentComplaintIndex] = useState(0);

  // Estados temporales para características del dolor
  const [selectedPainQualities, setSelectedPainQualities] = useState<string[]>(
    [],
  );

  // Estados para el nuevo sistema con LangChain
  const [collectedData, setCollectedData] = useState<Map<ChatState, any>>(
    new Map(),
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<any>(null);

  // Helper para generar IDs únicos y evitar duplicados
  const generateUniqueId = () =>
    `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const hasInitialized = useRef(false);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Inicio automático con Claude
  useEffect(() => {
    const initializeChat = async () => {
      if (chatState === "greeting" && !hasInitialized.current) {
        hasInitialized.current = true;
        // Configurar Claude
        const proxyUrl = import.meta.env.VITE_CLAUDE_PROXY_URL;
        if (proxyUrl) {
          claudeService.resetConversation();
        }

        // Saludo simple - siempre igual en ambos modos
        addBotMessage(
          "¡Hola! Soy tu médico virtual. Voy a ayudarte a entender mejor tus malestares.\n\n¿Tienes dolores en la cabeza o en el cuerpo?",
          1000,
          undefined,
          true,
        );
        setChatState("waiting_body_part_selection");
      }
    };

    initializeChat();
  }, []);

  // Detectar selección de zona en el modelo 3D
  useEffect(() => {
    if (
      selectedZone &&
      zoneInfo &&
      chatState === "waiting_zone_selection_multiple"
    ) {
      const fullDescription = zoneInfo.fullDescription || selectedZone;

      const newComplaint: Complaint = {
        id: Date.now(), // Este ID es para el complaint, no para mensaje
        zone: fullDescription,
        symptoms: [],
        painData: {},
        clickPoint: clickPoint,
      };

      setCurrentComplaint(newComplaint);

      addMessage({
        id: generateUniqueId(),
        text: `Zona seleccionada: ${fullDescription}`,
        sender: "user",
        timestamp: new Date(),
      });

      setTimeout(() => {
        addBotMessage(
          `Perfecto. Has seleccionado: **${fullDescription}**\n\nAhora selecciona los síntomas que sientes en esta zona:`,
          800,
          true,
        );
        setChatState("filling_complaint_form");
      }, 500);
    }
  }, [selectedZone, zoneInfo]);

  const addMessage = (message: Message) => {
    setMessages((prev) => [...prev, message]);
  };

  const addBotMessage = (
    text: string,
    delay: number = 1000,
    showComplaintForm: boolean = false,
    showBodyPartButtons: boolean = false,
    showPainCharacteristics: boolean = false,
    showIntensityScale: boolean = false,
    showYesNoButtons: boolean = false,
  ) => {
    setIsTyping(true);
    setTimeout(() => {
      setIsTyping(false);
      addMessage({
        id: generateUniqueId(),
        text,
        sender: "bot",
        timestamp: new Date(),
        showComplaintForm,
        showBodyPartButtons,
        showPainCharacteristics,
        showIntensityScale,
        showYesNoButtons,
      });
    }, delay);
  };

  const handleBodyPartSelection = async (part: "head" | "body") => {
    const partName = part === "head" ? "Cabeza" : "Cuerpo";

    addMessage({
      id: generateUniqueId(),
      text: partName,
      sender: "user",
      timestamp: new Date(),
    });

    onSelectBodyModel(part);

    // Siempre usar mensaje simple aquí
    addBotMessage(
      "Perfecto. Ahora haz click en el modelo 3D en la zona específica donde sientes el malestar.\n\n📍 Puedes seleccionar varias zonas si tienes múltiples malestares.",
      1000,
    );

    setChatState("waiting_zone_selection_multiple");
  };

  const handleSymptomToggle = (symptom: string) => {
    setSelectedSymptoms((prev) => {
      if (prev.includes(symptom)) {
        return prev.filter((s) => s !== symptom);
      } else {
        return [...prev, symptom];
      }
    });
  };

  const handleSaveComplaint = () => {
    if (!currentComplaint || selectedSymptoms.length === 0) {
      return;
    }

    const finalSymptoms =
      selectedSymptoms.includes("Otro") && customSymptom
        ? [...selectedSymptoms.filter((s) => s !== "Otro"), customSymptom]
        : selectedSymptoms;

    const updatedComplaint: Complaint = {
      ...currentComplaint,
      symptoms: finalSymptoms,
      customSymptom: customSymptom,
    };

    setComplaints((prev) => [...prev, updatedComplaint]);

    const newCount = complaints.length + 1;
    addMessage({
      id: generateUniqueId(),
      text: `✅ Malestar ${newCount} registrado:\n📍 ${updatedComplaint.zone}\n🔹 ${finalSymptoms.join(", ")}`,
      sender: "user",
      timestamp: new Date(),
    });

    setCurrentComplaint(null);
    setSelectedSymptoms([]);
    setCustomSymptom("");

    setTimeout(() => {
      addBotMessage(
        `Malestar guardado correctamente.\n\n💡 **Malestares registrados: ${newCount}**\n\n¿Hay otra zona donde sientas molestias?\n\n✅ Haz click en el modelo 3D para agregar más\n❌ O presiona el botón rojo si ya terminaste`,
        1000,
      );
      setChatState("waiting_zone_selection_multiple");
    }, 500);
  };

  const handleFinishComplaints = async () => {
    if (complaints.length === 0) {
      addBotMessage(
        "Por favor, registra al menos un malestar antes de continuar.",
        500,
      );
      return;
    }

    setChatState("reviewing_complaints");

    const summary = complaints
      .map((c, i) => `${i + 1}. **${c.zone}**\n   └─ ${c.symptoms.join(", ")}`)
      .join("\n\n");

    addMessage({
      id: generateUniqueId(),
      text: "Ya no tengo otros malestares",
      sender: "user",
      timestamp: new Date(),
    });

    // 🤖 ACTIVAR MODO IA
    const proxyUrl = import.meta.env.VITE_CLAUDE_PROXY_URL;
    if (proxyUrl) {
      console.log("🤖 [MODO IA] Activando conversación con Claude...");
      setAiMode(true);

      // Resetear conversación de Claude
      claudeService.resetConversation();

      // Preparar contexto inicial para Claude
      const complaintsContext = complaints
        .map(
          (c, i) =>
            `Malestar ${i + 1}: ${c.zone} - Síntomas: ${c.symptoms.join(", ")}`,
        )
        .join("\n");

      addBotMessage(
        `Perfecto. Has registrado **${complaints.length} malestar(es)**:\n\n${summary}\n\n━━━━━━━━━━━━━━━━━━━\n\n🤖 **Modo IA Activado**\n\nAhora voy a hacerte preguntas sobre tus malestares de forma natural. Responde con tus propias palabras y yo te guiaré.`,
        1000,
      );

      // Esperar un momento y hacer la primera pregunta con Claude
      setTimeout(async () => {
        try {
          setIsTyping(true);
          const firstQuestion = await claudeService.chat(
            `El paciente tiene estos malestares:\n${complaintsContext}\n\nInicia la entrevista médica preguntando sobre el primer malestar: ${complaints[0].zone}. Pregunta cuándo comenzó el dolor.`,
            `Eres un médico virtual experto en semiología del dolor. Acabas de recibir la lista de malestares del paciente. Ahora debes hacer una entrevista médica completa siguiendo el protocolo de semiología del dolor.

MALESTARES DEL PACIENTE:
${complaintsContext}

INSTRUCCIONES:
1. Comienza preguntando sobre el PRIMER malestar: ${complaints[0].zone}
2. Pregunta cuándo comenzó el dolor (fecha de inicio)
3. Sé natural, empático y conversacional
4. Haz UNA pregunta a la vez
5. Sé breve (máximo 3 líneas)

Después de esta pregunta, seguirás con el protocolo completo de semiología:
- Aparición (inicio, forma, desencadenante, evolución)
- Localización (tipo, profundidad, irradiación)
- Características (calidad, ritmo)
- Intensidad (actual, máxima, limitación funcional)
- Factores modificadores (agrava, alivia)
- Síntomas asociados
- Examen físico básico

Haz la primera pregunta ahora.`,
          );
          setIsTyping(false);
          addBotMessage(firstQuestion, 500);
          setChatState("waiting_pain_start_date");
          setCurrentComplaintIndex(0);
        } catch (error) {
          console.error("❌ [MODO IA] Error:", error);
          setIsTyping(false);
          // Fallback al modo básico
          setAiMode(false);
          addBotMessage(
            `Comenzaremos con el primer malestar: **${complaints[0].zone}**\n\n¿Cuándo comenzó este malestar?`,
            500,
          );
          setChatState("waiting_pain_start_date");
          setCurrentComplaintIndex(0);
        }
      }, 2000);
    } else {
      // Sin proxy, usar modo básico
      console.log("⚙️ [MODO BÁSICO] Sin proxy configurado");
      setTimeout(() => {
        addBotMessage(
          `Perfecto. Has registrado **${complaints.length} malestar(es)**:\n\n${summary}\n\n━━━━━━━━━━━━━━━━━━━\n\nAhora voy a hacerte preguntas detalladas sobre cada uno de tus malestares.\n\nComenzaremos con el primer malestar: **${complaints[0].zone}**`,
          1500,
        );
        setCurrentComplaintIndex(0);
        setChatState("asking_pain_start_date");
        setTimeout(() => {
          startPainInvestigation(0);
        }, 3000);
      }, 1000);
    }
  };

  const startPainInvestigation = (index: number) => {
    const complaint = complaints[index];

    // Resaltar la zona en el modelo 3D
    if (onSetCurrentAnalyzingZone) {
      onSetCurrentAnalyzingZone(complaint.zone);
    }

    // Mostrar el punto de click en el modelo 3D
    if (onSetCurrentClickPoint && complaint.clickPoint) {
      onSetCurrentClickPoint(complaint.clickPoint);
    }

    addBotMessage(
      `📋 **MALESTAR ${index + 1}: ${complaint.zone}**\n\n👁️ *Observa el modelo 3D - la zona está resaltada en amarillo*\n\n🕐 **INICIO DEL DOLOR**\n\n¿Cuándo comenzó este malestar?\n\nPuedes decir por ejemplo:\n• "Hace 2 días"\n• "Esta mañana"\n• "Hace 3 semanas"\n• "Hace un mes"`,
      500,
    );
    setChatState("waiting_pain_start_date");
  };

  const handleSendMessage = async () => {
    if (!input.trim() || isTyping || isProcessing) return;

    setIsProcessing(true);

    const userMessage = input.trim();
    console.log("📨 [CHAT] Usuario escribió:", userMessage);
    console.log("📊 [CHAT] Estado actual:", chatState);
    console.log("🤖 [CHAT] Modo IA:", aiMode);

    addMessage({
      id: generateUniqueId(),
      text: userMessage,
      sender: "user",
      timestamp: new Date(),
    });

    setInput("");

    try {
      // Usar el Agente Orquestador en lugar de lógica directa
      // Esto simula la interacción con Claude Sonnet y Aurora DB
      const responseText = await agentOrchestrator.processUserMessage(userMessage, {
        state: chatState,
        history: messages
      });

      addMessage({
        id: generateUniqueId(),
        text: responseText,
        sender: "bot",
        timestamp: new Date(),
      });
    } catch (error) {
      console.error("Error en agente:", error);
      addMessage({
        id: generateUniqueId(),
        text: "Lo siento, hubo un error al procesar tu solicitud con el agente.",
        sender: "bot",
        timestamp: new Date(),
      });
    } finally {
      setIsProcessing(false);
      setIsTyping(false);
    }
  };

  // 🤖 MODO IA: Conversación libre con Claude (sin botones)
  const processWithAIMode = async (userMessage: string) => {
    try {
      console.log("🤖 [MODO IA] Procesando mensaje con Claude...");

      setIsTyping(true);

      // Preparar contexto de los malestares
      const complaintsContext = complaints
        .map(
          (c, i) =>
            `Malestar ${i + 1}: ${c.zone} - Síntomas: ${c.symptoms.join(", ")}`,
        )
        .join("\n");

      // Preparar contexto de datos ya recopilados
      const currentComplaint = complaints[currentComplaintIndex];
      const collectedInfo = currentComplaint?.painData
        ? Object.entries(currentComplaint.painData)
            .filter(([_, value]) => value !== undefined && value !== "")
            .map(([key, value]) => `${key}: ${value}`)
            .join("\n")
        : "Ninguno aún";

      // Llamar a Claude con todo el contexto
      const response = await claudeService.chat(
        userMessage,
        `Eres un médico virtual experto en semiología del dolor. Estás realizando una entrevista médica completa.

CONTEXTO:
- Total de malestares: ${complaints.length}
- Malestar actual (${currentComplaintIndex + 1}/${complaints.length}): ${currentComplaint?.zone}
- Síntomas: ${currentComplaint?.symptoms.join(", ")}

MALESTARES COMPLETOS:
${complaintsContext}

DATOS YA RECOPILADOS DEL MALESTAR ACTUAL:
${collectedInfo}

PROTOCOLO DE SEMIOLOGÍA DEL DOLOR (seguir en orden):
1. Aparición: inicio, forma (súbito/gradual), actividad, desencadenante, episodios previos, velocidad de progresión, evolución
2. Localización: tipo (puntual/difuso), profundidad (superficial/profundo)
3. Irradiación: si se extiende, hacia dónde, patrón
4. Características: calidad del dolor (punzante, quemante, etc.), ritmo (constante/intermitente)
5. Intensidad: actual (0-10), máxima (0-10), limitación funcional
6. Factores modificadores: qué lo agrava, qué lo alivia
7. Síntomas asociados: otros síntomas, pérdida de peso
8. Examen físico: palpación, movimiento, comparación bilateral

INSTRUCCIONES:
1. Analiza la respuesta del paciente
2. Valida su respuesta de forma empática
3. Si la respuesta es clara, avanza a la siguiente pregunta del protocolo
4. Si la respuesta es vaga, pide más detalles
5. Haz UNA pregunta a la vez
6. Sé natural, conversacional y empático
7. Máximo 4 líneas por respuesta
8. Cuando completes TODOS los puntos del protocolo para este malestar, di: "Perfecto, hemos terminado con ${currentComplaint?.zone}."

Responde ahora.`,
      );

      setIsTyping(false);
      addBotMessage(response, 300);

      // Guardar la respuesta del usuario en el complaint actual
      if (currentComplaint) {
        const updatedComplaints = [...complaints];
        if (!updatedComplaints[currentComplaintIndex].painData) {
          updatedComplaints[currentComplaintIndex].painData = {};
        }
        // Guardar en un campo genérico por ahora
        const dataKey = `response_${Date.now()}`;
        updatedComplaints[currentComplaintIndex].painData![dataKey] =
          userMessage;
        setComplaints(updatedComplaints);
      }

      // Detectar si Claude indica que terminó con este malestar
      if (
        response.toLowerCase().includes("hemos terminado con") ||
        response.toLowerCase().includes("completado el análisis de")
      ) {
        // Pasar al siguiente malestar o finalizar
        if (currentComplaintIndex < complaints.length - 1) {
          setTimeout(() => {
            const nextIndex = currentComplaintIndex + 1;
            setCurrentComplaintIndex(nextIndex);
            const nextComplaint = complaints[nextIndex];

            addBotMessage(
              `Excelente. Ahora hablemos del siguiente malestar:\n\n**${nextComplaint.zone}**\n\nSíntomas: ${nextComplaint.symptoms.join(", ")}\n\n¿Cuándo comenzó este malestar?`,
              1000,
            );
          }, 1500);
        } else {
          // Todos los malastares completados
          setTimeout(() => {
            generateFinalAnalysis();
          }, 1500);
        }
      }
    } catch (error) {
      console.error("❌ [MODO IA] Error:", error);
      setIsTyping(false);
      addBotMessage(
        "Disculpa, tuve un problema técnico. ¿Podrías repetir tu respuesta?",
        500,
      );
    }
  };

  const processWithClaude = async (
    userMessage: string,
    nextIsButtonState: boolean = false,
  ) => {
    try {
      console.log("🤖 [CLAUDE] Iniciando llamada...");
      console.log("📝 [CLAUDE] Mensaje:", userMessage);
      console.log("📊 [CLAUDE] Estado:", chatState);
      console.log("🔘 [CLAUDE] Siguiente es botones?:", nextIsButtonState);

      setIsTyping(true);

      // Preparar datos de contexto completos
      const contextData = {
        complaints: complaints,
        currentComplaint: currentComplaint,
        selectedZone: selectedZone,
        zoneInfo: zoneInfo,
        collectedData: Object.fromEntries(collectedData),
      };

      console.log("📋 [CLAUDE] Datos de contexto:", contextData);

      // Obtener información del protocolo
      const expectedInfo = protocolManager.getExpectedInfo(chatState);
      const protocolContext = protocolManager.getProtocolContext(chatState);

      const startTime = Date.now();
      const decision: ClaudeDecision = await claudeSmartService.chat(
        userMessage,
        chatState,
        protocolContext,
        contextData,
        expectedInfo,
      );
      const duration = Date.now() - startTime;

      console.log("✅ [CLAUDE] Respuesta recibida en", duration, "ms");
      console.log("🎯 [CLAUDE] Decisión:", decision.decision);
      console.log(
        "💬 [CLAUDE] Respuesta:",
        decision.cleanResponse.substring(0, 100) + "...",
      );

      setIsTyping(false);

      // Agregar respuesta limpia de Claude
      addBotMessage(decision.cleanResponse, 300);

      // Guardar datos extraídos si los hay
      if (decision.extractedData) {
        const newCollectedData = new Map(collectedData);
        newCollectedData.set(chatState, decision.extractedData);
        setCollectedData(newCollectedData);
        console.log("💾 [CLAUDE] Datos guardados:", decision.extractedData);
      }

      // Decidir si avanzar basado en la decisión de Claude
      if (shouldAdvanceState(decision)) {
        console.log("➡️ [CLAUDE] Avanzando al siguiente estado...");

        // Guardar la respuesta del usuario en el complaint actual
        processUserResponse(userMessage);

        const nextState = protocolManager.getNextState(chatState);
        if (nextState) {
          setTimeout(() => {
            setChatState(nextState);
            console.log("📍 [CLAUDE] Nuevo estado:", nextState);

            // Si el siguiente estado es de botones, mostrar mensaje automático
            if (nextIsButtonState) {
              console.log(
                "🔘 [CLAUDE] Siguiente estado requiere botones, mostrando mensaje...",
              );
              setTimeout(() => {
                const nextStep = protocolManager.getStep(nextState);
                if (nextStep) {
                  addBotMessage(
                    `${nextStep.question}\n\nSelecciona una opción arriba 👆`,
                    500,
                  );
                }
              }, 500);
            }
          }, 1000);
        } else {
          console.log("🏁 [CLAUDE] Protocolo completado");
        }
      } else {
        console.log(
          "⏸️ [CLAUDE] Permaneciendo en estado actual para más información",
        );
      }
    } catch (error) {
      console.error("❌ [CLAUDE] Error:", error);
      console.error("❌ [CLAUDE] Detalles:", {
        message: error.message,
        stack: error.stack,
      });
      setIsTyping(false);
      setIsProcessing(false);

      // Mostrar error al usuario
      addBotMessage(
        "Disculpa, tuve un problema técnico. Por favor, intenta responder de nuevo o reformula tu respuesta.",
        500,
      );
    }
  };

  const getContextForState = (
    state: ChatState,
    userMessage: string,
  ): string => {
    const complaint = complaints[currentComplaintIndex];
    const zone = complaint?.zone || "la zona afectada";

    const baseContext = `Eres un médico virtual experto. Mantén un tono natural y empático. Responde en máximo 4 líneas.`;

    switch (state) {
      case "waiting_pain_start_date":
        return `${baseContext}\n\nEl paciente está describiendo cuándo empezó su dolor en ${zone}. Valida su respuesta de forma empática y luego pregunta cómo apareció el dolor (¿fue súbito/brusco o gradual/progresivo?). Sé conversacional.`;

      case "waiting_pain_onset_type":
        return `${baseContext}\n\nEl paciente describió cómo empezó el dolor. Valida su respuesta y pregunta qué estaba haciendo cuando comenzó (en reposo, caminando, ejercicio, etc.).`;

      case "waiting_activity_when_started":
        return `${baseContext}\n\nEl paciente describió qué hacía cuando empezó. Valida y pregunta si hubo algo específico que lo provocó (comida, estrés, golpe, movimiento, etc.).`;

      case "waiting_trigger":
        return `${baseContext}\n\nEl paciente describió el desencadenante. Valida y pregunta si le ha pasado antes este mismo dolor.`;

      case "waiting_previous_episodes":
        return `${baseContext}\n\nEl paciente respondió sobre episodios previos. Valida y pregunta qué tan rápido llegó el dolor a su punto más intenso (minutos, horas, o días).`;

      case "waiting_progression_speed":
        return `${baseContext}\n\nEl paciente describió la velocidad de progresión. Valida y pregunta cómo ha cambiado el dolor desde que empezó (ha empeorado, mejorado, sigue igual, o cambió de lugar).`;

      case "waiting_evolution":
        return `${baseContext}\n\nEl paciente describió la evolución. Valida y pregunta si puede señalar el dolor con un dedo o es más bien una zona amplia.`;

      case "waiting_pain_location_type":
        return `${baseContext}\n\nEl paciente describió la localización. Valida y pregunta si el dolor es superficial (en la piel) o profundo (por dentro).`;

      case "waiting_pain_depth":
        return `${baseContext}\n\nEl paciente describió la profundidad. Valida y pregunta si el dolor se extiende o viaja hacia otras partes del cuerpo.`;

      case "waiting_radiation":
        return `${baseContext}\n\nEl paciente respondió sobre irradiación. Si dijo que SÍ se irradia, pregunta hacia dónde y cómo (línea/trayecto o mancha/área). Si dijo NO, di que perfecto y que ahora describirá el tipo de dolor.`;

      case "waiting_radiation_pattern":
        return `${baseContext}\n\nEl paciente describió el patrón de irradiación. Valida y di que ahora describirá el tipo de dolor que siente.`;

      case "waiting_pain_rhythm":
        return `${baseContext}\n\nEl paciente describió el ritmo del dolor. Valida y pregunta cuánto le duele ahora mismo en una escala del 0 al 10.`;

      case "waiting_functional_limitation":
        return `${baseContext}\n\nEl paciente describió cómo el dolor afecta sus actividades. Valida con empatía y pregunta qué hace que el dolor empeore.`;

      case "waiting_aggravating_factors":
        return `${baseContext}\n\nEl paciente describió qué empeora el dolor. Valida y pregunta qué hace que el dolor mejore o se alivie.`;

      case "waiting_relieving_factors":
        return `${baseContext}\n\nEl paciente describió qué alivia el dolor. Valida y pregunta si tiene otros síntomas junto con el dolor (náuseas, fiebre, mareos, etc.).`;

      case "waiting_additional_symptoms":
        return `${baseContext}\n\nEl paciente describió síntomas adicionales. Valida y pregunta si ha perdido peso sin intentarlo desde que empezó el malestar.`;

      case "waiting_weight_loss":
        return `${baseContext}\n\nEl paciente respondió sobre pérdida de peso. Valida y di que ahora harán un examen físico básico. Pídele que presione suavemente la zona que duele y describa qué siente.`;

      case "waiting_palpation_result":
        return `${baseContext}\n\nEl paciente describió la palpación. Valida y pídele que mueva la zona afectada (si es posible) y describa qué sucede.`;

      case "waiting_movement_test":
        return `${baseContext}\n\nEl paciente describió el movimiento. Valida y pídele que compare la zona afectada con el otro lado (hinchazón, color, temperatura).`;

      case "waiting_comparison_sides":
        return `${baseContext}\n\nEl paciente completó el examen físico. Felicítalo por su colaboración y di que ya tienen toda la información necesaria.`;

      default:
        return `${baseContext}\n\nResponde de forma natural a lo que el paciente dice. Si es una pregunta fuera del tema médico, responde brevemente y redirige gentilmente al análisis diciendo algo como "Entiendo. Ahora, para ayudarte mejor con tu malestar, necesito que..."`;
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleYesNoResponse = (response: "sí" | "no") => {
    addMessage({
      id: generateUniqueId(),
      text: response === "sí" ? "Sí" : "No",
      sender: "user",
      timestamp: new Date(),
    });
    processUserResponse(response);
  };

  const handlePainQualityToggle = (qualityId: string) => {
    setSelectedPainQualities((prev) => {
      if (prev.includes(qualityId)) {
        return prev.filter((q) => q !== qualityId);
      } else {
        return [...prev, qualityId];
      }
    });
  };

  const handleSavePainQuality = () => {
    if (selectedPainQualities.length === 0) return;

    const selectedLabels = selectedPainQualities.map(
      (id) => PAIN_QUALITIES.find((q) => q.id === id)?.label || id
    );
