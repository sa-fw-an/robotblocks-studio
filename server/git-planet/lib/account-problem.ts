/** Why an account call was refused: the HTTP status, and a code the app has words for. */
export class AccountProblem extends Error {
  status: number;

  constructor(status: number, code: string) {
    super(code);
    this.name = 'AccountProblem';
    this.status = status;
  }
}
