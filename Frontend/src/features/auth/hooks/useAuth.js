import { useContext} from "react";
import { AuthContext } from "../auth.context.jsx";
import { login, register, logout, getMe } from "../services/auth.api.js"

export const useAuth = () => {

    const context = useContext(AuthContext);

    const { user, setUser, loading, setLoading } = context;

    const handleLogin = async ({ email, password }) => {
        setLoading(true);

        try {
            const data = await login({ email, password })
            if (!data?.user) throw new Error("Invalid API response")
            const session = await getMe()
            if (session.user?.id !== data.user.id) throw new Error("Session mismatch")
            setUser(session.user)

        } finally {
            setLoading(false);
        }
    }

    const handleRegister = async ({ username, email, password }) => {
        setLoading(true);
        try {
            const data = await register({ username, email, password });
            if (!data?.user) throw new Error("Invalid API response")
            const session = await getMe()
            if (session.user?.id !== data.user.id) throw new Error("Session mismatch")
            setUser(session.user)
        } finally {
            setLoading(false);
        }
    }

    const handleLogout = async () => {
        setLoading(true);
        try {
            await logout();
            setUser(null);
        } finally {
            setLoading(false);
        }
    }

    return { user, loading, handleLogin, handleLogout, handleRegister };
}

