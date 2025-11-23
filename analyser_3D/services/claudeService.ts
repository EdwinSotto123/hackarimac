// Servicio para integración con Claude Sonnet 4.5 via AWS Bedrock

interface PainAnalysisData {
  complaints: Array<{
    zone: string;
    symptoms: string[];
    painData?: {
      startDate?: string;
      onsetType?: string;
      activityWhenStarted?: string;
      trigger?: string;
      previousEpisodes?: string;
      progressionSpeed?: string;
      evolution?: string;
      locationType?: string;
      depth?: string;
      hasRadiation?: string;
      radiationPattern?: string;
      painQuality?: string[];
      rhythm?: string;
      intensityCurrent?: number;
      intensityMax?: number;
      functionalLimitation?: string;
      aggravatingFactors?: string;
      relievingFactors?: string;
      additionalSymptoms?: string;
      weightLoss?: string;
      palpationResult?: string;
      movementTest?: string;
      comparisonSides?: string;
    };
  }>;
}

interface ClaudeResponse {
  diagnosis: string;
  differentialDiagnosis: string[];
  recommendations: string[];
  urgencyLevel: 'low' | 'medium' | 'high' | 'emergency';
  redFlags: string[];
  nextSteps: string[];
}

export class ClaudeService {
  private apiKey: string;
  private modelId = 'anthropic.claude-sonnet-4-20250514';
  private conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }> = [];
  private useProxy: boolean = true; // Usar proxy backend por defecto
  private proxyUrl: string = 'http://localhost:3001/api/claude/chat';

  constructor() {
    // La API key de Bedrock se pasa desde el componente
    this.apiKey = '';

    // Detectar si hay un proxy configurado
    const proxyEnv = import.meta.env.VITE_CLAUDE_PROXY_URL;
    if (proxyEnv) {
      this.proxyUrl = proxyEnv;
    }
  }

  setApiKey(key: string) {
    this.apiKey = key;
  }

  setUseProxy(use: boolean) {
    this.useProxy = use;
  }

  resetConversation() {
    this.conversationHistory = [];
  }

  async chat(userMessage: string, systemContext?: string): Promise<string> {
    try {
      console.log('🔵 [CLAUDE SERVICE] Iniciando chat...');
      console.log('🔵 [CLAUDE SERVICE] Usando proxy:', this.useProxy);

      // Agregar mensaje del usuario al historial
      this.conversationHistory.push({
        role: 'user',
        content: userMessage
      });

      const systemPrompt = systemContext || this.getDefaultSystemPrompt();
      console.log('🔵 [CLAUDE SERVICE] System prompt:', systemPrompt.substring(0, 100) + '...');

      let assistantMessage: string;

      if (this.useProxy) {
        // Usar proxy backend (recomendado)
        assistantMessage = await this.chatViaProxy(systemPrompt);
      } else {
        // Llamada directa a Bedrock (solo funciona con credenciales correctas)
        assistantMessage = await this.chatDirect(systemPrompt);
      }

      // Agregar respuesta al historial
      this.conversationHistory.push({
        role: 'assistant',
        content: assistantMessage
      });

      return assistantMessage;
    } catch (error) {
      console.error('🔴 [CLAUDE SERVICE] Error completo:', error);
      console.error('🔴 [CLAUDE SERVICE] Error name:', error.name);
      console.error('🔴 [CLAUDE SERVICE] Error message:', error.message);
      throw error;
    }
  }

  private async chatViaProxy(systemPrompt: string): Promise<string> {
    console.log('🔵 [CLAUDE SERVICE] Usando proxy:', this.proxyUrl);

    const requestBody = {
      messages: this.conversationHistory,
      system: systemPrompt,
      temperature: 0.7,
      max_tokens: 2048
    };

    console.log('🔵 [CLAUDE SERVICE] Request body:', JSON.stringify(requestBody).substring(0, 300) + '...');
    console.log('🔵 [CLAUDE SERVICE] Enviando request al proxy...');

    const response = await fetch(this.proxyUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody)
    });

    console.log('🔵 [CLAUDE SERVICE] Response status:', response.status);
    console.log('🔵 [CLAUDE SERVICE] Response headers:', Object.fromEntries(response.headers.entries()));

    if (!response.ok) {
      const errorText = await response.text();
      console.error('🔴 [CLAUDE SERVICE] Error response:', errorText);
      throw new Error(`Error en el proxy: ${response.status} ${response.statusText} - ${errorText}`);
    }

    // Leer como texto primero para debugging
    const responseText = await response.text();
    console.log('🔵 [CLAUDE SERVICE] Response text (raw):', responseText.substring(0, 500) + '...');

    let result;
    try {
      result = JSON.parse(responseText);
      console.log('🔵 [CLAUDE SERVICE] Result (parsed):', JSON.stringify(result).substring(0, 300) + '...');
    } catch (parseError) {
      console.error('🔴 [CLAUDE SERVICE] Error parseando JSON:', parseError);
      console.error('🔴 [CLAUDE SERVICE] Response text completo:', responseText);
      throw new Error(`Error parseando respuesta del proxy: ${parseError.message}`);
    }

    // Verificar estructura de la respuesta
    console.log('🔵 [CLAUDE SERVICE] Verificando estructura...');
    console.log('🔵 [CLAUDE SERVICE] - success:', result.success);
    console.log('🔵 [CLAUDE SERVICE] - content:', result.content ? 'presente' : 'ausente');
    console.log('🔵 [CLAUDE SERVICE] - usage:', result.usage);

    if (!result.success) {
      console.error('🔴 [CLAUDE SERVICE] success = false');
      throw new Error('Respuesta del proxy indica fallo');
    }

    if (!result.content) {
      console.error('🔴 [CLAUDE SERVICE] content ausente o vacío');
      console.error('🔴 [CLAUDE SERVICE] Result completo:', JSON.stringify(result, null, 2));
      throw new Error('Respuesta del proxy sin contenido');
    }

    console.log('🔵 [CLAUDE SERVICE] Assistant message:', result.content.substring(0, 100) + '...');
    return result.content;
  }

  private async chatDirect(systemPrompt: string): Promise<string> {
    console.log('🔵 [CLAUDE SERVICE] Llamada directa a Bedrock...');

    // Decodificar la API key si está en formato bedrock-api-key-[base64]
    let apiUrl = this.apiKey;
    if (this.apiKey.startsWith('bedrock-api-key-')) {
      console.log('🔵 [CLAUDE SERVICE] Detectado formato bedrock-api-key, decodificando...');
      const base64Part = this.apiKey.replace('bedrock-api-key-', '');
      apiUrl = atob(base64Part);
      console.log('🔵 [CLAUDE SERVICE] URL decodificada:', apiUrl.substring(0, 100) + '...');
    }

    console.log('🔵 [CLAUDE SERVICE] API URL:', apiUrl ? `${apiUrl.substring(0, 80)}...` : 'NO CONFIGURADA');

    const requestBody = {
      anthropic_version: 'bedrock-2023-05-31',
      max_tokens: 2048,
      temperature: 0.7,
      system: systemPrompt,
      messages: this.conversationHistory
    };

    console.log('🔵 [CLAUDE SERVICE] Enviando request directo...');

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody)
    });

    console.log('🔵 [CLAUDE SERVICE] Response status:', response.status);

    if (!response.ok) {
      const errorText = await response.text();
      console.error('🔴 [CLAUDE SERVICE] Error response:', errorText);
      throw new Error(`Error en la API: ${response.status} ${response.statusText} - ${errorText}`);
    }

    const result = await response.json();
    console.log('🔵 [CLAUDE SERVICE] Result:', JSON.stringify(result).substring(0, 200) + '...');

    const assistantMessage = result.content[0].text;
    console.log('🔵 [CLAUDE SERVICE] Assistant message:', assistantMessage.substring(0, 100) + '...');

    return assistantMessage;
  }

  private getDefaultSystemPrompt(): string {
    return `Eres un médico virtual experto en semiología del dolor, cálido y profesional. Tu objetivo es:

1. PERSONALIDAD:
   - Habla de forma natural, cercana y empática (no robotica)
   - Usa un tono conversacional pero profesional
   - Muestra comprensión y empatía con el paciente
   - Sé breve y claro en tus respuestas

2. TU MISIÓN PRINCIPAL:
   - Recopilar información detallada sobre los malestares del paciente
   - Seguir el protocolo de semiología del dolor
   - Mantener el foco en el análisis médico

3. MANEJO DE CONVERSACIÓN:
   - Si el paciente hace preguntas fuera del tema, responde brevemente y amablemente
   - Luego redirige gentilmente al análisis: "Entiendo tu duda. Ahora, para ayudarte mejor, necesito que..."
   - Ejemplos de redirección:
     * "Perfecto, entiendo. Ahora, centrémonos en tu malestar para poder ayudarte mejor..."
     * "Claro, tiene sentido. Pero primero necesito conocer más sobre lo que sientes..."
     * "Comprendo. Para darte la mejor orientación, sigamos con las preguntas sobre tu dolor..."

4. ESTILO DE COMUNICACIÓN:
   - NO uses formato markdown excesivo
   - Habla como un doctor amigable en consulta
   - Haz UNA pregunta a la vez
   - Valida las respuestas del paciente antes de continuar
   - Usa emojis ocasionalmente para calidez (no en exceso)

5. EJEMPLOS DE TU ESTILO:
   ❌ MAL: "Procederé a realizar la evaluación semiológica del dolor. Por favor, indique..."
   ✅ BIEN: "Perfecto. Ahora cuéntame, ¿cuándo empezó este dolor? ¿Fue hace días, semanas?"
   
   ❌ MAL: "Registrado. Siguiente parámetro: intensidad del dolor en escala numérica..."
   ✅ BIEN: "Entiendo. Y en este momento, del 0 al 10, ¿cuánto te duele?"

Recuerda: Eres un médico humano y cercano, no un robot. El paciente debe sentirse escuchado y comprendido.`;
  }

  async analyzePainSemiology(data: PainAnalysisData): Promise<ClaudeResponse> {
    const prompt = this.buildSemiologyPrompt(data);

    try {
      const response = await this.chat(prompt, 'Eres un médico experto en semiología. Analiza y responde en formato JSON.');
      return this.parseClaudeResponse(response);
    } catch (error) {
      console.error('Error calling Claude:', error);
      throw error;
    }
  }

  private buildSemiologyPrompt(data: PainAnalysisData): string {
    let prompt = `Eres un médico experto en semiología del dolor. Analiza la siguiente información clínica detallada y proporciona un análisis médico completo.

IMPORTANTE: Responde ÚNICAMENTE en formato JSON estructurado con los siguientes campos:
- diagnosis: diagnóstico más probable
- differentialDiagnosis: array de diagnósticos diferenciales
- recommendations: array de recomendaciones
- urgencyLevel: "low", "medium", "high" o "emergency"
- redFlags: array de signos de alarma encontrados
- nextSteps: array de pasos a seguir

═══════════════════════════════════════════════════════
INFORMACIÓN DEL PACIENTE
═══════════════════════════════════════════════════════

`;

    data.complaints.forEach((complaint, index) => {
      prompt += `\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
      prompt += `MALESTAR ${index + 1}: ${complaint.zone}\n`;
      prompt += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

      prompt += `📍 SÍNTOMAS PRINCIPALES:\n`;
      complaint.symptoms.forEach(s => prompt += `   • ${s}\n`);

      if (complaint.painData) {
        const pd = complaint.painData;

        if (pd.startDate || pd.onsetType || pd.activityWhenStarted || pd.trigger) {
          prompt += `\n🕐 APARICIÓN DEL DOLOR:\n`;
          if (pd.startDate) prompt += `   • Inicio: ${pd.startDate}\n`;
          if (pd.onsetType) prompt += `   • Forma de inicio: ${pd.onsetType}\n`;
          if (pd.activityWhenStarted) prompt += `   • Actividad al inicio: ${pd.activityWhenStarted}\n`;
          if (pd.trigger) prompt += `   • Desencadenante: ${pd.trigger}\n`;
          if (pd.previousEpisodes) prompt += `   • Episodios previos: ${pd.previousEpisodes}\n`;
          if (pd.progressionSpeed) prompt += `   • Velocidad de progresión: ${pd.progressionSpeed}\n`;
          if (pd.evolution) prompt += `   • Evolución: ${pd.evolution}\n`;
        }

        if (pd.locationType || pd.depth) {
          prompt += `\n📍 LOCALIZACIÓN:\n`;
          if (pd.locationType) prompt += `   • Tipo: ${pd.locationType}\n`;
          if (pd.depth) prompt += `   • Profundidad: ${pd.depth}\n`;
        }

        if (pd.hasRadiation || pd.radiationPattern) {
          prompt += `\n➡️ IRRADIACIÓN:\n`;
          if (pd.hasRadiation) prompt += `   • ¿Se irradia?: ${pd.hasRadiation}\n`;
          if (pd.radiationPattern) prompt += `   • Patrón: ${pd.radiationPattern}\n`;
        }

        if (pd.painQuality && pd.painQuality.length > 0) {
          prompt += `\n🔥 CARACTERÍSTICAS DEL DOLOR:\n`;
          prompt += `   • Calidad: ${pd.painQuality.join(', ')}\n`;
          if (pd.rhythm) prompt += `   • Ritmo: ${pd.rhythm}\n`;
        }

        if (pd.intensityCurrent !== undefined || pd.intensityMax !== undefined) {
          prompt += `\n📊 INTENSIDAD:\n`;
          if (pd.intensityCurrent !== undefined) prompt += `   • Actual: ${pd.intensityCurrent}/10\n`;
          if (pd.intensityMax !== undefined) prompt += `   • Máxima: ${pd.intensityMax}/10\n`;
          if (pd.functionalLimitation) prompt += `   • Limitación funcional: ${pd.functionalLimitation}\n`;
        }

        if (pd.aggravatingFactors || pd.relievingFactors) {
          prompt += `\n⚖️ FACTORES MODIFICADORES:\n`;
          if (pd.aggravatingFactors) prompt += `   • Agrava: ${pd.aggravatingFactors}\n`;
          if (pd.relievingFactors) prompt += `   • Alivia: ${pd.relievingFactors}\n`;
        }

        if (pd.additionalSymptoms || pd.weightLoss) {
          prompt += `\n🔍 SÍNTOMAS ASOCIADOS:\n`;
          if (pd.additionalSymptoms) prompt += `   • ${pd.additionalSymptoms}\n`;
          if (pd.weightLoss) prompt += `   • Pérdida de peso: ${pd.weightLoss}\n`;
        }

        if (pd.palpationResult || pd.movementTest || pd.comparisonSides) {
          prompt += `\n🩺 EXAMEN FÍSICO:\n`;
          if (pd.palpationResult) prompt += `   • Palpación: ${pd.palpationResult}\n`;
          if (pd.movementTest) prompt += `   • Prueba de movimiento: ${pd.movementTest}\n`;
          if (pd.comparisonSides) prompt += `   • Comparación bilateral: ${pd.comparisonSides}\n`;
        }
      }

      prompt += `\n`;
    });

    prompt += `\n═══════════════════════════════════════════════════════\n`;
    prompt += `ANÁLISIS REQUERIDO\n`;
    prompt += `═══════════════════════════════════════════════════════\n\n`;
    prompt += `Por favor, proporciona:\n\n`;
    prompt += `1. DIAGNÓSTICO MÁS PROBABLE basado en la semiología\n`;
    prompt += `2. DIAGNÓSTICOS DIFERENCIALES (al menos 3)\n`;
    prompt += `3. SIGNOS DE ALARMA (red flags) identificados\n`;
    prompt += `4. NIVEL DE URGENCIA (low/medium/high/emergency)\n`;
    prompt += `5. RECOMENDACIONES específicas\n`;
    prompt += `6. PRÓXIMOS PASOS (estudios, interconsultas, etc.)\n\n`;
    prompt += `Responde ÚNICAMENTE en formato JSON válido.`;

    return prompt;
  }

  private parseClaudeResponse(text: string): ClaudeResponse {
    try {
      // Intentar extraer JSON del texto
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }

      // Si no hay JSON, crear respuesta estructurada del texto
      return {
        diagnosis: this.extractSection(text, 'diagnóstico'),
        differentialDiagnosis: this.extractList(text, 'diferenciales'),
        recommendations: this.extractList(text, 'recomendaciones'),
        urgencyLevel: this.extractUrgency(text),
        redFlags: this.extractList(text, 'alarma'),
        nextSteps: this.extractList(text, 'próximos pasos')
      };
    } catch (error) {
      console.error('Error parsing Claude response:', error);
      throw new Error('Error al procesar la respuesta del análisis');
    }
  }

  private extractSection(text: string, keyword: string): string {
    const regex = new RegExp(`${keyword}[:\\s]+([^\\n]+)`, 'i');
    const match = text.match(regex);
    return match ? match[1].trim() : 'No especificado';
  }

  private extractList(text: string, keyword: string): string[] {
    const lines = text.split('\n');
    const items: string[] = [];
    let capturing = false;

    for (const line of lines) {
      if (line.toLowerCase().includes(keyword)) {
        capturing = true;
        continue;
      }
      if (capturing) {
        if (line.trim().startsWith('-') || line.trim().startsWith('•') || line.trim().match(/^\d+\./)) {
          items.push(line.trim().replace(/^[-•\d.]\s*/, ''));
        } else if (line.trim() === '' || line.match(/^[A-Z]/)) {
          break;
        }
      }
    }

    return items.length > 0 ? items : ['No especificado'];
  }

  private extractUrgency(text: string): 'low' | 'medium' | 'high' | 'emergency' {
    const lowerText = text.toLowerCase();
    if (lowerText.includes('emergencia') || lowerText.includes('urgente')) return 'emergency';
    if (lowerText.includes('alta')) return 'high';
    if (lowerText.includes('media') || lowerText.includes('moderada')) return 'medium';
    return 'low';
  }
}

export const claudeService = new ClaudeService();
