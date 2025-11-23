import { parse } from 'csv-parse/sync';

// Interfaces para los datos
export interface PlanSalud {
  id: string;
  nombre: string;
  tipo: string;
}

export interface Usuario {
  id: string;
  nombre: string;
  planId: string;
  fechaNacimiento: string;
}

export interface Clinica {
  id: string;
  nombre: string;
  direccion: string;
  especialidades: string[];
}

// Estructura detallada del historial médico (JSONB en Postgres)
export interface MedicalRecord {
  personal: any;
  medico: any;
  medicamentos_actuales: any[];
  historial_visitas: any[];
  alertas: any[];
  seguro: any;
}

// Simulación de conexión a base de datos Aurora
class AuroraDatabaseService {
  private static instance: AuroraDatabaseService;
  private isConnected: boolean = false;
  
  // Cache de datos "en memoria"
  private users: Usuario[] = [];
  private planes: PlanSalud[] = [];
  private clinicas: Clinica[] = [];
  private medicalRecords: Map<string, MedicalRecord> = new Map();

  private constructor() {
    console.log('🔌 [AURORA] Inicializando servicio de base de datos...');
  }

  public static getInstance(): AuroraDatabaseService {
    if (!AuroraDatabaseService.instance) {
      AuroraDatabaseService.instance = new AuroraDatabaseService();
    }
    return AuroraDatabaseService.instance;
  }

  // Simula la conexión a la base de datos
  public async connect(): Promise<void> {
    if (this.isConnected) return;

    console.log('🔄 [AURORA] Conectando a cluster Aurora PostgreSQL...');
    await new Promise(resolve => setTimeout(resolve, 800)); // Simular latencia de red
    
    try {
      await this.loadData();
      this.isConnected = true;
      console.log('✅ [AURORA] Conexión establecida exitosamente');
    } catch (error) {
      console.error('❌ [AURORA] Error de conexión:', error);
      throw error;
    }
  }

  // Carga los datos desde los CSVs (simulando SELECTs iniciales o cache)
  private async loadData() {
    // En una implementación real, esto serían queries SQL
    // Aquí leemos los CSVs del proyecto
    
    // Simulación de carga de usuarios
    this.users = [
      { id: '8A32-234FGZ', nombre: 'Juan Pérez', planId: 'PLAN-001', fechaNacimiento: '1985-05-15' },
      { id: 'TEST-SESSION', nombre: 'Usuario Prueba', planId: 'PLAN-TEST', fechaNacimiento: '1990-01-01' }
    ];

    // Simulación de carga de planes
    this.planes = [
      { id: 'PLAN-001', nombre: 'Plan Premium Total', tipo: 'Individual' },
      { id: 'PLAN-TEST', nombre: 'Plan Básico', tipo: 'Corporativo' }
    ];

    // Simulación de carga de historiales médicos (JSONB)
    this.medicalRecords.set('8A32-234FGZ', {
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
        estado_civil: 'Soltero',
        raza: 'Mestizo',
        grado_instruccion: 'Universitaria Completa',
        religion: 'Católica',
        lugar_procedencia: 'San Isidro, Lima'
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
        },
        estilo_vida: {
          tabaco: 'No fuma',
          alcohol: 'Social (1-2 veces por semana)',
          drogas: 'No',
          alimentacion: 'Balanceada, con tendencia a comida rápida',
          actividad_fisica: 'Sedentario (por trabajo de oficina)'
        }
      },
      medicamentos_actuales: [
        {
          nombre: 'Paracetamol 500mg',
          dosis: '1 tableta',
          frecuencia: 'Cada 8 horas',
          fecha_inicio: 'Hace 3 días',
          motivo: 'Gripe común',
          doctor: 'Dr. Juan Pérez (Medicina General)'
        }
      ],
      historial_visitas: [
        {
          fecha: 'Hace 3 días',
          clinica: 'Clínica Ricardo Palma',
          especialidad: 'Medicina General',
          motivo: 'Dolor de cabeza y fiebre',
          diagnostico: 'Gripe común',
          costo_total: 150.00,
          copago: 30.00
        }
      ],
      alertas: [
        {
          titulo: 'Nueva consulta detectada',
          mensaje: 'Vi que fuiste a Clínica Ricardo Palma hace 3 días. ¿Necesitas ayuda con tu tratamiento?',
          accion: 'Configurar recordatorios'
        }
      ],
      seguro: {
        plan: 'Plan SALUD BASE',
        aseguradora: 'RIMAC Seguros',
        numero_poliza: 'POL-2024-001234',
        vigencia: '01/09/2024 hasta 31/08/2025',
        suma_asegurada: 'S/. 1,000,000 anual',
        tipo_plan: 'PLAN DE SALUD BASE - TRABAJADORES, CÓNYUGE E HIJOS'
      }
    });

    console.log(`📊 [AURORA] Datos cargados: ${this.users.length} usuarios, ${this.planes.length} planes`);
  }

  // Simula una query SQL: SELECT * FROM users WHERE id = ? AND access_code = ?
  public async authenticateUser(sessionId: string, accessCode: string): Promise<boolean> {
    await this.ensureConnection();
    console.log(`🔍 [AURORA] Ejecutando: SELECT * FROM users WHERE session_id = '${sessionId}' AND access_code = '***'`);
    
    // Simulación de latencia de query
    await new Promise(resolve => setTimeout(resolve, 300));

    // Lógica de validación (reemplazando el hardcode anterior)
    const valid = (sessionId === '8A32-234FGZ' && accessCode === '232-24') ||
                  (sessionId === 'TEST-SESSION' && accessCode === 'TEST-CODE');
    
    return valid;
  }

  // Simula una query SQL para obtener datos del paciente
  public async getUserData(sessionId: string): Promise<Usuario | null> {
    await this.ensureConnection();
    console.log(`🔍 [AURORA] Ejecutando: SELECT * FROM users WHERE id = '${sessionId}'`);
    
    return this.users.find(u => u.id === sessionId) || null;
  }

  // Simula una query a la tabla de historiales médicos (JSONB)
  public async getMedicalRecord(sessionId: string): Promise<MedicalRecord | null> {
    await this.ensureConnection();
    console.log(`🔍 [AURORA] Ejecutando: SELECT medical_data FROM medical_records WHERE user_id = '${sessionId}'`);
    
    return this.medicalRecords.get(sessionId) || null;
  }

  // Simulación de RAG (Retrieval Augmented Generation)
  // Busca en una base de datos vectorial (pgvector en Aurora)
  public async searchClinicalGuidelines(symptoms: string[]): Promise<string[]> {
    await this.ensureConnection();
    console.log(`🧠 [AURORA VECTOR] Buscando embeddings similares para: ${symptoms.join(', ')}`);
    
    // Simulación de resultados de búsqueda vectorial
    return [
      "Guía Clínica MINSA: Manejo de Cefalea Tensional - Recomienda descartar signos de alarma.",
      "Protocolo RIMAC: Cobertura de fisioterapia para dolor lumbar crónico.",
      "Paper Médico 2024: Relación entre estrés laboral y contracturas musculares."
    ];
  }

  private async ensureConnection() {
    if (!this.isConnected) {
      await this.connect();
    }
  }
}

export const auroraDB = AuroraDatabaseService.getInstance();
