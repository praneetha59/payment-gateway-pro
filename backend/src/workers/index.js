const { Worker } = require('bullmq');
const axios = require('axios');
const db = require('../db');
const { webhookQueue } = require('../queue');
const { generateSignature } = require('../utils');

console.log('Worker process started. Connecting to Redis...');

/**
 * 1. Process Payment & Refund Jobs
 */
const paymentWorker = new Worker('payment-queue', async (job) => {
    // --- HANDLE PAYMENTS ---
    if (job.name === 'ProcessPaymentJob') {
        const { paymentId } = job.data;
        console.log(`[Payment Job ${job.id}] Processing: ${paymentId}`);

        try {
            await new Promise(res => setTimeout(res, 5000)); // Simulate delay

            await db.query(
                "UPDATE payments SET status = 'success', updated_at = NOW() WHERE id = $1", 
                [paymentId]
            );
            console.log(`[Payment Job ${job.id}] Status updated to success`);

            // Use 'entityId' consistently for the webhook worker
            await webhookQueue.add('DeliverWebhookJob', { 
                entityId: paymentId, 
                event: 'payment.success',
                entityType: 'payment' 
            });
            console.log(`[Payment Job ${job.id}] Webhook enqueued`);

        } catch (error) {
            console.error(`[Payment Job ${job.id}] Failed:`, error);
            await db.query("UPDATE payments SET status = 'failed' WHERE id = $1", [paymentId]);
            throw error;
        }
    }

    // --- HANDLE REFUNDS ---
    if (job.name === 'ProcessRefundJob') {
        const { refundId } = job.data;
        console.log(`[Refund Job ${job.id}] Processing: ${refundId}`);

        try {
            await new Promise(res => setTimeout(res, 5000)); // Simulate bank delay

            await db.query(
                "UPDATE refunds SET status = 'success', updated_at = NOW() WHERE id = $1", 
                [refundId]
            );
            console.log(`[Refund Job ${job.id}] Refund status updated to success`);

            // Use 'entityId' consistently
            await webhookQueue.add('DeliverWebhookJob', { 
                entityId: refundId, 
                event: 'refund.processed',
                entityType: 'refund'
            });
            console.log(`[Refund Job ${job.id}] Refund Webhook enqueued`);

        } catch (error) {
            console.error(`[Refund Job ${job.id}] Failed:`, error);
            await db.query("UPDATE refunds SET status = 'failed' WHERE id = $1", [refundId]);
            throw error;
        }
    }
}, { connection: { host: 'redis', port: 6379 } });

/**
 * 2. Deliver Webhook Job
 */
const webhookWorker = new Worker('webhook-queue', async (job) => {
    const { entityId, event, entityType } = job.data;

    if (!entityId) {
        console.error(`[Webhook Job ${job.id}] Error: entityId is undefined. Data:`, job.data);
        return;
    }

    console.log(`[Webhook Job ${job.id}] Delivering for ${entityType}: ${entityId}`);

    try {
        const table = entityType === 'payment' ? 'payments' : 'refunds';
        const res = await db.query(
            `SELECT m.webhook_url, m.webhook_secret, m.id as merchant_id 
             FROM ${table} t 
             JOIN merchants m ON t.merchant_id = m.id 
             WHERE t.id = $1`, [entityId]
        );

        const merchant = res.rows[0];
        if (!merchant || !merchant.webhook_url) {
            console.log(`[Webhook Job ${job.id}] No webhook configuration found.`);
            return;
        }

        const payload = JSON.stringify({
            event: event,
            timestamp: Date.now(),
            data: { id: entityId, type: entityType }
        });
        const signature = generateSignature(payload, merchant.webhook_secret);

        const response = await axios.post(merchant.webhook_url, payload, {
            headers: { 'Content-Type': 'application/json', 'x-webhook-signature': signature },
            timeout: 5000
        });

        await db.query(
            `INSERT INTO webhook_logs (merchant_id, event, payload, status, response_code) 
             VALUES ($1, $2, $3, 'success', $4)`,
            [merchant.merchant_id, event, payload, response.status]
        );
        console.log(`[Webhook Job ${job.id}] Successfully delivered.`);

    } catch (error) {
        console.error(`[Webhook Job ${job.id}] Delivery failed:`, error.message);
        throw error;
    }
}, { connection: { host: 'redis', port: 6379 } });

paymentWorker.on('error', err => console.error('Payment/Refund Worker Error:', err));
webhookWorker.on('error', err => console.error('Webhook Worker Error:', err));