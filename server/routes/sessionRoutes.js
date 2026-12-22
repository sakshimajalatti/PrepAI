const express = require("express");
const {
    createSession,
    getMySessions,
    getSessionById,
    deleteSession,
} = require("../controllers/sessionController");
const { protect } = require("../middlewares/authMiddleware");
const validate = require("../middlewares/validate");
const { idParams, paginationQuery } = require("../validators/common");
const { createSessionSchema } = require("../validators/sessionValidators");

const router = express.Router();

// Every route in this file requires login, so apply `protect` once for all of them.
router.use(protect);

router.post("/create", validate({ body: createSessionSchema }), createSession);
router.get("/my-sessions", validate({ query: paginationQuery }), getMySessions);
router.get("/:id", validate({ params: idParams }), getSessionById);
router.delete("/:id", validate({ params: idParams }), deleteSession);

module.exports = router;
