const pool = require('../config/database');

async function listActive() {
    const [rows] = await pool.execute(
        `SELECT id, name, category, duration_minutes, price,
                maintenance_15_days_price, maintenance_20_days_price
         FROM services WHERE active = TRUE ORDER BY id`
    );
    return rows;
}

module.exports = { listActive };
