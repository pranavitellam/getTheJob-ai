import api from "../../../api"

export const login = async body => (await api.post("/api/auth/login", body)).data
export const register = async body => (await api.post("/api/auth/register", body)).data
export const logout = async () => (await api.post("/api/auth/logout")).data
export const getMe = async () => (await api.get("/api/auth/get-me")).data
