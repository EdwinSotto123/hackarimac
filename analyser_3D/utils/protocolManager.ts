// Protocol Manager - Define el protocolo completo de semiología del dolor

import type { ChatState } from '../components/ChatBot';
import type { ProtocolStep } from '../types/flowControl';

export const PROTOCOL_STEPS: ProtocolStep[] = [
    {
        state: 'waiting_pain_start_date',
        question: '¿Cuándo comenzó este malestar?',
        expectedType: 'date',
        expectedInfo: 'Fecha de inicio (días, semanas, meses atrás)',
        nextState: 'waiting_pain_onset_type',
        examples: ['Hace 3 días', 'Hace una semana', 'Hace 2 meses']
    },
    {
        state: 'waiting_pain_onset_type',
        question: '¿El dolor apareció de golpe o gradualmente?',
        expectedType: 'selection',
        expectedInfo: 'Tipo de inicio: súbito/brusco o gradual/progresivo',
        nextState: 'waiting_activity_when_started',
        examples: ['Súbito', 'Gradual', 'De golpe', 'Poco a poco']
    },
    {
        state: 'waiting_activity_when_started',
        question: '¿Qué estabas haciendo cuando comenzó?',
        expectedType: 'description',
        expectedInfo: 'Actividad al momento del inicio',
        nextState: 'waiting_trigger',
        examples: ['En reposo', 'Caminando', 'Haciendo ejercicio', 'Durmiendo']
    },
    {
        state: 'waiting_trigger',
        question: '¿Hubo algo específico que lo provocó?',
        expectedType: 'description',
        expectedInfo: 'Desencadenante o factor precipitante',
        nextState: 'waiting_previous_episodes',
        examples: ['Comida grasa', 'Estrés', 'Golpe', 'Nada en particular']
    },
    {
        state: 'waiting_previous_episodes',
        question: '¿Te ha pasado antes este mismo dolor?',
        expectedType: 'yesno',
        expectedInfo: 'Episodios previos similares',
        nextState: 'waiting_progression_speed',
        examples: ['Sí', 'No', 'Una vez hace tiempo']
    },
    {
        state: 'waiting_progression_speed',
        question: '¿Qué tan rápido llegó el dolor a su punto más intenso?',
        expectedType: 'selection',
        expectedInfo: 'Velocidad de progresión',
        nextState: 'waiting_evolution',
        examples: ['Minutos', 'Horas', 'Días']
    },
    {
        state: 'waiting_evolution',
        question: '¿Cómo ha cambiado el dolor desde que empezó?',
        expectedType: 'selection',
        expectedInfo: 'Evolución del dolor',
        nextState: 'waiting_pain_location_type',
        examples: ['Ha empeorado', 'Ha mejorado', 'Sigue igual', 'Cambió de lugar']
    },
    {
        state: 'waiting_pain_location_type',
        question: '¿Puedes señalar el dolor con un dedo o es una zona amplia?',
        expectedType: 'selection',
        expectedInfo: 'Tipo de localización',
        nextState: 'waiting_pain_depth',
        examples: ['Puntual', 'Zona amplia', 'Difuso']
    },
    {
        state: 'waiting_pain_depth',
        question: '¿El dolor es superficial o profundo?',
        expectedType: 'selection',
        expectedInfo: 'Profundidad del dolor',
        nextState: 'waiting_radiation',
        examples: ['Superficial', 'Profundo']
    },
    {
        state: 'waiting_radiation',
        question: '¿El dolor se extiende hacia otras partes?',
        expectedType: 'yesno',
        expectedInfo: 'Presencia de irradiación',
        nextState: 'waiting_pain_quality',
        examples: ['Sí', 'No']
    },
    {
        state: 'waiting_pain_quality',
        question: '¿Cómo describirías el tipo de dolor?',
        expectedType: 'selection',
        expectedInfo: 'Calidad del dolor',
        nextState: 'waiting_pain_rhythm',
        examples: ['Punzante', 'Opresivo', 'Quemante', 'Eléctrico']
    },
    {
        state: 'waiting_pain_rhythm',
        question: '¿El dolor es constante o va y viene?',
        expectedType: 'selection',
        expectedInfo: 'Ritmo del dolor',
        nextState: 'waiting_pain_intensity_current',
        examples: ['Constante', 'Va y viene', 'Por episodios']
    },
    {
        state: 'waiting_pain_intensity_current',
        question: 'Del 0 al 10, ¿cuánto te duele ahora?',
        expectedType: 'scale',
        expectedInfo: 'Intensidad actual (0-10)',
        nextState: 'waiting_pain_intensity_max',
        examples: ['5', '7', '8/10']
    },
    {
        state: 'waiting_pain_intensity_max',
        question: '¿Cuál ha sido la intensidad máxima?',
        expectedType: 'scale',
        expectedInfo: 'Intensidad máxima (0-10)',
        nextState: 'waiting_functional_limitation',
        examples: ['8', '9', '10/10']
    },
    {
        state: 'waiting_functional_limitation',
        question: '¿Te impide hacer tus actividades normales?',
        expectedType: 'description',
        expectedInfo: 'Limitación funcional',
        nextState: 'waiting_aggravating_factors',
        examples: ['No puedo caminar', 'Me cuesta respirar', 'No me deja dormir']
    },
    {
        state: 'waiting_aggravating_factors',
        question: '¿Qué hace que el dolor empeore?',
        expectedType: 'description',
        expectedInfo: 'Factores agravantes',
        nextState: 'waiting_relieving_factors',
        examples: ['Movimiento', 'Respirar profundo', 'Comer', 'Toser']
    },
    {
        state: 'waiting_relieving_factors',
        question: '¿Qué hace que el dolor mejore?',
        expectedType: 'description',
        expectedInfo: 'Factores que alivian',
        nextState: 'waiting_additional_symptoms',
        examples: ['Reposo', 'Calor', 'Medicamentos', 'Nada']
    },
    {
        state: 'waiting_additional_symptoms',
        question: '¿Tienes otros síntomas junto con el dolor?',
        expectedType: 'description',
        expectedInfo: 'Síntomas asociados',
        nextState: 'waiting_weight_loss',
        examples: ['Náuseas', 'Fiebre', 'Mareos', 'Ninguno']
    },
    {
        state: 'waiting_weight_loss',
        question: '¿Has perdido peso sin intentarlo?',
        expectedType: 'yesno',
        expectedInfo: 'Pérdida de peso involuntaria',
        nextState: 'physical_examination_instructions',
        examples: ['Sí', 'No', 'Un poco']
    }
];

export class ProtocolManager {
    private steps: Map<ChatState, ProtocolStep>;

    constructor() {
        this.steps = new Map();
        PROTOCOL_STEPS.forEach(step => {
            this.steps.set(step.state, step);
        });
    }

    getStep(state: ChatState): ProtocolStep | undefined {
        return this.steps.get(state);
    }

    getNextState(currentState: ChatState): ChatState | undefined {
        const step = this.steps.get(currentState);
        return step?.nextState;
    }

    getExpectedInfo(state: ChatState): string {
        const step = this.steps.get(state);
        return step?.expectedInfo || 'Información del paciente';
    }

    getProtocolSummary(): string {
        return PROTOCOL_STEPS.map((step, index) =>
            `${index + 1}. ${step.question} (${step.expectedInfo})`
        ).join('\n');
    }

    getProtocolContext(currentState: ChatState): string {
        const currentIndex = PROTOCOL_STEPS.findIndex(s => s.state === currentState);
        if (currentIndex === -1) return '';

        const current = PROTOCOL_STEPS[currentIndex];
        const next = PROTOCOL_STEPS[currentIndex + 1];
        const completed = PROTOCOL_STEPS.slice(0, currentIndex);

        return `
PASO ACTUAL (${currentIndex + 1}/${PROTOCOL_STEPS.length}):
${current.question}
Esperando: ${current.expectedInfo}

${next ? `SIGUIENTE PASO:
${next.question}
Esperando: ${next.expectedInfo}` : 'Este es el último paso del protocolo.'}

PASOS COMPLETADOS: ${completed.length}/${PROTOCOL_STEPS.length}
`;
    }

    getProgress(currentState: ChatState): number {
        const currentIndex = PROTOCOL_STEPS.findIndex(s => s.state === currentState);
        if (currentIndex === -1) return 0;
        return Math.round((currentIndex / PROTOCOL_STEPS.length) * 100);
    }
}

export const protocolManager = new ProtocolManager();
