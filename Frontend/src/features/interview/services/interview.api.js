import api from "../../../api"


/**
 * @description Service to generate interview report based on user self description, resume and job description.
 */
export const generateInterviewReport = async ({ jobDescription, selfDescription, resumeFile, onProgress }) => {

    const formData = new FormData() // helps in sending files from Frontend
    formData.append("jobDescription", jobDescription)
    formData.append("selfDescription", selfDescription)
    if (resumeFile) formData.append("resume", resumeFile)

    if (onProgress) {
        formData.append("progress", "1")
        let offset = 0, result
        const consume = text => {
            if (!text) return
            let end
            while ((end = text.indexOf("\n", offset)) >= 0) {
                const line = text.slice(offset, end)
                offset = end + 1
                if (!line.trim()) continue
                const event = JSON.parse(line)
                if (event.interviewReport || event.error) result = event
                else onProgress(event)
            }
        }
        const response = await api.post("/api/interview", formData, {
            responseType: "text",
            onDownloadProgress: ({event}) => {
                if (event?.target?.getResponseHeader("content-type")?.includes("ndjson"))
                    consume(event.target.responseText)
            }
        })
        if (!response.headers["content-type"]?.includes("ndjson")) return JSON.parse(response.data)
        consume(response.data)
        if (!result?.interviewReport) throw new Error(result?.error || "Report interrupted. Please retry.")
        return result
    }
    const response = await api.post("/api/interview", formData)

    return response.data

}


/**
 * @description Service to get interview report by interviewId.
 */
export const getInterviewReportById = async (interviewId) => {
    const response = await api.get(`/api/interview/report/${interviewId}`)

    return response.data
}


/**
 * @description Service to get all interview reports of logged in user.
 */
export const getAllInterviewReports = async () => {
    const response = await api.get("/api/interview")

    return response.data
}


/**
 * @description Service to generate resume pdf based on user self description, resume content and job description.
 */
export const generateResumePdf = async ({ interviewReportId }) => {
    const response = await api.post(`/api/interview/resume/pdf/${interviewReportId}`, null, {
        responseType: "blob"
    })

    return response.data
}
