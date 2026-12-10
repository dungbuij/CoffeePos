// Logger tối giản; thay bằng pino/winston khi cần log có cấu trúc.
export const logger = {
  info: (msg: string, meta?: unknown) => process.stdout.write(`[info] ${msg}${meta ? " " + JSON.stringify(meta) : ""}\n`),
  error: (msg: string, err?: unknown) =>
    process.stderr.write(`[error] ${msg} ${err instanceof Error ? err.stack ?? err.message : JSON.stringify(err ?? "")}\n`),
};
