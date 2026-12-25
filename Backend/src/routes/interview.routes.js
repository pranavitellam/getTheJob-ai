const express = require("express")
const authMiddleware = require("../middlewares/auth.middleware") // private access
const interviewController = require("../controllers/interview.controller")
const upload = require("../middlewares/file.middleware")

const interviewRouter = express.Router()

/**
 * @route POT/api/interview
 * @description generate new interview report on the basis of user self-description, resume pdf and job description
 * @access private
 */
interviewRouter.post("/", authMiddleware.authUser, upload.single("resume"), interviewController.generateInterviewReportController) // first authenticate user, then consider the uploading file


/**
 *  -------- GET REPORT BY interviewId
 * @route GET /api/interview/report/:interviewId
 * @description get interview report by interviewId
 * @access private
 */
interviewRouter.get("/report/:interviewId", authMiddleware.authUser, interviewController.getInterviewReportByIdController)


/** --- ALL REPORTS OF A SPECFIC USER
 * @route GET /api/interview
 * @description get all interview reports of loggen in user
 * @access private
 */
interviewRouter.get("/", authMiddleware.authUser, interviewController.getAllInterviewReportsController)


/**
 * @route GET /api/interview/resume/pdf
 * @description generate resume pdf on the basis of user self description, resume content and job description.
 * @access private
 */
interviewRouter.post("/resume/pdf/:interviewReportId", authMiddleware.authUser, interviewController.generateResumePdfController)

module.exports = interviewRouter;
const jobs = require("./jobs")
interviewRouter.get("/jobs", authMiddleware.authUser, jobs)
interviewRouter.get("/jobs/refresh", jobs)
const career = require("./career")
interviewRouter.route("/career").get(authMiddleware.authUser,career.handle).post(authMiddleware.authUser,career.handle)

interviewRouter.post("/jobs/profile",authMiddleware.authUser,upload.single("resume"),async(req,res)=>{
    res.set("Cache-Control","no-store")
    if(req.file?.buffer.toString("ascii",0,5)!=="%PDF-")
        return res.status(400).json({message:"Choose a PDF file."})
    let parser
    try{
        const {PDFParse}=require("pdf-parse")
        parser=new PDFParse({data:new Uint8Array(req.file.buffer)})
        const {text}=await parser.getText({pageJoiner:" "})
        if(!text.trim())throw Error()
        return res.json({text:text.slice(0,80000)})
    }catch{
        return res.status(422).json({message:"Use a text PDF. Scanned or locked files cannot be read."})
    }finally{
        if(parser)await parser.destroy().catch(()=>{})
    }
})

const research=require("./research")
interviewRouter.route("/jobs/research").get(authMiddleware.authUser,research.handle).post(authMiddleware.authUser,research.handle)

interviewRouter.post("/practice/:id",authMiddleware.authUser,require("./practice").handler(
    filter=>require("../models/interviewReport.model").findOne(filter).select("title technicalQuestions.question behavioralQuestions.question").lean()
))
