import { setSlotViewFilterConf } from "./taskSlice";
import { apiSlice } from './apiSlice';
import { DEFAULT_CONF, LINE_FAMILIES } from '../data/slot-view';

export const VIEW_CONF_KEY = 'slotviewconf';

const selectConf = (state) => state.tasks.slotViewFilterConf;

export const saveUserConfThunk = () => async (dispatch, getState) => {
    const state = getState();
    const userId = state.tasks.user?.id;
    if (!userId) return;

    try {
        await dispatch(
            apiSlice.endpoints.upsertUserConf.initiate({
            userId,
            conf: VIEW_CONF_KEY,
            value: { slotViewFilterConf: selectConf(state) },
            })
        ).unwrap();
    } catch (err) {
        console.error('Échec persistance conf :', err);
    }

};

/**
 * Restaure la conf de vue depuis la valeur persistée (lue par loadAllUserConfThunk).
 * Sans valeur persistée, la conf par défaut est conservée.
 */
export const restoreViewConfThunk = (value) => async (dispatch) => {
  if (!value) return;
  // La valeur persistée est { slotViewFilterConf: {...} }, on extrait la configuration
  const saved = value.slotViewFilterConf || value;
  // Une conf enregistrée avant l'ajout d'un champ est complétée par la conf par défaut (ex. mergeToday) ;
  // un mergeToday non booléen est traité comme absent.
  const conf = { ...DEFAULT_CONF, ...saved };
  if (typeof conf.mergeToday !== 'boolean') conf.mergeToday = DEFAULT_CONF.mergeToday;
  if (typeof conf.around !== 'boolean') conf.around = DEFAULT_CONF.around;
  // Vue ligne : des familles absentes, vides ou inconnues sont traitées comme absentes (toutes cochées).
  const families = Array.isArray(conf.families) ? conf.families.filter(family => LINE_FAMILIES.includes(family)) : [];
  conf.families = families.length > 0 ? families : DEFAULT_CONF.families;
  dispatch(setSlotViewFilterConf({conf}));
};
