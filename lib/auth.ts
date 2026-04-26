import { supabase } from "./supabase";

export async function ensureAnonymousUser() {
    const {
        data: { session },
    } = await supabase.auth.getSession();

    if (session) {
        return session.user;
    }

    const { data, error } = await supabase.auth.signInAnonymously();
    if (error) {
        console.error("Error en login anónimo:", error);
        throw error;
    }
    return data.user;
}
