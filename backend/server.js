const path = require('node:path');
const express = require('express');
require('./config/env');

const app = require('./app');

const port = Number(process.env.PORT || 3000);
const publicPath = path.resolve(__dirname, 'public');

// Na Vercel, app.js é a entrada da função e a pasta public é servida pela CDN.
// Este arquivo é usado apenas para rodar localmente com `npm start`.
async function start() {
    const pool = require('./config/database');
    const appointmentModel = require('./models/appointmentModel');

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

    const localServer = express();
    localServer.disable('x-powered-by');
    localServer.use(express.static(publicPath));
    localServer.use(app);
    localServer.listen(port, () => console.log(`Site e API disponíveis em http://localhost:${port}.`));
}

if (process.env.VERCEL) {
    module.exports = app;
} else {
    start().catch(error => {
        const code = error.code || 'STARTUP_ERROR';
        console.error('Não foi possível iniciar a API. Verifique a configuração do banco de dados.', code);
        process.exitCode = 1;
    });
}
