// Servicio mejorado de Claude que usa el proxy y maneja decisiones de flujo
import { claudeService } from './claudeService';
import { protocolManager } from '../utils/protocolManager';
import type { ChatState } from '../components/ChatBot';

export interface ClaudeDecision {
  response: string;
  decision: 'ADVANCE' | 'STAY' | 'CLARIFY';
  cleanResponse: string;
  extractedData?: any;
}

export class ClaudeSmartService {
  private contextMemory: string = ''; // Memoria de contexto que se inyecta en cada llamada

  private buildContextMemory(contextData: any): string {
    let memory = '\n\n[CONTEXTO_SISTEMA]\n';

    // Mostrar TODOS los malestares registrados
    if (contextData.complaints && contextData.complaints.length > 0) {
      memory += `TOTAL_MALESTARES: ${contextData.complaints.length}\n\n`;
      
      contextData.complaints.forEach((complaint: any, index: number) => {
        memory += `MALESTAR_${index + 1}:\n`;
        memory += `  Zona: ${complaint.zone}\n`;
        memory += `  Síntomas: ${complaint.symptoms.join(', ')}\n`;
        if (complaint.painData && Object.keys(complaint.painData).length > 0) {
          memory += `  Datos recopilados: ${JSON.stringify(complaint.painData)}\n`;
        } else {
          memory += `  Datos recopilados: Ninguno (pendiente)\n`;
        }
        memory += '\n';
      });
    }

    // Indicar cuál malestar se está procesando AHORA
    if (contextData.currentComplaint) {
      const currentIndex = contextData.complaints?.findIndex(
        (c: any) => c.id === contextData.currentComplaint.id
      );
      if (currentIndex !== undefined && currentIndex >= 0) {
        memory += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
        memory += `⚠️ PROCESANDO AHORA: MALESTAR_${currentIndex + 1}\n`;
        memory += `   Zona: ${contextData.currentComplaint.zone}\n`;
        memory += `   Síntomas: ${contextData.currentComplaint.symptoms.join(', ')}\n`;
        memory += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
        memory += `IMPORTANTE: Haz preguntas SOLO sobre este malestar.\n`;
        memory += `Los otros malestares se procesarán después.\n\n`;
      }
    }

    if (contextData.collectedData && Object.keys(contextData.collectedData).length > 0) {
      memory += `DATOS_PASO_ACTUAL: ${JSON.stringify(contextData.collectedData)}\n`;
    }

    memory += 'NOTA: Paciente YA completó selección de zonas y síntomas. NO repetir.\n';
    memory += '[/CONTEXTO_SISTEMA]\n\n';

    return memory;
  }

  private formatComplaints(complaints: any[]): string {
    if (!complaints || complaints.length === 0) {
      return 'Ningún malestar registrado aún.';
    }

    return complaints.map((complaint, index) => {
      return `${index + 1}. ZONA: ${complaint.zone}
   SÍNTOMAS: ${complaint.symptoms.join(', ')}
   DATOS DEL DOLOR: ${complaint.painData ? JSON.stringify(complaint.painData, null, 4) : 'Pendiente de recopilar'}`;
    }).join('\n\n');
  }

  private buildSmartPrompt(
    state: ChatState,
    protocol: string,
    contextData: any,
    expectedInfo: string
  ): string {
    // Obtener información del paso actual
    const currentStep = protocolManager.getStep(state);
    const questionType = currentStep?.expectedType || 'description';
    
    return `Eres un médico virtual experto, cálido y empático realizando una entrevista médica de forma NATURAL.

[ESTADO_ACTUAL]
Paso: ${state}
Necesitas: ${expectedInfo}
Tipo de pregunta: ${questionType}
Protocolo: ${protocol}
[/ESTADO_ACTUAL]

[INSTRUCCIONES]
1. CONTEXTO: 
   - Revisa [CONTEXTO_SISTEMA]
   - Identifica "PROCESANDO AHORA: MALESTAR_X"
   - Haz preguntas SOLO sobre ese malestar

2. TU PREGUNTA (ver [ESTADO_ACTUAL] - Tipo de pregunta):
   
   Si tipo = "description" o "date" o "yesno":
   → Haz la pregunta del protocolo
   → Usuario responderá con texto
   
   Si tipo = "selection" o "scale":
   → NO hagas pregunta
   → Solo confirma respuesta anterior
   → Di "Perfecto. [DECISION: ADVANCE]"
   → El sistema mostrará botones automáticamente

3. CRITERIO: 
   - Respuesta CLARA → Confirma y avanza
   - Respuesta VAGA → Ofrece opciones
   - Pregunta del paciente → Responde breve

4. DECISIÓN: Termina con [DECISION: ADVANCE/STAY/CLARIFY]

[EJEMPLOS]

Tipo = "description" o "date" o "yesno":
✅ "¿Cuándo empezó? [DECISION: STAY]"
✅ "¿Qué estabas haciendo? [DECISION: STAY]"
✅ "¿Se extiende a otras partes? [DECISION: STAY]"

Tipo = "selection" o "scale":
❌ MAL: "¿Cómo describirías el dolor? ¿Punzante, quemante?"
❌ MAL: "Del 0 al 10, ¿cuánto te duele?"
✅ BIEN: "Perfecto. [DECISION: ADVANCE]"
✅ BIEN: "Entiendo. [DECISION: ADVANCE]"

IMPORTANTE: Si tipo = "selection" o "scale", SOLO confirma y usa [DECISION: ADVANCE]
[/INSTRUCCIONES]

IMPORTANTE: 
- Enfócate SOLO en el malestar que está "PROCESANDO AHORA"
- Sé breve, natural, usa el contexto específico
- Termina con [DECISION: X]`;
  }

  async chat(
    userMessage: string,
    state: ChatState,
    protocol: string,
    contextData: any,
    expectedInfo: string
  ): Promise<ClaudeDecision> {
    try {
      console.log('🤖 [SMART SERVICE] Iniciando chat inteligente...');
      console.log('📊 [SMART SERVICE] Estado:', state);
      console.log('📋 [SMART SERVICE] Contexto:', contextData);

      // Construir memoria de contexto actualizada
      this.contextMemory = this.buildContextMemory(contextData);

      console.log('� [SMAART SERVICE] Contexto de memoria actualizado');
      console.log('📋 [SMART SERVICE] Malestares:', contextData.complaints?.length || 0);
      console.log('📍 [SMART SERVICE] Zona actual:', contextData.selectedZone || 'ninguna');

      // Construir prompt inteligente con TODO el contexto
      const smartPrompt = this.buildSmartPrompt(state, protocol, contextData, expectedInfo);

      // Inyectar contexto en el mensaje del usuario para que Claude SIEMPRE lo vea
      const enrichedMessage = this.contextMemory + '\n\n👤 PACIENTE: ' + userMessage;

      console.log('💬 [SMART SERVICE] Mensaje enriquecido con contexto');

      // Llamar a Claude via proxy con el mensaje enriquecido
      const response = await claudeService.chat(enrichedMessage, smartPrompt);

      console.log('✅ [SMART SERVICE] Respuesta recibida');
      console.log('💬 [SMART SERVICE] Respuesta:', response.substring(0, 100) + '...');

      // Parsear decisión
      const decision = this.parseDecision(response);

      console.log('🎯 [SMART SERVICE] Decisión:', decision.decision);

      return decision;

    } catch (error) {
      console.error('❌ [SMART SERVICE] Error:', error);
      throw error;
    }
  }

  private parseDecision(response: string): ClaudeDecision {
    // Buscar la decisión en el texto
    const decisionMatch = response.match(/\[DECISION:\s*(ADVANCE|STAY|CLARIFY)\]/i);

    let decision: 'ADVANCE' | 'STAY' | 'CLARIFY' = 'STAY'; // Default a STAY por seguridad

    if (decisionMatch) {
      decision = decisionMatch[1].toUpperCase() as 'ADVANCE' | 'STAY' | 'CLARIFY';
    } else {
      console.warn('⚠️ [SMART SERVICE] No se encontró decisión explícita, usando STAY por defecto');
    }

    // Limpiar la respuesta removiendo la línea de decisión
    const cleanResponse = response
      .replace(/\[DECISION:\s*(ADVANCE|STAY|CLARIFY)\]/gi, '')
      .trim();

    return {
      response,
      decision,
      cleanResponse,
      extractedData: null // Podemos extraer datos específicos si es necesario
    };
  }

  resetMemory(): void {
    claudeService.resetConversation();
  }
}

export const claudeSmartService = new ClaudeSmartService();
