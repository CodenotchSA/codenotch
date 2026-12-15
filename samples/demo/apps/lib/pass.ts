export type Claims = { sub: string; name?: string; exp: number };

// A JWT is three parts in base64url: its header, what it says, and the signature of both
const decode = (part: string) =>
    Uint8Array.from(atob(part.replaceAll('-', '+').replaceAll('_', '/')), character => character.charCodeAt(0));
const encode = (value: unknown) =>
    btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(value))))
        .replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');

/** What a pass says, and whether the holder of the key signed it. A library does the same in a line. */
export async function readPass(pass: string, publicKey: JsonWebKey): Promise<{ claims: Claims; valid: boolean }> {
    const [header, claims, signature] = pass.split('.');
    const key = await crypto.subtle.importKey('jwk', publicKey, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    return {
        claims: JSON.parse(new TextDecoder().decode(decode(claims))),
        valid: await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, decode(signature),
            new TextEncoder().encode(`${header}.${claims}`)),
    };
}

/** The same pass with other claims, and the signature it had. */
export function forge(pass: string, changes: Partial<Claims>): string {
    const [header, claims, signature] = pass.split('.');
    return [header, encode({ ...JSON.parse(new TextDecoder().decode(decode(claims))), ...changes }), signature].join('.');
}
