const cors = require('cors');
const express = require('express');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const apiRoutes = require('./routes/apiRoutes');
const errorHandler = require('./middleware/errorHandler');

const allowedOrigin = process.env.FRONTEND_ORIGIN;
if (!allowedOrigin) {
    throw new Error('Configure FRONTEND_ORIGIN com a origem exata do site público.');
}

const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({
    origin(origin, callback) {
        if (!origin || origin === allowedOrigin) return callback(null, true);
        return callback(new Error('Origem não autorizada.'));
    }
}));
app.use(express.json({ limit: '20kb' }));
app.use('/api', rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: true,
    legacyHeaders: false
}));
app.use('/api', apiRoutes);
app.use(errorHandler);

module.exports = app;
