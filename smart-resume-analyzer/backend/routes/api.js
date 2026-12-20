const express = require("express");
const upload = require("../middleware/upload");
const requireDb = require("../middleware/requireDb");
const c = require("../controllers/resumeController");

const router = express.Router();

router.get("/roles", c.getRoles);
router.post("/resume/upload", requireDb, upload.single("resume"), c.uploadAndAnalyze);
router.get("/resume/history", requireDb, c.getHistory);
router.get("/resume/:id", requireDb, c.getAnalysis);
router.delete("/resume/:id", requireDb, c.deleteAnalysis);

module.exports = router;
