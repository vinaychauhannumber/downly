/** Bounded FIFO queue for the single persistent worker process. */
export class JobQueue {
  private active = 0;
  private waiting: Array<() => Promise<void>> = [];
  private idleWaiters: Array<() => void> = [];
  constructor(private readonly concurrency: number, private readonly maxWaiting: number) {}
  get pending() { return this.waiting.length; }
  get running() { return this.active; }
  get full() { return this.active >= this.concurrency && this.waiting.length >= this.maxWaiting; }
  add(task: () => Promise<void>): boolean {
    if (this.full) return false;
    this.waiting.push(task);
    this.drain();
    return true;
  }
  private drain() {
    while (this.active < this.concurrency && this.waiting.length) {
      const task = this.waiting.shift()!;
      this.active++;
      void Promise.resolve().then(task).catch(() => { /* Task owns reporting. */ }).finally(() => {
        this.active--;
        this.drain();
      });
    }
    if (!this.active && !this.waiting.length) this.idleWaiters.splice(0).forEach(resolve => resolve());
  }
  idle(): Promise<void> {
    if (!this.active && !this.waiting.length) return Promise.resolve();
    return new Promise(resolve => this.idleWaiters.push(resolve));
  }
}
