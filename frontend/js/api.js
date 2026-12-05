
// ==========================================
// RETAILGUARD API CONFIGURATION
// ==========================================

const API_BASE = "https://retailguard-backend-rn8s.onrender.com";


// ==========================================
// COMMON API GET FUNCTION
// ==========================================

async function apiGet(path) {
    const response = await fetch(`${API_BASE}${path}`, {
        headers: {
            "Accept": "application/json"
        }
    });

    if (!response.ok) {
        let message = `Request failed (${response.status})`;

        try {
            const body = await response.json();
            message = body.detail || message;
        } catch (_) {}

        throw new Error(message);
    }

    return response.json();
}


// ==========================================
// API URL HELPER
// ==========================================

function apiUrl(path) {
    return `${API_BASE}${path}`;
}


// ==========================================
// CUSTOMER APIs
// ==========================================

function getCustomer(customerId) {
    return apiGet(`/customers/${encodeURIComponent(customerId)}`);
}

function getCustomer360(customerId) {
    return apiGet(`/customers/${encodeURIComponent(customerId)}/360`);
}

function getCustomerOrders(customerId) {
    return apiGet(`/customers/${encodeURIComponent(customerId)}/orders`);
}

function getCustomerReturns(customerId) {
    return apiGet(`/customers/${encodeURIComponent(customerId)}/returns`);
}


// ==========================================
// PRODUCT APIs
// ==========================================

function getProduct(stockCode) {
    return apiGet(`/products/${encodeURIComponent(stockCode)}`);
}

function getProductPerformance(stockCode) {
    return apiGet(`/products/${encodeURIComponent(stockCode)}/performance`);
}

function getProductReturns(stockCode) {
    return apiGet(`/products/${encodeURIComponent(stockCode)}/returns`);
}


// ==========================================
// DASHBOARD APIs
// ==========================================

function getOverview() {
    return apiGet("/analytics/overview");
}

function getMonthlySales() {
    return apiGet("/analytics/monthly-sales");
}

function getCountrySales() {
    return apiGet("/analytics/country-sales");
}

function getTopProducts() {
    return apiGet("/analytics/top-products");
}


// ==========================================
// RETURN API FUNCTIONS
// ==========================================

function getReturnDetails(stockCode) {
    return getProductReturns(stockCode);
}
