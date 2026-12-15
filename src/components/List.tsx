import * as React from "react";

interface ListProps {
    onCountPlayerChange: (countPlayers: number) => void;
}

export function List({ onCountPlayerChange }: ListProps) {
    const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        onCountPlayerChange(Number(e.target.value));
    };

    return (
        <div className="list">
            <select onChange={handleChange}>
                <option value={1}>1 игрок</option>
                <option value={2}>2 игрока</option>
            </select>
        </div>
    );
}
