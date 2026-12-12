import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import connectToDatabase from "@/lib/mongoose";
import Note from "@/lib/models/Note";
import User from "@/lib/models/User";
import DocumentChunk from "@/lib/models/DocumentChunk";
import mongoose from "mongoose";

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId: clerkId } = await auth();
    if (!clerkId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Note not found" }, { status: 404 });
    }
    await connectToDatabase();

    const note = await Note.findById(id);
    if (!note) {
      return NextResponse.json({ error: "Note not found" }, { status: 404 });
    }

    // Check ownership by comparing user's _id with note's user relation
    const user = await User.findOne({ clerkId });
    if (!user || note.userId.toString() !== user._id.toString()) {
       return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await DocumentChunk.deleteMany({ noteId: new mongoose.Types.ObjectId(id) });
    await Note.findByIdAndDelete(id);

    return NextResponse.json({ success: true, message: "Note deleted successfully" });
  } catch (error: unknown) {
    console.error("Delete Note API Error:", error);
    const message = error instanceof Error ? error.message : "Failed to delete note";
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}
