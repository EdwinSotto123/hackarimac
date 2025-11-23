# 🚀 Claude LangChain Proxy Lambda

Lambda function que maneja el estado de la conversación con Claude usando LangChain.

## 🎯 Características

- ✅ **Manejo de estados** del protocolo médico
- ✅ **Memoria de conversación** por sesión
- ✅ **Decisiones inteligentes** (ADVANCE/STAY/CLARIFY)
- ✅ **Context awareness** completo
- ✅ **Detección automática** de estados de botones

## 📋 Requisitos

- AWS CLI configurado
- Permisos para Lambda y Bedrock
- Node.js 20.x

## 🔧 Despliegue

### 1. Crear la función Lambda (primera vez)

```bash
aws lambda create-function \
  --function-name claude-langchain-proxy \
  --runtime nodejs20.x \
  --role arn:aws:iam::YOUR_ACCOUNT_ID:role/lambda-bedrock-role \
  --handler index.handler \
  --zip-file fileb://function.zip \
  --timeout 30 \
  --memory-size 512 \
  --region us-east-1
```

### 2. Actualizar la función (cambios posteriores)

```bash
node deploy.js
```

O manualmente:

```bash
# Crear ZIP
powershell Compress-Archive -Path index.js,package.json -DestinationPath function.zip -Force

# Actualizar Lambda
aws lambda update-function-code \
  --function-name claude-langchain-proxy \
  --zip-file fileb://function.zip \
  --region us-east-1
```

### 3. Configurar API Gateway

```bash
# Crear API Gateway HTTP
aws apigatewayv2 create-api \
  --name claude-langchain-api \
  --protocol-type HTTP \
  --target arn:aws:lambda:us-east-1:YOUR_ACCOUNT_ID:function:claude-langchain-proxy

# Dar permisos a API Gateway
aws lambda add-permission \
  --function-name claude-langchain-proxy \
  --statement-id apigateway-invoke \
  --action lambda:InvokeFunction \
  --principal apigateway.amazonaws.com
```

## 📡 API

### Request

```json
{
  "userMessage": "hace 3 días",
  "state": "waiting_pain_start_date",
  "sessionId": "user-123",
  "contextData": {
    "complaints": [{
      "zone": "Región Parietal Izquierdo",
      "symptoms": ["Hinchazón", "Calor"]
    }],
    "currentComplaint": {
      "zone": "Región Parietal Izquierdo",
      "symptoms": ["Hinchazón", "Calor"]
    }
  }
}
```

### Response

```json
{
  "success": true,
  "response": "Perfecto, hace 3 días. ¿Apareció de golpe o gradual?",
  "decision": "ADVANCE",
  "nextState": "waiting_pain_onset_type",
  "currentState": "waiting_pain_start_date"
}
```

## 🔄 Flujo de Estados

### Estados de Texto Libre (Claude pregunta)
- `waiting_pain_start_date` - ¿Cuándo empezó?
- `waiting_activity_when_started` - ¿Qué estabas haciendo?
- `waiting_trigger` - ¿Qué lo provocó?
- `waiting_previous_episodes` - ¿Te ha pasado antes?
- `waiting_radiation` - ¿Se extiende?
- `waiting_functional_limitation` - ¿Te impide actividades?
- `waiting_aggravating_factors` - ¿Qué lo empeora?
- `waiting_relieving_factors` - ¿Qué lo alivia?
- `waiting_additional_symptoms` - ¿Otros síntomas?
- `waiting_weight_loss` - ¿Pérdida de peso?

### Estados de Botones (Claude solo confirma)
- `waiting_pain_onset_type` - Súbito/Gradual
- `waiting_progression_speed` - Minutos/Horas/Días
- `waiting_evolution` - Empeorado/Mejorado/Igual
- `waiting_pain_location_type` - Puntual/Amplio/Difuso
- `waiting_pain_depth` - Superficial/Profundo
- `waiting_pain_quality` - Punzante/Quemante/etc.
- `waiting_pain_rhythm` - Constante/Intermitente
- `waiting_pain_intensity_current` - Escala 0-10
- `waiting_pain_intensity_max` - Escala 0-10

## 🧪 Testing

```bash
# Test local (requiere AWS credentials)
node test-lambda.js
```

O con curl:

```bash
curl -X POST https://YOUR_API_GATEWAY_URL/prod/chat \
  -H "Content-Type: application/json" \
  -d '{
    "userMessage": "hace 3 días",
    "state": "waiting_pain_start_date",
    "sessionId": "test-123",
    "contextData": {
      "complaints": [{
        "zone": "Región Parietal",
        "symptoms": ["Hinchazón"]
      }]
    }
  }'
```

## 📊 Logs

Ver logs en CloudWatch:

```bash
aws logs tail /aws/lambda/claude-langchain-proxy --follow
```

## 🔒 Permisos Necesarios

El rol de Lambda necesita:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "bedrock:InvokeModel"
      ],
      "Resource": "arn:aws:bedrock:us-east-1::foundation-model/anthropic.claude-sonnet-4-20250514"
    },
    {
      "Effect": "Allow",
      "Action": [
        "logs:CreateLogGroup",
        "logs:CreateLogStream",
        "logs:PutLogEvents"
      ],
      "Resource": "arn:aws:logs:*:*:*"
    }
  ]
}
```

## 🎯 Ventajas de Esta Arquitectura

1. **Estado centralizado** - Lambda mantiene la conversación
2. **Memoria persistente** - Historial por sesión
3. **Lógica en backend** - Frontend más simple
4. **Escalable** - Lambda escala automáticamente
5. **Seguro** - Credenciales en AWS, no en frontend

## 🔄 Actualizar Frontend

En tu `.env`:

```env
VITE_CLAUDE_PROXY_URL=https://YOUR_API_GATEWAY_URL/prod/chat
```

El frontend ahora solo necesita enviar:
- `userMessage`
- `state`
- `sessionId`
- `contextData`

Y recibe:
- `response` - Respuesta limpia de Claude
- `decision` - ADVANCE/STAY/CLARIFY
- `nextState` - Siguiente estado (si ADVANCE)

---

**Estado:** ✅ Lambda listo para desplegar
