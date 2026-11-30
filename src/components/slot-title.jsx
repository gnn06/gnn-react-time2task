import { Tooltip } from "@mui/material";

// La date est dans une infobulle (et le nom accessible de l'id) plutôt qu'à côté de l'id : interface allégée.
// Pas de survol sur appareil tactile : la date n'y est pas consultable (limite connue).
// Soulignement en pointillé discret : seul repère de la présence de l'infobulle (pas de curseur d'aide,
// qui contredirait les cartes cliquables des sélecteurs).
// label : remplace l'id affiché (ex. « today/mercredi » pour une case jour fusionnée, cf. fusedDayLabel).
export default function SlotTitle({slot, date = "", label = null}) {
    const { title } = slot;
    const id = label ?? slot.id;
    return <div className="flex-auto"><div className="title ">{title}{" "}
        { date
            ? <Tooltip title={date}><span className="italic text-sm underline decoration-dotted decoration-1 underline-offset-2 decoration-gray-500/60">{id}</span></Tooltip>
            : <span className="italic text-sm">{id}</span> }
    </div></div>
}
