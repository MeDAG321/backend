const jwt = require('jsonwebtoken');

// JWT Token doğrulama middleware
const authenticateToken = (req, res, next) => {
    // Token'ı header'dan al
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN
    
    if (!token) {
        return res.status(401).json({
            success: false,
            error: 'Erişim reddedildi. Token bulunamadı.'
        });
    }
    
    try {
        // JWT Secret (env'den veya default)
        const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-this-in-production';
        
        // Token'ı doğrula
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({
                success: false,
                error: 'Token süresi dolmuş. Lütfen tekrar giriş yapın.'
            });
        }
        
        return res.status(403).json({
            success: false,
            error: 'Geçersiz token'
        });
    }
};

module.exports = authenticateToken;
