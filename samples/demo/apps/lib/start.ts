import { getCodenotch, type IStartProcessOptions, type Process } from '@codenotch/react';

/** A value as JSON carries it: an instant of the process reaches the page as its text. */
type Received<T> = T extends { toJSON(): infer Text } ? Text
    : T extends object ? { [Key in keyof T]: Received<T[Key]> }
    : T;

/** Starts a process by its id, waits for the end of its run and gives its output. A failure keeps its code. */
export async function start<In, Out>(process: Process<In, Out>, input: In, options?: IStartProcessOptions): Promise<Received<Out>> {
    const result = await getCodenotch().startProcess(process, input, options);
    if (result.isError) throw Object.assign(new Error(result.errorMessage), { code: result.errorCode });
    return result.output as Received<Out>;
}
