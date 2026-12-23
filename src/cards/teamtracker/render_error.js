import { html } from "lit";


export function renderMissingConfig() {
    const htmlTemplate = html``;
    // Return the HTML template
    return htmlTemplate;
}

export function renderMissingObj(entity) {
    const htmlTemplate = html`
        <ha-card>Unknown entity: ${entity}</ha-card>
    `;
    // Return the HTML template
    return htmlTemplate;
}

export function renderStateUnavailable(entity) {
    const htmlTemplate = html`
    <style>
        ha-card {padding: 10px 16px;}
    </style>
    <ha-card>
        Sensor unavailable: ${entity}
    </ha-card>
    `;
    // Return the HTML template
    return htmlTemplate;
}

export function renderStateInvalid(c) {
    const htmlTemplate = html`
    <style>
        ha-card {padding: 10px 16px;}
    </style>
    <ha-card>
        State Invalid: ${c.state}
    </ha-card>
    `;
    // Return the HTML template
    return htmlTemplate;
}
