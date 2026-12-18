import { useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate, useSearchParams } from "react-router";
import { Button, CircularProgress, Paper } from "@mui/material";

import { verifyRecoveryToken, updatePassword } from "../services/password-reset";
import { openSessionThunk } from "../features/auth-thunk";

const MISMATCH_ERROR = "Les deux mots de passe ne correspondent pas.";
const EXPIRED_NOTICE = "Le lien a expiré ou a déjà été utilisé. Saisis ton email pour en recevoir un nouveau.";

const inputClassName = "shadow appearance-none border rounded border-gray-500 focus:shadow-outline-none py-1 px-2 w-full leading-tigth";

// Écran de réinitialisation, atteint par le lien du mail (docs/auth-spec.md, règles C et D).
// Écart connu : les erreurs s'affichent dans le formulaire, alors que l'écran de connexion utilise alert (à harmoniser).
export default function ResetPassword() {

    const dispatch = useDispatch();
    const navigate = useNavigate();
    const tokenHash = useSearchParams()[0].get('token_hash');
    const [session, setSession] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState(null);

    // Le jeton est à usage unique : la vérification est mémorisée pour que le double effet
    // de StrictMode s'abonne à la même promesse au lieu de vérifier deux fois (le 2e appel échouerait).
    const verification = useRef(null);

    useEffect(() => {
        if (!verification.current) {
            verification.current = verifyRecoveryToken(tokenHash);
        }
        verification.current.then(
            setSession,
            () => navigate('/forgot-password/', { replace: true, state: { notice: EXPIRED_NOTICE } })
        );
    }, [tokenHash, navigate]);

    async function submitHandle(e) {
        e.preventDefault()
        const formData = new FormData(e.target);
        const password = formData.get('password');
        if (password !== formData.get('confirmation')) {
            setError(MISMATCH_ERROR);
            return;
        }
        setIsSubmitting(true);
        setError(null);
        try {
            await updatePassword(password);
            await dispatch(openSessionThunk(session));
            navigate('/', { replace: true });
        } catch (err) {
            setError(err.message);
            setIsSubmitting(false);
        }
    }

    return (
    <div className="h-screen flex items-center justify-center" >
        <div className="w-full max-w-xs">
            <Paper elevation={1} sx={{ padding: 2 }}>
                {!session
                    ? <div className="flex justify-center"><CircularProgress size={24} /></div>
                    : <form className="bg-white" onSubmit={submitHandle}>
                        <div className="mb-1">
                            <label className="block text-sm font-bold mb-1" htmlFor="password">Nouveau mot de passe</label>
                            <input className={inputClassName} id="password" name="password" type="password" required />
                        </div>
                        <div className="mb-3">
                            <label className="block text-sm font-bold mb-1" htmlFor="confirmation">Confirmation</label>
                            <input className={inputClassName} id="confirmation" name="confirmation" type="password" required />
                        </div>
                        {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
                        <Button type="submit" variant="contained" disabled={isSubmitting}
                            startIcon={isSubmitting ? <CircularProgress size={16} color="inherit" /> : null}>
                            Enregistrer
                        </Button>
                    </form>}
            </Paper>
        </div>
    </div>)
}
