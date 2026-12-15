import { install, process } from '@codenotch/process';
import { Announcements } from '../tables/announcements';

const ANNOUNCEMENTS = [
    {
        Title: 'Welcome',
        Body: 'The project is installed and its processes are live.',
        PublishedAt: '2026-09-01T08:00:00Z',
    },
    {
        Title: 'Public data',
        Body: 'Anyone may read this table, without signing in.',
        PublishedAt: '2026-09-08T08:00:00Z',
    },
    {
        Title: 'Closed to writes',
        Body: 'Only the processes of the project and its administrators write here.',
        PublishedAt: '2026-09-15T08:00:00Z',
    },
];

export const seedAnnouncements = process<Record<string, never>, { announcements: number }>({
    id: 'SeedAnnouncements',
    description: 'Fills the announcements when the project is installed.',
    // once: on the first install only, not on the versions deployed after it
    trigger: install({ once: true }),
    run: async ctx => {
        for (const announcement of ANNOUNCEMENTS) {
            await ctx.table(Announcements).write(ctx.uuid(), announcement);
        }
        return { announcements: ANNOUNCEMENTS.length };
    },
});
