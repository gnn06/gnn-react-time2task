import { useState } from 'react';

/**
 * Info-bulle d'un contrôle à menu (Select) : masquée tant que le menu est ouvert, sinon elle recouvre ses options.
 * Ouvrir le menu oublie le survol, et l'info-bulle ne s'ouvre ni au focus (le focus revient sur le contrôle à la
 * fermeture du menu) ni au survol des options (rendues en portail, leurs événements remontent par l'arbre React
 * jusqu'à l'info-bulle) : elle ne réapparaît qu'au survol suivant du contrôle.
 * Usage : <Tooltip {...hint.tooltip}><Select {...hint.select} /></Tooltip>.
 */
export function useMenuHint() {
    const [hover, setHover] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    return {
        tooltip: {
            disableFocusListener: true,
            open: hover && !menuOpen,
            onOpen: () => { if (!menuOpen) setHover(true); },
            onClose: () => setHover(false),
        },
        select: {
            onOpen: () => { setHover(false); setMenuOpen(true); },
            onClose: () => setMenuOpen(false),
        },
    };
}
