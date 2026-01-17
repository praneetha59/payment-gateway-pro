const crypto = require('crypto');

// Implementation: HMAC-SHA256 with merchant secret as the key
function generateSignature(payload, secret) {
    return crypto
        .createHmac('sha256', secret)
        .update(payload) // Must use exact JSON string representation
        .digest('hex');
}

module.exports = { generateSignature };