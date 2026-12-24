// What the app keeps for itself, apart from any video's folder: assets, drawings, scenes, components and narration.
// It is in IndexedDB, which the desktop app keeps in its own data folder and a browser with the site's data.

const STORE = "files";
let opening: Promise<IDBDatabase> | null = null;

function database(): Promise<IDBDatabase> {
  return (opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("notes-studio", 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => {
      // Asks the browser not to clear it when the disk runs low.
      void navigator.storage?.persist?.();
      resolve(request.result);
    };
    request.onerror = () => {
      opening = null;
      reject(request.error);
    };
  }));
}

/** Runs one request, and waits until what it did is on disk. */
async function run<T>(mode: IDBTransactionMode, ask: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const transaction = (await database()).transaction(STORE, mode);
  const request = ask(transaction.objectStore(STORE));
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = transaction.onerror = () => reject(transaction.error ?? request.error);
  });
}

/** Every key that starts with `prefix`. */
const under = (prefix: string) => IDBKeyRange.bound(prefix, `${prefix}\uffff`);

export const appStore = {
  get: <T>(key: string) => run<T | undefined>("readonly", (s) => s.get(key)),
  put: async (key: string, value: unknown) => void (await run("readwrite", (s) => s.put(value, key))),
  /** As put, but fails if there is something there already. */
  add: async (key: string, value: unknown) => void (await run("readwrite", (s) => s.add(value, key))),
  remove: async (key: string) => void (await run("readwrite", (s) => s.delete(key))),
  removeUnder: async (prefix: string) => void (await run("readwrite", (s) => s.delete(under(prefix)))),
  keys: async (prefix: string) => (await run("readonly", (s) => s.getAllKeys(under(prefix)))) as string[],
};
