import { useState } from 'react';
import { Button, Failure, Hint, Input, Select } from '../components/ui';
import { bodyOf, callApi, projectUrl } from '../lib/api';
import { useProducts } from '../lib/useProducts';
import { useWork } from '../lib/useWork';

export function Uploads() {
    const { products, reload } = useProducts();
    const { busy, error, run } = useWork();
    const [chosen, setChosen] = useState<string>();
    const [photo, setPhoto] = useState<File>();
    const [link, setLink] = useState<string>();
    const product = products.find(({ Id }) => Id === chosen) ?? products[0];
    const address = (id: string) => projectUrl(`/api/products/${id}/photo`);

    const upload = () => run(async () => {
        if (!product || !photo) return;
        // The file is a part named after its input key; the browser writes the multipart body
        const form = new FormData();
        form.append('photo', photo);
        const response = await fetch(address(product.Id), { method: 'POST', body: form });
        if (!response.ok) throw new Error((await response.json()).error ?? `The host answered ${response.status}`);
        await reload();
    });

    const share = () => run(async () => {
        if (!product) return;
        setLink(bodyOf(await callApi<{ link: string }>('POST', `/products/${product.Id}/photo/link`)).link);
    });

    return <>
        <div className="flex flex-wrap items-center gap-2">
            <Select aria-label="Product" value={product?.Id ?? ''} onChange={event => setChosen(event.target.value)}>
                {products.map(({ Id, Name }) => <option key={Id} value={Id}>{Name}</option>)}
            </Select>
            <Input type="file" aria-label="Photo" onChange={event => setPhoto(event.target.files?.[0])} />
            <Button busy={busy} disabled={!product || !photo} onClick={upload}>Upload</Button>
            <Button quiet busy={busy} disabled={!product?.PhotoFileId} onClick={share}>Share for an hour</Button>
        </div>
        {link && <p className="text-sm break-all">Anyone with this link sees the photo for an hour: <a href={link} target="_blank" rel="noreferrer" className="underline">{link}</a></p>}
        {product?.PhotoFileId
            // A new photo, a new address: the browser never shows the one it had
            ? <img src={`${address(product.Id)}?v=${product.PhotoFileId}`} alt={`The photo of ${product.Name}`} className="max-h-64 rounded-lg" />
            : <Hint>No photo yet. A text file renamed .png is refused: the process looks at its bytes.</Hint>}
        <Failure>{error}</Failure>
    </>;
}
