const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const administratorModel = require('../models/administratorModel');

const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret || jwtSecret.length < 32) {
    throw new Error('JWT_SECRET precisa ter pelo menos 32 caracteres.');
}

async function login(req, res) {
    const { username, password } = req.body || {};
    if (typeof username !== 'string' || typeof password !== 'string') {
        return res.status(400).json({ error: 'Informe usuário e senha.' });
    }
    const administrator = await administratorModel.findActiveByUsername(username.trim());
    const valid = administrator && await bcrypt.compare(password, administrator.password_hash);
    if (!valid) return res.status(401).json({ error: 'Usuário ou senha incorretos.' });

    const expiresIn = process.env.JWT_EXPIRES_IN || '8h';
    const token = jwt.sign(
        { sub: String(administrator.id), username: administrator.username },
        jwtSecret,
        { expiresIn }
    );
    res.json({ token, tokenType: 'Bearer', expiresIn });
}

module.exports = { login };
