import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import connectToDatabase from "@/lib/mongoose";
import User from "@/lib/models/User";
import { findOrCreateUser } from "@/lib/ensureUser";
import Transaction from "@/lib/models/Transaction";

const ALLOWED_MOCK_CREDITS = new Set([10, 30, 100]);

function isLiveRazorpayConfigured(): boolean {
  const pubKey = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  const keyId = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  return Boolean(
    pubKey &&
      pubKey !== "dummy" &&
      pubKey !== "rzp_test_..." &&
      keyId &&
      keyId !== "dummy" &&
      secret &&
      secret !== "dummy"
  );
}

export async function POST(req: Request) {
  try {
    const { userId: clerkId } = await auth();
    if (!clerkId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (isLiveRazorpayConfigured()) {
      return NextResponse.json(
        { error: "Mock payments are disabled when Razorpay is configured." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const creditsToAdd = body?.creditsToAdd;

    if (
      typeof creditsToAdd !== "number" ||
      !Number.isInteger(creditsToAdd) ||
      !ALLOWED_MOCK_CREDITS.has(creditsToAdd)
    ) {
      return NextResponse.json(
        { error: "Invalid credit package selected." },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const user = await findOrCreateUser(clerkId);

    // Create a simulated transaction for record keeping
    await Transaction.create({
      userId: user._id,
      razorpayOrderId: `mock_order_${randomUUID()}`,
      razorpayPaymentId: `mock_payment_${randomUUID()}`,
      amount: 0,
      creditsAdded: creditsToAdd,
    });

    // Add validated pack credits to user
    await User.findByIdAndUpdate(user._id, {
      $inc: { credits: creditsToAdd },
    });

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error("Mock Payment Error:", error);
    return NextResponse.json({ error: "Internal Error" }, { status: 500 });
  }
}
