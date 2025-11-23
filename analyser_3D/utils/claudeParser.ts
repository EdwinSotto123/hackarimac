// Parser para decisiones de Claude

import type { ChatState } from '../components/ChatBot';
import type { ClaudeDecision } from '../types/flowControl';

export function parseClaudeResponse(
  response: string,
  currentState: ChatState
): ClaudeDecision {
  console.log('🔍 [PARSER] Parseando respuesta de Claude...');
  
  // Buscar marcador de decisión
  const decisionMatch = response.match(/\[DECISION:\s*(ADVANCE|STAY|CLARIFY)\]/i);
  const decision = decisionMatch 
    ? decisionMatch[1].toUpperCase() as 'ADVANCE' | 'STAY' | 'CLARIFY'
    : 'STAY'; // Default a STAY si no hay marcador

  console.log('🎯 [PARSER] Decisión detectada:', decision);

  // Limpiar respuesta (quitar marcador)
  const cleanResponse = response
    .replace(/\[DECISION:\s*(ADVANCE|STAY|CLARIFY)\]/gi, '')
    .trim();

  // Intentar extraer datos mencionados
  const extractedData = extractDataFromResponse(cleanResponse, currentState);

  // Determinar confianza basado en la longitud y claridad de la respuesta
  const confidence = determineConfidence(cleanResponse, decision);

  console.log('✅ [PARSER] Respuesta limpia:', cleanResponse.substring(0, 100) + '...');
  console.log('📊 [PARSER] Confianza:', confidence);

  return {
    response,
    decision,
    cleanResponse,
    extractedData,
    confidence
  };
}

function extractDataFromResponse(response: string, state: ChatState): any {
  // Intentar extraer información específica según el estado
  const lowerResponse = response.toLowerCase();

  // Extraer fechas
  if (state === 'waiting_pain_start_date') {
    const datePatterns = [
      /hace\s+(\d+)\s+(día|días|semana|semanas|mes|meses)/i,
      /(\d+)\s+(día|días|semana|semanas|mes|meses)/i,
    ];

    for (const pattern of datePatterns) {
      const match = response.match(pattern);
      if (match) {
        return {
          value: match[0],
          quantity: parseInt(match[1]),
          unit: match[2]
        };
      }
    }
  }

  // Extraer intensidad (números del 0-10)
  if (state.includes('intensity')) {
    const intensityMatch = response.match(/(\d+)\s*\/?\s*10|(\d+)\s*de\s*10/i);
    if (intensityMatch) {
      return {
        value: parseInt(intensityMatch[1] || intensityMatch[2]),
        scale: 10
      };
    }
  }

  // Extraer yes/no
  if (lowerResponse.includes('sí') || lowerResponse.includes('si ')) {
    return { value: 'yes' };
  }
  if (lowerResponse.includes('no')) {
    return { value: 'no' };
  }

  return null;
}

function determineConfidence(
  response: string,
  decision: 'ADVANCE' | 'STAY' | 'CLARIFY'
): 'high' | 'medium' | 'low' {
  // Si decidió avanzar, asumimos alta confianza
  if (decision === 'ADVANCE') {
    return 'high';
  }

  // Si decidió clarificar, confianza baja
  if (decision === 'CLARIFY') {
    return 'low';
  }

  // Para STAY, depende de la longitud de la respuesta
  // Respuestas más largas suelen indicar más explicación = menos confianza
  if (response.length > 200) {
    return 'low';
  } else if (response.length > 100) {
    return 'medium';
  }

  return 'medium';
}

export function shouldAdvanceState(decision: ClaudeDecision): boolean {
  return decision.decision === 'ADVANCE';
}

export function needsClarification(decision: ClaudeDecision): boolean {
  return decision.decision === 'CLARIFY';
}

export function shouldStay(decision: ClaudeDecision): boolean {
  return decision.decision === 'STAY';
}
