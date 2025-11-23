const { Client } = require('pg');
const AWS = require('aws-sdk');

const DB_CONFIG = {
    host: "database-1.cluster-c9uyqiqm4o2e.us-east-1.rds.amazonaws.com",
    port: 5432,
    database: "hackatonrimac",
    user: "postgres",
    password: "Tinjitta16#123",
    ssl: { rejectUnauthorized: false }
};

// This Lambda handles WebSocket events from API Gateway
exports.handler = async (event) => {
    console.log("WebSocket Event:", JSON.stringify(event, null, 2));

    const routeKey = event.requestContext.routeKey;
    const connectionId = event.requestContext.connectionId;
    const domainName = event.requestContext.domainName;
    const stage = event.requestContext.stage;

    // API Gateway Management API to send messages back to client
    const apigwManagementApi = new AWS.ApiGatewayManagementApi({
        apiVersion: '2018-11-29',
        endpoint: domainName + '/' + stage
    });

    const client = new Client(DB_CONFIG);

    try {
        await client.connect();

        if (routeKey === '$connect') {
            // Store connectionId in DB
            // Table: websocket_connections (connection_id, user_id, created_at)
            // We might get user_id from query params or authorizer
            const userId = event.queryStringParameters ? event.queryStringParameters.userId : null;
            
            await client.query(
                'INSERT INTO websocket_connections (connection_id, user_id) VALUES ($1, $2)',
                [connectionId, userId]
            );
            console.log(`Connected: ${connectionId}`);
            return { statusCode: 200, body: 'Connected.' };

        } else if (routeKey === '$disconnect') {
            // Remove connectionId
            await client.query(
                'DELETE FROM websocket_connections WHERE connection_id = $1',
                [connectionId]
            );
            console.log(`Disconnected: ${connectionId}`);
            return { statusCode: 200, body: 'Disconnected.' };

        } else if (routeKey === 'sendMessage') {
            // Handle custom message
            const body = JSON.parse(event.body);
            const message = body.message;

            // Example: Echo back or broadcast
            // Let's just echo back for now
            await apigwManagementApi.postToConnection({
                ConnectionId: connectionId,
                Data: JSON.stringify({ action: 'reply', message: `Server received: ${message}` })
            }).promise();

            return { statusCode: 200, body: 'Message sent.' };
        } else {
            return { statusCode: 404, body: 'Route not found.' };
        }

    } catch (error) {
        console.error("Error:", error);
        return { statusCode: 500, body: 'Internal Error' };
    } finally {
        await client.end();
    }
};
