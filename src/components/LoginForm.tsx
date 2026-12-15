import * as React from "react";
import { useState } from "react";
import { List } from "./List";
import { Form } from "./Form";

interface LoginFormProps {
    onLogin: (state: boolean, players: string[]) => void;
}

export default function LoginForm({ onLogin }: LoginFormProps) {
    const [countPlayers, setCountPlayers] = useState(1);

    const renderInputName = (count: number): React.JSX.Element[] => {
        const forms: React.JSX.Element[] = [];
        for (let i = 1; i <= count; i++) {
            const title = `Введите имя игрока ${i}`;
            const idEl = `player-${i}`;

            forms.push(<Form title={title} id={idEl} key={i} />);
        }
        return forms;
    };

    const onHandleChange = (count: number) => {
        setCountPlayers(count);
    };

    const onHandleClick = () => {
        const players: string[] = [];
        for (let i = 1; i <= countPlayers; i++) {
            const idEl = `player-${i}`;
            const input = document.getElementById(idEl) as HTMLInputElement;
            players.push(input.value || idEl);
        }
        onLogin(true, players);
    };

    return (
        <div className="login-container">
            <div className="login-list-container">
                <div className="login-list-title">Выберите количество игроков</div>
                <List onCountPlayerChange={onHandleChange} />
            </div>
            <div className="login-form-container">
                {renderInputName(countPlayers)}
            </div>
            <div className="login-start-container">
                <button onClick={onHandleClick}>Начать игру</button>
            </div>
        </div>
    );
}
