// Server-to-server confirmation from Razorpay (safety net for when the browser never reports back,
// e.g. the user closed the tab right after paying). Optional: only wired up if RAZORPAY_WEBHOOK_SECRET is set.
const Order = require('../models/Order');
const { asyncHandler, ApiError } = require('../utils/helpers');
const payment = require('../services/paymentService');
const { notifyAdmin } = require('../services/commerce');

exports.webhook = asyncHandler(async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  if (!payment.verifyWebhookSignature(req.rawBody, signature)) throw new ApiError(400, 'Invalid webhook signature');

  const { event, payload } = req.body;
  if (event === 'payment.captured') {
    const entity = payload?.payment?.entity;
    const order = entity?.order_id && (await Order.findOne({ 'payment.providerOrderId': entity.order_id }));
    if (order && order.paymentStatus !== 'PAID') {
      await payment.markPaid(order, { provider: 'razorpay', transactionId: entity.id, amount: entity.amount / 100 });
      notifyAdmin('ORDER_PAID', 'Payment received', `${order.orderId} — ₹${order.total}`, `/admin/orders/${order._id}`);
    }
  }
  res.json({ received: true });
});
