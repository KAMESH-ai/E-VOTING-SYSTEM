const pool = require('./config/db');
(async () => {
    try {
        const [rows] = await pool.query('SELECT 1+1 AS result');
        console.log('DB OK:', rows);
        process.exit(0);
    } catch (err) {
        console.error('DB connection error:', err.message || err);
        process.exit(1);
    }
})();