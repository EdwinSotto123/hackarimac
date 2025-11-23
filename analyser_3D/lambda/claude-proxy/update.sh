#!/bin/bash

# Script para actualizar solo el código de la Lambda

echo "🔄 Actualizando Lambda..."

FUNCTION_NAME="claude-proxy"
REGION="us-east-1"

echo "📦 Creando paquete ZIP..."
zip -r function.zip index.js node_modules/ package.json

echo "☁️ Subiendo a AWS Lambda..."
aws lambda update-function-code \
    --function-name $FUNCTION_NAME \
    --zip-file fileb://function.zip \
    --region $REGION

echo ""
echo "✅ Lambda actualizada!"
echo ""
echo "🧪 Prueba con:"
echo 'curl "https://jy70yzf53b.execute-api.us-east-1.amazonaws.com/prod/chat" \'
echo '  -X POST \'
echo '  -H "Content-Type: application/json" \'
echo '  -d '"'"'{"messages":[{"role":"user","content":"Hola"}],"system":"Eres un médico"}'"'"''
echo ""

rm -f function.zip
