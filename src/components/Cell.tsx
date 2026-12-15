import * as React from "react";
import { Cell as CellModel } from "../definition/Model";

export interface CellProps {
    cell: CellModel;
    onCellClick?: (x: number, y: number) => void;
}

export default function Cell({ cell, onCellClick }: CellProps) {
    const { x, y, state, highlight } = cell;
    const className = `cell ${state} ${highlight ? "highlight" : ""}`;
    return (
        <div
            className={className}
            onClick={() => onCellClick?.(x, y)}
        />
    );
}
