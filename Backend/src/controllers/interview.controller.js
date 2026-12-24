const pdfParse = require("pdf-parse")
const { generateInterviewReport, generateResumePdf } = require("../services/ai.service")
const interviewReportModel = require("../models/interviewReport.model")

// Returns the PDF text, or sends an error response and returns null.
async function readPdf(file, res) {
    if (file.buffer.toString("ascii",0,5) !== "%PDF-") {
        res.status(400).json({message:"Please select a PDF."});
        return null;
    }
    const parser = new pdfParse.PDFParse({data: new Uint8Array(file.buffer)});
    try {
        const text = (await parser.getText({pageJoiner:""})).text.trim();
        if (!text) throw new Error("Empty PDF");
        return text;
    } catch {
        res.status(422).json({message:"Please upload a readable text PDF."});
        return null;
    } finally {
        await parser.destroy();
    }
}

/**
 * @description Reads résumé text for job matching. Nothing is stored.
 */
async function resumeTextController(req, res) {
    if (!req.file) return res.status(400).json({message:"Please select a PDF."});
    const text = await readPdf(req.file, res);
    if (text === null) return;
    res.json({text: text.slice(0, 20000)});
}

/**
 * @description Controller to generate interview report based on user self description, resume and job description.
 */
async function generateInterviewReportController(req, res) {
    const { selfDescription = "", jobDescription } = req.body || {};
    if (typeof jobDescription !== "string" || !jobDescription.trim() ||
        typeof selfDescription !== "string" || (!req.file && !selfDescription.trim()))
        return res.status(400).json({message:"Provide a job description and a PDF or self description."});
    let resume = "";
    if (req.file) {
        resume = await readPdf(req.file, res);
        if (resume === null) return;
    }
    const stream = req.body.progress === "1";
    const send = data => res.write(JSON.stringify(data) + "\n");
    if (stream) {
        res.set("Content-Type", "application/x-ndjson; charset=utf-8");
        res.set("Cache-Control", "no-store, no-transform");
        const terms = text => text.toLowerCase().match(/[\p{L}\d]+(?:[.-][\p{L}\d]+)*(?:\+\+|#)?/gu) || [];
        const profile = new Set(terms(resume + " " + selfDescription));
        const ignore = new Set(terms("the and for from are have will with that this must your you our their they about using work working years experience skills strong required knowledge good team candidate looking role ability responsibilities requirements including developer junior senior should such into professional other able write company position"));
        const counts = new Map();
        for (const word of terms(jobDescription)) {
            if (ignore.has(word) || /^\d+$/.test(word) || (word.length < 3 && !["ai","ml","go","ux","ui","c#","r","c"].includes(word))) continue;
            counts.set(word, (counts.get(word) || 0) + 1);
        }
        const keywords = [...counts.keys()].sort((a,b) => counts.get(b) - counts.get(a)).slice(0,12);
        send({stage:"read", found:keywords.filter(k => profile.has(k)), missing:keywords.filter(k => !profile.has(k))});
    }
    try {
    const interviewReportByAi =
        await generateInterviewReport({
            preview: stream ? preview => send({preview}) : null,
            resume,
            selfDescription,
            jobDescription
        });

    const interviewReport =
        await interviewReportModel.create({
            user: req.user.id,
            resume,
            selfDescription,
            jobDescription,
            ...interviewReportByAi
        });

    if (stream) {
        send({interviewReport});
        return res.end();
    }
    return res.status(201).json({
        message: "Interview report generated successfully!",
        interviewReport
    });
    } catch (error) {
        if (!stream) throw error;
        console.error("Interview generation", error.name, error.status);
        send({error: error.status === 429 ? "AI quota reached. Try again later." : "Could not finish the report. Please retry."});
        res.end();
    }
}

/**
 * @description Controller to get interview report by interviewId
 */
async function getInterviewReportByIdController(req, res) {
    const { interviewId } = req.params

    const interviewReport = await interviewReportModel.findOne({ _id: interviewId, user: req.user.id })

    if(!interviewReport){
        return res.status(404).json({
            message: "Interview report not found."
        })
    }

    res.status(200).json({
        message: "Interview report fetched successfully.",
        interviewReport
    })
}

/**
 * @description Controller to get all interview reports of loggen in user
 */
async function getAllInterviewReportsController(req, res) {
    const interviewReports = await interviewReportModel.find({ user: req.user.id }).sort({ createdAt: -1 }).select("-resume -selfDescription -jobDescription -__v -technicalQuestions -behavioralQuestions -skillGaps -preparationPlan")

    res.status(200).json({
        message: "Interview reports fetched successfully.",
        interviewReports
    })
}

/**
 * @description Controller to generate resume PDF based on user's self description, resume and job description.
 */
async function generateResumePdfController(req, res) {
    const { interviewReportId } = req.params;

    const interviewReport =
        await interviewReportModel.findOne({ _id: interviewReportId, user: req.user.id });

    if (!interviewReport) {
        return res.status(404).json({
            message: "Interview report not found."
        });
    }

    const { resume, jobDescription, selfDescription } = interviewReport;

    const pdfBuffer = await generateResumePdf({
        resume,
        jobDescription,
        selfDescription
    });

    res.set({
        "Content-Type": "application/pdf",
        "Content-Disposition":
            `attachment; filename=resume_${interviewReportId}.pdf`
    });

    res.send(Buffer.from(pdfBuffer));

}

module.exports = { resumeTextController, generateInterviewReportController, getInterviewReportByIdController, getAllInterviewReportsController, generateResumePdfController }
