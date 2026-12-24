import api from "../../api"

export const listApplications = async () => (await api.get("/api/tracker")).data.applications
export const createApplication = async data => (await api.post("/api/tracker", data)).data.application
export const updateApplication = async (id, data) => (await api.patch(`/api/tracker/${id}`, data)).data.application
export const deleteApplication = async id => api.delete(`/api/tracker/${id}`)
