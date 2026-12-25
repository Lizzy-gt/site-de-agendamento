const healthModel = require('../models/healthModel');

async function getHealth(req, res) {
    await healthModel.checkDatabase();
    res.json({ status: 'ok' });
}

module.exports = { getHealth };
