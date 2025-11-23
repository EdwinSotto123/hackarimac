const { Client } = require('pg');

const DB_CONFIG = {
    host: "database-1.cluster-c9uyqiqm4o2e.us-east-1.rds.amazonaws.com",
    port: 5432,
    database: "hackatonrimac",
    user: "postgres",
    password: "Tinjitta16#123",
    ssl: { rejectUnauthorized: false }
};

exports.handler = async (event) => {
    console.log("IoT Linking Event:", JSON.stringify(event, null, 2));

    // Expecting input like: { "userId": "123", "deviceId": "IOT-ABC-999", "deviceType": "smart_watch" }
    const { userId, deviceId, deviceType } = event;

    if (!userId || !deviceId) {
        return { statusCode: 400, body: JSON.stringify({ message: "Missing userId or deviceId" }) };
    }

    const client = new Client(DB_CONFIG);
    try {
        await client.connect();

        // Check if user exists
        const userCheck = await client.query('SELECT id FROM usuarios WHERE id = $1', [userId]);
        if (userCheck.rowCount === 0) {
            return { statusCode: 404, body: JSON.stringify({ message: "User not found" }) };
        }

        // Link device (Upsert logic or simple insert)
        // Assuming a table 'dispositivos_usuarios' exists or we create it on the fly (realistic scenario: it exists)
        const query = `
            INSERT INTO dispositivos_usuarios (usuario_id, device_id, tipo, fecha_vinculacion, estado)
            VALUES ($1, $2, $3, NOW(), 'activo')
            ON CONFLICT (device_id) 
            DO UPDATE SET usuario_id = EXCLUDED.usuario_id, fecha_vinculacion = NOW(), estado = 'activo'
            RETURNING id;
        `;
        
        // Note: You might need to create this table first in your SQL script if it doesn't exist.
        // For now, we assume it exists or this query will fail (which is fine for "realistic but not necessarily working")
        
        await client.query(query, [userId, deviceId, deviceType || 'unknown']);

        return {
            statusCode: 200,
            body: JSON.stringify({ 
                message: "Device linked successfully", 
                deviceId, 
                userId,
                status: "linked"
            })
        };

    } catch (error) {
        console.error("Database error:", error);
        return {
            statusCode: 500,
            body: JSON.stringify({ message: "Internal Server Error", error: error.message })
        };
    } finally {
        await client.end();
    }
};
