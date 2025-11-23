#!/bin/bash

# Script para desplegar Lambda con API Gateway

echo "🚀 Desplegando Claude Proxy Lambda..."

# Variables
FUNCTION_NAME="claude-proxy"
REGION="us-east-1"
ROLE_NAME="claude-proxy-lambda-role"

# Colores
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${BLUE}📦 Paso 1: Instalando dependencias...${NC}"
npm install

echo -e "${BLUE}📦 Paso 2: Creando paquete ZIP...${NC}"
zip -r function.zip index.js node_modules/ package.json

echo -e "${BLUE}🔐 Paso 3: Creando rol IAM...${NC}"

# Crear política de confianza
cat > trust-policy.json << EOF
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Service": "lambda.amazonaws.com"
      },
      "Action": "sts:AssumeRole"
    }
  ]
}
EOF

# Crear rol
ROLE_ARN=$(aws iam create-role \
  --role-name $ROLE_NAME \
  --assume-role-policy-document file://trust-policy.json \
  --query 'Role.Arn' \
  --output text 2>/dev/null)

if [ -z "$ROLE_ARN" ]; then
  echo -e "${BLUE}Rol ya existe, obteniendo ARN...${NC}"
  ROLE_ARN=$(aws iam get-role --role-name $ROLE_NAME --query 'Role.Arn' --output text)
fi

echo -e "${GREEN}✅ Rol ARN: $ROLE_ARN${NC}"

# Adjuntar políticas necesarias
echo -e "${BLUE}📋 Adjuntando políticas...${NC}"
aws iam attach-role-policy \
  --role-name $ROLE_NAME \
  --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole

# Crear política para Bedrock
cat > bedrock-policy.json << EOF
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "bedrock:InvokeModel",
        "bedrock:InvokeModelWithResponseStream"
      ],
      "Resource": "arn:aws:bedrock:*::foundation-model/anthropic.claude-*"
    }
  ]
}
EOF

# Crear y adjuntar política de Bedrock
POLICY_ARN=$(aws iam create-policy \
  --policy-name claude-bedrock-access \
  --policy-document file://bedrock-policy.json \
  --query 'Policy.Arn' \
  --output text 2>/dev/null)

if [ -z "$POLICY_ARN" ]; then
  ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
  POLICY_ARN="arn:aws:iam::${ACCOUNT_ID}:policy/claude-bedrock-access"
fi

aws iam attach-role-policy \
  --role-name $ROLE_NAME \
  --policy-arn $POLICY_ARN

echo -e "${BLUE}⏳ Esperando 10 segundos para que el rol se propague...${NC}"
sleep 10

echo -e "${BLUE}☁️ Paso 4: Creando/Actualizando función Lambda...${NC}"

# Intentar crear la función
aws lambda create-function \
  --function-name $FUNCTION_NAME \
  --runtime nodejs18.x \
  --role $ROLE_ARN \
  --handler index.handler \
  --zip-file fileb://function.zip \
  --timeout 30 \
  --memory-size 512 \
  --region $REGION 2>/dev/null

if [ $? -ne 0 ]; then
  echo -e "${BLUE}Función ya existe, actualizando código...${NC}"
  aws lambda update-function-code \
    --function-name $FUNCTION_NAME \
    --zip-file fileb://function.zip \
    --region $REGION
fi

echo -e "${BLUE}🌐 Paso 5: Creando API Gateway...${NC}"

# Crear API Gateway
API_ID=$(aws apigatewayv2 create-api \
  --name "claude-proxy-api" \
  --protocol-type HTTP \
  --cors-configuration AllowOrigins='*',AllowMethods='POST,OPTIONS',AllowHeaders='Content-Type' \
  --region $REGION \
  --query 'ApiId' \
  --output text 2>/dev/null)

if [ -z "$API_ID" ]; then
  echo -e "${BLUE}API ya existe, obteniendo ID...${NC}"
  API_ID=$(aws apigatewayv2 get-apis \
    --query "Items[?Name=='claude-proxy-api'].ApiId" \
    --output text \
    --region $REGION)
fi

echo -e "${GREEN}✅ API ID: $API_ID${NC}"

# Crear integración
INTEGRATION_ID=$(aws apigatewayv2 create-integration \
  --api-id $API_ID \
  --integration-type AWS_PROXY \
  --integration-uri arn:aws:lambda:$REGION:$(aws sts get-caller-identity --query Account --output text):function:$FUNCTION_NAME \
  --payload-format-version 2.0 \
  --region $REGION \
  --query 'IntegrationId' \
  --output text 2>/dev/null)

if [ -z "$INTEGRATION_ID" ]; then
  INTEGRATION_ID=$(aws apigatewayv2 get-integrations \
    --api-id $API_ID \
    --query 'Items[0].IntegrationId' \
    --output text \
    --region $REGION)
fi

# Crear ruta
aws apigatewayv2 create-route \
  --api-id $API_ID \
  --route-key "POST /chat" \
  --target integrations/$INTEGRATION_ID \
  --region $REGION 2>/dev/null

# Crear stage
aws apigatewayv2 create-stage \
  --api-id $API_ID \
  --stage-name prod \
  --auto-deploy \
  --region $REGION 2>/dev/null

# Dar permiso a API Gateway para invocar Lambda
aws lambda add-permission \
  --function-name $FUNCTION_NAME \
  --statement-id apigateway-invoke \
  --action lambda:InvokeFunction \
  --principal apigateway.amazonaws.com \
  --source-arn "arn:aws:execute-api:$REGION:$(aws sts get-caller-identity --query Account --output text):$API_ID/*/*" \
  --region $REGION 2>/dev/null

# Obtener URL
API_URL="https://${API_ID}.execute-api.${REGION}.amazonaws.com/prod/chat"

echo ""
echo -e "${GREEN}╔═══════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║                                                       ║${NC}"
echo -e "${GREEN}║   ✅ ¡DESPLIEGUE EXITOSO!                            ║${NC}"
echo -e "${GREEN}║                                                       ║${NC}"
echo -e "${GREEN}╚═══════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "${BLUE}📍 URL de tu API:${NC}"
echo -e "${GREEN}$API_URL${NC}"
echo ""
echo -e "${BLUE}📝 Actualiza tu .env con:${NC}"
echo -e "${GREEN}VITE_CLAUDE_PROXY_URL=$API_URL${NC}"
echo ""
echo -e "${BLUE}🧪 Probar con curl:${NC}"
echo -e "curl -X POST $API_URL \\"
echo -e "  -H 'Content-Type: application/json' \\"
echo -e "  -d '{\"messages\":[{\"role\":\"user\",\"content\":\"Hola\"}],\"system\":\"Eres un médico amigable\"}'"
echo ""

# Limpiar archivos temporales
rm -f function.zip trust-policy.json bedrock-policy.json

echo -e "${GREEN}✨ ¡Listo para usar!${NC}"
