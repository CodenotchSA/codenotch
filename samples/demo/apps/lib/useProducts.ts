import { useCallback, useEffect, useState } from 'react';
import { useCodenotch } from '@codenotch/react';
import { clientDbContext } from '../../generated/db-client-context';
import type { IProducts } from '../../tables/products';

/** The products, read by the page itself: their table lets everyone read it. `reload` reads them again. */
export function useProducts() {
    const cn = useCodenotch(clientDbContext);
    const [products, setProducts] = useState<IProducts[]>([]);

    const reload = useCallback(async () => {
        setProducts(await cn.tables.products.sort('Name', 'ASC').run());
    }, [cn]);

    // A read that fails leaves what is there: the next one tries again
    useEffect(() => { reload().catch(() => undefined); }, [reload]);

    return { products, reload };
}
