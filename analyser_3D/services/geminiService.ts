// Servicio para integración con Google Gemini API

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

interface MedicalRecommendation {
  topDiagnoses: Array<{
    diagnosis: string;
    probability: string;
    description: string;
  }>;
  recommendedTests: Array<{
    test: string;
    reason: string;
    urgency: 'urgent' | 'soon' | 'routine';
  }>;
  clinicRecommendations: Array<{
    specialty: string;
    clinicType: string;
    estimatedCopay: string;
    urgency: 'immediate' | 'this_week' | 'this_month';
  }>;
  redFlags: string[];
  generalAdvice: string;
}

export class GeminiService {
  private apiKey: string;
  // Usamos Gemini 1.5 Flash que es más rápido y tiene mejor cuota gratuita
  private modelName = 'gemini-2.5-pro'; 
  private apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${this.modelName}:generateContent`;
  private conversationHistory: Array<{ role: string; parts: Array<{ text: string }> }> = [];

  constructor() {
    this.apiKey = import.meta.env.VITE_GEMINI_API_KEY || '';
  }

  setApiKey(key: string) {
    this.apiKey = key;
  }

  resetConversation() {
    this.conversationHistory = [];
  }

  async chat(userMessage: string, systemContext?: string): Promise<string> {
    try {
      console.log(`🤖 [GEMINI DIRECTO] Iniciando chat con ${this.modelName}...`);

      if (!this.apiKey) {
        throw new Error('API Key de Gemini no configurada. Por favor revisa tu archivo .env');
      }

      // Agregar mensaje del usuario al historial
      this.conversationHistory.push({
        role: 'user',
        parts: [{ text: userMessage }]
      });

      // Construir el prompt completo con contexto
      const fullPrompt = systemContext
        ? `${systemContext}\n\nUsuario: ${userMessage}`
        : userMessage;

      const requestBody = {
        contents: [{
          role: 'user',
          parts: [{ text: fullPrompt }]
        }],
        generationConfig: {
          temperature: 0.7,
          topK: 40,
          topP: 0.95,
          maxOutputTokens: 8192,
        }
      };

      // Llamada directa a la API (sin proxy)
      const response = await fetch(`${this.apiUrl}?key=${this.apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ [GEMINI API] Error:', errorText);
        
        if (response.status === 429) {
             throw new Error('Cuota de API excedida. Por favor intenta más tarde o usa otra API Key.');
        }
        throw new Error(`Error de Gemini API: ${response.status}`);
      }

      const result = await response.json();
      
      if (result.candidates && result.candidates.length > 0) {
          const assistantMessage = result.candidates[0].content.parts[0].text;

          // Agregar respuesta al historial
          this.conversationHistory.push({
            role: 'model',
            parts: [{ text: assistantMessage }]
          });

          console.log('✅ [GEMINI API] Respuesta recibida');
          return assistantMessage;
      } else {
          throw new Error('Respuesta vacía de Gemini API');
      }

    } catch (error) {
      console.error('❌ [GEMINI SERVICE] Error:', error);
      throw error;
    }
  }

  async analyzePainAndRecommend(data: PainAnalysisData): Promise<MedicalRecommendation> {
    const prompt = this.buildAnalysisPrompt(data);

    try {
      console.log('🔍 [GEMINI] Analizando síntomas...');

      const response = await this.chat(
        prompt,
        'Eres un médico experto en diagnóstico y semiología. Analiza los síntomas y proporciona recomendaciones médicas detalladas en formato JSON.'
      );

      return this.parseGeminiResponse(response);

    } catch (error) {
      console.error('❌ [GEMINI] Error en análisis:', error);
      throw error;
    }
  }

  private buildAnalysisPrompt(data: PainAnalysisData): string {
    let prompt = `Eres un médico experto. Analiza la siguiente información clínica y proporciona un análisis completo.

IMPORTANTE: Responde ÚNICAMENTE en formato JSON con esta estructura exacta:
{
  "topDiagnoses": [
    {
      "diagnosis": "nombre del diagnóstico",
      "probability": "alta/media/baja",
      "description": "breve explicación"
    }
  ],
  "recommendedTests": [
    {
      "test": "nombre del examen",
      "reason": "por qué es necesario",
      "urgency": "urgent/soon/routine"
    }
  ],
  "clinicRecommendations": [
    {
      "specialty": "especialidad médica",
      "clinicType": "tipo de clínica",
      "estimatedCopay": "rango de copago estimado",
      "urgency": "immediate/this_week/this_month"
    }
  ],
  "redFlags": ["lista de signos de alarma"],
  "generalAdvice": "consejos generales"
}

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

        if (pd.startDate || pd.onsetType) {
          prompt += `\n🕐 APARICIÓN:\n`;
          if (pd.startDate) prompt += `   • Inicio: ${pd.startDate}\n`;
          if (pd.onsetType) prompt += `   • Forma: ${pd.onsetType}\n`;
          if (pd.trigger) prompt += `   • Desencadenante: ${pd.trigger}\n`;
          if (pd.evolution) prompt += `   • Evolución: ${pd.evolution}\n`;
        }

        if (pd.painQuality && pd.painQuality.length > 0) {
          prompt += `\n🔥 CARACTERÍSTICAS:\n`;
          prompt += `   • Calidad: ${pd.painQuality.join(', ')}\n`;
          if (pd.rhythm) prompt += `   • Ritmo: ${pd.rhythm}\n`;
        }

        if (pd.intensityCurrent !== undefined) {
          prompt += `\n📊 INTENSIDAD:\n`;
          prompt += `   • Actual: ${pd.intensityCurrent}/10\n`;
          if (pd.intensityMax !== undefined) prompt += `   • Máxima: ${pd.intensityMax}/10\n`;
        }

        if (pd.aggravatingFactors || pd.relievingFactors) {
          prompt += `\n⚖️ FACTORES:\n`;
          if (pd.aggravatingFactors) prompt += `   • Agrava: ${pd.aggravatingFactors}\n`;
          if (pd.relievingFactors) prompt += `   • Alivia: ${pd.relievingFactors}\n`;
        }
      }

      prompt += `\n`;
    });

    prompt += `\n═══════════════════════════════════════════════════════\n`;
    prompt += `ANÁLISIS REQUERIDO\n`;
    prompt += `═══════════════════════════════════════════════════════\n\n`;
    prompt += `Proporciona:\n\n`;
    prompt += `1. TOP 3-5 DIAGNÓSTICOS MÁS PROBABLES con probabilidad y descripción\n`;
    prompt += `2. EXÁMENES MÉDICOS RECOMENDADOS con razón y urgencia\n`;
    prompt += `3. RECOMENDACIONES DE CLÍNICAS:\n`;
    prompt += `   - Especialidad médica necesaria\n`;
    prompt += `   - Tipo de clínica (hospital, clínica especializada, centro médico)\n`;
    prompt += `   - Copago estimado en USD (ej: "$50-100", "$100-200", "$200-500")\n`;
    prompt += `   - Urgencia de la consulta\n`;
    prompt += `4. SIGNOS DE ALARMA identificados\n`;
    prompt += `5. CONSEJOS GENERALES\n\n`;
    prompt += `Responde ÚNICAMENTE en formato JSON válido.`;

    return prompt;
  }

  private parseGeminiResponse(text: string): MedicalRecommendation {
    try {
      // Intentar extraer JSON del texto
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return parsed;
      }

      // Si no hay JSON, crear respuesta estructurada básica
      console.warn('⚠️ [GEMINI] No se encontró JSON, creando respuesta por defecto');
      return {
        topDiagnoses: [
          {
            diagnosis: 'Análisis pendiente',
            probability: 'media',
            description: 'Se requiere evaluación médica presencial para diagnóstico preciso'
          }
        ],
        recommendedTests: [
          {
            test: 'Evaluación médica general',
            reason: 'Determinar necesidad de estudios específicos',
            urgency: 'soon'
          }
        ],
        clinicRecommendations: [
          {
            specialty: 'Medicina General',
            clinicType: 'Centro médico o clínica',
            estimatedCopay: '$50-100',
            urgency: 'this_week'
          }
        ],
        redFlags: ['Consulta médica recomendada'],
        generalAdvice: text
      };

    } catch (error) {
      console.error('❌ [GEMINI] Error parseando respuesta:', error);
      throw new Error('Error al procesar la respuesta del análisis');
    }
  }
}

export const geminiService = new GeminiService();
