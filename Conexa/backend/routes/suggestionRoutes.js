const express = require("express");
const auth = require("../middleware/authMiddleware");
const c = require("../controllers/suggestionController");

const router = express.Router();

router.use(auth);

router.get("/", c.getSuggestions);
router.get("/settings", c.getSettings);
router.put("/settings", c.updateSettings);
router.put("/location", c.updateLocation);
router.post("/hide/:id", c.hideSuggestion);
router.delete("/request/:id", c.cancelRequest);

module.exports = router;