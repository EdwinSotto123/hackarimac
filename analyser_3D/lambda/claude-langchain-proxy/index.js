import { BedrockRuntimeClient, InvokeModelCommand } from "@aws-sdk/client-bedrock-runtime";
import { BedrockAgentRuntimeClient, RetrieveCommand } from "@aws-sdk/client-bedrock-agent-runtime";
import pkg from 'pg';
const { Pool } = pkg;

// Configuración de Bedrock
const bedrockClient = new BedrockRuntimeClient({ region: "us-east-1" });
const bedrockAgentClient = new BedrockAgentRuntimeClient({ region: "us-east-1" });
const MODEL_ID = "anthropic.claude-sonnet-4-20250514";

// IDs de Knowledge Bases
const KB_GUIAS_MEDICAS = "DIUMFJYV3V";  // Guías médicas y diagnósticos
const KB_DATA_SEGUROS = "HZNE0BRPDL";   // Clínicas y seguros

// Configuración de PostgreSQL (sin SSL, igual que Python)
const pool = new Pool({
    host: "database-1.cluster-c9uyqiqm4o2e.us-east-1.rds.amazonaws.com",
    port: 5432,
    database: "hackatonrimac",
    user: "postgres",
    password: "Tinjitta16#123",
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
    ssl: false  // Deshabilitado, igual que psycopg2 sin parámetros SSL
});

// Test connection on cold start
pool.query('SELECT NOW()', (err, res) => {
    if (err) {
        console.error('❌ Error conectando a PostgreSQL:', err);
    } else {
        console.log('✅ PostgreSQL conectado:', res.rows[0].now);
    }
});

// Protocolo de estados
const PROTOCOL_STEPS = [
    { state: 'waiting_pain_start_date', type: 'date', question: '¿Cuándo comenzó?' },
    { state: 'waiting_pain_onset_type', type: 'selection', question: '¿Súbito o gradual?' },
    { state: 'waiting_activity_when_started', type: 'description', question: '¿Qué estabas haciendo?' },
    { state: 'waiting_trigger', type: 'description', question: '¿Qué lo provocó?' },
    { state: 'waiting_previous_episodes', type: 'yesno', question: '¿Te ha pasado antes?' },
    { state: 'waiting_progression_speed', type: 'selection', question: '¿Qué tan rápido?' },
    { state: 'waiting_evolution', type: 'selection', question: '¿Cómo ha cambiado?' },
    { state: 'waiting_pain_location_type', type: 'selection', question: '¿Puntual o amplio?' },
    { state: 'waiting_pain_depth', type: 'selection', question: '¿Superficial o profundo?' },
    { state: 'waiting_radiation', type: 'yesno', question: '¿Se extiende?' },
    { state: 'waiting_pain_quality', type: 'selection', question: '¿Tipo de dolor?' },
    { state: 'waiting_pain_rhythm', type: 'selection', question: '¿Constante o intermitente?' },
    { state: 'waiting_pain_intensity_current', type: 'scale', question: '¿Intensidad actual?' },
    { state: 'waiting_pain_intensity_max', type: 'scale', question: '¿Intensidad máxima?' },
    { state: 'waiting_functional_limitation', type: 'description', question: '¿Te impide actividades?' },
    { state: 'waiting_aggravating_factors', type: 'description', question: '¿Qué lo empeora?' },
    { state: 'waiting_relieving_factors', type: 'description', question: '¿Qué lo alivia?' },
    { state: 'waiting_additional_symptoms', type: 'description', question: '¿Otros síntomas?' },
    { state: 'waiting_weight_loss', type: 'yesno', question: '¿Pérdida de peso?' }
];

function getStepInfo(state) {
    return PROTOCOL_STEPS.find(s => s.state === state);
}

function getNextState(currentState) {
    const currentIndex = PROTOCOL_STEPS.findIndex(s => s.state === currentState);
    if (currentIndex >= 0 && currentIndex < PROTOCOL_STEPS.length - 1) {
        return PROTOCOL_STEPS[currentIndex + 1].state;
    }
    return null;
}

function buildPrompt(state, contextData) {
    const stepInfo = getStepInfo(state);
    const questionType = stepInfo?.type || 'description';

    let prompt = `Eres un médico virtual experto y empático.

[ESTADO_ACTUAL]
Estado: ${state}
Tipo de pregunta: ${questionType}
Pregunta del protocolo: ${stepInfo?.question || 'Continuar entrevista'}
[/ESTADO_ACTUAL]

[CONTEXTO_SISTEMA]`;

    if (contextData.complaints && contextData.complaints.length > 0) {
        prompt += `\nMALESTARES_REGISTRADOS:\n`;
        contextData.complaints.forEach((c, i) => {
            prompt += `  ${i + 1}. ${c.zone}\n`;
            prompt += `     Síntomas: ${c.symptoms.join(', ')}\n`;
        });
    }

    if (contextData.currentComplaint) {
        prompt += `\n⚠️ PROCESANDO AHORA: ${contextData.currentComplaint.zone}\n`;
        prompt += `   Síntomas: ${contextData.currentComplaint.symptoms.join(', ')}\n`;
    }

    prompt += `[/CONTEXTO_SISTEMA]

[INSTRUCCIONES]
1. Si tipo = "description" o "date" o "yesno":
   → Haz la pregunta del protocolo
   → Usuario responderá con texto

2. Si tipo = "selection" o "scale":
   → NO hagas pregunta
   → Solo confirma: "Perfecto. [DECISION: ADVANCE]"
   → El sistema mostrará botones

3. Termina SIEMPRE con [DECISION: ADVANCE/STAY/CLARIFY]
   - ADVANCE: Info clara
   - STAY: Info vaga, necesitas más
   - CLARIFY: Contradicción
[/INSTRUCCIONES]

Sé breve, natural, empático.`;

    return prompt;
}

async function callClaude(messages, systemPrompt) {
    const payload = {
        anthropic_version: "bedrock-2023-05-31",
        max_tokens: 2048,
        temperature: 0.7,
        system: systemPrompt,
        messages: messages
    };

    const command = new InvokeModelCommand({
        modelId: MODEL_ID,
        contentType: "application/json",
        accept: "application/json",
        body: JSON.stringify(payload)
    });

    const response = await bedrockClient.send(command);
    const responseBody = JSON.parse(new TextDecoder().decode(response.body));
    return responseBody.content[0].text;
}

function parseDecision(response) {
    const decisionMatch = response.match(/\[DECISION:\s*(ADVANCE|STAY|CLARIFY)\]/i);
    const decision = decisionMatch ? decisionMatch[1].toUpperCase() : 'STAY';
    const cleanResponse = response.replace(/\[DECISION:\s*(ADVANCE|STAY|CLARIFY)\]/gi, '').trim();

    return { decision, cleanResponse, fullResponse: response };
}

// Guardar mensaje en PostgreSQL
async function saveMessage(idUsuario, tipoParticipante, contenido) {
    try {
        const query = `
            INSERT INTO mensajes_3d (id_usuario, tipo_participante, contenido)
            VALUES ($1, $2, $3)
            RETURNING id_mensaje, fec_proceso
        `;
        const result = await pool.query(query, [idUsuario, tipoParticipante, contenido]);
        console.log('💾 Mensaje guardado:', result.rows[0].id_mensaje);
        return result.rows[0];
    } catch (error) {
        console.error('❌ Error guardando mensaje:', error);
        throw error;
    }
}

// Recuperar historial de mensajes
async function getMessageHistory(idUsuario, limit = 10) {
    try {
        const query = `
            SELECT id_mensaje, tipo_participante, contenido, fec_proceso
            FROM mensajes_3d
            WHERE id_usuario = $1
            ORDER BY fec_proceso DESC
            LIMIT $2
        `;
        const result = await pool.query(query, [idUsuario, limit]);
        // Invertir para tener orden cronológico
        return result.rows.reverse();
    } catch (error) {
        console.error('❌ Error recuperando historial:', error);
        return [];
    }
}

// Convertir historial de DB a formato Claude
function formatHistoryForClaude(dbHistory) {
    return dbHistory.map(msg => ({
        role: msg.tipo_participante === 'persona' ? 'user' : 'assistant',
        content: msg.contenido
    }));
}

// Consultar Knowledge Base de Guías Médicas
async function queryMedicalKnowledgeBase(query) {
    try {
        console.log('🔍 Consultando KB de Guías Médicas:', query);

        const command = new RetrieveCommand({
            knowledgeBaseId: KB_GUIAS_MEDICAS,
            retrievalQuery: {
                text: query
            },
            retrievalConfiguration: {
                vectorSearchConfiguration: {
                    numberOfResults: 5
                }
            }
        });

        const response = await bedrockAgentClient.send(command);

        if (response.retrievalResults && response.retrievalResults.length > 0) {
            const results = response.retrievalResults.map(result => ({
                content: result.content.text,
                score: result.score,
                source: result.location?.s3Location?.uri || 'unknown'
            }));

            console.log('✅ KB Médico:', results.length, 'resultados');
            return results;
        }

        return [];
    } catch (error) {
        console.error('❌ Error consultando KB Médico:', error);
        return [];
    }
}

// Consultar Knowledge Base de Data de Seguros (clínicas)
async function queryInsuranceKnowledgeBase(query) {
    try {
        console.log('🔍 Consultando KB de Data de Seguros:', query);

        const command = new RetrieveCommand({
            knowledgeBaseId: KB_DATA_SEGUROS,
            retrievalQuery: {
                text: query
            },
            retrievalConfiguration: {
                vectorSearchConfiguration: {
                    numberOfResults: 5
                }
            }
        });

        const response = await bedrockAgentClient.send(command);

        if (response.retrievalResults && response.retrievalResults.length > 0) {
            const results = response.retrievalResults.map(result => ({
                content: result.content.text,
                score: result.score,
                source: result.location?.s3Location?.uri || 'unknown'
            }));

            console.log('✅ KB Seguros:', results.length, 'resultados');
            return results;
        }

        return [];
    } catch (error) {
        console.error('❌ Error consultando KB Seguros:', error);
        return [];
    }
}

// Generar análisis final con RAG
async function generateFinalAnalysis(complaintsData, userLocation) {
    try {
        console.log('🏥 Generando análisis final con RAG...');

        // 1. Construir query para diagnóstico médico
        const symptomsQuery = complaintsData.map(c =>
            `${c.zone}: ${c.symptoms.join(', ')}`
        ).join('. ');

        // 2. Consultar KB de Guías Médicas
        const medicalResults = await queryMedicalKnowledgeBase(symptomsQuery);

        // 3. Construir query para clínicas cercanas
        const locationQuery = userLocation ?
            `Clínicas cerca de ${userLocation}` :
            'Clínicas disponibles';

        // 4. Consultar KB de Data de Seguros
        const clinicResults = await queryInsuranceKnowledgeBase(locationQuery);

        // 5. Construir contexto para Claude
        let ragContext = '\n\n[INFORMACIÓN DE BASES DE CONOCIMIENTO]\n\n';

        if (medicalResults.length > 0) {
            ragContext += '📚 GUÍAS MÉDICAS Y DIAGNÓSTICOS:\n';
            medicalResults.forEach((result, i) => {
                ragContext += `${i + 1}. ${result.content}\n`;
            });
            ragContext += '\n';
        }

        if (clinicResults.length > 0) {
            ragContext += '🏥 CLÍNICAS Y CENTROS MÉDICOS:\n';
            clinicResults.forEach((result, i) => {
                ragContext += `${i + 1}. ${result.content}\n`;
            });
        }

        ragContext += '[/INFORMACIÓN DE BASES DE CONOCIMIENTO]\n';

        return ragContext;

    } catch (error) {
        console.error('❌ Error generando análisis final:', error);
        return '';
    }
}

export const handler = async (event) => {
    console.log('📥 Event:', JSON.stringify(event, null, 2));

    // CORS headers
    const headers = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Content-Type': 'application/json'
    };

    // Handle OPTIONS
    if (event.httpMethod === 'OPTIONS' || event.requestContext?.http?.method === 'OPTIONS') {
        return { statusCode: 200, headers, body: JSON.stringify({ message: 'OK' }) };
    }

    try {
        // Parse body
        const body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body;
        const {
            userMessage,
            state,
            contextData = {},
            userId = 'default'  // Cambiar sessionId por userId
        } = body;

        console.log('📝 User message:', userMessage);
        console.log('📊 State:', state);
        console.log('�  User ID:', userId);

        // Guardar mensaje del usuario en PostgreSQL
        await saveMessage(userId, 'persona', userMessage);
        console.log('💾 Mensaje de usuario guardado');

        // Recuperar historial de conversación desde PostgreSQL
        const dbHistory = await getMessageHistory(userId, 10);
        const history = formatHistoryForClaude(dbHistory);
        console.log('📚 Historial recuperado:', history.length, 'mensajes');

        // Build prompt with context
        const systemPrompt = buildPrompt(state, contextData);
        console.log('📋 System prompt built');

        // Call Claude
        const claudeResponse = await callClaude(history, systemPrompt);
        console.log('✅ Claude response:', claudeResponse.substring(0, 100) + '...');

        // Parse decision
        const parsed = parseDecision(claudeResponse);
        console.log('🎯 Decision:', parsed.decision);

        // Guardar respuesta de IA en PostgreSQL
        await saveMessage(userId, 'IA', parsed.cleanResponse);
        console.log('💾 Respuesta de IA guardada');

        // Determine next state
        let nextState = null;
        let finalAnalysis = null;

        if (parsed.decision === 'ADVANCE') {
            nextState = getNextState(state);
            console.log('➡️ Next state:', nextState);

            // Si no hay siguiente estado, significa que terminamos el protocolo
            if (!nextState) {
                console.log('🏁 Protocolo completado, generando análisis final con RAG...');

                // Generar análisis final con RAG
                const ragContext = await generateFinalAnalysis(
                    contextData.complaints || [],
                    contextData.userLocation || null
                );

                // Construir prompt para análisis final
                const finalPrompt = `Eres un médico experto. Has completado la entrevista médica.

${ragContext}

DATOS RECOPILADOS DEL PACIENTE:
${JSON.stringify(contextData.complaints, null, 2)}

INSTRUCCIONES:
1. Analiza los síntomas del paciente
2. Usa la información de las GUÍAS MÉDICAS para dar posibles diagnósticos
3. Menciona que se necesitan descartar ciertas condiciones
4. Usa la información de CLÍNICAS para recomendar la más cercana al paciente
5. Sé empático y claro

Genera un análisis completo y recomendaciones.`;

                // Llamar a Claude para análisis final
                const finalResponse = await callClaude([
                    { role: 'user', content: 'Por favor, genera el análisis final.' }
                ], finalPrompt);

                // Guardar análisis final en PostgreSQL
                await saveMessage(userId, 'IA', finalResponse);

                finalAnalysis = finalResponse;
                console.log('✅ Análisis final generado');
            }
        }

        // Response
        return {
            statusCode: 200,
            headers,
            body: JSON.stringify({
                success: true,
                response: parsed.cleanResponse,
                decision: parsed.decision,
                nextState: nextState,
                currentState: state,
                finalAnalysis: finalAnalysis,
                protocolCompleted: !nextState
            })
        };

    } catch (error) {
        console.error('❌ Error:', error);
        return {
            statusCode: 500,
            headers,
            body: JSON.stringify({
                success: false,
                error: error.message,
                stack: error.stack
            })
        };
    }
};
