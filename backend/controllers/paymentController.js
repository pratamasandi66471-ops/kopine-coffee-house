import crypto from "node:crypto";
import * as paymentService from "../services/paymentService.js";

const verifyMidtransSignature = ({ orderId, statusCode, grossAmount, signature, serverKey }) => {
  if (!signature || !serverKey) {
    throw new Error("unauthorized");
  }

  const payload = `${orderId}${statusCode}${grossAmount}${serverKey}`;
  const expected = crypto.createHash("sha512").update(payload).digest("hex");

  const expectedBuffer = Buffer.from(expected, "utf8");
  const signatureBuffer = Buffer.from(String(signature), "utf8");

  if (expectedBuffer.length !== signatureBuffer.length) {
    throw new Error("unauthorized");
  }

  const isValid = crypto.timingSafeEqual(expectedBuffer, signatureBuffer);
  if (!isValid) {
    throw new Error("unauthorized");
  }
};

export const createPayment = async (req, res, next) => {
  try {
    const result = await paymentService.createPayment(req.user, req.body);
    return res.status(201).json({ success: true, message: "payment created", data: result });
  } catch (error) {
    return next(error);
  }
};

export const paymentWebhook = async (req, res, next) => {
  try {
    const signature = req.body?.signature_key;
    const orderId = req.body?.order_id;
    const statusCode = req.body?.status_code;
    const grossAmount = req.body?.gross_amount;
    const serverKey = process.env.MIDTRANS_SERVER_KEY;

    if (serverKey) {
      verifyMidtransSignature({
        orderId,
        statusCode,
        grossAmount,
        signature,
        serverKey,
      });
    }

    const result = await paymentService.handlePaymentWebhook(req.body);
    return res.json({ success: true, message: "webhook processed", data: result });
  } catch (error) {
    return next(error);
  }
};
