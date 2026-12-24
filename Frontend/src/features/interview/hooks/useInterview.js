import { getAllInterviewReports, generateInterviewReport, getInterviewReportById, generateResumePdf } from "../services/interview.api"
import { useContext, useEffect } from "react"
import { InterviewContext } from "../interview.context"
import { useParams } from "react-router-dom"


export const useInterview = () => {

    const context = useContext(InterviewContext) // gives state info 
    const { interviewId } = useParams()

    if (!context) {
        throw new Error("useInterview must be used within an InterviewProvider")
    }

    const { loading, setLoading, report, setReport, reports, setReports } = context

    const generateReport = async (input) => {
        setLoading(true)
        let response = null
        try {
            response = await generateInterviewReport(input)
            setReport(response.interviewReport)
        } catch (error) {
            let detail = error.response?.data
            if (typeof detail === "string") {
                try { detail = JSON.parse(detail) } catch { detail = null }
            }
            window.alert(detail?.message || (error.isAxiosError ? "Request failed. Please try again." : error.message))
        } finally {
            setLoading(false)
        }

        return response?.interviewReport || null
    }

    const getReportById = async (interviewId) => {
        setLoading(true)
        let response = null
        try {
            setReport(null)
            response = await getInterviewReportById(interviewId)
            setReport(response.interviewReport)
        } catch (error) {
            window.alert(error.response?.data?.message || "Request failed. Please try again.")
        } finally {
            setLoading(false)
        }
        return response?.interviewReport || null
    }

    const getReports = async () => {
        setLoading(true)
        let response = null;
        try {
            response = await getAllInterviewReports()
            setReports(response.interviewReports)
        } catch (error) {
            window.alert(error.response?.data?.message || "Request failed. Please try again.")
        } finally {
            setLoading(false)
        }

        return response?.interviewReports || []
    }

    const getResumePdf = async (interviewReportId) => {
        setLoading(true)
        let response = null
        try {
            response = await generateResumePdf({ interviewReportId })
            const url = window.URL.createObjectURL(new Blob([ response ], { type: "application/pdf" }))
            const link = document.createElement("a")
            link.href = url
            link.setAttribute("download", `resume_${interviewReportId}.pdf`)
            document.body.appendChild(link)
            link.click()
            link.remove()
            setTimeout(() => window.URL.revokeObjectURL(url), 1000)
        }
        catch (error) {
            window.alert(error.response?.data?.message || "Request failed. Please try again.")
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        if (interviewId) {
            if (report?._id !== interviewId) getReportById(interviewId)
        } else {
            getReports()
        }
    }, [ interviewId ])

    return { loading, report, reports, generateReport, getReportById, getReports, getResumePdf }

}
