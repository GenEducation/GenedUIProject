import { GenedProblemNote } from "./StateMark";

/**
 * Question authoring hit a problem on GenEd's side (`gened_problem.kind = "authoring"`). It continues by itself and the
 * partner's work is saved: there is nothing to press. The same note the row and the Report show.
 */
export function AuthoringProblemNotice() {
  return <GenedProblemNote compact />;
}
