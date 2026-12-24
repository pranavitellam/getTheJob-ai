const express = require("express")
const { authUser } = require("../middlewares/auth.middleware")
const alerts = require("../controllers/alerts.controller")

// Daily job-alert emails (opt-in).
const alertsRouter = express.Router()
alertsRouter.get("/unsubscribe", alerts.unsubscribeController)                  // public, uses the email's token
alertsRouter.post("/unsubscribe", express.urlencoded({ extended: false }), alerts.unsubscribeController)
alertsRouter.get("/run", alerts.runController)                                 // scheduler, needs CRON_SECRET
alertsRouter.get("/", authUser, alerts.getController)
alertsRouter.put("/", authUser, alerts.saveController)
alertsRouter.delete("/", authUser, alerts.turnOffController)
alertsRouter.get("/preview", authUser, alerts.previewController)
alertsRouter.post("/test", authUser, alerts.testController)

module.exports = alertsRouter
