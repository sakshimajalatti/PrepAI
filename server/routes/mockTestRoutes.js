const express = require("express");
const {
    createMockTest,
    getMyMockTests,
    getMockTestById,
    deleteMockTest,
} = require("../controllers/mockTestController");
const { protect } = require("../middlewares/authMiddleware");
const validate = require("../middlewares/validate");
const { idParams, paginationQuery } = require("../validators/common");
const { createMockTestSchema } = require("../validators/mockValidators");

const router = express.Router();

router.use(protect);

router.post("/create", validate({ body: createMockTestSchema }), createMockTest);
router.get("/my-tests", validate({ query: paginationQuery }), getMyMockTests);
router.get("/:id", validate({ params: idParams }), getMockTestById);
router.delete("/:id", validate({ params: idParams }), deleteMockTest);

module.exports = router;
