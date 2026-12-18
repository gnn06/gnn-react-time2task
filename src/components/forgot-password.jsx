import { useState } from "react";
import { Link, useLocation } from "react-router";
import { Button, CircularProgress, Paper } from "@mui/material";

import { requestPasswordReset } from "../services/password-reset";

// Écran de demande de réinitialisation du mot de passe (docs/auth-spec.md, règles B).
// Écart connu : les erreurs s'affichent dans le formulaire, alors que l'écran de connexion utilise alert (à harmoniser).
export default function ForgotPassword() {

    const notice = useLocation().state?.notice;
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSent, setIsSent] = useState(false);
    const [error, setError] = useState(null);

    async function submitHandle(e) {
        e.preventDefault()
        const formData = new FormData(e.target);
        setIsSubmitting(true);
        setError(null);
        try {
            await requestPasswordReset(formData.get('email'));
            setIsSent(true);
        } catch (err) {
            setError(err.message);
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
    <div className="h-screen flex items-center justify-center" >
        <div className="w-full max-w-xs">
            <Paper elevation={1} sx={{ padding: 2 }}>
                {notice && !isSent && <p className="mb-3 text-sm">{notice}</p>}
                {isSent
                    ? <p className="text-sm">Si un compte existe pour cet email, un mail contenant un lien de réinitialisation vient d'être envoyé.</p>
                    : <form className="bg-white" onSubmit={submitHandle}>
                        <div className="mb-3">
                            <label className="block text-sm font-bold mb-1" htmlFor="email">Email</label>
                            <input className="shadow appearance-none border rounded border-gray-500 focus:shadow-outline-none py-1 px-2 w-full leading-tigth" id="email" name="email" aria-label="email" type="email" required placeholder="user@domain.com" />
                        </div>
                        {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
                        <Button type="submit" variant="contained" disabled={isSubmitting}
                            startIcon={isSubmitting ? <CircularProgress size={16} color="inherit" /> : null}>
                            Envoyer le lien
                        </Button>
                    </form>}
                <div className="mt-2 text-sm"><Link to="/">Retour à la connexion</Link></div>
            </Paper>
        </div>
    </div>)
}
