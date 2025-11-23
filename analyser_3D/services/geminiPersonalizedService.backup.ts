// Servicio personalizado de Gemini con datos de Juan Pérez y su seguro RIMAC

import { geminiService } from './geminiService';

// Datos hardcodeados de Juan Pérez
const JUAN_PEREZ_DATA = {
  personal: {
    nombre: 'Juan Pérez García',
    dni: '12345678',
    edad: 34,
    sexo: 'Masculino',
    fecha_nacimiento: '1990-05-15',
    telefono: '+51987654321',
    email: 'juan.perez@gmail.com',
    direccion: 'Av. Javier Prado Este 1234, San Isidro',
    ocupacion: 'Ingeniero de Software',
    estado_civil: 'Soltero'
  },
  medico: {
    peso_kg: 75.5,
    altura_cm: 175.0,
    tipo_sangre: 'O+',
    condiciones_cronicas: ['Hipertensión leve (diagnosticada hace 2 años)'],
    alergias: ['Penicilina (erupción cutánea)', 'Mariscos (anafilaxia leve)'],
    vacunas: ['COVID-19 (3 dosis)', 'Hepatitis B', 'Tétanos'],
    antecedentes_familiares: {
      padre: 'Hipertensión arterial, falleció a los 70 años',
      madre: 'Diabetes tipo 2, viva, 68 años'
    }
  },
  seguro: {
    plan: 'Plan SALUD BASE',
    aseguradora: 'RIMAC Seguros',
    numero_poliza: 'POL-2024-001234',
    vigencia: '01/09/2024 hasta 31/08/2025',
    suma_asegurada: 'S/. 1,000,000 anual',
    tipo_plan: 'PLAN DE SALUD BASE - TRABAJADORES, CÓNYUGE E HIJOS'
  }
};

// Redes de clínicas con copagos
const REDES_CLINICAS = {
  RED_1: {
    copago: 35,
    cobertura: '95%',
    clinicas: [
      'Clínica San Juan Bautista',
      'Clínica Limatambo-Minka',
      'Clínica Santa Martha Del Sur',
      'Centro Médico Suiza Lab',
      'Clínica Versalles',
      'Hospital Megasalud Universal',
      'Clínica San Bernardo'
    ]
  },
  RED_2: {
    copago: 40,
    cobertura: '95%',
    clinicas: [
      'Clínica Limatambo Sede San Juan',
      'Clínica Stella Maris',
      'Clínica Maison De Santé Sede Chorrillos',
      'Clínica Médica Cayetano Heredia',
      'Clínica Vesalio',
      'Clínica San Judas Tadeo',
      'Clínica Javier Prado',
      'Clínica Montefiori',
      'Clínica Aviva',
      'Clínica Providencia'
    ]
  },
  RED_3: {
    copago: 45,
    cobertura: '90%',
    clinicas: [
      'Clínica Internacional Centro Médico San Isidro',
      'Clínica Internacional Sede Surco',
      'Clínica Limatambo San Isidro',
      'Clínica Jesús Del Norte',
      'Clínica De Especialidades Médicas',
      'Centro Médico Jockey Salud',
      'Clínica Good Hope',
      'Clínica Internacional Sede La Molina'
    ]
  },
  RED_4: {
    copago: 50,
    cobertura: '85%',
    clinicas: [
      'Clínica Internacional Sede San Borja',
      'Detecta Clínica',
      'Clínica Internacional Sede Lima',
      'Clínica San Gabriel',
      'Clínica Centenario Peruano Japonesa',
      'Clínica Padre Luis Tezza'
    ]
  },
  RED_5: {
    copago: 55,
    cobertura: '80%',
    clinicas: [
      'Clínica Santa Isabel',
      'Hogar Clínica San Juan De Dios Lima',
      'Sanna Clínica El Golf',
      'Sanna Centro Clínico La Molina',
      'Sanna Centro Clínico Chacarilla',
      'Sanna Centro Clínico Miraflores'
    ]
  }
};

// Beneficios específicos del plan
const BENEFICIOS_PLAN = {
  emergencia: {
    ambulancia: { copago: 0, cobertura: '100%', disponibilidad: '24/7' },
    emergencia_accidental: { copago: 0, cobertura: '100%' },
    emergencia_medica: { copago: 0, cobertura: '100%' }
  },
  ambulatorio: {
    consulta_medica: { copago_red1: 35, copago_red2: 40, copago_red3: 45 },
    centro_medico_virtual: { copago: 0, cobertura: '100%', horario: '7am-10pm' },
    medico_domicilio: { copago: 50, cobertura: '100%' },
    consultorio_virtual: { copago: 'según red', cobertura: '100%' }
  },
  hospitalario: {
    hospitalizacion: { copago: 'según red', cobertura: '80-95%' },
    cirugia: { copago: 'según red', cobertura: '80-95%' },
    hospitalizacion_casa: { copago: 'según red', cobertura: '80-95%' }
  },
  preventivo: {
    chequeo_anual: { copago: 0, cobertura: '100%', frecuencia: '1 vez/año' },
    vacunas: { copago: 0, cobertura: '100%' },
    nutricion: { copago: 0, cobertura: '100%' }
  },
  especializado: {
    psicologia: { copago: 50, cobertura: '100%' },
    psiquiatria: { copago: 60, cobertura: '70%' },
    odontologia: { copago: 25, cobertura: '80%' },
    oftalmologia: { copago: 35, cobertura: '90%' }
  }
};

interface PersonalizedAnalysis {
  paciente: typeof JUAN_PEREZ_DATA;
  diagnosticos_probables: Array<{
    diagnostico: string;
    probabilidad: string;
    descripcion: string;
    consideraciones_paciente: string; // Basado en historial de Juan
  }>;
  plan_atencion: {
    urgencia: 'inmediata' | 'esta_semana' | 'este_mes';
    especialidad_recomendada: string;
    examenes_necesarios: Array<{
      examen: string;
      razon: string;
      costo_estimado: string;
      copago_juan: string;
      cobertura_rimac: string;
    }>;
  };
  recomendaciones_clinicas: Array<{
    red: string;
    clinica: string;
    direccion?: string;
    especialidad: string;
    copago_consulta: number;
    cobertura: string;
    beneficios_adicionales: string[];
    como_agendar: string;
  }>;
  beneficios_aplicables: Array<{
    beneficio: string;
    descripcion: string;
    copago: string;
    cobertura: string;
    como_usar: string;
  }>;
  costo_total_estimado: {
    consultas: string;
    examenes: string;
    tratamiento: string;
    total_sin_seguro: string;
    total_con_seguro: string;
    ahorro_rimac: string;
  };
  plan_accion: string[];
  alertas_importantes: string[];
}

export class GeminiPersonalizedService {
  async analyzeWithPersonalizedData(
    complaints: any[]
  ): Promise<PersonalizedAnalysis> {
    try {
      console.log('🔍 [GEMINI PERSONALIZADO] Analizando con datos de Juan Pérez...');

      // Construir prompt con TODA la información
      const prompt = this.buildPersonalizedPrompt(complaints);

      // Llamar a Gemini
      const response = await geminiService.chat(
        prompt,
        'Eres un médico experto que analiza casos con información completa del paciente y su seguro. Responde ÚNICAMENTE en formato JSON.'
      );

      // Parsear respuesta
      return this.parsePersonalizedResponse(response);

    } catch (error) {
      console.error('❌ [GEMINI PERSONALIZADO] Error:', error);
      throw error;
    }
  }

  private buildPersonalizedPrompt(complaints: any[]): string {
    let prompt = `Eres un médico experto con acceso completo al historial del paciente y su seguro médico.

IMPORTANTE: Responde ÚNICAMENTE en formato JSON con esta estructura:
{
  "paciente": { datos del paciente },
  "diagnosticos_probables": [...],
  "plan_atencion": {...},
  "recomendaciones_clinicas": [...],
  "beneficios_aplicables": [...],
  "costo_total_estimado": {...},
  "plan_accion": [...],
  "alertas_importantes": [...]
}

═══════════════════════════════════════════════════════
INFORMACIÓN COMPLETA DEL PACIENTE
═══════════════════════════════════════════════════════

👤 DATOS PERSONALES:
Nombre: ${JUAN_PEREZ_DATA.personal.nombre}
DNI: ${JUAN_PEREZ_DATA.personal.dni}
Edad: ${JUAN_PEREZ_DATA.personal.edad} años
Sexo: ${JUAN_PEREZ_DATA.personal.sexo}
Ocupación: ${JUAN_PEREZ_DATA.personal.ocupacion}
Dirección: ${JUAN_PEREZ_DATA.personal.direccion}

🏥 HISTORIAL MÉDICO:
Peso: ${JUAN_PEREZ_DATA.medico.peso_kg} kg
Altura: ${JUAN_PEREZ_DATA.medico.altura_cm} cm
Tipo de Sangre: ${JUAN_PEREZ_DATA.medico.tipo_sangre}
Condiciones Crónicas: ${JUAN_PEREZ_DATA.medico.condiciones_cronicas.join(', ')}
Alergias: ${JUAN_PEREZ_DATA.medico.alergias.join(', ')}
Vacunas: ${JUAN_PEREZ_DATA.medico.vacunas.join(', ')}

👨‍👩‍👦 ANTECEDENTES FAMILIARES:
Padre: ${JUAN_PEREZ_DATA.medico.antecedentes_familiares.padre}
Madre: ${JUAN_PEREZ_DATA.medico.antecedentes_familiares.madre}

💳 SEGURO MÉDICO RIMAC:
Plan: ${JUAN_PEREZ_DATA.seguro.plan}
Póliza: ${JUAN_PEREZ_DATA.seguro.numero_poliza}
Vigencia: ${JUAN_PEREZ_DATA.seguro.vigencia}
Suma Asegurada: ${JUAN_PEREZ_DATA.seguro.suma_asegurada}

═══════════════════════════════════════════════════════
SÍNTOMAS ACTUALES DEL PACIENTE
═══════════════════════════════════════════════════════

`;

    // Agregar síntomas reportados
    complaints.forEach((complaint, index) => {
      prompt += `\nMALESTAR ${index + 1}: ${complaint.zone}\n`;
      prompt += `Síntomas: ${complaint.symptoms.join(', ')}\n`;
      
      if (complaint.painData) {
        const pd = complaint.painData;
        if (pd.intensityCurrent) prompt += `Intensidad: ${pd.intensityCurrent}/10\n`;
        if (pd.startDate) prompt += `Inicio: ${pd.startDate}\n`;
        if (pd.painQuality) prompt += `Tipo: ${pd.painQuality.join(', ')}\n`;
      }
    });

    prompt += `\n═══════════════════════════════════════════════════════
REDES DE CLÍNICAS RIMAC DISPONIBLES PARA JUAN
═══════════════════════════════════════════════════════

RED 1 (Copago: S/35, Cobertura: 95%):
${REDES_CLINICAS.RED_1.clinicas.map(c => `  • ${c}`).join('\n')}

RED 2 (Copago: S/40, Cobertura: 95%):
${REDES_CLINICAS.RED_2.clinicas.map(c => `  • ${c}`).join('\n')}

RED 3 (Copago: S/45, Cobertura: 90%):
${REDES_CLINICAS.RED_3.clinicas.map(c => `  • ${c}`).join('\n')}

RED 4 (Copago: S/50, Cobertura: 85%):
${REDES_CLINICAS.RED_4.clinicas.map(c => `  • ${c}`).join('\n')}

RED 5 (Copago: S/55, Cobertura: 80%):
${REDES_CLINICAS.RED_5.clinicas.map(c => `  • ${c}`).join('\n')}

═══════════════════════════════════════════════════════
BENEFICIOS ESPECÍFICOS DEL PLAN DE JUAN
═══════════════════════════════════════════════════════

EMERGENCIAS:
• Ambulancia 24/7: Sin copago, 100% cubierto
• Emergencia Accidental: Sin copago, 100% cubierto
• Emergencia Médica: Sin copago, 100% cubierto

ATENCIÓN AMBULATORIA:
• Centro Médico Virtual: Sin copago, 100%, 7am-10pm
• Médico a Domicilio: S/50 copago, 100% cubierto
• Consultorio Virtual: Según red, 100% cubierto

PREVENTIVO:
• Chequeo Anual: Sin copago, 100%, 1 vez/año
• Vacunas: Sin copago, 100%
• Nutrición: Sin copago, 100%

ESPECIALIDADES:
• Psicología: S/50 copago, 100%
• Psiquiatría: S/60 copago, 70%
• Odontología: S/25 copago, 80%
• Oftalmología: S/35 copago, 90%

═══════════════════════════════════════════════════════
ANÁLISIS REQUERIDO
═══════════════════════════════════════════════════════

Proporciona un análisis COMPLETO Y PERSONALIZADO que incluya:

1. DIAGNÓSTICOS PROBABLES (3-5):
   - Considera el historial médico de Juan (hipertensión)
   - Considera sus alergias (Penicilina, Mariscos)
   - Considera antecedentes familiares
   - Probabilidad y descripción

2. PLAN DE ATENCIÓN:
   - Urgencia (inmediata/esta_semana/este_mes)
   - Especialidad recomendada
   - Exámenes necesarios con:
     * Costo estimado total
     * Copago que pagará Juan
     * Cobertura de RIMAC

3. RECOMENDACIONES DE CLÍNICAS:
   - Selecciona las 3-5 MEJORES clínicas de la red RIMAC
   - Prioriza RED 1 y RED 2 (menor copago)
   - Indica copago específico
   - Beneficios adicionales disponibles
   - Cómo agendar cita

4. BENEFICIOS APLICABLES:
   - Qué beneficios de su plan puede usar Juan
   - Cómo activarlos
   - Copagos específicos

5. COSTO TOTAL ESTIMADO:
   - Consultas
   - Exámenes
   - Tratamiento
   - Total sin seguro
   - Total con seguro RIMAC
   - Ahorro que obtiene Juan

6. PLAN DE ACCIÓN (paso a paso):
   - Qué hacer primero
   - Qué clínica contactar
   - Qué exámenes solicitar
   - Seguimiento

7. ALERTAS IMPORTANTES:
   - Signos de alarma
   - Cuándo ir a emergencia
   - Consideraciones por su hipertensión
   - Medicamentos a evitar (por alergias)

Responde ÚNICAMENTE en formato JSON válido.`;

    return prompt;
  }

  private parsePersonalizedResponse(text: string): PersonalizedAnalysis {
    try {
      // Extraer JSON
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        
        // Asegurar que tenga la estructura correcta
        return {
          paciente: parsed.paciente || JUAN_PEREZ_DATA,
          diagnosticos_probables: parsed.diagnosticos_probables || [],
          plan_atencion: parsed.plan_atencion || {},
          recomendaciones_clinicas: parsed.recomendaciones_clinicas || [],
          beneficios_aplicables: parsed.beneficios_aplicables || [],
          costo_total_estimado: parsed.costo_total_estimado || {},
          plan_accion: parsed.plan_accion || [],
          alertas_importantes: parsed.alertas_importantes || []
        };
      }

      throw new Error('No se encontró JSON en la respuesta');

    } catch (error) {
      console.error('❌ Error parseando respuesta:', error);
      throw error;
    }
  }

  // Método para obtener datos de Juan (para mostrar en UI)
  getPatientData() {
    return JUAN_PEREZ_DATA;
  }

  // Método para obtener redes disponibles
  getAvailableNetworks() {
    return REDES_CLINICAS;
  }

  // Método para obtener beneficios
  getAvailableBenefits() {
    return BENEFICIOS_PLAN;
  }
}

export const geminiPersonalizedService = new GeminiPersonalizedService();
