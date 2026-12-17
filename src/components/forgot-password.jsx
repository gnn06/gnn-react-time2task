import { Link } from "react-router";
import { Button, Paper } from "@mui/material";

// Écran de demande de réinitialisation du mot de passe (docs/auth-spec.md, règles B).
export default function ForgotPassword() {

    function submitHandle(e) {
        e.preventDefault()
    }

    return (
    <div className="h-screen flex items-center justify-center" >
        <div className="w-full max-w-xs">
            <Paper elevation={1} sx={{ padding: 2 }}>
                <form className="bg-white" onSubmit={submitHandle}>
                    <div className="mb-3">
                        <label className="block text-sm font-bold mb-1" htmlFor="email">Email</label>
                        <input className="shadow appearance-none border rounded border-gray-500 focus:shadow-outline-none py-1 px-2 w-full leading-tigth" id="email" name="email" aria-label="email" type="email" required placeholder="user@domain.com" />
                    </div>
                    <Button type="submit" variant="contained">Envoyer le lien</Button>
                </form>
                <div className="mt-2 text-sm"><Link to="/">Retour à la connexion</Link></div>
            </Paper>
        </div>
    </div>)
}
