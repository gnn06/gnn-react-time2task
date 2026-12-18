import { supabase } from '../services/supabase'

import { accessToken, login } from './taskSlice'
import { loadAllUserConfThunk } from './loadConfThunk';
import { localStoreAccessToken, localStoreUser } from '../services/browser-storage'

export const loginThunk = (email, password) => async (dispatch) => {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  await dispatch(openSessionThunk(data.session));
};

// Ouverture de session : point unique après toute authentification réussie
// (connexion, réinitialisation du mot de passe — docs/auth-spec.md, E1).
export const openSessionThunk = (session) => async (dispatch) => {
  // 1. Stocker le token
  localStoreAccessToken(session.access_token);
  dispatch(accessToken(session.access_token));

  // 2. Stocker l'user
  localStoreUser(session.user.id, session.user.email);
  dispatch(login(session.user));

  // 3. Charger la conf depuis l'API
  await dispatch(loadAllUserConfThunk(session.user.id));
};
