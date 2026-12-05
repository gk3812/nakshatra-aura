import Razorpay from 'razorpay';
import crypto from 'crypto';

export function isRazorpayConfigured() {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

export function isPhonePeConfigured() {
  return Boolean(process.env.PHONEPE_MERCHANT_ID && process.env.PHONEPE_SALT_KEY);
}

export function getRazorpayClient() {
  if (!isRazorpayConfigured()) return null;
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET
  });
}

export async function createRazorpayOrder({ amountInr, receipt, notes = {} }) {
  const client = getRazorpayClient();
  if (!client) {
    throw new Error('Razorpay keys (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured in .env');
  }
  const order = await client.orders.create({
    amount: Math.round(Number(amountInr) * 100),
    currency: 'INR',
    receipt: String(receipt).slice(0, 40),
    notes
  });
  return order;
}

export function verifyRazorpaySignature({ gatewayOrderId, gatewayPaymentId, razorpaySignature }) {
  if (!process.env.RAZORPAY_KEY_SECRET) return false;
  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${gatewayOrderId}|${gatewayPaymentId}`)
    .digest('hex');
  return expected === razorpaySignature;
}

function getPhonePeBaseUrl() {
  return process.env.PHONEPE_ENV === 'production'
    ? 'https://api.phonepe.com/apis/hermes'
    : 'https://api-preprod.phonepe.com/apis/pg-sandbox';
}

export async function createPhonePePayment({ merchantTransactionId, userId, amountInr, mobile, redirectUrl, callbackUrl }) {
  if (!isPhonePeConfigured()) {
    throw new Error('PhonePe credentials (PHONEPE_MERCHANT_ID, PHONEPE_SALT_KEY) are not configured in .env');
  }

  const payload = {
    merchantId: process.env.PHONEPE_MERCHANT_ID,
    merchantTransactionId,
    merchantUserId: `NA_USER_${userId}`,
    amount: Math.round(Number(amountInr) * 100),
    redirectUrl,
    redirectMode: 'REDIRECT',
    callbackUrl,
    mobileNumber: (mobile || '9999999999').replace(/\D/g, '').slice(-10),
    paymentInstrument: {
      type: 'PAY_PAGE'
    }
  };

  const base64Payload = Buffer.from(JSON.stringify(payload)).toString('base64');
  const saltKey = process.env.PHONEPE_SALT_KEY;
  const saltIndex = process.env.PHONEPE_SALT_INDEX || '1';
  const checksum = crypto
    .createHash('sha256')
    .update(`${base64Payload}/pg/v1/pay${saltKey}`)
    .digest('hex');
  const xVerify = `${checksum}###${saltIndex}`;

  const resp = await fetch(`${getPhonePeBaseUrl()}/pg/v1/pay`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-VERIFY': xVerify
    },
    body: JSON.stringify({ request: base64Payload })
  });

  const data = await resp.json();
  if (!resp.ok || !data.success) {
    throw new Error(data.message || 'PhonePe payment initiation failed');
  }

  return {
    redirectUrl: data.data?.instrumentResponse?.redirectInfo?.url,
    merchantTransactionId,
    raw: data
  };
}

export async function checkPhonePeStatus(merchantTransactionId) {
  if (!isPhonePeConfigured()) {
    throw new Error('PhonePe credentials are not configured');
  }
  const merchantId = process.env.PHONEPE_MERCHANT_ID;
  const saltKey = process.env.PHONEPE_SALT_KEY;
  const saltIndex = process.env.PHONEPE_SALT_INDEX || '1';
  const endpoint = `/pg/v1/status/${merchantId}/${merchantTransactionId}`;
  const checksum = crypto
    .createHash('sha256')
    .update(`${endpoint}${saltKey}`)
    .digest('hex');
  const xVerify = `${checksum}###${saltIndex}`;

  const resp = await fetch(`${getPhonePeBaseUrl()}${endpoint}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-VERIFY': xVerify,
      'X-MERCHANT-ID': merchantId
    }
  });

  return resp.json();
}

export function verifyPhonePeCallbackSignature(base64Response, xVerifyHeader) {
  if (!base64Response || !xVerifyHeader || !process.env.PHONEPE_SALT_KEY) return false;
  const saltKey = process.env.PHONEPE_SALT_KEY;
  const saltIndex = process.env.PHONEPE_SALT_INDEX || '1';
  const expectedChecksum = crypto
    .createHash('sha256')
    .update(`${base64Response}${saltKey}`)
    .digest('hex');
  return xVerifyHeader === `${expectedChecksum}###${saltIndex}`;
}
