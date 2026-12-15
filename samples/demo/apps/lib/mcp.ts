import { projectUrl } from './api';

/** Sends a request to the MCP server of the project, as the client of an agent does, and gives its result. */
export async function askMcp<T>(method: string, params: Record<string, unknown> = {}): Promise<T> {
    const response = await fetch(projectUrl('/mcp'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    });
    if (!response.ok) throw new Error(`The host answered ${response.status}`);

    // The answer is a stream of one event, whose data is the JSON
    const data = (await response.text()).split('\n').find(line => line.startsWith('data:'));
    if (!data) throw new Error('The host answered nothing.');
    const { result, error } = JSON.parse(data.slice('data:'.length)) as { result: T; error?: { message: string } };
    if (error) throw new Error(error.message);
    return result;
}
