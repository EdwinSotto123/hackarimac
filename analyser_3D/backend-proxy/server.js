const express = require('express');
const cors = require('cors');
const { BedrockRuntimeClient, InvokeModelCommand } = require('@aws-sdk/client-bedrock-runtime');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const https = require('https');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

// Configuración Gemini Service Account
const SERVICE_ACCOUNT_PATH = String.raw`C:\Users\usuario\Desktop\anatomIa-3d-ia\cs\simplia-465814-9b6d0878ba81.json`;
const PROJECT_ID = 'simplia-465814';
const LOCATION = 'us-central1';
const MODEL_ID = 'gemini-1.5-pro-001';

// Función para crear y firmar JWT
function createJWT(serviceAccount) {
  const header = {
    alg: 'RS256',
    typ: 'JWT'
  };

  const now = Math.floor(Date.now() / 1000);
  const claim = {
    iss: serviceAccount.client_email,
    scope: 'https://www.googleapis.com/auth/cloud-platform',
    aud: 'https://oauth2.googleapis.com/token',
    exp: now + 3600,
    iat: now
  };

  const encodedHeader = Buffer.from(JSON.stringify(header)).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const encodedClaim = Buffer.from(JSON.stringify(claim)).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');

  const sign = crypto.createSign('RSA-SHA256');
  sign.update(`${encodedHeader}.${encodedClaim}`);
  const signature = sign.sign(serviceAccount.private_key, 'base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');

  return `${encodedHeader}.${encodedClaim}.${signature}`;
}

// Función para obtener Access Token
async function getAccessToken(serviceAccount) {
  const jwt = createJWT(serviceAccount);
  const postData = `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${jwt}`;

  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname: 'oauth2.googleapis.com',
      path: '/token',
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': postData.length
      }
    }, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        if (res.statusCode === 200) {
          resolve(JSON.parse(data).access_token);
        } else {
          reject(new Error(`Error obteniendo token: ${data}`));
        }
      });
    });

    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

// Configurar CORS
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:3000'], // Vite dev server
  credentials: true
}));

app.use(express.json());

// Cliente de Bedrock
const bedrockClient = new BedrockRuntimeClient({
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
  }
});

// Endpoint de salud
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Claude Proxy funcionando' });
});

// Endpoint para chat con Claude
app.post('/api/claude/chat', async (req, res) => {
  try {
    const { messages, system, temperature = 0.7, max_tokens = 64000 } = req.body;

    console.log('📨 Request recibido:', {
      messagesCount: messages?.length,
      systemLength: system?.length,
      temperature,
      max_tokens
    });

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: 'Se requiere un array de mensajes' });
    }

    // Preparar el payload para Claude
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

    res.json({
      success: true,
      content: responseBody.content[0].text,
      usage: responseBody.usage,
      duration
    });

  } catch (error) {
    console.error('❌ Error:', error);
    res.status(500).json({
      error: 'Error al comunicarse con Claude',
      message: error.message,
      details: error.toString()
    });
  }
});

// Endpoint para chat con Gemini (Vertex AI)
app.post('/api/gemini/chat', async (req, res) => {
  try {
    const { messages, system } = req.body;

    console.log('📨 Request Gemini recibido:', {
      messagesCount: messages?.length,
      systemLength: system?.length
    });

    // 1. Leer Service Account
    if (!fs.existsSync(SERVICE_ACCOUNT_PATH)) {
      throw new Error(`No se encontró el archivo de credenciales`);
    }
    const serviceAccount = JSON.parse(fs.readFileSync(SERVICE_ACCOUNT_PATH, 'utf-8'));

    // 2. Obtener Token
    const accessToken = await getAccessToken(serviceAccount);

    // 3. Preparar prompt
    // Gemini espera una estructura diferente a Claude.
    // Si viene 'messages' (array), tomamos el último o concatenamos.
    // Para simplificar, asumimos que el frontend envía el prompt completo o el último mensaje.
    
    let prompt = '';
    if (system) prompt += `${system}\n\n`;
    if (messages && Array.isArray(messages)) {
        messages.forEach(msg => {
            prompt += `${msg.role === 'user' ? 'Usuario' : 'Modelo'}: ${msg.content}\n`;
        });
    } else if (req.body.prompt) {
        prompt += req.body.prompt;
    }

    console.log('🤖 Llamando a Vertex AI...');
    
    const endpoint = `https://${LOCATION}-aiplatform.googleapis.com/v1/projects/${PROJECT_ID}/locations/${LOCATION}/publishers/google/models/${MODEL_ID}:generateContent`;
    
    const requestBody = {
      contents: [{
        role: 'user',
        parts: [{ text: prompt }]
      }],
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 8192
      }
    };

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Error Vertex AI: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    
    if (data.candidates && data.candidates.length > 0) {
      const content = data.candidates[0].content.parts[0].text;
      console.log('✅ Respuesta de Gemini recibida');
      
      res.json({
        success: true,
        content: content
      });
    } else {
      throw new Error('Respuesta vacía de Gemini');
    }

  } catch (error) {
    console.error('❌ Error Gemini:', error);
    res.status(500).json({
      error: 'Error al comunicarse con Gemini',
      message: error.message
    });
  }
});

// Endpoint para reset de conversación
app.post('/api/claude/reset', (req, res) => {
  res.json({ success: true, message: 'Conversación reiniciada' });
});

app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════════════╗
║                                                       ║
║   🤖 Claude Proxy Server                             ║
║                                                       ║
║   ✅ Servidor corriendo en http://localhost:${PORT}    ║
║   🌐 CORS habilitado para desarrollo                 ║
║   🔐 Usando credenciales de AWS                      ║
║                                                       ║
╚═══════════════════════════════════════════════════════╝
  `);

  console.log('\n📋 Endpoints disponibles:');
  console.log(`   GET  http://localhost:${PORT}/health`);
  console.log(`   POST http://localhost:${PORT}/api/claude/chat`);
  console.log(`   POST http://localhost:${PORT}/api/gemini/chat`);
  console.log(`   POST http://localhost:${PORT}/api/claude/reset\n`);
});
