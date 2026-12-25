const test = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../config/database');
const appointmentModel = require('../models/appointmentModel');

test('stores both selected services and the combined appointment duration', async () => {
    const originalGetConnection = pool.getConnection;
    const statements = [];
    pool.getConnection = async () => ({
        execute: async (query, values) => {
            statements.push({ query, values });
            if (query.includes('GET_LOCK')) return [[{ acquired: 1 }]];
            if (query.includes('SELECT category FROM services')) return [[
                { category: 'Cílios' },
                { category: 'Sobrancelhas' }
            ]];
            if (query.includes('SELECT id FROM appointments')) return [[]];
            if (query.includes('INSERT INTO appointments')) return [{ affectedRows: 1, insertId: 23 }];
            return [[]];
        },
        release() {}
    });

    try {
        const result = await appointmentModel.create({
            name: 'Cliente Exemplo',
            phone: '11972400415',
            serviceIds: [1, 2],
            appointmentType: 'application',
            date: '2099-05-21',
            time: '10:00',
            durationMinutes: 150
        });

        const insert = statements.find(statement => statement.query.includes('INSERT INTO appointments'));
        assert.equal(result.insertId, 23);
        assert.match(insert.query, /additional_service_id/);
        assert.match(insert.query, /duration_minutes/);
        assert.equal(insert.values[5], 150);
        assert.equal(insert.values[7], 2);
        assert.equal(insert.values[8], 1);
        assert.match(insert.query, /s2\.id IS NULL OR s\.category <> s2\.category/);
    } finally {
        pool.getConnection = originalGetConnection;
    }
});

test('rejects combining two procedures from the same category', async () => {
    const originalGetConnection = pool.getConnection;
    const statements = [];
    pool.getConnection = async () => ({
        execute: async (query, values) => {
            statements.push({ query, values });
            if (query.includes('GET_LOCK')) return [[{ acquired: 1 }]];
            if (query.includes('SELECT category FROM services')) return [[
                { category: 'Sobrancelhas' },
                { category: 'Sobrancelhas' }
            ]];
            return [[]];
        },
        release() {}
    });

    try {
        const result = await appointmentModel.create({
            name: 'Cliente Exemplo',
            phone: '11972400415',
            serviceIds: [1, 2],
            appointmentType: 'application',
            date: '2099-05-21',
            time: '10:00',
            durationMinutes: 150
        });

        assert.equal(result.invalidServiceCombination, true);
        assert.equal(statements.some(statement => statement.query.includes('INSERT INTO appointments')), false);
    } finally {
        pool.getConnection = originalGetConnection;
    }
});

test('automatically completes appointments using each stored duration', async () => {
    const originalExecute = pool.execute;
    let executedQuery;
    let executedValues;
    pool.execute = async (query, values) => {
        executedQuery = query;
        executedValues = values;
        return [{ affectedRows: 2 }];
    };

    try {
        const now = '2099-05-21 13:00:00';
        const completedCount = await appointmentModel.completeExpiredAppointments(now);

        assert.equal(completedCount, 2);
        assert.match(executedQuery, /status IN \('pending', 'confirmed'\)/);
        assert.match(executedQuery, /TIMESTAMPADD\(MINUTE, duration_minutes, TIMESTAMP\(appointment_date, appointment_time\)\) <= \?/);
        assert.deepEqual(executedValues, [now]);
    } finally {
        pool.execute = originalExecute;
    }
});
