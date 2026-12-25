require('./env');

const path = require('node:path');
const mysql = require('mysql2/promise');
const createDatabaseOptions = require('./databaseOptions');

module.exports = mysql.createPool(createDatabaseOptions());
