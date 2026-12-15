import { getCodenotch } from '@codenotch/react';

export interface Answer<T = unknown> {
    status: number;
    headers: Headers;
    body: T;
}

/** The address of what the host serves for the project: '/api/…', '/odata/…', '/export/…'. */
export function projectUrl(path: string): string {
    // Whoever installs the project chooses its uri: an app reads it, and never writes it
    const { clusterUrl = '', uri } = getCodenotch().env;
    return `${clusterUrl}/${uri}${path}`;
}

/** Calls a route of the project and gives its answer, whatever the status. */
export const callApi = <T = unknown>(method: 'GET' | 'POST', route: string, body?: unknown) => callHost<T>(method, `/api${route}`, body);

/** Calls the host at an address of the project and gives its answer, whatever the status. */
export async function callHost<T = unknown>(method: 'GET' | 'POST', path: string, body?: unknown, headers: Record<string, string> = {}): Promise<Answer<T>> {
    const response = await fetch(projectUrl(path), {
        method,
        headers: body === undefined ? headers : { 'Content-Type': 'application/json', ...headers },
        // A text leaves as it is: a signature is computed on its very bytes
        body: body === undefined || typeof body === 'string' ? body : JSON.stringify(body),
    });
    const { status, headers: received } = response;
    const text = await response.text();
    try {
        return { status, headers: received, body: JSON.parse(text) };
    }
    catch {
        return { status, headers: received, body: text as T };
    }
}

/** The body of an answer. A refusal becomes an error, with the reason the host gives. */
export function bodyOf<T>({ status, body }: Answer<T>): T {
    if (status < 400) return body;
    throw new Error((body as { error?: string } | null)?.error ?? `The host answered ${status}`);
}

/** JSON on several lines, easier to read. Any other text stays as it is. */
export function layOut(text: string): string {
    try {
        return JSON.stringify(JSON.parse(text), null, 2);
    }
    catch {
        return text;
    }
}

export const sleep = (milliseconds: number) => new Promise(resolve => setTimeout(resolve, milliseconds));

/** An id for something this page starts. crypto.randomUUID() needs https, or localhost. */
export const newId = () => Math.random().toString(36).slice(2, 12);
