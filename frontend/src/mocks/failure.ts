/** 가짜 서버가 까닭을 돌려주며 거절할 때 */
export class Failure extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
