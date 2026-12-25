const { getAppointmentDurationMinutes, getAvailableAppointmentTimes } = require('../config/booking');
const appointmentModel = require('../models/appointmentModel');
const { validDate, validateAppointment } = require('../utils/bookingValidation');

async function getAvailability(req, res) {
    const { date } = req.query;
    if (!validDate(date)) return res.status(400).json({ error: 'Informe a data no formato AAAA-MM-DD.' });
    const procedureCount = req.query.procedureCount === undefined ? 1 : Number(req.query.procedureCount);
    if (!getAppointmentDurationMinutes(procedureCount)) {
        return res.status(400).json({ error: 'Selecione um ou dois procedimentos para consultar os horários.' });
    }
    const occupied = await appointmentModel.listOccupiedTimes(date);
    res.json({ date, available: getAvailableAppointmentTimes(occupied, procedureCount) });
}

async function createPublicAppointment(req, res) {
    const validation = validateAppointment(req.body || {});
    if (validation.error) return res.status(400).json({ error: validation.error });
    const result = await appointmentModel.create(validation.value, 'pending');
    if (result.conflict) {
        return res.status(409).json({ error: 'Esse horário conflita com outro atendimento. Escolha outro horário.' });
    }
    if (result.invalidServiceCombination) {
        return res.status(400).json({ error: 'Não combine duas opções da mesma categoria; escolha no máximo uma de cílios e uma de sobrancelhas.' });
    }
    if (!result.affectedRows) return res.status(404).json({ error: 'Procedimento ou modalidade não disponível.' });
    return res.status(201).json({
        id: result.insertId,
        status: 'pending',
        serviceIds: validation.value.serviceIds,
        appointmentType: validation.value.appointmentType,
        date: validation.value.date,
        time: validation.value.time
    });
}

async function listAdminAppointments(req, res) {
    res.json(await appointmentModel.listAll());
}

async function hideAdminAppointment(req, res) {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
        return res.status(400).json({ error: 'Agendamento inválido.' });
    }
    if (!await appointmentModel.hideFromAdmin(id)) {
        return res.status(404).json({ error: 'Agendamento não encontrado.' });
    }
    res.json({ id, hidden: true });
}

async function getAdminMetrics(req, res) {
    const summary = await appointmentModel.getAdminMetrics();
    const appointmentCount = Number(summary.appointment_count);
    const totalValue = Number(summary.total_value);
    if (!Number.isFinite(appointmentCount) || !Number.isFinite(totalValue)) {
        throw new Error('Os indicadores de agendamento retornaram valores inválidos.');
    }

    let monthCount = 0;
    if (summary.first_appointment_date) {
        const [year, month] = String(summary.first_appointment_date).slice(0, 7).split('-').map(Number);
        if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
            throw new Error('A data do primeiro agendamento é inválida.');
        }
        const hoje = new Date();
        monthCount = Math.max(1, (hoje.getFullYear() - year) * 12 + hoje.getMonth() - month + 2);
    }

    res.json({
        appointmentCount,
        averageMonthlyAppointments: monthCount ? appointmentCount / monthCount : 0,
        monthCount,
        totalValue
    });
}

async function createAdminAppointment(req, res) {
    const validation = validateAppointment(req.body || {});
    if (validation.error) return res.status(400).json({ error: validation.error });
    const result = await appointmentModel.create(validation.value, 'confirmed');
    if (result.conflict) {
        return res.status(409).json({ error: 'Esse horário conflita com outro atendimento. Escolha outro horário.' });
    }
    if (result.invalidServiceCombination) {
        return res.status(400).json({ error: 'Não combine duas opções da mesma categoria; escolha no máximo uma de cílios e uma de sobrancelhas.' });
    }
    if (!result.affectedRows) return res.status(404).json({ error: 'Procedimento ou modalidade não disponível.' });
    return res.status(201).json({
        id: result.insertId,
        status: 'confirmed',
        appointmentType: validation.value.appointmentType
    });
}

async function updateAppointmentStatus(req, res) {
    const id = Number(req.params.id);
    const { status } = req.body || {};
    if (!Number.isInteger(id) || id < 1 || !['confirmed', 'cancelled', 'completed'].includes(status)) {
        return res.status(400).json({ error: 'Agendamento ou status inválido.' });
    }
    if (!await appointmentModel.updateStatus(id, status)) {
        return res.status(404).json({ error: 'Agendamento não encontrado.' });
    }
    res.json({ id, status });
}

module.exports = {
    createAdminAppointment,
    createPublicAppointment,
    getAdminMetrics,
    getAvailability,
    hideAdminAppointment,
    listAdminAppointments,
    updateAppointmentStatus
};
