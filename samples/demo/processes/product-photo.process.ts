import { api, NotFoundError, process, ProcessError, type StoredFile } from '@codenotch/process';
import { Products } from '../tables/products';

// How a PNG, a JPEG and a GIF begin. The content type is what the sender claims; the bytes are
// what it sent
const PICTURES = [[0x89, 0x50, 0x4e, 0x47], [0xff, 0xd8, 0xff], [0x47, 0x49, 0x46, 0x38]];

export const uploadProductPhoto = process<{ id: string; photo: StoredFile }, StoredFile>({
    id: 'UploadProductPhoto',
    description: 'Receives the photo of a product, checks that it is a picture, and keeps it.',
    auth: { scope: 'public' },
    // A StoredFile in the input: the route takes a multipart/form-data body, the file in a
    // part named 'photo'. The run receives the file stored, never its bytes
    trigger: api.post('/products/{id:guid}/photo'),
    run: async (ctx, { id, photo }) => {
        const [product] = await ctx.table(Products).filter(product => product.Id.Equal(id)).run();
        if (!product) throw new NotFoundError('No such product.');
        if (photo.sizeBytes > 2_000_000)
            throw new ProcessError('photo.tooLarge', { status: 413, message: 'A photo weighs 2 MB at most.' });

        const bytes = await ctx.files.read(photo);
        if (!PICTURES.some(start => start.every((byte, at) => bytes[at] === byte)))
            throw new ProcessError('photo.notAPicture', { status: 415, message: 'Send a PNG, a JPEG or a GIF.' });

        // An upload nobody keeps is deleted when the run ends: a refused one leaves nothing
        const kept = await ctx.files.keep(photo, { tags: ['product-photo'] });
        await ctx.table(Products).write(id, { PhotoFileId: kept.fileId });
        if (product.PhotoFileId) {
            try {
                await ctx.files.delete(product.PhotoFileId);
            }
            catch (error) {
                // An administrator may have deleted the former photo already, in the portal
                if (!(error instanceof ProcessError) || error.code !== 'files.notFound') throw error;
            }
        }
        return kept;
    },
});

export const productPhoto = process<{ id: string }, void>({
    id: 'ProductPhoto',
    description: 'Shows the photo of a product.',
    auth: { scope: 'public' },
    kind: 'ephemeral',
    trigger: api.get('/products/{id:guid}/photo'),
    run: async (ctx, { id }) => {
        const [product] = await ctx.table(Products).filter(product => product.Id.Equal(id)).run();
        if (!product?.PhotoFileId) throw new NotFoundError('This product has no photo.');

        // The host streams the bytes from its store. A picture is shown in the page; any other
        // upload would be sent as a download
        await ctx.respond(200, { file: product.PhotoFileId }, { 'Cache-Control': 'no-cache' });
    },
});

export const shareProductPhoto = process<{ id: string }, { link: string }>({
    id: 'ShareProductPhoto',
    description: 'Makes a link to the photo of a product that anyone may open for an hour.',
    auth: { scope: 'public' },
    kind: 'ephemeral',
    trigger: api.post('/products/{id:guid}/photo/link'),
    run: async (ctx, { id }) => {
        const [product] = await ctx.table(Products).filter(product => product.Id.Equal(id)).run();
        if (!product?.PhotoFileId) throw new NotFoundError('This product has no photo.');

        // The host serves the link itself, no route of the project. The link carries its expiry
        // and a signature: nothing revokes it before the hour is up, short of deleting the photo
        const link = await ctx.files.share(product.PhotoFileId, { validity: { hours: 1 } });
        return { link };
    },
});
