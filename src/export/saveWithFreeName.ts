const SAVE_ATTEMPTS = 3;

export interface FreeNameSaver<T> {
  readonly choosePath: () => string;
  readonly exists: (path: string) => boolean;
  readonly create: (path: string) => Promise<T>;
}

export async function saveWithFreeName<T>({
  choosePath,
  exists,
  create,
}: FreeNameSaver<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const path = choosePath();
    try {
      return await create(path);
    } catch (error) {
      if (attempt >= SAVE_ATTEMPTS || !exists(path)) throw error;
    }
  }
}
