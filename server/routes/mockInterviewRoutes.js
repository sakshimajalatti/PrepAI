const express = require("express");
const {
    createMockInterview,
    getMyMockInterviews,
    getMockInterviewById,
    deleteMockInterview,
} = require("../controllers/mockInterviewController");
const { protect } = require("../middlewares/authMiddleware");
const validate = require("../middlewares/validate");
const { idParams, paginationQuery } = require("../validators/common");
const { createMockInterviewSchema } = require("../validators/mockValidators");

const router = express.Router();

router.use(protect);

router.post("/create", validate({ body: createMockInterviewSchema }), createMockInterview);
router.get("/my-interviews", validate({ query: paginationQuery }), getMyMockInterviews);
router.get("/:id", validate({ params: idParams }), getMockInterviewById);
router.delete("/:id", validate({ params: idParams }), deleteMockInterview);

module.exports = router;
