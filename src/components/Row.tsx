import * as React from "react";
import { Cell as CellModel } from "../definition/Model";
import Cell from "./Cell";

export interface RowProps {
    x: number;
    cells: CellModel[];
    onCellClick?: (x: number, y: number) => void;
}

export default function Row({ x, cells, onCellClick }: RowProps) {
    return (
        <div className="row" key={x}>
            {cells.map(cell => (
                <Cell
                    key={`cell-${cell.x}-${cell.y}`}
                    cell={cell}
                    onCellClick={onCellClick}
                />
            ))}
        </div>
    );
}
