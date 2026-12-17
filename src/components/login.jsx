import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { Link } from "react-router";
import { Button, CircularProgress, Paper } from "@mui/material";

import { supabase } from '../services/supabase'
import { login, accessToken } from "../features/taskSlice";
import { localStoreAccessToken, localRemoveUser, localRemoveAccessToken } from "../services/browser-storage";
import { loginThunk } from "../features/auth-thunk";

export default function Login({isSignIn}) {

    const dispatch = useDispatch();
    const [isSubmitting, setIsSubmitting] = useState(false);

    // useEffect obligatoire : appelé hors effect → fuite mémoire (nouvelle subscription à chaque render,
    // jamais détruite). React 19 Strict Mode aggrave le problème (double montage en dev).
    useEffect(() => {
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
            if (event === 'TOKEN_REFRESHED') {
                console.info('token refresh', session)
                localStoreAccessToken(session.access_token)
                dispatch(accessToken(session.access_token))
            }
        });
        return () => subscription.unsubscribe();
    }, [dispatch]);

    async function loginHandle(e) {
        e.preventDefault()
        const formData = new FormData(e.target);
        setIsSubmitting(true);
        try {
            await dispatch(loginThunk(formData.get('email'), formData.get('password')));
        } catch (error) {
            alert(error.message)
            console.error(error.message)
            localRemoveUser()
            localRemoveAccessToken();
            const user = { id: '', email: '', accessToken: ''}
            dispatch(login(user));
            dispatch(accessToken(''));
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
    <div className="h-screen flex items-center justify-center" >
        <div className="w-full max-w-xs">
            <Paper elevation={1} sx={{ padding: 2 }}>
                <form className="bg-white" method="post" onSubmit={loginHandle}>
                    <div className="mb-1">
                        <label className="block text-sm font-bold mb-1" htmlFor="email">Login</label>
                        <input className="shadow appearance-none border rounded border-gray-500 focus:shadow-outline-none py-1 px-2 w-full leading-tigth" id="email" name="email" aria-label="email" type="text" placeholder="user@domain.com" />
                    </div>
                    
                    <div className="mb-3">
                        <label className="block text-sm font-bold mb-1" htmlFor="password">Password</label>
                        <input className="shadow appearance-none border rounded border-gray-500 focus:shadow-outline-none py-1 px-2 w-full leading-tigth" id="password" name="password" aria-label="password" type={isSignIn ? "password" : "text"} placeholder={isSignIn ? "******************" : "mot de passe"}/>
                    </div>
                    <Button type="submit" variant="contained" disabled={isSubmitting}
                        startIcon={isSubmitting ? <CircularProgress size={16} color="inherit" /> : null}>
                        {isSignIn ? "Login" : "Sign up"}
                    </Button>
                    {isSignIn && <div className="mt-2 text-sm"><Link to="/forgot-password">Mot de passe oublié ?</Link></div>}
                </form>
            </Paper>
        </div>
    </div>)
    }