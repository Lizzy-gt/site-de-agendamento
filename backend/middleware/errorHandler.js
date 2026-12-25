module.exports = function errorHandler(error, req, res, next) {
    if (res.headersSent) return next(error);
    if (error && error.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ error: 'Este horário já está ocupado nessa data.' });
    }
    if (error && error.message === 'Origem não autorizada.') {
        return res.status(403).json({ error: 'Origem não autorizada.' });
    }
    console.error(error);
    return res.status(500).json({ error: 'Erro interno ao processar a solicitação.' });
};
