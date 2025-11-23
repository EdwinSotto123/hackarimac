// Servicio personalizado de Gemini con datos de Aurora DB y RAG

import { geminiService } from './geminiService';
import { auroraDB, type MedicalRecord } from './databaseService';

// Redes de clínicas con copagos (Esto podría venir también de DB, pero lo mantenemos como configuración por ahora)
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
  paciente: MedicalRecord;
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
    complaints: any[],
    sessionId: string = '8A32-234FGZ' // Default para demo
  ): Promise<PersonalizedAnalysis> {
    try {
      console.log(`🔍 [GEMINI PERSONALIZADO] Analizando con datos de sesión: ${sessionId}...`);

      // 1. Obtener datos del paciente desde Aurora DB
      const patientData = await auroraDB.getMedicalRecord(sessionId);
      if (!patientData) {
        throw new Error('No se encontraron datos médicos para esta sesión');
      }

      // 2. RAG: Buscar guías clínicas relevantes
      const symptoms = complaints.flatMap(c => c.symptoms);
      const clinicalGuidelines = await auroraDB.searchClinicalGuidelines(symptoms);

      // 3. Construir prompt con TODA la información + RAG
      const prompt = this.buildPersonalizedPrompt(complaints, patientData, clinicalGuidelines);

      // 4. Llamar a Gemini
      const response = await geminiService.chat(
        prompt,
        'Eres un médico experto que analiza casos con información completa del paciente y su seguro. Responde ÚNICAMENTE en formato JSON.'
      );

      // 5. Parsear respuesta
      return this.parsePersonalizedResponse(response, patientData);

    } catch (error) {
      console.error('❌ [GEMINI PERSONALIZADO] Error:', error);
      throw error;
    }
  }

  private buildPersonalizedPrompt(complaints: any[], patientData: MedicalRecord, guidelines: string[]): string {
    let prompt = `Eres un médico experto con acceso completo al historial del paciente y su seguro médico.

IMPORTANTE: Responde ÚNICAMENTE en formato JSON con esta estructura EXACTA. No incluyas markdown, solo el JSON crudo:
{
  "paciente": { "nombre": "${patientData.personal.nombre}..." },
  "diagnosticos_probables": [
    {
      "diagnostico": "Nombre del diagnóstico",
      "probabilidad": "Alta/Media/Baja",
      "descripcion": "Breve descripción",
      "consideraciones_paciente": "Relación con historial de Juan"
    }
  ],
  "plan_atencion": {
    "urgencia": "inmediata/esta_semana/este_mes",
    "especialidad_recomendada": "Nombre especialidad",
    "examenes_necesarios": [
      {
        "examen": "Nombre examen",
        "razon": "Por qué es necesario",
        "costo_estimado": "Monto estimado",
        "copago_juan": "Monto a pagar",
        "cobertura_rimac": "Porcentaje cubierto"
      }
    ]
  },
  "recomendaciones_clinicas": [
    {
      "red": "RED 1/RED 2/etc",
      "clinica": "Nombre de la clínica",
      "direccion": "Dirección aproximada",
      "especialidad": "Especialidad disponible",
      "copago_consulta": 35, 
      "cobertura": "95%",
      "beneficios_adicionales": ["Beneficio 1", "Beneficio 2"],
      "como_agendar": "Instrucciones breves"
    }
  ],
  "beneficios_aplicables": [
    {
      "beneficio": "Nombre beneficio",
      "descripcion": "Descripción",
      "copago": "Monto",
      "cobertura": "Porcentaje",
      "como_usar": "Instrucciones"
    }
  ],
  "costo_total_estimado": {
    "consultas": "Monto",
    "examenes": "Monto",
    "tratamiento": "Monto",
    "total_sin_seguro": "Monto",
    "total_con_seguro": "Monto",
    "ahorro_rimac": "Monto"
  },
  "plan_accion": [
    "Paso 1: Descripción detallada",
    "Paso 2: Descripción detallada",
    "Paso 3: Descripción detallada"
  ],
  "alertas_importantes": [
    "Alerta 1: Descripción",
    "Alerta 2: Descripción"
  ]
}

NOTA: 
- "plan_accion" debe ser un array de STRINGS, no objetos.
- "alertas_importantes" debe ser un array de STRINGS, no objetos.
- "copago_consulta" debe ser un NÚMERO (ej: 35), no un string con "S/".

═══════════════════════════════════════════════════════
INFORMACIÓN COMPLETA DEL PACIENTE (Desde Aurora DB)
═══════════════════════════════════════════════════════

👤 DATOS PERSONALES:
Nombre: ${patientData.personal.nombre}
DNI: ${patientData.personal.dni}
Edad: ${patientData.personal.edad} años
Sexo: ${patientData.personal.sexo}
Ocupación: ${patientData.personal.ocupacion}
Dirección: ${patientData.personal.direccion}

🏥 HISTORIAL MÉDICO:
Peso: ${patientData.medico.peso_kg} kg
Altura: ${patientData.medico.altura_cm} cm
Tipo de Sangre: ${patientData.medico.tipo_sangre}
Condiciones Crónicas: ${patientData.medico.condiciones_cronicas.join(', ')}
Alergias: ${patientData.medico.alergias.join(', ')}
Vacunas: ${patientData.medico.vacunas.join(', ')}

👨‍👩‍👦 ANTECEDENTES FAMILIARES:
Padre: ${patientData.medico.antecedentes_familiares.padre}
Madre: ${patientData.medico.antecedentes_familiares.madre}

💊 MEDICAMENTOS ACTUALES:
${patientData.medicamentos_actuales.map((m: any) => `• ${m.nombre} (${m.dosis}) - ${m.frecuencia} (Por: ${m.motivo})`).join('\n')}

🏥 VISITAS RECIENTES:
${patientData.historial_visitas.map((v: any) => `• ${v.fecha}: ${v.clinica} (${v.especialidad}) - Dx: ${v.diagnostico}`).join('\n')}

🔔 ALERTAS PENDIENTES:
${patientData.alertas.map((a: any) => `• ${a.titulo}: ${a.mensaje}`).join('\n')}

🧘 ESTILO DE VIDA:
Tabaco: ${patientData.medico.estilo_vida.tabaco}
Alcohol: ${patientData.medico.estilo_vida.alcohol}
Alimentación: ${patientData.medico.estilo_vida.alimentacion}

💳 SEGURO MÉDICO RIMAC:
Plan: ${patientData.seguro.plan}
Póliza: ${patientData.seguro.numero_poliza}
Vigencia: ${patientData.seguro.vigencia}
Suma Asegurada: ${patientData.seguro.suma_asegurada}

═══════════════════════════════════════════════════════
CONTEXTO CLÍNICO ADICIONAL (RAG - Guías Clínicas)
═══════════════════════════════════════════════════════
${guidelines.map(g => `• ${g}`).join('\n')}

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

  private parsePersonalizedResponse(text: string, patientData: MedicalRecord): PersonalizedAnalysis {
    try {
      // Extraer JSON
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        
        // Asegurar que tenga la estructura correcta
        return {
          paciente: parsed.paciente || patientData,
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
  async getPatientData(sessionId: string = '8A32-234FGZ') {
    return await auroraDB.getMedicalRecord(sessionId);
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
