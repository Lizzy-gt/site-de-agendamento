const test = require('node:test');
const assert = require('node:assert/strict');
const { getAvailableAppointmentTimes } = require('../config/booking');

test('returns hourly start times that fit one or two procedures before closing', () => {
    const singleProcedureTimes = getAvailableAppointmentTimes([], 1);
    const twoProcedureTimes = getAvailableAppointmentTimes([], 2);

    assert.equal(singleProcedureTimes[0], '09:00');
    assert.equal(singleProcedureTimes[singleProcedureTimes.length - 1], '21:00');
    assert.equal(singleProcedureTimes.includes('09:30'), false);
    assert.equal(twoProcedureTimes[0], '09:00');
    assert.equal(twoProcedureTimes[twoProcedureTimes.length - 1], '20:00');
    assert.equal(twoProcedureTimes.includes('20:30'), false);
});

test('excludes times that overlap existing appointments', () => {
    const available = getAvailableAppointmentTimes([
        { time: '09:00', duration_minutes: 90 },
        { time: '15:00', duration_minutes: 150 }
    ], 1);

    assert.equal(available.includes('09:00'), false);
    assert.equal(available.includes('10:00'), false);
    assert.equal(available.includes('11:00'), true);
    assert.equal(available.includes('15:00'), false);
    assert.equal(available.includes('17:00'), false);
    assert.equal(available.includes('18:00'), true);
});

test('preserves the duration stored for older appointments', () => {
    const available = getAvailableAppointmentTimes([{ time: '19:00', duration_minutes: 150 }], 1);

    assert.equal(available.includes('19:00'), false);
    assert.equal(available.includes('20:00'), false);
    assert.equal(available.includes('21:00'), false);
});
