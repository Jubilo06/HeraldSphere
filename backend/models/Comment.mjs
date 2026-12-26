// models/Comment.mjs
import mongoose from "mongoose";

const commentSchema = new mongoose.Schema({
  postId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Post",
    required: true,
  },
  parentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Comment",
    default: null,
  }, // NEW
  name: { type: String, required: true },
  isDeleted: { type: Boolean, default: false },
  email: { type: String, required: true },
  website: { type: String },
  comment: { type: String, required: true },
  // Add this field to link logged-in users to their comments
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model("Comment", commentSchema);
