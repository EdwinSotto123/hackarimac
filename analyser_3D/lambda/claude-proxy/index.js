const { BedrockRuntimeClient, InvokeModelCommand } = require('@aws-sdk/client-bedrock-runtime');

// Cliente de Bedrock (usa las credenciales del rol de Lambda automáticamente)
const bedrockClient = new BedrockRuntimeClient({
  region: process.env.AWS_REGION || 'us-east-1'
});

exports.handler = async (event) => {
  console.log('📨 Request recibido:', JSON.stringify(event, null, 2));

  // Headers CORS - MUY IMPORTANTE para que funcione desde el navegador
  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*', // Permite todos los orígenes
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'POST, OPTIONS, GET',
    'Access-Control-Max-Age': '86400' // Cache preflight por 24 horas
  };

  // Manejar preflight OPTIONS (CRÍTICO)
  if (event.requestContext?.http?.method === 'OPTIONS' || event.httpMethod === 'OPTIONS') {
    console.log('✅ Respondiendo a preflight OPTIONS');
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ message: 'CORS OK' })
    };
  }

  try {
    // Parsear body
    const body = JSON.parse(event.body || '{}');
    const { messages, system, temperature = 0.7, max_tokens = 2048 } = body;

    console.log('📊 Parámetros:', {
      messagesCount: messages?.length,
      systemLength: system?.length,
      temperature,
      max_tokens
    });

    if (!messages || !Array.isArray(messages)) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'Se requiere un array de mensajes' })
      };
    }

    // Preparar payload para Claude
    const payload = {
      anthropic_version: 'bedrock-2023-05-31',
      max_tokens,
      temperature,
      messages
    };

    if (system) {
      payload.system = system;
    }

    console.log('🤖 Llamando a Claude Sonnet 4.5...');

    // Llamar a Bedrock
    const command = new InvokeModelCommand({
      modelId: 'anthropic.claude-sonnet-4-20250514',
      contentType: 'application/json',
      accept: 'application/json',
      body: JSON.stringify(payload)
    });

    const startTime = Date.now();
    const response = await bedrockClient.send(command);
    const duration = Date.now() - startTime;

    // Decodificar respuesta
    const responseBody = JSON.parse(new TextDecoder().decode(response.body));
    
    console.log('✅ Respuesta de Claude recibida en', duration, 'ms');
    console.log('📊 Tokens:', responseBody.usage);
    console.log('📝 Content:', responseBody.content);

    // Extraer el texto de la respuesta
    const contentText = responseBody.content && responseBody.content[0] 
      ? responseBody.content[0].text 
      : 'Sin respuesta';

    console.log('💬 Texto extraído:', contentText.substring(0, 100) + '...');

    const responsePayload = {
      success: true,
      content: contentText,
      usage: responseBody.usage,
      duration
    };

    console.log('📤 Enviando respuesta:', JSON.stringify(responsePayload).substring(0, 200) + '...');

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(responsePayload)
    };

  } catch (error) {
    console.error('❌ Error:', error);
    console.error('❌ Error name:', error.name);
    console.error('❌ Error message:', error.message);
    console.error('❌ Error stack:', error.stack);
    
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: 'Error al comunicarse con Claude',
        message: error.message,
        details: error.toString(),
        stack: error.stack
      })
    };
  }
};
