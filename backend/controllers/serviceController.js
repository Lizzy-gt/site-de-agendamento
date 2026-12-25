const serviceModel = require('../models/serviceModel');

async function listServices(req, res) {
    res.json(await serviceModel.listActive());
}

module.exports = { listServices };
