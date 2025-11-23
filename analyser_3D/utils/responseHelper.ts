// Helper para manejar respuestas vagas y ofrecer ayuda

import type { ChatState } from '../components/ChatBot';

interface HelpOption {
  text: string;
  value: string;
}

export function isVagueResponse(response: string): boolean {
  const lowerResponse = response.toLowerCase().trim();
  
  // Solo considerar TOTALMENTE vago si es muy corto y sin información
  const totallyVaguePatterns = [
    /^(este|eh|mm|mmm|pues|bueno)$/,
    /^no\s+(sé|se)$/,
    /^no\s+muy\s+bien$/,
    /^no\s+se\s+muy\s+bien$/,
    /^este,?\s+no\s+(sé|se)\s*(muy\s+bien)?$/
  ];

  // Si tiene algo de información, NO es vago
  const hasInfo = [
    /hace\s+\d+/,  // "hace 3 días"
    /\d+\s+(día|días|semana|semanas|mes|meses)/,  // "3 días"
    /(gradual|súbito|brusco|progresivo)/,  // tipos de inicio
    /(punzante|opresivo|quemante|eléctrico)/,  // tipos de dolor
    /\d+/,  // cualquier número
    /(sí|si|no)\s/,  // respuestas definitivas
    /(más|menos)\s+(o\s+menos)?\s+\d+/  // "más o menos 5"
  ].some(pattern => pattern.test(lowerResponse));

  if (hasInfo) {
    return false;  // Tiene información, no es vago
  }

  return totallyVaguePatterns.some(pattern => pattern.test(lowerResponse));
}

export function getHelpOptions(state: ChatState, attemptCount: number = 1): HelpOption[] {
  // Solo ofrecer opciones después del primer intento vago
  if (attemptCount < 1) {
    return [];
  }

  switch (state) {
    case 'waiting_pain_start_date':
      return [
        { text: 'Hace días (1-7 días)', value: 'hace pocos días' },
        { text: 'Hace semanas (1-4 semanas)', value: 'hace algunas semanas' },
        { text: 'Hace meses (1+ meses)', value: 'hace meses' },
        { text: 'No recuerdo exactamente', value: 'no recuerdo exactamente' }
      ];

    case 'waiting_pain_onset_type':
      return [
        { text: 'Súbito (apareció de golpe)', value: 'súbito' },
        { text: 'Gradual (fue aumentando)', value: 'gradual' },
        { text: 'No estoy seguro', value: 'no estoy seguro' }
      ];

    case 'waiting_pain_quality':
      return [
        { text: 'Punzante (como pinchazos)', value: 'punzante' },
        { text: 'Opresivo (como si apretaran)', value: 'opresivo' },
        { text: 'Quemante (como ardor)', value: 'quemante' },
        { text: 'Eléctrico (como corriente)', value: 'eléctrico' },
        { text: 'Pulsátil (como latidos)', value: 'pulsátil' },
        { text: 'Otro tipo', value: 'otro tipo' }
      ];

    case 'waiting_pain_intensity_current':
    case 'waiting_pain_intensity_max':
      return [
        { text: 'Leve (1-3)', value: '2' },
        { text: 'Moderado (4-6)', value: '5' },
        { text: 'Intenso (7-8)', value: '7' },
        { text: 'Muy intenso (9-10)', value: '9' }
      ];

    case 'waiting_previous_episodes':
    case 'waiting_radiation':
      return [
        { text: 'Sí', value: 'sí' },
        { text: 'No', value: 'no' },
        { text: 'No estoy seguro', value: 'no estoy seguro' }
      ];

    case 'waiting_pain_rhythm':
      return [
        { text: 'Constante (no para)', value: 'constante' },
        { text: 'Va y viene', value: 'va y viene' },
        { text: 'Por episodios', value: 'por episodios' }
      ];

    default:
      return [
        { text: 'No estoy seguro', value: 'no estoy seguro' },
        { text: 'Prefiero no especificar', value: 'prefiero no especificar' }
      ];
  }
}

export function shouldOfferMultipleChoice(attemptCount: number): boolean {
  // Ofrecer opciones después del primer intento vago
  return attemptCount >= 1;
}

export function trackVagueResponse(state: ChatState, response: string): void {
  // Para métricas futuras
  console.log(`📊 [METRICS] Respuesta vaga en ${state}: "${response}"`);
}
