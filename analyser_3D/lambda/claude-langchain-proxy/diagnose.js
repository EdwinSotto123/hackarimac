import { CloudWatchLogsClient, FilterLogEventsCommand } from "@aws-sdk/client-cloudwatch-logs";
import { LambdaClient, GetFunctionConfigurationCommand, UpdateFunctionConfigurationCommand } from "@aws-sdk/client-lambda";
import { EC2Client, DescribeSecurityGroupsCommand, AuthorizeSecurityGroupIngressCommand } from "@aws-sdk/client-ec2";
import { RDSClient, DescribeDBClustersCommand } from "@aws-sdk/client-rds";

const region = "us-east-1";
const functionName = "claude-langchain-proxy";
const dbClusterIdentifier = "database-1";

const cwClient = new CloudWatchLogsClient({ region });
const lambdaClient = new LambdaClient({ region });
const ec2Client = new EC2Client({ region });
const rdsClient = new RDSClient({ region });

async function getLambdaLogs() {
    console.log("\n📋 Obteniendo logs de CloudWatch...\n");
    
    try {
        const command = new FilterLogEventsCommand({
            logGroupName: `/aws/lambda/${functionName}`,
            limit: 20,
            startTime: Date.now() - 3600000 // Última hora
        });
        
        const response = await cwClient.send(command);
        
        if (response.events && response.events.length > 0) {
            console.log("🔍 Últimos logs:\n");
            response.events.forEach(event => {
                console.log(event.message);
            });
        } else {
            console.log("⚠️ No se encontraron logs recientes");
        }
    } catch (error) {
        console.error("❌ Error obteniendo logs:", error.message);
    }
}

async function checkLambdaVPC() {
    console.log("\n🔍 Verificando configuración VPC de Lambda...\n");
    
    try {
        const command = new GetFunctionConfigurationCommand({
            FunctionName: functionName
        });
        
        const response = await lambdaClient.send(command);
        
        console.log("Lambda Configuration:");
        console.log("- Timeout:", response.Timeout, "segundos");
        console.log("- Memory:", response.MemorySize, "MB");
        
        if (response.VpcConfig) {
            console.log("- VPC ID:", response.VpcConfig.VpcId || "No configurado");
            console.log("- Subnets:", response.VpcConfig.SubnetIds || []);
            console.log("- Security Groups:", response.VpcConfig.SecurityGroupIds || []);
            
            return {
                vpcId: response.VpcConfig.VpcId,
                securityGroupIds: response.VpcConfig.SecurityGroupIds,
                timeout: response.Timeout
            };
        } else {
            console.log("⚠️ Lambda NO está en VPC - Esto es el problema!");
            return null;
        }
    } catch (error) {
        console.error("❌ Error:", error.message);
        return null;
    }
}

async function checkRDSConfig() {
    console.log("\n🔍 Verificando configuración de Aurora...\n");
    
    try {
        const command = new DescribeDBClustersCommand({
            DBClusterIdentifier: dbClusterIdentifier
        });
        
        const response = await rdsClient.send(command);
        const cluster = response.DBClusters[0];
        
        console.log("Aurora Configuration:");
        console.log("- Endpoint:", cluster.Endpoint);
        console.log("- Port:", cluster.Port);
        console.log("- VPC ID:", cluster.DBSubnetGroup?.VpcId);
        console.log("- Security Groups:", cluster.VpcSecurityGroups?.map(sg => sg.VpcSecurityGroupId));
        console.log("- Publicly Accessible:", cluster.PubliclyAccessible);
        
        return {
            vpcId: cluster.DBSubnetGroup?.VpcId,
            securityGroupIds: cluster.VpcSecurityGroups?.map(sg => sg.VpcSecurityGroupId),
            endpoint: cluster.Endpoint,
            port: cluster.Port
        };
    } catch (error) {
        console.error("❌ Error:", error.message);
        return null;
    }
}

async function checkSecurityGroupRules(sgId) {
    console.log(`\n🔍 Verificando reglas del Security Group ${sgId}...\n`);
    
    try {
        const command = new DescribeSecurityGroupsCommand({
            GroupIds: [sgId]
        });
        
        const response = await ec2Client.send(command);
        const sg = response.SecurityGroups[0];
        
        console.log("Inbound Rules:");
        sg.IpPermissions.forEach(rule => {
            console.log(`- Port ${rule.FromPort}-${rule.ToPort}:`, 
                rule.IpRanges?.map(r => r.CidrIp) || 
                rule.UserIdGroupPairs?.map(g => g.GroupId) || 
                "Unknown");
        });
        
        return sg;
    } catch (error) {
        console.error("❌ Error:", error.message);
        return null;
    }
}

async function suggestFixes(lambdaConfig, rdsConfig) {
    console.log("\n\n🔧 DIAGNÓSTICO Y SOLUCIONES:\n");
    console.log("=".repeat(60));
    
    if (!lambdaConfig) {
        console.log("\n❌ PROBLEMA 1: Lambda NO está en VPC");
        console.log("\n✅ SOLUCIÓN:");
        console.log("   1. Ve a AWS Console → Lambda → " + functionName);
        console.log("   2. Configuration → VPC");
        console.log("   3. Edit → Selecciona el VPC:", rdsConfig?.vpcId);
        console.log("   4. Selecciona las MISMAS subnets privadas que Aurora");
        console.log("   5. Selecciona el Security Group de Aurora:", rdsConfig?.securityGroupIds?.[0]);
        return;
    }
    
    if (lambdaConfig.vpcId !== rdsConfig?.vpcId) {
        console.log("\n❌ PROBLEMA 2: Lambda y Aurora en VPCs diferentes");
        console.log("   Lambda VPC:", lambdaConfig.vpcId);
        console.log("   Aurora VPC:", rdsConfig?.vpcId);
    }
    
    if (lambdaConfig.timeout < 30) {
        console.log("\n⚠️ PROBLEMA 3: Timeout muy bajo");
        console.log("   Timeout actual:", lambdaConfig.timeout, "segundos");
        console.log("\n✅ SOLUCIÓN: Aumentar a 30 segundos");
        console.log("   Ejecuta: node fix-timeout.js");
    }
    
    console.log("\n\n📝 PASOS MANUALES NECESARIOS:");
    console.log("=".repeat(60));
    console.log("\n1. Configurar Lambda en VPC:");
    console.log("   aws lambda update-function-configuration \\");
    console.log("     --function-name", functionName, "\\");
    console.log("     --vpc-config SubnetIds=subnet-xxx,subnet-yyy,SecurityGroupIds=" + rdsConfig?.securityGroupIds?.[0]);
    
    console.log("\n2. Verificar Security Group permite puerto 5432:");
    console.log("   - El SG de Aurora debe permitir tráfico desde el SG de Lambda");
    console.log("   - O permitir 0.0.0.0/0 en puerto 5432 (si es público)");
    
    console.log("\n3. Aumentar timeout:");
    console.log("   aws lambda update-function-configuration \\");
    console.log("     --function-name", functionName, "\\");
    console.log("     --timeout 30");
}

// Ejecutar diagnóstico
async function main() {
    console.log("🏥 DIAGNÓSTICO DE CONECTIVIDAD LAMBDA → AURORA");
    console.log("=".repeat(60));
    
    await getLambdaLogs();
    const lambdaConfig = await checkLambdaVPC();
    const rdsConfig = await checkRDSConfig();
    
    if (lambdaConfig?.securityGroupIds?.[0]) {
        await checkSecurityGroupRules(lambdaConfig.securityGroupIds[0]);
    }
    
    if (rdsConfig?.securityGroupIds?.[0]) {
        await checkSecurityGroupRules(rdsConfig.securityGroupIds[0]);
    }
    
    await suggestFixes(lambdaConfig, rdsConfig);
}

main().catch(console.error);
