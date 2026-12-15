import * as React from "react";
import { Row as RowModel } from "../definition/Model";
import Row from "./Row";

export interface FieldProps {
    playerID?: string;
    field: RowModel[];
    onCellClick?: (x: number, y: number) => void;
}

export interface CellProps {
    x: number;
    y: number;
}

export default function Field({ playerID = "bot", field, onCellClick }: FieldProps) {
    const className = `seabattle-field player-${playerID}`;
    return (
        <div className={className} key={playerID}>
            {field.map(row => (
                <Row
                    key={row.x.toString()}
                    x={row.x}
                    cells={row.cells}
                    onCellClick={onCellClick}
                />
            ))}
        </div>
    );
}
