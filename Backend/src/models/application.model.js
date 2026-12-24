const mongoose = require("mongoose");

// One job the user is tracking, from saving it to the final result.
const STATUSES = ["saved", "applied", "interview", "offer", "rejected", "withdrawn"];

const applicationSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: "users", required: true, index: true },
    title: { type: String, required: [true, "Job title is required"], trim: true, maxlength: 200 },
    company: { type: String, trim: true, maxlength: 120, default: "" },
    location: { type: String, trim: true, maxlength: 160, default: "" },
    jobUrl: {
        type: String, trim: true, maxlength: 600,
        validate: { validator: v => !v || /^https:\/\/\S+$/.test(v), message: "Job link must start with https://" }
    },
    status: { type: String, enum: STATUSES, default: "saved" },
    deadline: Date,       // last day to apply
    followUp: Date,       // when to check in with the recruiter
    appliedAt: Date,
    resumeVersion: { type: String, trim: true, maxlength: 80, default: "" }, // e.g. "Robotics v2"
    notes: { type: String, maxlength: 4000, default: "" },
    interviewReport: { type: mongoose.Schema.Types.ObjectId, ref: "InterviewReport" },
    match: { band: String, score: Number }, // fit when saved, from the jobs page
    history: [{ _id: false, status: { type: String, enum: STATUSES }, at: { type: Date, default: Date.now } }]
}, { timestamps: true });

// The same job link can be tracked once per user.
applicationSchema.index({ user: 1, jobUrl: 1 }, { unique: true, partialFilterExpression: { jobUrl: { $type: "string" } } });

const applicationModel = mongoose.model("applications", applicationSchema);

module.exports = applicationModel;
module.exports.STATUSES = STATUSES;
