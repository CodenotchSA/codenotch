import { useEffect, useState } from 'react';
import { SignIn } from '../components/SignIn';
import { Table } from '../components/ui';
import { callApi, type Answer } from '../lib/api';

const ROUTES = [
    { route: '/shop/hours', people: 'Everyone' },
    { route: '/shop/card', people: 'Whoever is signed in' },
    { route: '/shop/till', people: 'Your organization, with the role Admin' },
];

const REASONS: Record<number, string> = { 401: 'not signed in', 403: 'not allowed' };

export function WhoMayStart() {
    const [answers, setAnswers] = useState<Record<string, Answer<{ answer: string }>>>({});

    // The page calls the three routes alike: the host judges who is asking
    useEffect(() => {
        for (const { route } of ROUTES) {
            callApi<{ answer: string }>('GET', route).then(answer => setAnswers(previous => ({ ...previous, [route]: answer })), () => undefined);
        }
    }, []);

    return <>
        <SignIn />
        <Table columns={['Route', 'Who may call it', 'What you get']} rows={ROUTES.map(({ route, people }) => {
            const answer = answers[route];
            return [
                <span className="font-mono text-xs">GET {route}</span>,
                people,
                answer && <span className={answer.status < 400 ? 'text-good' : 'text-bad'}>
                    {answer.status}, {answer.status < 400 ? answer.body.answer : REASONS[answer.status]}
                </span>,
            ];
        })} />
    </>;
}
