require('./config/env');

async function checkDatabase() {
    const pool = require('./config/database');

    try {
        const connection = await pool.getConnection();
        try {
            await connection.query('SELECT 1');
            const [rows] = await connection.query("SHOW SESSION STATUS LIKE 'Ssl_cipher'");
            const cipher = rows.find(row => row.Variable_name === 'Ssl_cipher')?.Value;

            if (!cipher) {
                throw new Error('A sessão MySQL não confirmou uma cifra TLS.');
            }

            console.log(`Conexão MySQL com TLS validado. Cifra: ${cipher}`);
        } finally {
            connection.release();
        }
    } finally {
        await pool.end();
    }
}

checkDatabase().catch(error => {
    if (error.code === 'ER_ACCESS_DENIED_ERROR') {
        console.error('Falha na autenticação MySQL. Confira DB_USER, DB_PASSWORD e host/permissões da conta.');
    } else if (error.code === 'HANDSHAKE_SSL_ERROR') {
        console.error('Validação TLS recusada:', error.message);
    } else {
        console.error('Falha no teste MySQL/TLS:', error.code || error.message);
    }
    process.exitCode = 1;
});
