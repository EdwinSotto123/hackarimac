# 🚀 Claude Proxy Lambda - Despliegue Automático

Lambda Function con API Gateway para proxy de Claude Bedrock.

## ✨ Características

- ✅ URL pública automática
- ✅ Sin problemas de CORS
- ✅ Serverless (solo pagas por uso)
- ✅ Escalado automático
- ✅ Despliegue en 1 comando

## 📋 Requisitos Previos

1. **AWS CLI instalado y configurado:**
   ```bash
   aws configure
   # Ingresa tus credenciales
   ```

2. **Acceso a Claude en Bedrock:**
   - Ve a AWS Console → Bedrock → Model access
   - Solicita acceso a "Claude Sonnet 4.5"

3. **Node.js 18+ instalado**

## 🚀 Despliegue Rápido

### En Windows (PowerShell):
```powershell
cd lambda/claude-proxy
.\deploy.ps1
```

### En Mac/Linux:
```bash
cd lambda/claude-proxy
chmod +x deploy.sh
./deploy.sh
```

## 📝 Qué Hace el Script

1. ✅ Instala dependencias
2. ✅ Crea paquete ZIP
3. ✅ Crea rol IAM con permisos para Bedrock
4. ✅ Crea función Lambda
5. ✅ Crea API Gateway HTTP
6. ✅ Configura CORS
7. ✅ Te da la URL pública

## 🎯 Resultado

Al finalizar verás:

```
╔═══════════════════════════════════════════════════════╗
║   ✅ ¡DESPLIEGUE EXITOSO!                            ║
╚═══════════════════════════════════════════════════════╝

📍 URL de tu API:
https://abc123xyz.execute-api.us-east-1.amazonaws.com/prod/chat

📝 Actualiza tu .env con:
VITE_CLAUDE_PROXY_URL=https://abc123xyz.execute-api.us-east-1.amazonaws.com/prod/chat
```

## 🔧 Configurar en tu App

1. **Copia la URL** que te dio el script

2. **Actualiza `.env`:**
   ```env
   VITE_CLAUDE_PROXY_URL=https://tu-api-id.execute-api.us-east-1.amazonaws.com/prod/chat
   ```

3. **Reinicia tu app:**
   ```bash
   npm run dev
   ```

## 🧪 Probar la Lambda

```bash
# Test básico
curl -X POST https://tu-api-id.execute-api.us-east-1.amazonaws.com/prod/chat \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [{"role": "user", "content": "Hola"}],
    "system": "Eres un médico amigable"
  }'
```

Deberías recibir:
```json
{
  "success": true,
  "content": "¡Hola! ¿En qué puedo ayudarte hoy?",
  "usage": {
    "input_tokens": 15,
    "output_tokens": 12
  },
  "duration": 1234
}
```

## 📊 Monitoreo

### Ver logs en tiempo real:
```bash
aws logs tail /aws/lambda/claude-proxy --follow
```

### Ver métricas:
```bash
aws cloudwatch get-metric-statistics \
  --namespace AWS/Lambda \
  --metric-name Invocations \
  --dimensions Name=FunctionName,Value=claude-proxy \
  --start-time 2025-01-01T00:00:00Z \
  --end-time 2025-01-02T00:00:00Z \
  --period 3600 \
  --statistics Sum
```

## 🔄 Actualizar la Lambda

Si haces cambios en `index.js`:

```bash
# Empaquetar
npm install
zip -r function.zip index.js node_modules/ package.json

# Actualizar
aws lambda update-function-code \
  --function-name claude-proxy \
  --zip-file fileb://function.zip
```

O simplemente vuelve a ejecutar el script de deploy.

## 💰 Costos

**Lambda:**
- Primeros 1M requests/mes: GRATIS
- Después: $0.20 por 1M requests

**API Gateway:**
- Primeros 1M requests/mes: GRATIS  
- Después: $1.00 por 1M requests

**Bedrock Claude:**
- Input: ~$3 por 1M tokens
- Output: ~$15 por 1M tokens

**Ejemplo:** 1000 consultas/día = ~$5-10/mes

## 🗑️ Eliminar Todo

```bash
# Eliminar Lambda
aws lambda delete-function --function-name claude-proxy

# Eliminar API Gateway
API_ID=$(aws apigatewayv2 get-apis --query "Items[?Name=='claude-proxy-api'].ApiId" --output text)
aws apigatewayv2 delete-api --api-id $API_ID

# Eliminar rol IAM
aws iam detach-role-policy --role-name claude-proxy-lambda-role --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
aws iam delete-role --role-name claude-proxy-lambda-role
```

## 🐛 Troubleshooting

### Error: "AccessDeniedException"
**Causa:** No tienes acceso a Claude en Bedrock.
**Solución:** Ve a AWS Console → Bedrock → Model access y solicita acceso.

### Error: "Role not found"
**Causa:** El rol IAM no se creó correctamente.
**Solución:** Espera 30 segundos y vuelve a ejecutar el script.

### Error: "Invalid permissions"
**Causa:** Tu usuario de AWS no tiene permisos suficientes.
**Solución:** Necesitas permisos para crear Lambda, IAM roles, y API Gateway.

### La URL no funciona
**Causa:** El stage no se desplegó.
**Solución:**
```bash
API_ID=$(aws apigatewayv2 get-apis --query "Items[?Name=='claude-proxy-api'].ApiId" --output text)
aws apigatewayv2 create-deployment --api-id $API_ID --stage-name prod
```

## 🔐 Seguridad en Producción

Para producción, actualiza el CORS en `index.js`:

```javascript
const headers = {
  'Access-Control-Allow-Origin': 'https://tu-dominio.com', // Solo tu dominio
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
```

Y redespliega.

## 📚 Recursos

- [AWS Lambda Docs](https://docs.aws.amazon.com/lambda/)
- [API Gateway Docs](https://docs.aws.amazon.com/apigateway/)
- [Bedrock Docs](https://docs.aws.amazon.com/bedrock/)

---

**¡Listo!** Tu Lambda está desplegada y lista para usar. 🎉
