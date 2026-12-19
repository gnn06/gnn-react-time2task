import React from "react";

export function DashedColumnHeader({ children, className = "", style }) {
    return (
        <div className={`bg-gray-100 text-center ${className}`} style={{ borderTopWidth: 1, ...style }}>
            {children}
        </div>
    );
}

export function DashedRowHeader({ children, className = "", style, ...rest }) {
    return (
        <div style={{ writingMode: "sideways-lr", borderLeftWidth: 1,borderRightWidth: 1, ...style }} className={`bg-gray-100 text-center ${className}`} {...rest}>
            {children}
        </div>
    );
}

export function DashedCell({ children, className = "", style, ...rest }) {
    return (
        <div className={`p-2 ${className}`} style={style} {...rest}>
            {children}
        </div>
    );
}

/**
 * @param rowHeaders false : pas de colonne de titres de ligne (ni de case vide en tête), les cellules seules
 */
export function DashedTable({ columns, rowHeaders = true, children }) {
    return (
        <div
            className="inline-grid border-none divide-dashed border-gray-400 divide-gray-400 divide-x divide-y border-e-2 border-b-2 p-0 bg-white"
            style={{ gridTemplateColumns: `${rowHeaders ? 'auto ' : ''}repeat(${columns}, 1fr)` }}
        >
            {rowHeaders && <div></div>}
            {children}
        </div>
    );
}
