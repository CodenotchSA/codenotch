import { useState, type FormEvent } from 'react';
import { Button, Failure, Input, Steps } from '../components/ui';
import { callApi, sleep } from '../lib/api';
import { useWork } from '../lib/useWork';

type Contact = { id: string; firstname: string; welcomedAt: string | null };

export function Signals() {
    const { busy, error, run } = useWork();
    const [firstname, setFirstname] = useState('Ada');
    const [lastname, setLastname] = useState('Lovelace');
    const [contact, setContact] = useState<Contact>();

    const create = (event: FormEvent) => {
        event.preventDefault();
        return run(async () => {
            setContact(undefined);
            const created = await callApi<{ id: string; error?: string }>('POST', '/contacts', { firstname, lastname });
            if (created.status !== 201) throw new Error(created.body.error ?? `The host answered ${created.status}`);

            // Read again until the other process has written to the contact
            for (let attempt = 0; attempt < 40; attempt++) {
                const { body } = await callApi<Contact>('GET', `/contacts/${created.body.id}`);
                setContact(body);
                if (body.welcomedAt) return;
                await sleep(500);
            }
            throw new Error('No welcome after twenty seconds: look at the runs of ContactFollowUp in the portal.');
        });
    };

    const welcomed = contact?.welcomedAt;
    return <>
        <form onSubmit={create} className="flex flex-wrap gap-2">
            <Input required aria-label="First name" value={firstname} onChange={event => setFirstname(event.target.value)} />
            <Input required aria-label="Last name" value={lastname} onChange={event => setLastname(event.target.value)} />
            <Button type="submit" busy={busy}>Create the contact</Button>
        </form>
        <Steps steps={[
            { label: 'CreateContact', state: contact ? 'done' : busy ? 'doing' : 'todo', detail: 'wrote the contact' },
            { label: 'contact.created', state: contact ? 'done' : 'todo', detail: 'the signal it sent' },
            { label: 'ContactFollowUp', state: welcomed ? 'done' : contact && busy ? 'doing' : 'todo', detail: welcomed ? `welcomed ${contact.firstname}` : 'started by the signal' },
        ]} />
        <Failure>{error}</Failure>
    </>;
}
