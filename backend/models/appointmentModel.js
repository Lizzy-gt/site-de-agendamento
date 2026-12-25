const pool = require('../config/database');
const { getAppointmentDurationMinutes } = require('../config/booking');

function studioLocalDateTime(date = new Date()) {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Sao_Paulo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23'
    }).formatToParts(date);
    const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    return `${values.year}-${values.month}-${values.day} ${values.hour}:${values.minute}:${values.second}`;
}

async function listOccupiedTimes(date) {
    const [rows] = await pool.execute(
        `SELECT TIME_FORMAT(appointment_time, '%H:%i') AS time, duration_minutes
         FROM appointments
         WHERE appointment_date = ? AND status IN ('pending', 'confirmed')`,
        [date]
    );
    return rows;
}

async function create(appointment, status = 'pending') {
    const {
        name,
        phone,
        serviceId,
        serviceIds = [serviceId],
        appointmentType,
        date,
        time,
        durationMinutes = getAppointmentDurationMinutes(serviceIds.length)
    } = appointment;
    const additionalServiceId = serviceIds[1] || null;
    const connection = await pool.getConnection();
    const lockName = `appointments:${date}`;
    let lockAcquired = false;

    try {
        const [lockRows] = await connection.execute('SELECT GET_LOCK(?, 10) AS acquired', [lockName]);
        lockAcquired = Number(lockRows[0].acquired) === 1;
        if (!lockAcquired) throw new Error(`Could not acquire the appointment lock for ${date}.`);

        if (additionalServiceId) {
            const [selectedServices] = await connection.execute(
                `SELECT category FROM services
                 WHERE active = TRUE AND id IN (?, ?)`,
                [serviceIds[0], additionalServiceId]
            );
            if (selectedServices.length === 2 && selectedServices[0].category === selectedServices[1].category) {
                return { affectedRows: 0, invalidServiceCombination: true };
            }
        }

        const [overlaps] = await connection.execute(
            `SELECT id FROM appointments
             WHERE appointment_date = ? AND status IN ('pending', 'confirmed')
               AND appointment_time < ADDTIME(?, SEC_TO_TIME(? * 60))
               AND ADDTIME(appointment_time, SEC_TO_TIME(duration_minutes * 60)) > ?
             LIMIT 1`,
            [date, time, durationMinutes, time]
        );
        if (overlaps.length) return { affectedRows: 0, conflict: true };

        const [result] = await connection.execute(
            `INSERT INTO appointments
                (customer_name, customer_phone, service_id, additional_service_id, appointment_type,
                 appointment_date, appointment_time, duration_minutes, status)
             SELECT ?, ?, s.id, s2.id, ?, ?, ?, ?, ?
             FROM services s
             LEFT JOIN services s2 ON s2.id = ? AND s2.active = TRUE
             WHERE s.id = ? AND s.active = TRUE
               AND (? IS NULL OR s2.id IS NOT NULL)
               AND (s2.id IS NULL OR s.category <> s2.category)
               AND (
                    ? = 'application'
                    OR (? = 'maintenance_15_days' AND s.maintenance_15_days_price > 0)
                    OR (? = 'maintenance_20_days' AND s.maintenance_20_days_price > 0)
               )`,
            [
                name,
                phone,
                appointmentType,
                date,
                time,
                durationMinutes,
                status,
                additionalServiceId,
                serviceIds[0] || serviceId,
                additionalServiceId,
                appointmentType,
                appointmentType,
                appointmentType
            ]
        );
        return result;
    } finally {
        try {
            if (lockAcquired) await connection.execute('SELECT RELEASE_LOCK(?)', [lockName]);
        } finally {
            connection.release();
        }
    }
}

async function listAll() {
    const [rows] = await pool.execute(
        `SELECT a.id, a.customer_name, a.customer_phone, a.appointment_date,
                TIME_FORMAT(a.appointment_time, '%H:%i') AS appointment_time,
                a.status, a.appointment_type,
                CONCAT_WS(' + ', s.name, s2.name) AS service,
                CONCAT_WS(' + ', s.category, s2.category) AS service_category,
                a.duration_minutes,
                a.admin_hidden_at,
                CASE a.appointment_type
                    WHEN 'maintenance_15_days' THEN s.maintenance_15_days_price
                    WHEN 'maintenance_20_days' THEN s.maintenance_20_days_price
                    ELSE s.price
                END + COALESCE(s2.price, 0) AS appointment_price
         FROM appointments a
         JOIN services s ON s.id = a.service_id
         LEFT JOIN services s2 ON s2.id = a.additional_service_id
         ORDER BY a.appointment_date, a.appointment_time`
    );
    return rows;
}

async function hideFromAdmin(id) {
    const [result] = await pool.execute(
        'UPDATE appointments SET admin_hidden_at = CURRENT_TIMESTAMP WHERE id = ?',
        [id]
    );
    if (result.affectedRows) return true;
    const [rows] = await pool.execute('SELECT id FROM appointments WHERE id = ?', [id]);
    return rows.length > 0;
}

async function getAdminMetrics() {
    const [rows] = await pool.execute(
        `SELECT
            SUM(CASE WHEN a.status <> 'cancelled' THEN 1 ELSE 0 END) AS appointment_count,
            COALESCE(SUM(CASE WHEN a.status <> 'cancelled' THEN
                CASE a.appointment_type
                    WHEN 'maintenance_15_days' THEN s.maintenance_15_days_price
                    WHEN 'maintenance_20_days' THEN s.maintenance_20_days_price
                    ELSE s.price
                END + COALESCE(s2.price, 0)
                ELSE 0
            END), 0) AS total_value,
            MIN(DATE_FORMAT(a.appointment_date, '%Y-%m-%d')) AS first_appointment_date
         FROM appointments a
         JOIN services s ON s.id = a.service_id
         LEFT JOIN services s2 ON s2.id = a.additional_service_id`
    );
    return rows[0];
}

async function updateStatus(id, status) {
    const [result] = await pool.execute('UPDATE appointments SET status = ? WHERE id = ?', [status, id]);
    if (result.affectedRows) return true;
    const [rows] = await pool.execute('SELECT id FROM appointments WHERE id = ?', [id]);
    return rows.length > 0;
}

async function completeExpiredAppointments(now = studioLocalDateTime()) {
    const [result] = await pool.execute(
        `UPDATE appointments
         SET status = 'completed'
         WHERE status IN ('pending', 'confirmed')
           AND TIMESTAMPADD(MINUTE, duration_minutes, TIMESTAMP(appointment_date, appointment_time)) <= ?`,
        [now]
    );
    return result.affectedRows;
}

module.exports = {
    completeExpiredAppointments,
    create,
    getAdminMetrics,
    hideFromAdmin,
    listAll,
    listOccupiedTimes,
    updateStatus
};
