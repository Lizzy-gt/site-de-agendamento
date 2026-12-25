require('./config/env');

const bcrypt = require('bcryptjs');

async function main() {
    let pool;
    try {
        pool = require('./config/database');
        const administratorModel = require('./models/administratorModel');
        const { ADMIN_INITIAL_USERNAME, ADMIN_INITIAL_PASSWORD } = process.env;
        if (!ADMIN_INITIAL_USERNAME || !ADMIN_INITIAL_PASSWORD) {
            throw new Error('Configure ADMIN_INITIAL_USERNAME e ADMIN_INITIAL_PASSWORD no .env.');
        }

        const passwordHash = await bcrypt.hash(ADMIN_INITIAL_PASSWORD, 12);
        await administratorModel.upsert(ADMIN_INITIAL_USERNAME, passwordHash);
        console.log('Conta administrativa criada/atualizada.');
    } finally {
        if (pool) {
            await pool.end();
        }
    }
}

main().catch(error => {
    const code = error.code || error.name || 'UNKNOWN_ERROR';
    const originalMessage = error.message || 'Sem mensagem de erro.';
    const password = process.env.DB_PASSWORD;
    const safeMessage = password
        ? originalMessage.split(password).join('[REDACTED]')
        : originalMessage;

    console.error(`Não foi possível criar a conta administrativa [${code}]: ${safeMessage}`);
    process.exitCode = 1;
});
