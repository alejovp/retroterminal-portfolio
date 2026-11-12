export type Guard = <T>(action: () => Promise<T>) => Promise<T | undefined>;

export interface ManagerProps {
  onStatus: (msg: string) => void;
  guard: Guard;
}
