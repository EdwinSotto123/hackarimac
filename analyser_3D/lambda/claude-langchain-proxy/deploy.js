import { LambdaClient, UpdateFunctionCodeCommand, UpdateFunctionConfigurationCommand } from "@aws-sdk/client-lambda";
import { readFileSync, existsSync, rmSync } from 'fs';
import { execSync } from 'child_process';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import archiver from 'archiver';
import { createWriteStream } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const lambdaClient = new LambdaClient({ region: "us-east-1" });
const functionName = "claude-langchain-proxy";

async function createZip() {
    return new Promise((resolve, reject) => {
        const zipPath = join(__dirname, 'function.zip');
        
        if (existsSync(zipPath)) {
            rmSync(zipPath);
        }
        
        const output = createWriteStream(zipPath);
        const archive = archiver('zip', { zlib: { level: 9 } });
        
        output.on('close', () => {
            console.log('✅ ZIP creado:', (archive.pointer() / 1024 / 1024).toFixed(2), 'MB');
            resolve(zipPath);
        });
        
        archive.on('error', reject);
        archive.pipe(output);
        
        archive.file('index.js', { name: 'index.js' });
        archive.file('package.json', { name: 'package.json' });
        archive.directory('node_modules/', 'node_modules');
        
        archive.finalize();
    });
}

async function deploy() {
    console.log('🚀 Desplegando Lambda con LangChain...\n');
    
    try {
        console.log('📥 Instalando dependencias...');
        execSync('npm install --omit=dev', { cwd: __dirname, stdio: 'inherit' });
        console.log('✅ Dependencias instaladas\n');
        
        console.log('📦 Creando ZIP...');
        const zipPath = await createZip();
        
        console.log('\n☁️  Subiendo a Lambda...');
        const zipBuffer = readFileSync(zipPath);
        
        await lambdaClient.send(new UpdateFunctionCodeCommand({
            FunctionName: functionName,
            ZipFile: zipBuffer
        }));
        console.log('✅ Código actualizado\n');
        
        console.log('⚙️  Actualizando configuración...');
        await lambdaClient.send(new UpdateFunctionConfigurationCommand({
            FunctionName: functionName,
            Timeout: 30,
            MemorySize: 512
        }));
        console.log('✅ Configuración actualizada\n');
        
        console.log('🎉 Despliegue completado!');
        
    } catch (error) {
        console.error('❌ Error:', error.message);
        process.exit(1);
    }
}

deploy();
