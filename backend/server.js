const path = require('node:path');
const express = require('express');
require('./config/env');

const app = require('./app');
const pool = require('./config/database');
const appointmentModel = require('./models/appointmentModel');

const port = Number(process.env.PORT || 3000);
const frontendPath = path.resolve(__dirname, '..', 'frontend');

function startFrontendServer() {
    if (process.env.NODE_ENV !== 'development') return;

    const origin = new URL(process.env.FRONTEND_ORIGIN);
    if (origin.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(origin.hostname)) {
        console.error('Servidor local do site não iniciado: FRONTEND_ORIGIN deve usar http://localhost ou http://127.0.0.1.');
        return;
    }

    const frontendApp = express();
    frontendApp.disable('x-powered-by');
    frontendApp.get('/', (req, res) => res.sendFile(path.join(frontendPath, 'Heloisa Beauty Studio.html')));
    frontendApp.use(express.static(frontendPath));

    const frontendPort = Number(origin.port || 80);
    const frontendServer = frontendApp.listen(frontendPort, origin.hostname, () => {
        console.log(`Site disponível em ${origin.origin}.`);
    });
    frontendServer.on('error', error => {
        const code = error.code || 'FRONTEND_STARTUP_ERROR';
        console.error('Não foi possível iniciar o servidor local do site.', code);
    });
}

async function start() {
    await pool.query('SELECT 1');
    const completeExpiredAppointments = async () => {
        try {
            const completedCount = await appointmentModel.completeExpiredAppointments();
            if (completedCount) {
                console.log(`${completedCount} atendimento(s) marcados automaticamente como concluídos.`);
            }
        } catch (error) {
            console.error('Não foi possível atualizar os atendimentos após o horário.', error.code || error.message);
        }
    };
    await completeExpiredAppointments();
    const completionInterval = setInterval(completeExpiredAppointments, 60_000);
    completionInterval.unref();
    app.listen(port, () => console.log(`API disponível na porta ${port}.`));
    startFrontendServer();
}

start().catch(error => {
    const code = error.code || 'STARTUP_ERROR';
    console.error('Não foi possível iniciar a API. Verifique a conexão MySQL, TLS e as variáveis de ambiente.', code);
    process.exitCode = 1;
});
