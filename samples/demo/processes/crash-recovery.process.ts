import { api, process } from '@codenotch/process';
import { Progress } from '../tables/progress';

type Count = { steps?: number; intervalSeconds?: number };

// Stop the host while this counts, then start it again: the run goes on from the step it reached.
export const crashRecovery = process<Count, { progressId: string; steps: number }>({
    id: 'CrashRecovery',
    description: 'Counts step by step, and survives a stop of the host.',
    auth: { scope: 'public' },
    trigger: api.post('/crash-recovery'),
    run: async (ctx, input) => {
        const steps = input.steps ?? 24;
        const intervalSeconds = input.intervalSeconds ?? 5;

        // The caller gets its answer now, the run goes on
        const id = ctx.uuid();
        await ctx.respond(202, { progressId: id, steps });

        for (let step = 1; step <= steps; step++) {
            // Each step is recorded as it ends: a run that resumes reads it back, it does not redo it
            await ctx.table(Progress).write(id, {
                Step: step,
                Total: steps,
                Status: step === steps ? 'done' : 'running',
            });
            if (step < steps) await ctx.wait(intervalSeconds * 1000);
        }

        return { progressId: id, steps };
    },
});
