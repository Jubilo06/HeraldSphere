import Post from "../models/Post.mjs";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import Subscriber from "../models/Subscriber.mjs";
import SibApiV3Sdk from "sib-api-v3-sdk";
import Comment from "../models/Comment.mjs";
import slugify from "slugify";
import User from "../models/User.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ==========================================================
// DYNAMIC BASE URLS (RENDER / LOCALHOST COMPATIBLE)
// ==========================================================
const CLIENT_URL = (process.env.CLIENT_URL || "http://localhost:5173").replace(
  /\/+$/,
  "",
);
const BACKEND_URL = (
  process.env.BACKEND_URL || "http://localhost:5014"
).replace(/\/+$/, "");

// Helper to delete local files safely
const deleteLocalFile = (imageUrl) => {
  if (!imageUrl) return;

  let relativePath = imageUrl;

  // If it's a full URL (localhost or production domain), strip the origin out
  if (imageUrl.startsWith("http://") || imageUrl.startsWith("https://")) {
    try {
      const urlObj = new URL(imageUrl);
      relativePath = urlObj.pathname; // Gets just "/uploads/post_images/filename.jpg"
    } catch (e) {
      return;
    }
  }

  // Prevent directory traversal attacks
  const safePath = path.normalize(relativePath).replace(/^(\.\.[\/\\])+/, "");
  const filePath = path.join(__dirname, "..", safePath);

  if (fs.existsSync(filePath)) {
    fs.unlink(filePath, (err) => {
      if (err) console.error("Failed to delete local image:", err);
      else console.log("Deleted local image:", filePath);
    });
  }
};

// Trigger this after post is saved
const notifySubscribers = async (post) => {
  try {
    const subscribers = await Subscriber.find();
    if (subscribers.length === 0) return;

    const defaultClient = SibApiV3Sdk.ApiClient.instance;
    const apiKey = defaultClient.authentications["api-key"];
    apiKey.apiKey = process.env.BREVO_API_KEY;

    const apiInstance = new SibApiV3Sdk.TransactionalEmailsApi();

    // Ensure the post image has a full URL in the email
    const fullImageUrl = post.mainImageUrl?.startsWith("http")
      ? post.mainImageUrl
      : `${BACKEND_URL}${post.mainImageUrl?.startsWith("/") ? "" : "/"}${post.mainImageUrl || ""}`;

    // Prefer slug over ID for SEO-friendly URLs
    const articleLink = `${CLIENT_URL}/posts/${post.slug || post._id}`;

    const sendEmail = {
      sender: { name: "Herald Sphere", email: process.env.SENDER_EMAIL },
      to: subscribers.map((sub) => ({ email: sub.email })),
      subject: `Fresh Story: ${post.title}`,
      htmlContent: `
        <div style="font-family: 'Helvetica', sans-serif; max-width: 600px; margin: auto; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden;">
          <div style="background-color: #4f46e5; padding: 20px; text-align: center;">
            <h1 style="color: white; margin: 0; font-size: 24px;">Herald Sphere</h1>
          </div>
          <div style="padding: 30px;">
            <p style="color: #64748b; font-size: 12px; text-transform: uppercase; letter-spacing: 2px; font-weight: bold;">New Article Published</p>
            <h2 style="color: #0f172a; font-size: 22px;">${post.title}</h2>
            ${
              post.mainImageUrl
                ? `<img src="${fullImageUrl}" style="width: 100%; border-radius: 12px; margin: 20px 0;" />`
                : ""
            }
            <p style="color: #475569; line-height: 1.6;">A new dispatch has arrived in the Sphere. Be the first to read our latest insights.</p>
            <a href="${articleLink}" 
               style="display: inline-block; background-color: #4f46e5; color: white; padding: 12px 25px; text-decoration: none; border-radius: 8px; font-weight: bold; margin-top: 20px;">
               Read Full Article
            </a>
          </div>
          <div style="background-color: #f8fafc; padding: 20px; text-align: center; border-top: 1px solid #e2e8f0;">
            <p style="color: #94a3b8; font-size: 11px;">You are receiving this because you subscribed to Herald Sphere. <br/> <a href="#">Unsubscribe</a></p>
          </div>
        </div>
      `,
    };

    await apiInstance.sendTransacEmail(sendEmail);
    console.log("Newsletter sent to subscribers");
  } catch (err) {
    console.error("Brevo Error:", err);
  }
};

export const getAllPosts = async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 5;
  const skip = (page - 1) * limit;
  const { category, search } = req.query;

  try {
    let filter = {
      $or: [{ status: "published" }, { status: { $exists: false } }],
    };

    if (category && category !== "null" && category !== "undefined") {
      filter.category = category;
    }

    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: "i" } },
        { category: { $regex: search, $options: "i" } },
      ];
    }

    const totalPosts = await Post.countDocuments(filter);
    const posts = await Post.find(filter)
      .populate("author", "username firstName lastName profilePic bio")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    res.json({
      posts,
      currentPage: page,
      totalPages: Math.ceil(totalPosts / limit),
      totalPosts,
    });
  } catch (error) {
    console.error("Error fetching paginated posts:", error);
    res.status(500).json({ message: error.message });
  }
};


// Get a single post by EITHER 24-char MongoDB ID OR Post Slug
export const getPostBySlug = async (req, res) => {
  try {
    const { slug } = req.params;

    if (!slug || slug === "undefined") {
      return res.status(400).json({ message: "No slug or ID provided" });
    }

    // 1. Check if it's a valid 24-character hex MongoDB ObjectId using pure regex
    const isMongoId = /^[0-9a-fA-F]{24}$/.test(slug);

    // 2. Query by _id if it's a valid hex ID, otherwise query by slug
    const filter = isMongoId ? { _id: slug } : { slug: slug };

    const post = await Post.findOneAndUpdate(
      filter,
      { $inc: { views: 1 } },
      { returnDocument: "after" } // Universal Mongoose standard (replaces returnDocument)
    ).populate("author", "username firstName lastName profilePic bio");

    // 3. Fallback: If not found by ID, try searching by slug just in case
    if (!post && isMongoId) {
      const fallbackPost = await Post.findOneAndUpdate(
        { slug: slug },
        { $inc: { views: 1 } },
        // { new: true }
        { returnDocument: "after" },
      ).populate("author", "username firstName lastName profilePic bio");

      if (fallbackPost) {
        return res.json(fallbackPost);
      }
    }

    if (!post) {
      return res.status(404).json({ message: "Post not found." });
    }

    res.json(post);
  } catch (error) {
    // This will print the exact reason to your backend terminal
    console.error("CRITICAL error fetching post:", error);
    res.status(500).json({ message: error.message || "Server error fetching post." });
  }
};

// Public endpoint: Fetch all published articles by author ID
// export const getPostsByAuthor = async (req, res) => {
//   try {
//     const { authorId } = req.params;

//     if (!authorId || !/^[0-9a-fA-F]{24}$/.test(authorId)) {
//       return res.status(400).json({ message: "Invalid author ID." });
//     }

//     const filter = {
//       author: authorId,
//       $or: [{ status: "published" }, { status: { $exists: false } }],
//     };

//     const posts = await Post.find(filter)
//       .populate("author", "username firstName lastName profilePic bio")
//       .sort({ createdAt: -1 });

//     res.json(posts);
//   } catch (error) {
//     console.error("Error fetching author posts:", error);
//     res.status(500).json({ message: "Failed to fetch author's articles." });
//   }
// };

// Public endpoint: Fetch paginated articles by author ID
export const getPostsByAuthor = async (req, res) => {
  try {
    const { authorId } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 6;
    const skip = (page - 1) * limit;

    // Validate 24-character MongoDB ObjectId
    if (!authorId || !/^[0-9a-fA-F]{24}$/.test(authorId)) {
      return res.status(400).json({ message: "Invalid author ID." });
    }

    // 1. Fetch Author details directly from User model (ensures profile shows even with 0 posts)
    const author = await User.findById(authorId).select(
      "username firstName lastName bio profilePic"
    );

    if (!author) {
      return res.status(404).json({ message: "Author not found." });
    }

    // 2. Filter for published posts only
    const filter = {
      author: authorId,
      $or: [{ status: "published" }, { status: { $exists: false } }],
    };

    const totalPosts = await Post.countDocuments(filter);
    const posts = await Post.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    res.json({
      author,
      posts,
      totalPosts,
      currentPage: page,
      totalPages: Math.ceil(totalPosts / limit),
      hasMore: skip + posts.length < totalPosts,
    });
  } catch (error) {
    console.error("Error fetching author posts:", error);
    res.status(500).json({ message: "Failed to fetch author's articles." });
  }
};


export const getTrendingPosts = async (req, res) => {
  try {
    const trending = await Post.find({ status: "published" })
      .sort({ views: -1 })
      .limit(5)
      .select("title slug mainImageUrl createdAt");
    res.json(trending);
  } catch (err) {
    res.status(500).json(err);
  }
};

export const createPost = async (req, res) => {
  try {
    const { title, content, category, mainImageUrl } = req.body;

    if (!title || !content || !category) {
      return res
        .status(400)
        .json({ message: "Title, content, and category are required." });
    }

    const newPost = new Post({
      title,
      content,
      category,
      author: req.user._id,
      mainImageUrl,
    });

    await newPost.save();

    // Trigger newsletter asynchronously without holding up the HTTP response
    notifySubscribers(newPost);

    res.status(201).json(newPost);
  } catch (error) {
    console.error("Error creating post:", error);
    res.status(500).json({ message: "Server error creating post." });
  }
};

export const getPostByUser = async (req, res) => {
  try {
    const myPosts = await Post.find({ author: req.user._id })
      .populate("author", "username firstName lastName profilePic bio")
      .sort({ createdAt: -1 });
    res.json(myPosts);
  } catch (error) {
    console.error("Error fetching user-specific posts:", error);
    res.status(500).json({ message: "Server error fetching your posts." });
  }
};

export const updatePost = async (req, res) => {
  try {
    const { post } = req;
    const { title, content, category, mainImageUrl } = req.body;

    if (
      mainImageUrl &&
      post.mainImageUrl &&
      mainImageUrl !== post.mainImageUrl
    ) {
      deleteLocalFile(post.mainImageUrl);
    }

    post.title = title || post.title;
    post.content = content || post.content;
    post.category = category || post.category;
    post.mainImageUrl =
      mainImageUrl !== undefined ? mainImageUrl : post.mainImageUrl;

    await post.save();
    res.json(post);
  } catch (error) {
    console.error("Error updating post:", error);
    res.status(500).json({ message: "Server error updating post." });
  }
};

export const deletePost = async (req, res) => {
  try {
    const { post } = req;
    if (post.mainImageUrl) {
      deleteLocalFile(post.mainImageUrl);
    }
    await Post.findByIdAndDelete(req.params.id);
    res.status(200).json({ message: "Post deleted successfully." });
  } catch (error) {
    console.error("Error deleting post:", error);
    res.status(500).json({ message: "Server error deleting post." });
  }
};

export const getAdminPost = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const totalPosts = await Post.countDocuments();
    const posts = await Post.find()
      .populate("author", "username")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    res.json({
      posts,
      totalPages: Math.ceil(totalPosts / limit),
      totalPosts,
    });
  } catch (error) {
    console.error("Error fetching all posts for admin:", error);
    res.status(500).json({ message: "Server error fetching posts for admin." });
  }
};

export const checkPostOwnershipOrAdmin = async (req, res, next) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: "Post not found." });
    }

    if (
      req.user.role === "admin" ||
      post.author.toString() === req.user._id.toString()
    ) {
      req.post = post;
      next();
    } else {
      res.status(403).json({
        message: "Forbidden: You are not authorized to perform this action.",
      });
    }
  } catch (error) {
    console.error("Error checking post ownership:", error);
    if (error.kind === "ObjectId") {
      return res.status(400).json({ message: "Invalid Post ID format." });
    }
    res.status(500).json({ message: "Server error checking ownership." });
  }
};

export const handleContactForm = async (req, res) => {
  const { name, email, subject, message } = req.body;

  if (!name || !email || !subject || !message) {
    return res.status(400).json({ message: "All fields are required." });
  }

  const defaultClient = SibApiV3Sdk.ApiClient.instance;
  const apiKey = defaultClient.authentications["api-key"];
  apiKey.apiKey = process.env.BREVO_API_KEY;

  const apiInstance = new SibApiV3Sdk.TransactionalEmailsApi();

  const sendEmail = {
    sender: {
      name: "Herald Sphere Contact System",
      email: process.env.SENDER_EMAIL,
    },
    to: [{ email: process.env.SENDER_EMAIL }],
    replyTo: { email: email, name: name },
    subject: `[CONTACT FORM] ${subject}`,
    htmlContent: `
      <div style="font-family: sans-serif; padding: 20px; border: 1px solid #eee;">
        <h2 style="color: #4f46e5;">New Message from Herald Sphere</h2>
        <p><strong>From:</strong> ${name} (${email})</p>
        <p><strong>Subject:</strong> ${subject}</p>
        <hr/>
        <p style="white-space: pre-wrap;">${message}</p>
      </div>
    `,
  };

  try {
    await apiInstance.sendTransacEmail(sendEmail);
    res.status(200).json({ message: "Transmission received successfully." });
  } catch (error) {
    console.error("Brevo Contact Error:", error);
    res
      .status(500)
      .json({ message: "Failed to send message. Please try again later." });
  }
};

export const getSubscriberCount = async (req, res) => {
  try {
    const count = await Subscriber.countDocuments();
    res.json({ totalSubscribers: count });
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch subscriber count" });
  }
};

export const handleLike = async (req, res) => {
  const { id } = req.params;
  const { action } = req.body;

  try {
    const amount = action === "like" ? 1 : -1;
    const updatedPost = await Post.findByIdAndUpdate(
      id,
      { $inc: { likes: amount } },
      { returnDocument: "after" },
    );
    res.json({ likes: updatedPost.likes });
  } catch (error) {
    res.status(500).json({ message: "Error updating likes" });
  }
};


export const getComments = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id || id === "undefined") {
      return res.json([]);
    }

    // Determine whether 'id' is a 24-char ObjectId or a slug
    const isMongoId = /^[0-9a-fA-F]{24}$/.test(id);
    let targetPostId = id;

    // If it's a slug, lookup the post's real _id first
    if (!isMongoId) {
      const post = await Post.findOne({ slug: id }).select("_id");
      if (!post) return res.json([]);
      targetPostId = post._id;
    }

    const comments = await Comment.find({ postId: targetPostId })
      .sort({ createdAt: -1 });

    res.json(comments);
  } catch (error) {
    console.error("Error fetching comments:", error);
    res.status(500).json({ message: "Error fetching comments" });
  }
};



export const createComment = async (req, res) => {
  try {
    const { id } = req.params;
    const { website, parentId } = req.body;

    const commentText = req.body.comment || req.body.content || req.body.text;
    const name =
      req.body.name ||
      req.user?.username ||
      `${req.user?.firstName || ""} ${req.user?.lastName || ""}`.trim();
    const email = req.body.email || req.user?.email;

    if (!name || !email || !commentText?.trim()) {
      return res.status(400).json({ message: "Required fields missing." });
    }

    const isMongoId = /^[0-9a-fA-F]{24}$/.test(id);
    const post = await Post.findOne(isMongoId ? { _id: id } : { slug: id });
    if (!post) return res.status(404).json({ message: "Post not found." });

    const newComment = new Comment({
      postId: post._id,
      parentId: parentId || null,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      website: website?.trim() || "",
      comment: commentText.trim(),
      userId: req.user?._id || null, // <-- Link to authenticated user
    });

    await newComment.save();
    // ... (rest of your email notification logic)
    res.status(201).json(newComment);
  } catch (error) {
    console.error("Error posting comment:", error);
    res.status(500).json({ message: error.message || "Error posting comment" });
  }
};


export const deleteComment = async (req, res) => {
  try {
    const { id, commentId } = req.params;

    // 1. Validate Mongo ObjectId format for commentId
    if (!commentId || !/^[0-9a-fA-F]{24}$/.test(commentId)) {
      return res.status(400).json({ message: "Invalid comment ID format." });
    }

    // 2. Find the target comment
    const comment = await Comment.findById(commentId);
    if (!comment) {
      return res.status(404).json({ message: "Comment not found." });
    }

    // 3. Find the post (accepts MongoDB ObjectId or slug)
    const isMongoId = /^[0-9a-fA-F]{24}$/.test(id);
    const post = await Post.findOne(isMongoId ? { _id: id } : { slug: id });

    // 4. Safe email comparisons (prevents reading .toLowerCase() of undefined)
    const commentEmail = (comment.email || "").trim().toLowerCase();
    const userEmail = (req.user?.email || "").trim().toLowerCase();

    // 5. Ownership & Permission Checks
    const isAdmin = req.user?.role === "admin";
    
    // Check by user ID (supporting userId, author, or user fields)
    const commentOwnerId = comment.userId || comment.author || comment.user;
    const isOwnerByUserId =
      Boolean(commentOwnerId && req.user?._id) &&
      commentOwnerId.toString() === req.user._id.toString();

    // Check by email match (only if both emails are present)
    const isOwnerByEmail =
      Boolean(commentEmail && userEmail) &&
      commentEmail === userEmail;

    // Optional: Allow the article author to moderate/delete comments on their post
    const isPostAuthor =
      Boolean(post?.author && req.user?._id) &&
      post.author.toString() === req.user._id.toString();

    if (!isAdmin && !isOwnerByUserId && !isOwnerByEmail && !isPostAuthor) {
      return res.status(403).json({
        message: "Forbidden: You are not authorized to delete this comment."
      });
    }

    // 6. Delete comment and any replies (cascade)
    await Comment.deleteMany({
      $or: [
        { _id: commentId },
        { parentId: commentId }
      ]
    });

    res.status(200).json({ message: "Comment deleted successfully." });
  } catch (error) {
    console.error("Error deleting comment:", error);
    res.status(500).json({ message: error.message || "Server error deleting comment." });
  }
};

export const getSitemap = async (req, res) => {
  try {
    const posts = await Post.find({}).select("slug updatedAt");

    // Uses CLIENT_URL so sitemap updates automatically on custom domains
    const baseUrl = CLIENT_URL;

    let xml = `<?xml version="1.0" encoding="UTF-8"?>`;
    xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`;

    const staticPages = ["/", "/posts", "/about", "/contact"];
    staticPages.forEach((page) => {
      xml += `<url><loc>${baseUrl}${page}</loc><changefreq>daily</changefreq></url>`;
    });

    posts.forEach((post) => {
      xml += `
        <url>
          <loc>${baseUrl}/posts/${post.slug}</loc>
          <lastmod>${post.updatedAt.toISOString()}</lastmod>
          <changefreq>weekly</changefreq>
        </url>`;
    });

    xml += `</urlset>`;

    res.header("Content-Type", "application/xml");
    res.send(xml);
  } catch (error) {
    res.status(500).end();
  }
};

export const migrateSlugs = async (req, res) => {
  console.log("Migration started...");
  try {
    const posts = await Post.find({
      $or: [{ slug: { $exists: false } }, { slug: "" }, { slug: null }],
    });

    console.log(`Found ${posts.length} posts to update.`);

    let updatedCount = 0;
    let errorCount = 0;

    for (let post of posts) {
      try {
        let newSlug = slugify(post.title || "untitled", {
          lower: true,
          strict: true,
        });

        const randomID = Math.random().toString(36).substring(7);
        post.slug = `${newSlug}-${randomID}`;

        await post.save();
        updatedCount++;
      } catch (err) {
        console.error(`Failed to update post ${post._id}:`, err.message);
        errorCount++;
      }
    }

    res.json({
      message: "Migration completed",
      successCount: updatedCount,
      failCount: errorCount,
    });
  } catch (error) {
    console.error("Critical Migration Error:", error);
    res.status(500).json({ error: error.message });
  }
};

export const getSearchSuggestions = async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || q.length < 2) return res.json([]);

    const suggestions = await Post.find({
      title: { $regex: q, $options: "i" },
    })
      .select("title slug mainImageUrl")
      .limit(5);

    res.json(suggestions);
  } catch (error) {
    res.status(500).json({ message: "Search error" });
  }
};

export const updatePostStatus = async (req, res) => {
  const { id } = req.params;
  const { status, reason } = req.body;

  try {
    const post = await Post.findByIdAndUpdate(
      id,
      { status, rejectionReason: reason || "" },
      { returnDocument: "after" },
    );
    res.json({ message: `Status updated to ${status}`, post });
  } catch (error) {
    res.status(500).json({ message: "Workflow update failed" });
  }
};

export const runFullMigration = async (req, res) => {
  console.log("Starting full database migration...");
  try {
    const statusResult = await Post.updateMany(
      { status: { $exists: false } },
      { $set: { status: "published" } },
    );

    const postsToUpdate = await Post.find({
      $or: [{ readingTime: { $exists: false } }, { readingTime: 0 }],
    });

    let readingTimeCount = 0;
    for (let post of postsToUpdate) {
      const wordsPerMinute = 200;
      const plainText = post.content.replace(/<[^>]*>?/gm, "");
      const wordCount = plainText
        .split(/\s+/)
        .filter((w) => w.length > 0).length;

      post.readingTime = Math.ceil(wordCount / wordsPerMinute) || 1;
      await post.save();
      readingTimeCount++;
    }

    console.log("Migration finished successfully.");
    res.json({
      message: "Herald Sphere database migration complete.",
      details: {
        statusFieldsAdded: statusResult.modifiedCount,
        readingTimesCalculated: readingTimeCount,
      },
    });
  } catch (error) {
    console.error("Migration Failed:", error);
    res.status(500).json({ error: error.message });
  }
};

const postController = {
  getAllPosts,
  getPostBySlug,
  createPost,
  updatePost,
  updatePostStatus,
  getPostByUser,
  deletePost,
  getAdminPost,
  handleContactForm,
  getSubscriberCount,
  handleLike,
  getComments,
  deleteComment,
  createComment,
  getPostsByAuthor,
  getSitemap,
  migrateSlugs,
  getSearchSuggestions,
  runFullMigration,
  getTrendingPosts,
};

export default postController;