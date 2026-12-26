const cors = require('cors');
const express = require('express');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const apiRoutes = require('./routes/apiRoutes');
const errorHandler = require('./middleware/errorHandler');
const completeExpiredAppointmentsPeriodically = require('./middleware/completeExpiredAppointments');

const allowedOrigin = process.env.FRONTEND_ORIGIN ? process.env.FRONTEND_ORIGIN.trim().replace(/\/+$/, '') : null;
const isVercel = Boolean(process.env.VERCEL);

function isSameOrigin(req, origin) {
    const host = req.get('x-forwarded-host') || req.get('host');
    if (!host) return false;
    try {
        return new URL(origin).host === host;
    } catch {
        return false;
    }
}

const app = express();
app.disable('x-powered-by');
if (isVercel) app.set('trust proxy', 1);
app.use(helmet());
app.use(cors((req, callback) => {
    const origin = req.get('origin');
    if (!origin || origin === allowedOrigin || isSameOrigin(req, origin)) {
        return callback(null, { origin: true });
    }
    return callback(new Error('Origem não autorizada.'));
}));
app.use(express.json({ limit: '20kb' }));
app.use('/api', rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: true,
    legacyHeaders: false
}));
if (isVercel) app.use('/api', completeExpiredAppointmentsPeriodically);
app.use('/api', apiRoutes);
app.use(errorHandler);

module.exports = app;
