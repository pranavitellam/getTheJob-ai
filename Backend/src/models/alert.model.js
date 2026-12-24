const mongoose = require("mongoose");

// A user's opt-in for the daily job-alert email. Emails go only to the account's own address.
const alertSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true, unique: true },
    enabled: { type: Boolean, default: true },
    consentAt: { type: Date, required: true },       // when the user opted in
    role: { type: String, trim: true, maxlength: 100, default: "" },
    locations: [{ type: String, trim: true, maxlength: 60 }],
    level: { type: String, enum: ["fresher", "junior", "experienced"], default: "fresher" },
    minScore: { type: Number, enum: [50, 70], default: 50 },   // 50 = Good match or better, 70 = Strong only
    includeReminders: { type: Boolean, default: true },
    // Profile used for matching: skill ids from the jobs page and a short résumé extract
    skills: [{ type: String, maxlength: 40 }],
    profileText: { type: String, maxlength: 4000, default: "" },
    seenUrls: [{ type: String }],     // openings already emailed, so each is sent once
    lastSentAt: Date,
    lastTestAt: Date,
    unsubscribeToken: { type: String, required: true, index: true },
}, { timestamps: true });

module.exports = mongoose.model("alerts", alertSchema);
