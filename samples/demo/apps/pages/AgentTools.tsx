import { useEffect, useState } from 'react';
import { Button, Failure } from '../components/ui';
import { layOut, projectUrl } from '../lib/api';
import { askMcp } from '../lib/mcp';
import { useWork } from '../lib/useWork';

type Tool = { name: string; description: string; annotations?: { readOnlyHint?: boolean } };
type ToolResult = { content: { type: string; text?: string }[]; isError?: boolean };
type Called = { name: string; args: unknown; text: string; failed: boolean };

export function AgentTools() {
    const { busy, error, run } = useWork();
    const [tools, setTools] = useState<Tool[]>([]);
    const [found, setFound] = useState<{ id: string; name: string }[]>([]);
    const [called, setCalled] = useState<Called>();

    useEffect(() => {
        askMcp<{ tools: Tool[] }>('tools/list').then(list => setTools(list.tools), () => undefined);
    }, []);

    const callTool = async (name: string, args: Record<string, unknown>) => {
        const { content, isError = false } = await askMcp<ToolResult>('tools/call', { name, arguments: args });
        const text = content.map(part => part.text ?? '').join('\n');
        setCalled({ name, args, text: layOut(text), failed: isError });
        return text;
    };

    const find = () => run(async () => setFound(JSON.parse(await callTool('find_products', { category: 'Tea', maxPrice: 10 }))));
    const order = () => run(async () => { await callTool('place_order', { customer: 'Ada', productIds: [found[0].id] }); });
    const mistake = () => run(async () => { await callTool('find_products', { category: 'Juice' }); });

    return <>
        <div className="grid gap-2">
            <p className="text-sm text-muted">Claude Code gets the tools with this command:</p>
            <pre className="overflow-x-auto rounded-lg bg-sunk p-3 font-mono text-xs">claude mcp add --transport http demo {projectUrl('/mcp')}</pre>
        </div>
        <ul className="grid gap-3">
            {tools.map(({ name, description, annotations }) => <li key={name} className="text-sm">
                <p><span className="font-mono font-medium">{name}</span>{!annotations?.readOnlyHint && <span className="ml-2 rounded bg-accent-soft px-1.5 py-0.5 text-xs text-accent">writes</span>}</p>
                <p className="line-clamp-2 text-muted">{description}</p>
            </li>)}
        </ul>
        <div className="flex flex-wrap gap-2">
            <Button busy={busy} onClick={find}>Find tea under 10</Button>
            <Button quiet busy={busy || found.length === 0} onClick={order}>Order the first one</Button>
            <Button quiet busy={busy} onClick={mistake}>Ask for juice</Button>
        </div>
        {called && <div className="overflow-hidden rounded-lg border border-line text-sm">
            <p className="border-b border-line px-3 py-1.5 font-mono text-xs leading-relaxed break-words">{called.name} {JSON.stringify(called.args)}</p>
            <pre aria-label="The result" className={`max-h-64 overflow-auto bg-sunk p-3 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap ${called.failed ? 'text-bad' : ''}`}>{called.text}</pre>
        </div>}
        <Failure>{error}</Failure>
    </>;
}
