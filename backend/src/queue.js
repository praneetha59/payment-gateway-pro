const { Queue } = require('bullmq');

const connection = {
  host: 'redis',
  port: 6379
};

const paymentQueue = new Queue('payment-queue', { connection });

// Updated Webhook Queue with Retry Logic
const webhookQueue = new Queue('webhook-queue', { 
  connection,
  defaultJobOptions: {
    attempts: 3, // Retry up to 3 times
    backoff: {
      type: 'exponential',
      delay: 60000 // Start with 1 minute (60000ms)
    }
  }
});

module.exports = { paymentQueue, webhookQueue };