const test = require('node:test');
const assert = require('node:assert/strict');
const { validDate, validateAppointment, validTime } = require('../utils/bookingValidation');

test('validates hourly start times and 1.5-hour or 2.5-hour durations', () => {
    assert.equal(validDate('2030-05-22'), true);
    assert.equal(validDate('2030-02-30'), false);
    assert.equal(validDate('22-05-2030'), false);
    assert.equal(validTime('09:00'), true);
    assert.equal(validTime('21:00'), true);
    assert.equal(validTime('21:30'), false);
    assert.equal(validTime('22:00'), false);
    assert.equal(validTime('10:00'), true);
    assert.equal(validTime('10:30'), false);
    assert.equal(validTime('10:15'), false);
    assert.equal(validTime('10:45'), false);
    assert.equal(validTime('08:00'), false);
    assert.equal(validTime('24:00'), false);
    assert.equal(validTime('20:00', 150), true);
    assert.equal(validTime('20:30', 150), false);
});

test('accepts appointments every day, including Sundays, Mondays, and holidays', () => {
    for (const date of ['2030-05-19', '2030-05-20', '2030-12-25', '2030-01-01']) {
        const result = validateAppointment({
            name: 'Cliente Exemplo',
            phone: '11972400415',
            serviceId: 1,
            date,
            time: '10:00'
        });
        assert.equal(result.error, undefined);
    }
});

test('normalizes phone number in a valid appointment request', () => {
    const result = validateAppointment({
        name: 'Cliente Exemplo',
        phone: '(11) 97240-0415',
        serviceId: 1,
        date: '2030-05-21',
        time: '10:00'
    });

    assert.equal(result.error, undefined);
    assert.equal(result.value.phone, '11972400415');
    assert.equal(result.value.appointmentType, 'application');
    assert.equal(result.value.durationMinutes, 90);
});

test('accepts each maintenance option and rejects unknown appointment types', () => {
    const baseRequest = {
        name: 'Cliente Exemplo',
        phone: '11972400415',
        serviceId: 1,
        date: '2030-05-21',
        time: '10:00'
    };

    for (const appointmentType of ['maintenance_15_days', 'maintenance_20_days']) {
        const result = validateAppointment({ ...baseRequest, appointmentType });
        assert.equal(result.error, undefined);
        assert.equal(result.value.appointmentType, appointmentType);
    }

    const invalid = validateAppointment({ ...baseRequest, appointmentType: 'maintenance_10_days' });
    assert.equal(invalid.error, 'Selecione uma modalidade de atendimento válida.');
});

test('accepts two distinct procedures for 2.5 hours and rejects invalid combinations', () => {
    const request = {
        name: 'Cliente Exemplo',
        phone: '11972400415',
        serviceIds: [1, 2],
        date: '2030-05-21',
        time: '20:00'
    };

    const result = validateAppointment(request);
    assert.equal(result.error, undefined);
    assert.deepEqual(result.value.serviceIds, [1, 2]);
    assert.equal(result.value.durationMinutes, 150);
    assert.equal(validateAppointment({ ...request, time: '20:30' }).error, 'Selecione um horário válido para a duração dos procedimentos.');
    assert.equal(validateAppointment({ ...request, serviceIds: [1, 1] }).error, 'Selecione um ou dois procedimentos diferentes.');
    assert.equal(validateAppointment({ ...request, serviceIds: [1, 2], appointmentType: 'maintenance_15_days' }).error,
        'Selecione Aplicação ao combinar procedimentos.');
});
