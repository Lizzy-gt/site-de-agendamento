const {
    appointmentSlotIntervalMinutes,
    closingTimeMinutes,
    getAppointmentDurationMinutes,
    maximumProcedureCount,
    openingTimeMinutes
} = require('../config/booking');
const appointmentTypes = new Set(['application', 'maintenance_15_days', 'maintenance_20_days']);

function validDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T12:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validTime(value, durationMinutes = getAppointmentDurationMinutes(1)) {
    if (typeof value !== 'string' || !/^\d{2}:\d{2}$/.test(value)) return false;
    const [hours, minutes] = value.split(':').map(Number);
    const start = hours * 60 + minutes;
    return minutes % appointmentSlotIntervalMinutes === 0
        && start >= openingTimeMinutes
        && start + durationMinutes <= closingTimeMinutes;
}

function validateAppointment(input) {
    const { name, phone, serviceId, date, time } = input;
    const appointmentType = input.appointmentType === undefined ? 'application' : input.appointmentType;
    const rawServiceIds = input.serviceIds === undefined ? [serviceId] : input.serviceIds;
    const normalizedPhone = typeof phone === 'string' ? phone.replace(/\D/g, '') : '';
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 160) {
        return { error: 'Informe um nome válido.' };
    }
    if (normalizedPhone.length < 10 || normalizedPhone.length > 13) {
        return { error: 'Informe um telefone válido com DDD.' };
    }
    if (!Array.isArray(rawServiceIds)
        || rawServiceIds.length < 1
        || rawServiceIds.length > maximumProcedureCount
        || rawServiceIds.some(id => !Number.isInteger(Number(id)) || Number(id) < 1)
        || new Set(rawServiceIds.map(Number)).size !== rawServiceIds.length) {
        return { error: 'Selecione um ou dois procedimentos diferentes.' };
    }
    if (!appointmentTypes.has(appointmentType)) {
        return { error: 'Selecione uma modalidade de atendimento válida.' };
    }
    if (rawServiceIds.length > 1 && appointmentType !== 'application') {
        return { error: 'Selecione Aplicação ao combinar procedimentos.' };
    }
    const serviceIds = rawServiceIds.map(Number);
    const durationMinutes = getAppointmentDurationMinutes(serviceIds.length);
    if (!validDate(date) || date < new Date().toISOString().slice(0, 10)) {
        return { error: 'A data escolhida não está disponível.' };
    }
    if (!validTime(time, durationMinutes)) return { error: 'Selecione um horário válido para a duração dos procedimentos.' };
    return {
        value: {
            name: name.trim(),
            phone: normalizedPhone,
            serviceId: serviceIds[0],
            serviceIds,
            appointmentType,
            date,
            time,
            durationMinutes
        }
    };
}

module.exports = { validDate, validateAppointment, validTime };
