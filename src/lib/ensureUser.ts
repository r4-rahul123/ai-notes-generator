import User, { IUser } from "@/lib/models/User";

const DEFAULT_STARTER_CREDITS = 15;

/**
 * Finds the MongoDB User document for a Clerk user ID, provisioning a fresh
 * record with default starter credits if the user has not visited /dashboard yet.
 */
export async function findOrCreateUser(clerkId: string): Promise<IUser> {
  const user = await User.findOneAndUpdate(
    { clerkId },
    {
      $setOnInsert: {
        clerkId,
        email: "unknown@placeholder.com",
        credits: DEFAULT_STARTER_CREDITS,
      },
    },
    { upsert: true, new: true }
  );
  if (!user) {
    throw new Error("Failed to provision user account");
  }
  return user;
}
