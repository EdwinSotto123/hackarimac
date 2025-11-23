# Script PowerShell para desplegar Lambda con API Gateway en Windows

Write-Host "🚀 Desplegando Claude Proxy Lambda..." -ForegroundColor Blue

# Variables
$FUNCTION_NAME = "claude-proxy"
$REGION = "us-east-1"
$ROLE_NAME = "claude-proxy-lambda-role"

Write-Host "📦 Paso 1: Instalando dependencias..." -ForegroundColor Cyan
npm install

Write-Host "📦 Paso 2: Creando paquete ZIP..." -ForegroundColor Cyan
Compress-Archive -Path index.js,node_modules,package.json -DestinationPath function.zip -Force

Write-Host "🔐 Paso 3: Creando rol IAM..." -ForegroundColor Cyan

# Crear política de confianza
$trustPolicy = @"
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
"@
$trustPolicy | Out-File -FilePath trust-policy.json -Encoding utf8

# Crear rol
try {
    $roleResult = aws iam create-role --role-name $ROLE_NAME --assume-role-policy-document file://trust-policy.json --query 'Role.Arn' --output text 2>&1
    $ROLE_ARN = $roleResult
} catch {
    Write-Host "Rol ya existe, obteniendo ARN..." -ForegroundColor Yellow
    $ROLE_ARN = aws iam get-role --role-name $ROLE_NAME --query 'Role.Arn' --output text
}

Write-Host "✅ Rol ARN: $ROLE_ARN" -ForegroundColor Green

# Adjuntar políticas
Write-Host "📋 Adjuntando políticas..." -ForegroundColor Cyan
aws iam attach-role-policy --role-name $ROLE_NAME --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole

# Crear política para Bedrock
$bedrockPolicy = @"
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
"@
$bedrockPolicy | Out-File -FilePath bedrock-policy.json -Encoding utf8

try {
    $policyResult = aws iam create-policy --policy-name claude-bedrock-access --policy-document file://bedrock-policy.json --query 'Policy.Arn' --output text 2>&1
    $POLICY_ARN = $policyResult
} catch {
    $ACCOUNT_ID = aws sts get-caller-identity --query Account --output text
    $POLICY_ARN = "arn:aws:iam::${ACCOUNT_ID}:policy/claude-bedrock-access"
}

aws iam attach-role-policy --role-name $ROLE_NAME --policy-arn $POLICY_ARN

Write-Host "⏳ Esperando 10 segundos para que el rol se propague..." -ForegroundColor Cyan
Start-Sleep -Seconds 10

Write-Host "☁️ Paso 4: Creando/Actualizando función Lambda..." -ForegroundColor Cyan

try {
    aws lambda create-function `
        --function-name $FUNCTION_NAME `
        --runtime nodejs18.x `
        --role $ROLE_ARN `
        --handler index.handler `
        --zip-file fileb://function.zip `
        --timeout 30 `
        --memory-size 512 `
        --region $REGION 2>&1
} catch {
    Write-Host "Función ya existe, actualizando código..." -ForegroundColor Yellow
    aws lambda update-function-code `
        --function-name $FUNCTION_NAME `
        --zip-file fileb://function.zip `
        --region $REGION
}

Write-Host "🌐 Paso 5: Creando API Gateway..." -ForegroundColor Cyan

try {
    $API_ID = aws apigatewayv2 create-api `
        --name "claude-proxy-api" `
        --protocol-type HTTP `
        --cors-configuration "AllowOrigins='*',AllowMethods='POST,OPTIONS',AllowHeaders='Content-Type'" `
        --region $REGION `
        --query 'ApiId' `
        --output text 2>&1
} catch {
    Write-Host "API ya existe, obteniendo ID..." -ForegroundColor Yellow
    $API_ID = aws apigatewayv2 get-apis --query "Items[?Name=='claude-proxy-api'].ApiId" --output text --region $REGION
}

Write-Host "✅ API ID: $API_ID" -ForegroundColor Green

# Crear integración
$ACCOUNT_ID = aws sts get-caller-identity --query Account --output text
$LAMBDA_ARN = "arn:aws:lambda:${REGION}:${ACCOUNT_ID}:function:${FUNCTION_NAME}"

try {
    $INTEGRATION_ID = aws apigatewayv2 create-integration `
        --api-id $API_ID `
        --integration-type AWS_PROXY `
        --integration-uri $LAMBDA_ARN `
        --payload-format-version 2.0 `
        --region $REGION `
        --query 'IntegrationId' `
        --output text 2>&1
} catch {
    $INTEGRATION_ID = aws apigatewayv2 get-integrations --api-id $API_ID --query 'Items[0].IntegrationId' --output text --region $REGION
}

# Crear ruta
try {
    aws apigatewayv2 create-route `
        --api-id $API_ID `
        --route-key "POST /chat" `
        --target "integrations/$INTEGRATION_ID" `
        --region $REGION 2>&1
} catch {}

# Crear stage
try {
    aws apigatewayv2 create-stage `
        --api-id $API_ID `
        --stage-name prod `
        --auto-deploy `
        --region $REGION 2>&1
} catch {}

# Dar permiso a API Gateway
$SOURCE_ARN = "arn:aws:execute-api:${REGION}:${ACCOUNT_ID}:${API_ID}/*/*"
try {
    aws lambda add-permission `
        --function-name $FUNCTION_NAME `
        --statement-id apigateway-invoke `
        --action lambda:InvokeFunction `
        --principal apigateway.amazonaws.com `
        --source-arn $SOURCE_ARN `
        --region $REGION 2>&1
} catch {}

# URL final
$API_URL = "https://${API_ID}.execute-api.${REGION}.amazonaws.com/prod/chat"

Write-Host ""
Write-Host "╔═══════════════════════════════════════════════════════╗" -ForegroundColor Green
Write-Host "║                                                       ║" -ForegroundColor Green
Write-Host "║   ✅ ¡DESPLIEGUE EXITOSO!                            ║" -ForegroundColor Green
Write-Host "║                                                       ║" -ForegroundColor Green
Write-Host "╚═══════════════════════════════════════════════════════╝" -ForegroundColor Green
Write-Host ""
Write-Host "📍 URL de tu API:" -ForegroundColor Cyan
Write-Host $API_URL -ForegroundColor Green
Write-Host ""
Write-Host "📝 Actualiza tu .env con:" -ForegroundColor Cyan
Write-Host "VITE_CLAUDE_PROXY_URL=$API_URL" -ForegroundColor Green
Write-Host ""
Write-Host "🧪 Probar con curl:" -ForegroundColor Cyan
Write-Host "curl -X POST $API_URL ``" -ForegroundColor White
Write-Host "  -H 'Content-Type: application/json' ``" -ForegroundColor White
Write-Host "  -d '{`"messages`":[{`"role`":`"user`",`"content`":`"Hola`"}],`"system`":`"Eres un médico amigable`"}'" -ForegroundColor White
Write-Host ""

# Limpiar archivos temporales
Remove-Item -Path function.zip,trust-policy.json,bedrock-policy.json -ErrorAction SilentlyContinue

Write-Host "✨ ¡Listo para usar!" -ForegroundColor Green
