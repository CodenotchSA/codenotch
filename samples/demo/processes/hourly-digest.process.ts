import { type Instant, process, timer, type TimerOccurrence } from '@codenotch/process';

// Takes a duration, or a cron expression with its time zone:
// timer('0 7 * * 1-5', { timeZone: 'Europe/Zurich' })
export const hourlyDigest = process<TimerOccurrence, { ranAt: Instant }>({
    id: 'HourlyDigest',
    description: 'Runs every hour.',
    // Hours missed while the host was stopped make one run, not one each ('all' would)
    trigger: timer('PT1H', { missed: 'one' }),
    run: async (ctx, input) => {
        const { dueAt, missed } = input;
        ctx.log.info('hourly digest', { dueAt, missed, maxResults: ctx.params.maxResults });
        return { ranAt: ctx.now() };
    },
});
