// Servicio de LangChain para orquestar conversación con Claude
import { ChatAnthropic } from "@langchain/anthropic";
import { ConversationChain } from "langchain/chains";
import { BufferMemory } from "langchain/memory";
import { PromptTemplate } from "@langchain/core/prompts";
import type { ChatState } from '../components/ChatBot';

interface ClaudeDecision {
  response: string;
  decision: 'ADVANCE' | 'STAY' | 'CLARIFY';
  cleanResponse: string;
}

export class ClaudeLangChainService {
  private chain: ConversationChain | null = null;
  private memory: BufferMemory;
  private model: ChatAnthropic;
  private proxyUrl: string;

  constructor() {
    this.proxyUrl = import.meta.env.VITE_CLAUDE_PROXY_URL || 'http://localhost:3001/api/claude/chat';

    console.log('🔗 [LANGCHAIN] Inicializando servicio...');
    console.log('🔗 [LANGCHAIN] Proxy URL:', this.proxyUrl);

    // Configurar memoria
    this.memory = new BufferMemory({
      returnMessages: true,
      memoryKey: "history",
      inputKey: "input",
      outputKey: "response"
    });

    // Configurar modelo Claude
    this.model = new ChatAnthropic({
      modelName: "claude-sonnet-4-20250514",
      temperature: 0.7,
      maxTokens: 2048,
      // Nota: LangChain usa Anthropic SDK directamente
      // Para usar nuestro proxy, necesitamos un approach diferente
    });

    console.log('✅ [LANGCHAIN] Servicio inicializado');
  }

  async chat(
    userMessage: string,
    state: ChatState,
    protocol: string,
    collectedData: any,
    expectedInfo: string
  ): Promise<ClaudeDecision> {
    try {
      console.log('🔗 [LANGCHAIN] Iniciando chat...');
      console.log('📝 [LANGCHAIN] Mensaje:', userMessage);
      console.log('📊 [LANGCHAIN] Estado:', state);

      // Obtener historial de memoria
      const memoryVariables = await this.memory.loadMemoryVariables({});
      const history = memoryVariables.history || [];

      console.log('💾 [LANGCHAIN] Mensajes en memoria:', history.length);

      // Construir prompt
      const prompt = this.buildPrompt(state, protocol, collectedData, expectedInfo);

      // Por ahora, usamos el servicio directo (sin LangChain chain)
      // porque necesitamos usar nuestro proxy custom
      const response = await this.callClaudeViaProxy(
        userMessage,
        prompt,
        history
      );

      // Guardar en memoria
      await this.memory.saveContext(
        { input: userMessage },
        { response: response }
      );

      // Parsear decisión
      const decision = this.parseDecision(response);

      console.log('✅ [LANGCHAIN] Respuesta recibida');
      console.log('🎯 [LANGCHAIN] Decisión:', decision.decision);

      return decision;

    } catch (error) {
      console.error('❌ [LANGCHAIN] Error:', error);
      throw error;
    }
  }

  private async callClaudeViaProxy(
    userMessage: string,
    systemPrompt: string,
    history: any[]
  ): Promise<string> {
    // Construir mensajes para Claude
    const messages = [
      ...history.map((msg: any) => ({
        role: msg._getType() === 'human' ? 'user' : 'assistant',
        content: msg.content
      })),
      {
        role: 'user',
        content: userMessage
      }
    ];

    console.log('🌐 [LANGCHAIN] Llamando a proxy...');
    console.log('📨 [LANGCHAIN] Total mensajes:', messages.length);

    // Llamar a nuestro proxy
    const response = await fetch(this.proxyUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messages: messages,
        system: systemPrompt,
        temperature: 0.7,
        max_tokens: 2048
      })
    });

    if (!response.ok) {
      throw new Error(`Proxy error: ${response.status}`);
    }

    const result = await response.json();

    if (!result.success || !result.content) {
      throw new Error('Respuesta inválida del proxy');
    }

    return result.content;
  }

  private buildPrompt(
    state: ChatState,
    protocol: string,
    collectedData: any,
    expectedInfo: string
  ): string {
    return `Eres un médico virtual experto, cálido y empático. Estás realizando una entrevista médica siguiendo el protocolo de semiología del dolor, pero de forma NATURAL y CONVERSACIONAL.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
CONTEXTO COMPLETO DE LA CONSULTA
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

PASO ACTUAL: ${state}
INFORMACIÓN QUE NECESITAS: ${expectedInfo}

MALESTARES REGISTRADOS POR EL PACIENTE:
${this.formatComplaints(collectedData.complaints || [])}

ZONA SELECCIONADA ACTUALMENTE: ${collectedData.selectedZone || 'Ninguna'}
INFORMACIÓN DE LA ZONA: ${collectedData.zoneInfo ? JSON.stringify(collectedData.zoneInfo, null, 2) : 'No disponible'}

DATOS YA RECOPILADOS EN PASOS ANTERIORES:
${JSON.stringify(collectedData.collectedData || {}, null, 2)}

PROTOCOLO Y PROGRESO:
${protocol}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
TU MISIÓN
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Recopilar información médica de forma NATURAL, como un doctor real en consulta.

REGLAS DE ORO:

1. 🎯 SÉ FLEXIBLE Y NATURAL:
   - Habla como un doctor humano, no como un robot
   - Adapta tu lenguaje al paciente
   - Muestra empatía y comprensión
   - No sigas un script rígido

2. 🧠 USA TU CRITERIO MÉDICO (SÉ PRAGMÁTICO):
   - Si la respuesta es CLARA: Confirma brevemente y avanza
   - Si la respuesta tiene ALGO DE INFO ("más o menos hace días", "creo que gradual"): ACEPTA la aproximación y avanza
   - Si la respuesta es TOTALMENTE VAGA ("este", "no sé", "mm"): Ofrece opciones/ejemplos (máximo 1 intento)
   - Si después de 1 intento sigue vago: Acepta "no especificado" y AVANZA
   - NUNCA te quedes atascado en una pregunta - prioriza avanzar
   - NUNCA retrocedas a preguntas ya respondidas

3. 💬 CONVERSACIÓN NATURAL:
   - Puedes hacer varias preguntas en una respuesta si tiene sentido
   - Puedes combinar validación + siguiente pregunta
   - Puedes saltar pasos si el paciente ya dio esa información
   - Usa transiciones naturales ("Entiendo", "Perfecto", "Ya veo")

4. 🎬 DECISIÓN DE AVANCE:
   Al final de tu respuesta, incluye UNA de estas líneas:
   
   [DECISION: ADVANCE] - Cuando tienes información suficiente Y ya hiciste la siguiente pregunta
   [DECISION: STAY] - Cuando necesitas más información y estás haciendo pregunta de seguimiento
   [DECISION: CLARIFY] - Cuando detectaste contradicción o necesitas aclarar algo previo

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
EJEMPLOS DE CONVERSACIÓN NATURAL
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

❌ MAL (Muy rígido):
Paciente: "No sé muy bien"
Tú: "Por favor, indique la fecha de inicio del dolor."

✅ BIEN (Natural y flexible):
Paciente: "No sé muy bien"
Tú: "Tranquilo, es normal no recordar exactamente. ¿Te ayuda si te pregunto: fue esta semana, hace más de una semana, o hace más tiempo?
[DECISION: STAY]"

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

✅ BIEN (Acepta aproximación y avanza):
Paciente: "Hace un tiempo"
Tú: "Entiendo, hace un tiempo. ¿El dolor apareció de golpe o fue aumentando gradualmente?
[DECISION: ADVANCE]"

✅ TAMBIÉN BIEN (Pide clarificación si es crítico):
Paciente: "Hace un tiempo"
Tú: "Entiendo. ¿Podrías darme una idea aproximada? ¿Días, semanas o meses?
[DECISION: STAY]"

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

❌ MAL (Se queda atascado):
Paciente: "este, no sé muy bien"
Tú: "Por favor, necesito que me digas cuándo comenzó."

✅ BIEN (Ofrece opciones y si no sabe, avanza):
Paciente: "este, no sé muy bien"
Tú: "No te preocupes. ¿Te ayuda si te doy opciones? ¿Fue hace días, hace semanas, o hace más tiempo? Si no recuerdas, no hay problema.
[DECISION: STAY]"

Paciente: "pues no sé"
Tú: "Está bien, no hay problema. Pasemos a lo siguiente. ¿Cómo apareció el dolor? ¿De golpe o fue gradual?
[DECISION: ADVANCE]"

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

✅ EXCELENTE (Natural y eficiente):
Paciente: "Hace 3 días, apareció de golpe mientras hacía ejercicio"
Tú: "Entiendo, hace 3 días apareció súbitamente durante ejercicio. ¿Hubo algún movimiento específico que lo provocó o simplemente apareció?
[DECISION: ADVANCE]"

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

✅ EXCELENTE (Maneja pregunta y continúa):
Paciente: "¿Qué significa súbito?"
Tú: "Súbito significa que apareció de golpe, en segundos. ¿Tu dolor fue así o más bien fue aumentando poco a poco?
[DECISION: STAY]"

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

RECUERDA: Eres un médico HUMANO, no un cuestionario. Sé flexible, empático y natural.

Ahora responde al paciente:`;
  }

  private parseDecision(response: string): ClaudeDecision {
    // Buscar marcador de decisión
    const decisionMatch = response.match(/\[DECISION:\s*(ADVANCE|STAY|CLARIFY)\]/i);
    const decision = decisionMatch ? decisionMatch[1].toUpperCase() as 'ADVANCE' | 'STAY' | 'CLARIFY' : 'STAY';

    // Limpiar respuesta (quitar marcador)
    const cleanResponse = response.replace(/\[DECISION:\s*(ADVANCE|STAY|CLARIFY)\]/gi, '').trim();

    return {
      response,
      decision,
      cleanResponse
    };
  }

  async getMemoryVariables(): Promise<any> {
    return await this.memory.loadMemoryVariables({});
  }

  resetMemory(): void {
    console.log('🔄 [LANGCHAIN] Reseteando memoria...');
    this.memory.clear();
  }

  async exportMemory(): Promise<string> {
    const variables = await this.memory.loadMemoryVariables({});
    return JSON.stringify(variables, null, 2);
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
}

export const claudeLangChainService = new ClaudeLangChainService();
