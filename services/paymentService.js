const crypto = require('crypto');
const Razorpay = require('razorpay');

let client = null;
const getClient = () => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    throw new Error('Online payments are not configured (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET missing)');
  }
  if (!client) client = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
  return client;
};

const isConfigured = () => !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

// Creates a Razorpay order for the given rupee amount. `receipt` should be our own order/booking id.
async function createOrder(amount, receipt) {
  const order = await getClient().orders.create({
    amount: Math.round(amount * 100), // paise
    currency: 'INR',
    receipt: String(receipt).slice(0, 40),
  });
  return order;
}

// Verifies the signature Razorpay Checkout returns to the browser on success.
function verifyCheckoutSignature({ orderId, paymentId, signature }) {
  if (!orderId || !paymentId || !signature) return false;
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

// Verifies the `X-Razorpay-Signature` header on webhook deliveries against the raw request body.
function verifyWebhookSignature(rawBody, signature) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false; // length mismatch etc.
  }
}

// Applies a successful payment to an Order or Booking document
async function markPaid(doc, { provider, transactionId, amount }) {
  const due = doc.total ?? doc.amount;
  doc.paymentStatus = amount >= due ? 'PAID' : 'PARTIAL';
  doc.payment = { ...doc.payment, provider, transactionId, paidAmount: amount };
  return doc.save();
}

module.exports = { isConfigured, createOrder, verifyCheckoutSignature, verifyWebhookSignature, markPaid };
