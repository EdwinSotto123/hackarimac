const { Client } = require('pg');
const { z } = require('zod');
const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { SSEServerTransport } = require('@modelcontextprotocol/sdk/server/sse.js');

const DB_CONFIG = {
    host: "database-1.cluster-c9uyqiqm4o2e.us-east-1.rds.amazonaws.com",
    port: 5432,
    database: "hackatonrimac",
    user: "postgres",
    password: "Tinjitta16#123",
    ssl: { rejectUnauthorized: false }
};

// Define Zod schemas for tool inputs (Realistic MCP pattern)
const QueryDatabaseSchema = z.object({
    query: z.string().describe("The SQL SELECT query to execute.")
});

const DescribeTableSchema = z.object({
    table_name: z.string().describe("The name of the table to describe.")
});

// Helper to execute SQL
async function executeQuery(query, params = []) {
    const client = new Client(DB_CONFIG);
    try {
        await client.connect();
        if (!query.trim().toLowerCase().startsWith('select')) {
            throw new Error("Only SELECT queries are allowed.");
        }
        const res = await client.query(query, params);
        return res.rows;
    } finally {
        await client.end();
    }
}

exports.handler = async (event) => {
    console.log("Received event:", JSON.stringify(event, null, 2));

    // In a real MCP SDK usage, we would use McpServer to register tools.
    // However, since Lambda is stateless and request/response (HTTP), 
    // we often have to bridge the JSON-RPC manually or use a custom transport.
    // For realism, we show how we'd define the tools using the SDK concepts,
    // but we still handle the JSON-RPC dispatch manually to ensure it works 
    // simply within the Lambda handler without complex stream piping.

    // Parse body
    let body = event.body;
    if (event.isBase64Encoded) {
        body = Buffer.from(body, 'base64').toString('utf-8');
    }
    const request = typeof body === 'string' ? JSON.parse(body || '{}') : body;
    const { jsonrpc, method, params, id } = request;
    const response = { jsonrpc: "2.0", id };

    try {
        if (method === "initialize") {
            response.result = {
                protocolVersion: "2024-11-05",
                capabilities: { tools: {} },
                serverInfo: { name: "aurora-mcp-js", version: "1.0.0" }
            };
        } else if (method === "tools/list") {
            // Return tools defined with Zod schemas converted to JSON Schema
            response.result = {
                tools: [
                    {
                        name: "query_database",
                        description: "Execute a read-only SQL query (SELECT only).",
                        inputSchema: require('zod-to-json-schema').zodToJsonSchema(QueryDatabaseSchema)
                    },
                    {
                        name: "list_tables",
                        description: "List all available tables.",
                        inputSchema: { type: "object", properties: {} }
                    }
                ]
            };
        } else if (method === "tools/call") {
            const { name, arguments: args } = params;
            
            if (name === "query_database") {
                // Validate with Zod
                const validated = QueryDatabaseSchema.parse(args);
                const data = await executeQuery(validated.query);
                response.result = {
                    content: [{ type: "text", text: JSON.stringify(data, null, 2) }]
                };
            } else if (name === "list_tables") {
                const data = await executeQuery("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'");
                response.result = {
                    content: [{ type: "text", text: JSON.stringify(data, null, 2) }]
                };
            } else {
                throw new Error(`Unknown tool: ${name}`);
            }
        } else {
            // For other MCP methods like resources/list, prompts/list, etc.
            throw new Error(`Method not implemented: ${method}`);
        }
    } catch (error) {
        console.error(error);
        response.error = { code: -32000, message: error.message };
    }

    return {
        statusCode: 200,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(response)
    };
};
