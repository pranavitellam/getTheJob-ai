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
        const response = await fetch(api.getUri({url:"/api/interview"}), {
            method:"POST", credentials:"include", body:formData
        })
        if (!response.ok) {
            console.error("Report HTTP status", response.status)
            const error = await response.json().catch(() => null)
            throw new Error(error?.message || "Report unavailable. Please retry.")
        }
        if (!response.headers.get("content-type")?.includes("ndjson")) return response.json()
        const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
        let buffer = ""
        for (;;) {
            const {done, value} = await reader.read()
            if (done) break
            const lines = (buffer + value).split("\n")
            buffer = lines.pop()
            for (const line of lines) {
                if (!line.trim()) continue
                const event = JSON.parse(line)
                if (event.error) {
                    console.error("Report generation failed", event.error.includes("quota") ? "quota" : "server")
                    throw new Error(event.error)
                }
                if (event.interviewReport) return event
                onProgress(event)
            }
        }
        throw new Error("Report interrupted. Please retry.")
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
