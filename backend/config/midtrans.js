import dotenv from "dotenv";
import midtransClient from "midtrans-client";

dotenv.config();

console.log({
  isProduction: process.env.MIDTRANS_IS_PRODUCTION,
  serverKey: process.env.MIDTRANS_SERVER_KEY,
  clientKey: process.env.MIDTRANS_CLIENT_KEY,
});

const hasServerKey = Boolean(process.env.MIDTRANS_SERVER_KEY);

export const snap = hasServerKey
  ? new midtransClient.Snap({
      isProduction: process.env.MIDTRANS_IS_PRODUCTION === "true",
      serverKey: process.env.MIDTRANS_SERVER_KEY,
      clientKey: process.env.MIDTRANS_CLIENT_KEY,
    })
  : null;

export const isMidtransEnabled = hasServerKey;
