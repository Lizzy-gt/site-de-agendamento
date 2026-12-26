const appointmentModel = require('../models/appointmentModel');

const minimumIntervalMs = 60_000;
let lastRunAt = 0;
let running = null;

async function runCompletion() {
    try {
        const completedCount = await appointmentModel.completeExpiredAppointments();
        if (completedCount) {
            console.log(`${completedCount} atendimento(s) marcados automaticamente como concluídos.`);
        }
    } catch (error) {
        console.error('Não foi possível atualizar os atendimentos após o horário.', error.code || error.message);
    }
}

// Em ambiente serverless não há setInterval persistente; a conclusão roda sob demanda, no máximo uma vez por minuto por instância.
async function completeExpiredAppointmentsPeriodically(req, res, next) {
    if (Date.now() - lastRunAt >= minimumIntervalMs) {
        lastRunAt = Date.now();
        running = runCompletion().finally(() => { running = null; });
    }
    if (running) await running;
    next();
}

module.exports = completeExpiredAppointmentsPeriodically;
