// 촬영부터 저장까지의 순서. 화면과 어댑터를 몰라서 다른 앱에 그대로 옮길 수 있다.
import { safeArea } from './area';
import type {
  Analyzer,
  CheckedMedicine,
  DrugDirectory,
  MaskedImage,
  Prescription,
  PrescriptionStore,
  Scanner,
} from './types';
import { type Correction, decide, recheck, toPrescription, verify } from './verify';

/** 가린 사진과 읽은 글자. texts는 보내지 않는다. 약이 보이지 않으면 null이고 아무것도 보내지 않는다. */
type Reading = { image: MaskedImage; usage: string; texts: string[] } | null;

export type FlowDeps = {
  scanner: Scanner;
  analyzer: Analyzer;
  directory: DrugDirectory;
  store: PrescriptionStore;
};

export type FlowState =
  /** 촬영 전 */
  | { step: 'ready' }
  | { step: 'working'; task: 'scanning' | 'reading' | 'analyzing' | 'rechecking' | 'saving' }
  /** 오류가 많아 다시 찍는다. */
  | { step: 'retake'; total: number; errors: number }
  | { step: 'correct'; medicines: CheckedMedicine[] }
  /** 저장까지 끝났다. unrecognized는 끝내 알아내지 못한 약 */
  | { step: 'saved'; prescription: Prescription; unrecognized: string[] }
  /** 마지막 촬영에서도 약을 하나도 찾지 못했다. */
  | { step: 'nothing' }
  /** retry()로 멈춘 곳부터 다시 한다. */
  | { step: 'failed'; error: unknown };

export class PrescriptionFlow {
  private state: FlowState = { step: 'ready' };
  private listeners = new Set<() => void>();
  private captures = 0;
  private resume: () => Promise<void> = () => this.capture();
  private stopped = false;

  constructor(
    private readonly deps: FlowDeps,
    /** 이어질 진료. 모르면 null이고 저장한 뒤에 잇는다. */
    private readonly visitId: string | null,
  ) {}

  getState = (): FlowState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** 화면을 떠나면 부른다. 늦게 온 답이 저장되지 않는다. */
  stop = (): void => {
    this.stopped = true;
  };

  /** 화면이 다시 붙으면 부른다. */
  start = (): void => {
    this.stopped = false;
  };

  capture = (): Promise<void> =>
    this.run(this.capture, async () => {
      const before = this.state;
      this.set({ step: 'working', task: 'scanning' });
      const page = await this.deps.scanner.scan();
      if (!page) {
        // 촬영을 닫으면 횟수로 세지 않는다.
        this.set(before.step === 'retake' ? before : { step: 'ready' });
        return;
      }
      let reading: Reading = null;
      try {
        this.set({ step: 'working', task: 'reading' });
        const read = await this.deps.scanner.read(page);
        const area = safeArea(read);
        if (area) {
          const image = await this.deps.scanner.mask(page, read, area);
          reading = { image, usage: area.usage, texts: area.texts };
        }
      } finally {
        await this.deps.scanner.discard(page).catch(() => undefined);
      }
      this.captures += 1;
      await this.analyze(reading);
    });

  correct = (
    medicines: CheckedMedicine[],
    corrections: Record<string, Correction>,
  ): Promise<void> =>
    this.run(
      () => this.correct(medicines, corrections),
      async () => {
        this.set({ step: 'working', task: 'rechecking' });
        const result = await recheck(medicines, corrections, this.deps.directory);
        // 약이 아니라고 모두 뺐으면 저장할 것이 없다.
        if (result.length === 0) this.set({ step: 'nothing' });
        else await this.save(result);
      },
    );

  retry = (): Promise<void> => this.resume();

  private analyze = (reading: Reading): Promise<void> =>
    this.run(
      () => this.analyze(reading),
      async () => {
        this.set({ step: 'working', task: 'analyzing' });
        const analysis = reading
          ? await this.deps.analyzer.analyze(reading.image, reading.usage)
          : { medicines: [], unreadable: 0 };
        const medicines = await verify(analysis, reading?.texts ?? [], this.deps.directory);
        // 다시 분석할 일이 없으니 가린 사진을 메모리에서 놓는다.
        this.resume = this.capture;
        switch (decide(medicines, this.captures)) {
          case 'save':
            return this.save(medicines);
          case 'retake':
            return this.set({
              step: 'retake',
              total: medicines.length,
              errors: medicines.filter((medicine) => medicine.problem !== null).length,
            });
          case 'correct':
            return this.set({ step: 'correct', medicines });
          case 'nothing':
            return this.set({ step: 'nothing' });
        }
      },
    );

  private save = (medicines: CheckedMedicine[]): Promise<void> =>
    this.run(
      () => this.save(medicines),
      async () => {
        if (this.stopped) return;
        this.set({ step: 'working', task: 'saving' });
        const prescription = await this.deps.store.add(toPrescription(medicines, this.visitId));
        this.set({
          step: 'saved',
          prescription,
          unrecognized: medicines
            .filter((medicine) => medicine.check === 'not_found')
            .map((medicine) => medicine.name),
        });
      },
    );

  /** 실패하면 그 단계만 다시 할 수 있게 기억한다. */
  private async run(again: () => Promise<void>, work: () => Promise<void>): Promise<void> {
    this.resume = again;
    try {
      await work();
    } catch (error) {
      this.set({ step: 'failed', error });
    }
  }

  private set(state: FlowState): void {
    if (this.stopped) return;
    this.state = state;
    this.listeners.forEach((listener) => listener());
  }
}
