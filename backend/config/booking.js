const openingTimeMinutes = 9 * 60;
const closingTimeMinutes = 23 * 60;
const appointmentSlotIntervalMinutes = 60;
const baseProcedureDurationMinutes = 90;
const additionalProcedureDurationMinutes = 60;
const legacyAppointmentDurationMinutes = 150;
const maximumProcedureCount = 2;

function getAppointmentDurationMinutes(procedureCount) {
    if (!Number.isInteger(procedureCount) || procedureCount < 1 || procedureCount > maximumProcedureCount) {
        return null;
    }
    return baseProcedureDurationMinutes + (procedureCount - 1) * additionalProcedureDurationMinutes;
}

function minutesFromTime(time) {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
}

function formatTime(minutes) {
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

const appointmentTimes = [];
for (let time = openingTimeMinutes; time + baseProcedureDurationMinutes <= closingTimeMinutes; time += appointmentSlotIntervalMinutes) {
    appointmentTimes.push(formatTime(time));
}

function getAvailableAppointmentTimes(occupiedAppointments, procedureCount = 1) {
    const durationMinutes = getAppointmentDurationMinutes(procedureCount);
    if (!durationMinutes) throw new RangeError('A quantidade de procedimentos selecionada é inválida.');

    return appointmentTimes.filter(time => {
        const start = minutesFromTime(time);
        const end = start + durationMinutes;
        if (end > closingTimeMinutes) return false;

        return !occupiedAppointments.some(appointment => {
            const occupiedTime = typeof appointment === 'string' ? appointment : appointment.time;
            const occupiedStart = minutesFromTime(occupiedTime);
            const occupiedDuration = typeof appointment === 'string'
                ? legacyAppointmentDurationMinutes
                : Number(appointment.duration_minutes) || legacyAppointmentDurationMinutes;
            const occupiedEnd = occupiedStart + occupiedDuration;
            return start < occupiedEnd && occupiedStart < end;
        });
    });
}

module.exports = {
    additionalProcedureDurationMinutes,
    appointmentSlotIntervalMinutes,
    appointmentTimes,
    baseProcedureDurationMinutes,
    closingTimeMinutes,
    getAppointmentDurationMinutes,
    getAvailableAppointmentTimes,
    maximumProcedureCount,
    openingTimeMinutes
};
