import axios from 'axios';

// Base URLs for different services
const UPISIM_BASE_URL = 'http://localhost:8081';
const PAYER_PSP_BASE_URL = 'http://localhost:8080';

// Create axios instances for different services
const upiSimApi = axios.create({
  baseURL: UPISIM_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

const payerPspApi = axios.create({
  baseURL: PAYER_PSP_BASE_URL,
  headers: {
    'Content-Type': 'application/xml',
  },
});

// PSP Bank Management APIs
export const bankApi = {
  // Get all banks
  getAllBanks: () => upiSimApi.get('/api/nodes'), 
  
  // Create new bank
  createBank: (bankData) => upiSimApi.post('/psp-banks', bankData),
  
  // Update bank
  updateBank: (id, bankData) => upiSimApi.put(`/psp-banks/${id}`, bankData),
  
  // Delete bank
  deleteBank: (id) => upiSimApi.delete(`/psp-banks/${id}`),
};

// Transaction APIs
export const transactionApi = {
  // Get all transaction IDs
  getAllTransactionIds: () => upiSimApi.get('/dashboard/all'),
  
  // Get transaction logs by ID
  getTransactionLogs: (txnId) => upiSimApi.get(`/dashboard/txn/${txnId}`),
  
  // Get formatted logs
  getFormattedLogs: (txnId) => upiSimApi.get(`/dashboard/logs/${txnId}`),
  
  // Get transaction status by ID
  getTransactionStatus: (txnId) => upiSimApi.get(`/dashboard/status/${txnId}`),
};

// Payment APIs
export const paymentApi = {
  // Initiate payment
  initiatePayment: (payerVpa, payeeVpa, amount) => {
    const params = new URLSearchParams({
      payerVpa,
      payeeVpa,
      amount: amount.toString(),
    });

    return payerPspApi.post(`/upi/Pay?${params}`, null, {
      headers: {
        'Content-Type': 'application/xml',
      },
    });
  },
};

// Mandate APIs
export const mandateApi = {
  // Initiate mandate creation
  initiateMandate: (payerVpa, payeeVpa, amount, startDate, endDate) => {
    const params = new URLSearchParams({
      payerVpa,
      payeeVpa,
      amount: amount.toString(),
      startDate,
      endDate,
    });

    return payerPspApi.post(`/upi/Mandate?${params}`, null, {
      headers: {
        'Content-Type': 'application/xml',
      },
    });
  },
};

// Error handling interceptor
upiSimApi.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error('API Error:', error);
    return Promise.reject(error);
  }
);

payerPspApi.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error('Payment API Error:', error);
    return Promise.reject(error);
  }
);

export default {
  bankApi,
  transactionApi,
  paymentApi,
};


