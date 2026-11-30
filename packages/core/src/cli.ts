import type { Failure } from "./bundle.ts";

export const formatFailure = ({ code, message, fix }: Failure) => `error[${code}]: ${message}\nfix: ${fix}`;

export function fail(failure: Failure, exitCode: number) {
  console.error(formatFailure(failure));
  process.exitCode = exitCode;
}
