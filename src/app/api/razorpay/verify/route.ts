import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import crypto from "crypto";
import mongoose from "mongoose";
import connectToDatabase from "@/lib/mongoose";
import Transaction from "@/lib/models/Transaction";
import User from "@/lib/models/User";
import { findOrCreateUser } from "@/lib/ensureUser";

export async function POST(req: Request) {
  try {
    const { userId: clerkId } = await auth();
    if (!clerkId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret || secret === "dummy") {
      return NextResponse.json(
        { error: "Payment gateway is not configured." },
        { status: 503 }
      );
    }

    const body = await req.json();
    const razorpay_order_id = typeof body?.razorpay_order_id === "string" ? body.razorpay_order_id : "";
    const razorpay_payment_id = typeof body?.razorpay_payment_id === "string" ? body.razorpay_payment_id : "";
    const razorpay_signature = typeof body?.razorpay_signature === "string" ? body.razorpay_signature : "";

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json({ error: "Missing payment verification fields" }, { status: 400 });
    }

    const generatedSignature = crypto
      .createHmac("sha256", secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    const expectedBuf = Buffer.from(generatedSignature, "hex");
    const providedBuf = Buffer.from(razorpay_signature, "hex");
    const signaturesMatch =
      expectedBuf.length === 32 &&
      providedBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(expectedBuf, providedBuf);

    if (!signaturesMatch) {
      return NextResponse.json({ error: "Invalid payment signature" }, { status: 400 });
    }

    await connectToDatabase();
    const user = await findOrCreateUser(clerkId);

    let outcome: { status: number; body: Record<string, unknown> } = {
      status: 200,
      body: { success: true },
    };

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        // Atomically claim the pending transaction for its owner and increment credits in one ACID transaction
        const transaction = await Transaction.findOneAndUpdate(
          {
            razorpayOrderId: razorpay_order_id,
            userId: user._id,
            $or: [
              { razorpayPaymentId: { $exists: false } },
              { razorpayPaymentId: null },
              { razorpayPaymentId: "" },
            ],
          },
          { $set: { razorpayPaymentId: razorpay_payment_id } },
          { new: true, session }
        );

        if (!transaction) {
          const existing = await Transaction.findOne({
            razorpayOrderId: razorpay_order_id,
          })
            .session(session)
            .lean();
          if (!existing) {
            outcome = { status: 404, body: { error: "Transaction not found" } };
            return;
          }
          if (existing.userId.toString() !== user._id.toString()) {
            outcome = { status: 403, body: { error: "Forbidden" } };
            return;
          }
          outcome = {
            status: 400,
            body: { error: "Transaction already processed" },
          };
          return;
        }

        await User.findByIdAndUpdate(
          transaction.userId,
          { $inc: { credits: transaction.creditsAdded } },
          { session }
        );
      });
    } finally {
      await session.endSession();
    }

    return NextResponse.json(outcome.body, { status: outcome.status });
  } catch (error: unknown) {
    console.error("Razorpay Verification Error:", error);
    return NextResponse.json({ error: "Internal Error" }, { status: 500 });
  }
}
