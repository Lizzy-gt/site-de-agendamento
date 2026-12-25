const test = require('node:test');
const assert = require('node:assert/strict');
const appointmentModel = require('../models/appointmentModel');
const {
    createAdminAppointment,
    createPublicAppointment,
    hideAdminAppointment,
    getAvailability,
    getAdminMetrics
} = require('../controllers/appointmentController');

function response() {
    return {
        body: null,
        statusCode: 200,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        }
    };
}

test('availability uses the selected procedure count', async () => {
    const originalListOccupiedTimes = appointmentModel.listOccupiedTimes;
    appointmentModel.listOccupiedTimes = async () => [];

    try {
        const res = response();
        await getAvailability({ query: { date: '2099-05-21', procedureCount: '2' } }, res);

        assert.equal(res.body.available[0], '09:00');
        assert.equal(res.body.available[res.body.available.length - 1], '20:00');
    } finally {
        appointmentModel.listOccupiedTimes = originalListOccupiedTimes;
    }
});

test('returns a conflict when the selected slot overlaps another appointment', async () => {
    const originalCreate = appointmentModel.create;
    appointmentModel.create = async () => ({ affectedRows: 0, conflict: true });

    try {
        const res = response();
        await createPublicAppointment({
            body: {
                name: 'Cliente Exemplo',
                phone: '11972400415',
                serviceId: 1,
                appointmentType: 'application',
                date: '2099-05-21',
                time: '11:00'
            }
        }, res);

        assert.equal(res.statusCode, 409);
        assert.equal(res.body.error, 'Esse horário conflita com outro atendimento. Escolha outro horário.');
    } finally {
        appointmentModel.create = originalCreate;
    }
});

test('rejects combining two procedures from the same category', async () => {
    const originalCreate = appointmentModel.create;
    appointmentModel.create = async () => ({ affectedRows: 0, invalidServiceCombination: true });

    try {
        const res = response();
        await createPublicAppointment({
            body: {
                name: 'Cliente Exemplo',
                phone: '11972400415',
                serviceIds: [1, 2],
                appointmentType: 'application',
                date: '2099-05-21',
                time: '10:00'
            }
        }, res);

        assert.equal(res.statusCode, 400);
        assert.equal(res.body.error, 'Não combine duas opções da mesma categoria; escolha no máximo uma de cílios e uma de sobrancelhas.');
    } finally {
        appointmentModel.create = originalCreate;
    }
});

test('persists maintenance type for public and administrative bookings', async () => {
    const originalCreate = appointmentModel.create;
    const requests = [
        { handler: createPublicAppointment, type: 'maintenance_15_days', status: 'pending' },
        { handler: createAdminAppointment, type: 'maintenance_20_days', status: 'confirmed' }
    ];

    try {
        for (const request of requests) {
            let createdAppointment;
            let createdStatus;
            appointmentModel.create = async (appointment, status) => {
                createdAppointment = appointment;
                createdStatus = status;
                return { affectedRows: 1, insertId: 17 };
            };

            const res = response();
            await request.handler({
                body: {
                    name: 'Cliente Exemplo',
                    phone: '11972400415',
                    serviceId: 1,
                    appointmentType: request.type,
                    date: '2099-05-21',
                    time: '10:00'
                }
            }, res);

            assert.equal(res.statusCode, 201);
            assert.equal(res.body.appointmentType, request.type);
            assert.equal(createdAppointment.appointmentType, request.type);
            assert.equal(createdStatus, request.status);
        }
    } finally {
        appointmentModel.create = originalCreate;
    }
});

test('calculates the monthly average from the first appointment through this month', async () => {
    const originalGetAdminMetrics = appointmentModel.getAdminMetrics;
    const year = new Date().getFullYear();
    const monthCount = new Date().getMonth() + 1;
    appointmentModel.getAdminMetrics = async () => ({
        appointment_count: 12,
        total_value: '1420.50',
        first_appointment_date: `${year}-01-15`
    });

    try {
        const res = response();
        await getAdminMetrics({}, res);

        assert.deepEqual(res.body, {
            appointmentCount: 12,
            averageMonthlyAppointments: 12 / monthCount,
            monthCount,
            totalValue: 1420.5
        });
    } finally {
        appointmentModel.getAdminMetrics = originalGetAdminMetrics;
    }
});

test('returns zero metrics when there are no appointments', async () => {
    const originalGetAdminMetrics = appointmentModel.getAdminMetrics;
    appointmentModel.getAdminMetrics = async () => ({
        appointment_count: '0',
        total_value: '0.00',
        first_appointment_date: null
    });

    try {
        const res = response();
        await getAdminMetrics({}, res);

        assert.deepEqual(res.body, {
            appointmentCount: 0,
            averageMonthlyAppointments: 0,
            monthCount: 0,
            totalValue: 0
        });
    } finally {
        appointmentModel.getAdminMetrics = originalGetAdminMetrics;
    }
});

test('hides an appointment from the admin panel without deleting it', async () => {
    const originalHideFromAdmin = appointmentModel.hideFromAdmin;
    appointmentModel.hideFromAdmin = async id => id === 17;

    try {
        const res = response();
        await hideAdminAppointment({ params: { id: '17' } }, res);

        assert.equal(res.statusCode, 200);
        assert.deepEqual(res.body, { id: 17, hidden: true });
    } finally {
        appointmentModel.hideFromAdmin = originalHideFromAdmin;
    }
});

test('rejects invalid appointment ids when hiding from the admin panel', async () => {
    const originalHideFromAdmin = appointmentModel.hideFromAdmin;
    appointmentModel.hideFromAdmin = async () => {
        throw new Error('Should not be called for invalid ids.');
    };

    try {
        const res = response();
        await hideAdminAppointment({ params: { id: '0' } }, res);

        assert.equal(res.statusCode, 400);
        assert.deepEqual(res.body, { error: 'Agendamento inválido.' });
    } finally {
        appointmentModel.hideFromAdmin = originalHideFromAdmin;
    }
});

test('returns not found when the appointment to hide does not exist', async () => {
    const originalHideFromAdmin = appointmentModel.hideFromAdmin;
    appointmentModel.hideFromAdmin = async () => false;

    try {
        const res = response();
        await hideAdminAppointment({ params: { id: '17' } }, res);

        assert.equal(res.statusCode, 404);
        assert.deepEqual(res.body, { error: 'Agendamento não encontrado.' });
    } finally {
        appointmentModel.hideFromAdmin = originalHideFromAdmin;
    }
});
