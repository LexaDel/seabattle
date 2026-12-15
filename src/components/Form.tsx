import * as React from "react";

interface FormProps {
    title: string;
    id: string;
}

export function Form({ title, id }: FormProps) {
    return (
        <div className="form">
            <div className="form-title">{title}</div>
            <input id={id} type="text" placeholder={id} />
        </div>
    );
}
