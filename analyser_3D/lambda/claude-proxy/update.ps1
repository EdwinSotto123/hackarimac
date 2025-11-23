# Script para actualizar solo el código de la Lambda (sin recrear todo)

Write-Host "🔄 Actualizando Lambda..." -ForegroundColor Blue

$FUNCTION_NAME = "claude-proxy"
$REGION = "us-east-1"

Write-Host "📦 Creando paquete ZIP..." -ForegroundColor Cyan
Compress-Archive -Path index.js,node_modules,package.json -DestinationPath function.zip -Force

Write-Host "☁️ Subiendo a AWS Lambda..." -ForegroundColor Cyan
aws lambda update-function-code `
    --function-name $FUNCTION_NAME `
    --zip-file fileb://function.zip `
    --region $REGION

Write-Host ""
Write-Host "✅ Lambda actualizada!" -ForegroundColor Green
Write-Host ""
Write-Host "🧪 Prueba con:" -ForegroundColor Cyan
Write-Host 'curl "https://jy70yzf53b.execute-api.us-east-1.amazonaws.com/prod/chat" `' -ForegroundColor White
Write-Host '  -Method POST `' -ForegroundColor White
Write-Host '  -Headers @{ "Content-Type" = "application/json" } `' -ForegroundColor White
Write-Host '  -Body ''{"messages":[{"role":"user","content":"Hola"}],"system":"Eres un médico"}''' -ForegroundColor White
Write-Host ""

Remove-Item -Path function.zip -ErrorAction SilentlyContinue
