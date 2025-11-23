# Quick Deploy Script para Lambda
# Ejecutar desde: lambda/claude-proxy/

Write-Host "🚀 Desplegando Lambda con logs mejorados..." -ForegroundColor Cyan

# 1. Crear ZIP
Write-Host "`n📦 Creando function.zip..." -ForegroundColor Yellow
if (Test-Path "function.zip") {
    Remove-Item "function.zip" -Force
}

# Comprimir solo index.js y package.json
Compress-Archive -Path "index.js", "package.json" -DestinationPath "function.zip" -Force

Write-Host "✅ ZIP creado" -ForegroundColor Green

# 2. Actualizar Lambda
Write-Host "`n☁️ Actualizando función Lambda..." -ForegroundColor Yellow

aws lambda update-function-code `
    --function-name claude-proxy `
    --zip-file fileb://function.zip `
    --region us-east-1

if ($LASTEXITCODE -eq 0) {
    Write-Host "`n✅ Lambda actualizado exitosamente!" -ForegroundColor Green
    Write-Host "`n📋 Para ver los logs en tiempo real:" -ForegroundColor Cyan
    Write-Host "aws logs tail /aws/lambda/claude-proxy --follow --region us-east-1" -ForegroundColor White
} else {
    Write-Host "`n❌ Error al actualizar Lambda" -ForegroundColor Red
    exit 1
}

Write-Host "`n🧪 Ahora prueba con:" -ForegroundColor Cyan
Write-Host "1. Abre test-lambda-response.html en tu navegador" -ForegroundColor White
Write-Host "2. O prueba tu app normalmente" -ForegroundColor White
