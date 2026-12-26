import express from 'express'
import postController from '../controllers/postController.mjs'
import {checkPostOwnershipOrAdmin} from "../controllers/postController.mjs";
import {authenticateJWT} from "../controllers/authController.mjs";
import authorizeRole from "../middlewares/authorizeRole.mjs";
const router = express.Router();

router.get(
  "/admin/full-migration",
  postController.runFullMigration,
);
router.get("/my-posts", authenticateJWT, postController.getPostByUser);
// GET all posts
router.get('/', postController.getAllPosts);


router.post("/contact", postController.handleContactForm);

router.get("/trending", postController.getTrendingPosts);

// GET a single post by ID
router.get('/:slug', postController.getPostBySlug);

// CREATE a new post
router.post("/", authenticateJWT, postController.createPost);


// Existing routes...
router.get('/:slug', postController.getPostBySlug);

// --- NEW INTERACTION ROUTES ---
// LIKE: PUT /api/posts/:id/like
router.put('/:id/like', postController.handleLike);
router.get("/search/suggestions", postController.getSearchSuggestions);

// COMMENTS: GET /api/posts/:id/comments
router.get('/:id/comments', postController.getComments);

// POST COMMENT: POST /api/posts/:id/comments
router.post('/:id/comments', postController.createComment);

// Public: Anyone (guests included) can view an author's articles
router.get("/author/:authorId", postController.getPostsByAuthor);

// Delete a comment (requires authentication)
router.delete(
  "/:id/comments/:commentId",
  authenticateJWT,
  postController.deleteComment,
);
router.get("/sitemap.xml", postController.getSitemap);

// UPDATE a post by ID
router.put(
  "/:id",
  authenticateJWT,
  checkPostOwnershipOrAdmin,
  postController.updatePost,
);


router.get(
  "/admin/all",
  authenticateJWT,
  authorizeRole("admin"),
  postController.getAdminPost
);

router.get(
  "/admin/subscribers/count",
  authenticateJWT,
  authorizeRole("admin"),
  postController.getSubscriberCount,
);
// DELETE a post by ID
router.delete('/:id', authenticateJWT,
  checkPostOwnershipOrAdmin, postController.deletePost);

router.get(
  "/admin/migrate-slugs",
  postController.migrateSlugs,
);



export default router;

