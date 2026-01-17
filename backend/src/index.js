const express = require('express');
const db = require('./db');
const { paymentQueue } = require('./queue');
const crypto = require('crypto');

const cors = require('cors'); //
const app = express();
app.use(cors()); // This allows the dashboard to talk to the API
app.use(express.json());
const PORT = 8000;

/**
 * 1. Health Check Endpoint
 * Used by Docker to verify the API and DB connection are healthy.
 */
app.get('/health', async (req, res) => {
    try {
        await db.query('SELECT 1'); 
        res.status(200).json({ status: 'success', db: 'connected' });
    } catch (err) {
        console.error('Health check failed:', err);
        res.status(500).json({ status: 'error', message: 'DB connection failed' });
    }
});

/**
 * 2. Create Payment Endpoint
 * Requirement: Must associate payment with a merchant via API Key header.
 */
app.post('/api/v1/payments', async (req, res) => {
    const { order_id, amount, method, vpa, currency = 'INR' } = req.body;
    const apiKey = req.headers['x-api-key'];
    const idempotencyKey = req.headers['idempotency-key']; //

    if (!apiKey) return res.status(401).json({ error: 'Missing x-api-key header' });

    try {
        const merchantRes = await db.query('SELECT id FROM merchants WHERE api_key = $1', [apiKey]);
        const merchantId = merchantRes.rows[0]?.id;
        if (!merchantId) return res.status(401).json({ error: 'Invalid API Key' });

        // --- IDEMPOTENCY CHECK START ---
        if (idempotencyKey) {
            const existingPayment = await db.query(
                'SELECT * FROM payments WHERE merchant_id = $1 AND idempotency_key = $2',
                [merchantId, idempotencyKey]
            );

            if (existingPayment.rows.length > 0) {
                console.log(`Duplicate request detected for key: ${idempotencyKey}`);
                return res.status(200).json(existingPayment.rows[0]); // Return existing data
            }
        }
        // --- IDEMPOTENCY CHECK END ---

        const paymentId = `pay_${crypto.randomBytes(9).toString('hex')}`;

        const query = `
            INSERT INTO payments (id, merchant_id, order_id, amount, currency, method, vpa, status, idempotency_key)
            VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', $8)
            RETURNING *
        `;
        const result = await db.query(query, [paymentId, merchantId, order_id, amount, currency, method, vpa, idempotencyKey]);

        await paymentQueue.add('ProcessPaymentJob', { paymentId });

        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

app.post('/api/v1/refunds', async (req, res) => {
    const { payment_id, amount, reason } = req.body;
    const apiKey = req.headers['x-api-key'];

    try {
        const merchantRes = await db.query('SELECT id FROM merchants WHERE api_key = $1', [apiKey]);
        const merchantId = merchantRes.rows[0]?.id;
        if (!merchantId) return res.status(401).json({ error: 'Invalid API Key' });

        // 1. Get Payment amount AND the sum of all previous successful refunds
        const dataRes = await db.query(`
            SELECT 
                p.amount as original_amount, 
                p.status as payment_status,
                COALESCE(SUM(r.amount), 0) as total_refunded
            FROM payments p
            LEFT JOIN refunds r ON p.id = r.payment_id AND r.status = 'success'
            WHERE p.id = $1 AND p.merchant_id = $2
            GROUP BY p.amount, p.status
        `, [payment_id, merchantId]);

        if (dataRes.rows.length === 0) return res.status(404).json({ error: 'Payment not found' });
        
        const { original_amount, payment_status, total_refunded } = dataRes.rows[0];

        // 2. Validation Checks
        if (payment_status !== 'success') {
            return res.status(400).json({ error: 'Only successful payments can be refunded' });
        }

        const remainingBalance = original_amount - parseInt(total_refunded);
        if (amount > remainingBalance) {
            return res.status(400).json({ 
                error: `Refund exceeds balance. Remaining: ${remainingBalance}`,
                original_amount,
                total_already_refunded: total_refunded
            });
        }

        // 3. Create Refund Record
        const refundId = `ref_${crypto.randomBytes(9).toString('hex')}`;
        await db.query(
            'INSERT INTO refunds (id, payment_id, merchant_id, amount, reason, status) VALUES ($1, $2, $3, $4, $5, $6)',
            [refundId, payment_id, merchantId, amount, reason, 'pending']
        );

        await paymentQueue.add('ProcessRefundJob', { refundId });

        res.status(201).json({ status: 'pending', refund_id: refundId });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/v1/dashboard/stats', async (req, res) => {
    try {
        const payments = await db.query('SELECT * FROM payments ORDER BY created_at DESC LIMIT 10');
        const refunds = await db.query('SELECT * FROM refunds ORDER BY created_at DESC LIMIT 10');
        res.json({ payments: payments.rows, refunds: refunds.rows });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.listen(PORT, () => console.log(`API Server running on port ${PORT}`));