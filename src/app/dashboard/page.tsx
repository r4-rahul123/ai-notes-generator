import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import connectToDatabase from "@/lib/mongoose";
import { findOrCreateUser } from "@/lib/ensureUser";
import Note from "@/lib/models/Note";
import DashboardClient from "@/components/DashboardClient";
import DatabaseErrorCard from "@/components/DatabaseErrorCard";

export default async function DashboardPage() {
  const { userId: clerkId } = await auth();
  if (!clerkId) redirect("/sign-in");

  let notes = [];
  let userCredits = 15;

  try {
    await connectToDatabase();
    const user = await findOrCreateUser(clerkId);

    const rawNotes = await Note.find({ userId: user._id })
      .sort({ createdAt: -1 })
      .lean();

    // Convert all MongoDB BSON ObjectIds & Dates to 100% plain JSON
    notes = JSON.parse(JSON.stringify(rawNotes));
    userCredits = user.credits;
  } catch (err) {
    console.error("Dashboard database connection error:", err);
    return <DatabaseErrorCard title="Unable to Load Study Dashboard" />;
  }

  return (
    <DashboardClient
      initialNotes={notes}
      userCredits={userCredits}
    />
  );
}
