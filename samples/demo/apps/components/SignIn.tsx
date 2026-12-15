import { useCodenotch } from '@codenotch/react';

export const useSignedIn = () => Boolean(useCodenotch().getLoggedUser());

/** Who is signed in, and the link that changes it. Both links come back to the page. */
export function SignIn() {
    const cn = useCodenotch();
    const user = cn.getLoggedUser();
    const address = (action: 'login' | 'logout') =>
        `${cn.env.clusterUrl ?? ''}/${action}?redirectUrl=${encodeURIComponent(window.location.pathname + window.location.hash)}`;

    return <p className="text-sm text-muted">
        {user ? `You are signed in as ${user.firstName} ${user.lastName}, with the roles: ${user.roles.join(', ') || 'none'}.` : 'You are not signed in.'}
        {' '}
        <a href={address(user ? 'logout' : 'login')} className="text-accent hover:text-accent-strong">{user ? 'Sign out' : 'Sign in'}</a>
    </p>;
}
