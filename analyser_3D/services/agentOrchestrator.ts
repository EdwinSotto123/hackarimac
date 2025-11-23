/// <reference types="vite/client" />
import { ChatAnthropic } from "@langchain/anthropic";
import { HumanMessage, SystemMessage, AIMessage } from "@langchain/core/messages";
import { auroraDB } from "./databaseService";
import { geminiPersonalizedService } from "./geminiPersonalizedService";

// Definición de herramientas que el agente puede usar
interface AgentTool {
  name: string;
  description: string;
  execute: (params: any) => Promise<any>;
}

export class AgentOrchestrator {
  private static instance: AgentOrchestrator;
  private model: ChatAnthropic;
  private tools: Map<string, AgentTool>;

  private constructor() {
    // Inicializar Claude 3.5 Sonnet
    this.model = new ChatAnthropic({
      modelName: "claude-3-5-sonnet-20240620", // Versión más reciente disponible
      temperature: 0, // Temperatura baja para decisiones deterministas
      apiKey: import.meta.env.VITE_ANTHROPIC_API_KEY || 'dummy-key', // En prod usar variable de entorno
    });

    this.tools = new Map();
    this.initializeTools();
    console.log('🤖 [AGENT] Orquestador inicializado con Claude 3.5 Sonnet');
  }

  public static getInstance(): AgentOrchestrator {
    if (!AgentOrchestrator.instance) {
      AgentOrchestrator.instance = new AgentOrchestrator();
    }
    return AgentOrchestrator.instance;
  }

  private initializeTools() {
    // Herramienta: Consultar Base de Datos
    this.registerTool({
      name: "query_database",
      description: "Consulta información del usuario o planes en la base de datos Aurora",
      execute: async ({ query, type }) => {
        console.log(`🛠️ [TOOL] Ejecutando query_database: ${type}`);
        if (type === 'user_info') {
          // Simular obtener ID de sesión actual del contexto
          return await auroraDB.getUserData('8A32-234FGZ'); 
        }
        return { error: "Query type not supported" };
      }
    });

    // Herramienta: Análisis Médico Personalizado (Gemini + RAG + Aurora)
    this.registerTool({
      name: "generate_medical_analysis",
      description: "Genera un análisis médico completo y personalizado usando Gemini y datos del paciente",
      execute: async ({ complaints, sessionId }) => {
        console.log(`🛠️ [TOOL] Generando análisis médico personalizado...`);
        return await geminiPersonalizedService.analyzeWithPersonalizedData(complaints, sessionId);
      }
    });
  }

  private registerTool(tool: AgentTool) {
    this.tools.set(tool.name, tool);
  }

  // Método principal para procesar mensajes del usuario
  public async processUserMessage(message: string, context: any): Promise<string> {
    console.log(`🧠 [AGENT] Procesando mensaje: "${message}"`);
    
    // Lógica de orquestación simulada (Router)
    
    // 1. Si el usuario pide análisis o diagnóstico final
    if (message.toLowerCase().includes("diagnóstico") || message.toLowerCase().includes("análisis") || context.state === 'generating_analysis') {
      const complaints = context.complaints || [];
      if (complaints.length > 0) {
        const analysis = await this.tools.get("generate_medical_analysis")?.execute({ 
          complaints, 
          sessionId: '8A32-234FGZ' 
        });
        return `He generado tu análisis personalizado basado en tu historial médico y cobertura de seguro. Aquí tienes un resumen: ${analysis.diagnosticos_probables[0].descripcion}. (Ver detalle completo en el panel)`;
      }
    }

    // 2. Consultas sobre el plan o datos personales
    if (message.toLowerCase().includes("mi plan") || message.toLowerCase().includes("mis datos") || message.toLowerCase().includes("cobertura")) {
      const userData = await this.tools.get("query_database")?.execute({ type: 'user_info' });
      return `He consultado la base de datos Aurora. Veo que eres ${userData.nombre} y tienes el plan ${userData.planId}. Tu cobertura incluye atención ambulatoria y hospitalaria según tu red.`;
    }

    // 3. Entrevista médica (Delegar a Claude Smart Service o manejar aquí)
    if (message.toLowerCase().includes("duele") || message.toLowerCase().includes("dolor")) {
      return "Entiendo que tienes dolor. Como agente médico, necesito saber: ¿dónde se localiza exactamente y del 1 al 10 cuánto te duele?";
    }

    // Respuesta por defecto (Chat general)
    return "Soy el Agente Médico IA impulsado por Claude 3.5 Sonnet. Estoy conectado a tu historial médico en Aurora. ¿En qué puedo ayudarte hoy?";
  }
}

export const agentOrchestrator = AgentOrchestrator.getInstance();
