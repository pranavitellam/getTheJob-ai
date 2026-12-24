const express = require("express")
const { authUser } = require("../middlewares/auth.middleware")
const tracker = require("../controllers/tracker.controller")

// Application tracker. Every route only sees the logged-in user's applications.
const trackerRouter = express.Router()
trackerRouter.use(authUser)
trackerRouter.get("/", tracker.listController)
trackerRouter.post("/", tracker.createController)
trackerRouter.patch("/:id", tracker.updateController)
trackerRouter.delete("/:id", tracker.deleteController)

module.exports = trackerRouter
