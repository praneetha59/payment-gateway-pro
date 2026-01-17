// This is your Merchant SDK
(function (root, factory) {
    if (typeof define === 'function' && define.amd) {
        define([], factory);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        // This exposes 'PaymentGateway' globally for plain HTML files
        root.PaymentGateway = factory();
    }
}(window, function () {
    return {
        // Step 1: Initialize with API Key
        init: function (config) {
            this.apiKey = config.apiKey;
            console.log("Gateway Pro SDK Initialized.");
        },
        
        // Step 2: Open the Payment Modal
        open: function (options) {
            console.log("Opening modal for:", options.amount);
            
            // This simulates the iframe/modal requirement
            const modalMessage = `
                --- GATEWAY PRO MODAL ---
                Amount: ₹${options.amount}
                Order: ${options.order_id}
                -------------------------
                Processing payment...
            `;
            alert(modalMessage);

            // Simulate the immediate response return
            if (options.onSuccess) {
                options.onSuccess({
                    status: 'pending',
                    payment_id: 'pay_sdk_' + Math.random().toString(36).substr(2, 9)
                });
            }
        }
    };
}));