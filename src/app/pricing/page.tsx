"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Check, Loader2, Zap, Star, Gift, Award, ShieldCheck } from "lucide-react";
import { BRAND_NAME } from "@/components/BrandLogo";
import { toast } from "sonner";
import Script from "next/script";
import { useRouter } from "next/navigation";

const packages = [
  {
    id: "starter",
    name: "Starter Pack",
    credits: 10,
    price: 49,
    priceString: "₹49",
    originalPrice: "₹50",
    perCredit: "₹4.9 / note",
    badge: null,
    popular: false,
    features: [
      { text: "10 Structured Note Packages", active: true },
      { text: "Interactive Concept Flowcharts", active: true },
      { text: "Exam Practice MCQs with Scoring", active: true },
      { text: "Full Study PDF Downloads", active: true },
      { text: "Text & PDF Input Support", active: true },
      { text: "In-Note Q&A Assistant", active: true },
      { text: "Fast Priority Processing", active: false },
    ],
    color: "blue",
  },
  {
    id: "pro",
    name: "Pro Scholar Pack",
    credits: 30,
    price: 119,
    priceString: "₹119",
    originalPrice: "₹150",
    discount: "21% Off",
    perCredit: "₹3.97 / note",
    badge: "Most Popular",
    popular: true,
    features: [
      { text: "30 Structured Note Packages", active: true },
      { text: "Interactive Concept Flowcharts", active: true },
      { text: "Exam Practice MCQs with Scoring", active: true },
      { text: "High-Res Multi-page PDF Exports", active: true },
      { text: "In-Note Q&A Assistant", active: true },
      { text: "Fast Priority Processing", active: true },
      { text: "Unlimited Document Indexing", active: false },
    ],
    color: "blue",
  },
  {
    id: "ultra",
    name: "Master Mega Bulk",
    credits: 100,
    price: 299,
    priceString: "₹299",
    originalPrice: "₹500",
    discount: "40% Off",
    perCredit: "₹2.99 / note",
    badge: "Best Value",
    popular: false,
    features: [
      { text: "100 Structured Note Packages", active: true },
      { text: "Interactive Concept Flowcharts", active: true },
      { text: "Exam Practice MCQs with Scoring", active: true },
      { text: "High-Res Multi-page PDF Exports", active: true },
      { text: "In-Note Q&A Assistant", active: true },
      { text: "Fast Priority Processing", active: true },
      { text: "Unlimited Document Indexing", active: true },
    ],
    color: "purple",
  },
];

export default function PricingPage() {
  const [loading, setLoading] = useState<string | null>(null);
  const router = useRouter();

  const handleCheckout = async (pkg: (typeof packages)[0]) => {
    setLoading(pkg.id);
    try {
      const razorpayKey = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;

      if (!razorpayKey || razorpayKey === "dummy" || razorpayKey === "rzp_test_...") {
        toast.info("Mock Payment: Simulating successful payment...");
        const mockRes = await fetch("/api/mock-payment", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ creditsToAdd: pkg.credits }),
        });
        if (mockRes.ok) {
          toast.success(`Payment successful! ${pkg.credits} credits added.`);
          router.push("/dashboard?success=true");
        } else {
          toast.error("Mock payment failed.");
        }
        setLoading(null);
        return;
      }

      const orderRes = await fetch("/api/razorpay/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packageId: pkg.id }),
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok) throw new Error(orderData.error);

      const options = {
        key: razorpayKey,
        amount: orderData.amount,
        currency: orderData.currency,
        name: BRAND_NAME,
        description: `Purchase ${pkg.name} (${pkg.credits} credits)`,
        order_id: orderData.orderId,
        handler: async function (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) {
          try {
            const verifyRes = await fetch("/api/razorpay/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });
            const verifyData = await verifyRes.json();
            if (verifyRes.ok) {
              toast.success(`Payment successful! ${pkg.credits} credits added.`);
              router.push("/dashboard?success=true");
            } else {
              toast.error(verifyData.error || "Payment verification failed");
            }
          } catch {
            toast.error("An error occurred during verification");
          } finally {
            setLoading(null);
          }
        },
        prefill: { name: "Student" },
        theme: { color: "#0f766e" },
      };

      type RazorpayInstance = {
        on: (event: string, cb: (response: { error: { description: string } }) => void) => void;
        open: () => void;
      };
      type RazorpayWindow = Window & {
        Razorpay: new (opts: typeof options) => RazorpayInstance;
      };

      const rzp = new (window as unknown as RazorpayWindow).Razorpay(options);
      rzp.on("payment.failed", function (response) {
        toast.error(response.error.description);
        setLoading(null);
      });
      rzp.open();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Something went wrong");
      setLoading(null);
    }
  };

  return (
    <>
      <Script src="https://checkout.razorpay.com/v1/checkout.js" />
      <div className="min-h-screen py-10 sm:py-16 px-4">
        <div className="max-w-5xl mx-auto">

          {/* Welcome Bonus Callout */}
          <div className="max-w-2xl mx-auto mb-8 sm:mb-10 p-4 rounded-2xl bg-teal-50/70 dark:bg-[#13151C] border border-teal-200/80 dark:border-[#252836] flex items-center justify-center gap-3 text-center shadow-2xs">
            <Gift className="h-5 w-5 text-teal-700 dark:text-teal-400 shrink-0" />
            <p className="text-xs sm:text-sm font-medium text-zinc-700 dark:text-zinc-200">
              <span className="text-teal-700 dark:text-teal-400 font-bold">Starter Bonus:</span> Every new account receives <span className="font-bold text-zinc-950 dark:text-white underline decoration-teal-500/70 underline-offset-4">15 Free Credits</span> automatically.
            </p>
          </div>

          {/* Header */}
          <div className="text-center mb-10 sm:mb-14 animate-fade-in-up">
            <p className="text-xs font-mono uppercase tracking-widest text-teal-700 dark:text-teal-400 font-semibold mb-2">
              Simple Credit Packs
            </p>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50 mb-3">
              Buy Study Credits
            </h1>
            <p className="text-sm sm:text-lg text-zinc-600 dark:text-zinc-400 max-w-xl mx-auto">
              1 credit = 1 complete study sheet (Notes, Flowcharts, MCQs &amp; Note Q&amp;A). Credits never expire.
            </p>
          </div>

          {/* Pricing Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-9 md:gap-7 max-w-4xl mx-auto items-stretch pt-2">
            {packages.map((pkg, i) => (
              <div
                key={pkg.id}
                className={`relative flex flex-col rounded-2xl border p-7 sm:p-8 transition-all duration-300 card-hover animate-fade-in-up stagger-${i + 1} ${
                  pkg.popular
                    ? "border-teal-600 dark:border-teal-500 shadow-lg shadow-teal-500/10 md:-translate-y-2 bg-white dark:bg-[#13151C] ring-2 ring-teal-500/15"
                    : "border-stone-200/90 dark:border-[#252836] bg-white dark:bg-[#13151C]"
                }`}
              >
                {/* Badges */}
                {pkg.badge && (
                  <div className={`absolute -top-3.5 left-1/2 -translate-x-1/2 ${pkg.popular ? "bg-teal-700 dark:bg-teal-500 dark:text-zinc-950" : "bg-zinc-900 dark:bg-amber-500 dark:text-zinc-950"} text-white px-4 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 shadow-sm whitespace-nowrap`}>
                    {pkg.popular ? <Star className="h-3 w-3 fill-current" /> : <Award className="h-3.5 w-3.5" />}
                    {pkg.badge}
                  </div>
                )}

                <div className="mb-4">
                  <h2 className="text-xl font-bold text-zinc-900 dark:text-zinc-50 mb-1.5">{pkg.name}</h2>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-stone-100 dark:bg-[#1A1D27] text-zinc-700 dark:text-zinc-300 text-xs font-bold">
                    <Zap className="h-3.5 w-3.5 text-amber-500" />
                    {pkg.credits} Credits included
                  </div>
                </div>

                <div className="mb-2 flex items-baseline gap-2 flex-wrap">
                  <span className="text-4xl font-extrabold text-zinc-950 dark:text-zinc-50">{pkg.priceString}</span>
                  {pkg.originalPrice && (
                    <span className="text-zinc-400 dark:text-zinc-500 text-base line-through font-medium">
                      {pkg.originalPrice}
                    </span>
                  )}
                  {pkg.discount && (
                    <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                      {pkg.discount}
                    </span>
                  )}
                </div>

                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-6">
                  {pkg.perCredit} · One-time payment
                </p>

                <ul className="space-y-3 mb-8 flex-1">
                  {pkg.features.map((f) => (
                    <li key={f.text} className={`flex items-start gap-2.5 text-xs sm:text-sm ${f.active ? 'text-zinc-700 dark:text-zinc-300' : 'text-zinc-400 dark:text-zinc-600 opacity-60'}`}>
                      <div className={`w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${f.active ? 'bg-emerald-100 dark:bg-emerald-950/40' : 'bg-stone-100 dark:bg-[#1A1D27]'}`}>
                        {f.active && <Check className="h-2.5 w-2.5 text-emerald-700 dark:text-emerald-400" />}
                      </div>
                      <span>{f.text}</span>
                    </li>
                  ))}
                </ul>

                <Button
                  className={`w-full h-11 font-semibold ${
                    pkg.popular
                      ? "bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 dark:text-zinc-950 text-white shadow-sm"
                      : ""
                  }`}
                  variant={pkg.popular ? "default" : "secondary"}
                  onClick={() => handleCheckout(pkg)}
                  disabled={loading !== null}
                >
                  {loading === pkg.id ? (
                    <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Processing...</>
                  ) : (
                    `Buy ${pkg.credits} Credits`
                  )}
                </Button>
              </div>
            ))}
          </div>

          {/* Footer note */}
          <div className="text-center mt-10 sm:mt-12">
            <p className="inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-medium text-zinc-500 dark:text-zinc-400">
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Instant activation · Secure payments via Razorpay · Credits never expire</span>
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
