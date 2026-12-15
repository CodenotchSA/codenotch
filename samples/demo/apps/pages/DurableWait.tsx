import { useState } from 'react';
import { hello } from '../../processes/hello.process';
import { Button, Failure, Steps } from '../components/ui';
import { start } from '../lib/start';
import { useWork } from '../lib/useWork';

type Greeting = { message: string; startedAt: string; answeredAt: string };

const time = (instant: string) => new Date(instant).toLocaleTimeString();

export function DurableWait() {
    const { busy, error, run } = useWork();
    const [greeting, setGreeting] = useState<Greeting>();

    const greet = () => run(async () => {
        setGreeting(undefined);
        setGreeting(await start(hello, {}));
    });

    return <>
        <div><Button busy={busy} onClick={greet}>Start the process</Button></div>
        <Steps steps={[
            { label: 'Started', state: busy || greeting ? 'done' : 'todo', detail: greeting && time(greeting.startedAt) },
            { label: 'Waiting', state: busy ? 'doing' : greeting ? 'done' : 'todo', detail: 'three seconds' },
            { label: 'Answered', state: greeting ? 'done' : 'todo', detail: greeting && `${time(greeting.answeredAt)}: ${greeting.message}` },
        ]} />
        <Failure>{error}</Failure>
    </>;
}
