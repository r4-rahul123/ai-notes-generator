import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import connectToDatabase from "@/lib/mongoose";
import { findOrCreateUser } from "@/lib/ensureUser";
import Razorpay from "razorpay";
import Transaction from "@/lib/models/Transaction";

function getRazorpayClient(): Razorpay | null {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret || keyId === "dummy" || keySecret === "dummy") {
    return null;
  }
  return new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
}

const packages = {
  starter: { credits: 10, price: 4900, name: "Starter - 10 Credits (₹4.9/credit)" }, // price in paise (₹49)
  pro: { credits: 30, price: 11900, name: "Pro Scholar - 30 Credits (₹3.9/credit - 21% OFF)" }, // ₹119
  ultra: { credits: 100, price: 29900, name: "Master Mega - 100 Credits (₹2.99/credit - 40% OFF)" }, // ₹299
};

export async function POST(req: Request) {
  try {
    const { userId: clerkId } = await auth();
    if (!clerkId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const razorpay = getRazorpayClient();
    if (!razorpay) {
      return NextResponse.json(
        { error: "Payment gateway is not configured." },
        { status: 503 }
      );
    }

    const { packageId } = await req.json();
    const pkg = packages[packageId as keyof typeof packages];

    if (!pkg) {
      return NextResponse.json({ error: "Invalid package" }, { status: 400 });
    }

    await connectToDatabase();
    const user = await findOrCreateUser(clerkId);

    const options = {
      amount: pkg.price,
      currency: "INR",
      receipt: `rcpt_${user._id.toString().substring(0, 10)}_${Date.now()}`,
      notes: {
        userId: user._id.toString(),
        credits: pkg.credits.toString(),
      },
    };

    const order = await razorpay.orders.create(options);

    // Save pending transaction
    await Transaction.create({
      userId: user._id,
      razorpayOrderId: order.id,
      amount: order.amount,
      creditsAdded: pkg.credits,
    });

    return NextResponse.json({ orderId: order.id, amount: order.amount, currency: order.currency });
  } catch (error: unknown) {
    console.error("Razorpay Order Error:", error);
    return NextResponse.json({ error: "Internal Error" }, { status: 500 });
  }
}
