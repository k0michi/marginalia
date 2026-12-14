export type Problem = { file: string; line?: number; message: string };

export class MarginaliaError extends Error {
  readonly problems: Problem[];

  constructor(problems: Problem[]) {
    super(problems.map(format).join("\n"));
    this.name = "MarginaliaError";
    this.problems = problems;
  }
}

const format = ({ file, line, message }: Problem) => `${file}${line ? `:${line}` : ""}: ${message}`;
