import { createContext, useState, useEffect } from "react";
import {getMe} from "./services/auth.api";
export const AuthContext = createContext()

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true); // true in production, false in development

    useEffect(() => {
        let active = true;
        getMe().then(data => { if (active) setUser(data.user) })
            .catch(() => { if (active) setUser(null) })
            .finally(() => { if (active) setLoading(false) })
        return () => { active = false }
    }, [])
    return (
        <AuthContext.Provider value={{ user, setUser, loading, setLoading }}>
            {children}
        </AuthContext.Provider>
    );
}
