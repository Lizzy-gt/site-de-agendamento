const test = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../config/database');
const reviewModel = require('../models/reviewModel');

test('stores standalone reviews as pending admin approval', async () => {
    const originalExecute = pool.execute;
    let query;
    let values;
    pool.execute = async (sql, params) => {
        query = sql;
        values = params;
        return [{ insertId: 12 }];
    };

    try {
        await reviewModel.create({
            customerName: 'Cliente Exemplo',
            photoPath: 'review-photo.png',
            rating: 5,
            comment: 'Atendimento ótimo!'
        });

        assert.match(query, /appointment_id, customer_name, photo_path, rating, comment, approved/);
        assert.match(query, /VALUES \(NULL, \?, \?, \?, \?, FALSE\)/);
        assert.deepEqual(values, ['Cliente Exemplo', 'review-photo.png', 5, 'Atendimento ótimo!']);
    } finally {
        pool.execute = originalExecute;
    }
});

test('only exposes a review photo publicly after approval', async () => {
    const originalExecute = pool.execute;
    let query;
    let values;
    pool.execute = async (sql, params) => {
        query = sql;
        values = params;
        return [[], []];
    };

    try {
        const photoPath = await reviewModel.getPhotoPath(12, true);

        assert.equal(photoPath, null);
        assert.match(query, /approved = TRUE/);
        assert.deepEqual(values, [12, true]);
    } finally {
        pool.execute = originalExecute;
    }
});
