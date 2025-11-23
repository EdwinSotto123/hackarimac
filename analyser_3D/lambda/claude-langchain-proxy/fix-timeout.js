import { LambdaClient, UpdateFunctionConfigurationCommand } from "@aws-sdk/client-lambda";

const lambdaClient = new LambdaClient({ region: "us-east-1" });
const functionName = "claude-langchain-proxy";

async function fixTimeout() {
    console.log("🔧 Aumentando timeout de Lambda a 30 segundos...\n");
    
    try {
        const command = new UpdateFunctionConfigurationCommand({
            FunctionName: functionName,
            Timeout: 30
        });
        
        const response = await lambdaClient.send(command);
        console.log("✅ Timeout actualizado:", response.Timeout, "segundos");
        
    } catch (error) {
        console.error("❌ Error:", error.message);
    }
}

fixTimeout();
