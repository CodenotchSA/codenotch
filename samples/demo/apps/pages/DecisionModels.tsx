import { useState } from 'react';
import { sortReview } from '../../processes/sort-review.process';
import { ConnectorFailure } from '../components/ConnectorFailure';
import { SignIn, useSignedIn } from '../components/SignIn';
import { Button, Table, TextArea } from '../components/ui';
import { start } from '../lib/start';
import { useWork } from '../lib/useWork';

const REVIEW = 'I waited twenty minutes for a cold cappuccino, and nobody said sorry.';

const percent = (share: number) => `${Math.round(share * 100)} %`;

export function DecisionModels() {
    const { busy, error, code, run } = useWork();
    const signedIn = useSignedIn();
    const [review, setReview] = useState(REVIEW);
    const [sorted, setSorted] = useState<{ unhappy: number; about: string; sure: number; urgency: number; next: string }>();

    const sort = () => run(async () => setSorted(await start(sortReview, { review })));

    return <>
        <SignIn />
        <TextArea aria-label="The review" value={review} maxLength={1000} className="h-20"
            onChange={event => setReview(event.target.value)} />
        <div><Button busy={busy || !signedIn || !review.trim()} onClick={sort}>Sort the review</Button></div>
        <ConnectorFailure error={error} code={code} parameter="reviews" />
        {sorted && <>
            <p role="status" className="rounded-lg bg-sunk p-4 text-lg font-semibold">{sorted.next}</p>
            <Table columns={['Question', 'Answer']} rows={[
                ['Is the customer unhappy?', percent(sorted.unhappy)],
                ['What is it about?', `${sorted.about}, sure at ${percent(sorted.sure)}`],
                ['How soon must the shop answer?', `${sorted.urgency.toFixed(1)}, from 0 to 2`],
            ]} />
        </>}
    </>;
}
