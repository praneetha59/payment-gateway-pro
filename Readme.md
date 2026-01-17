💳 Pro-Gateway: Enterprise Payment System
A high-performance, asynchronous payment gateway built with Node.js, Redis, and PostgreSQL. This system is designed to handle high-concurrency transactions through a background worker architecture, featuring a merchant dashboard and a plug-and-play JS SDK.

🚀 Core Technical Updates
1. Asynchronous Worker Architecture
The system uses a Producer-Consumer model via BullMQ. When a payment is initiated, the API returns a response instantly while the heavy lifting (database updates and merchant notifications) happens in the background.

Success Logic: The system automatically flips the captured flag to true once the worker processes the transaction.

2. Reliable Webhooks (HMAC-SHA256)
All payment events are communicated to merchants via secure webhooks.

Security: Payloads are signed with an HMAC-SHA256 signature using the merchant's secret key.

Retries: Implements Exponential Backoff (1m, 5m, 15m) to ensure delivery even if the merchant's server is temporarily down.