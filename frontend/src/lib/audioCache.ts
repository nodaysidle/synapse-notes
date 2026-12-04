const DB_NAME = 'synapse-notes'
const DB_VERSION = 1
const BLOB_STORE = 'audio-blobs'

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available'))
      return
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(BLOB_STORE)) {
        request.result.createObjectStore(BLOB_STORE)
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Failed to open audio cache'))
  })
}

function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDatabase().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        // Every way out closes the connection, or a failed write would leak one.
        const fail = (error: unknown) => {
          db.close()
          reject(error)
        }
        try {
          const tx = db.transaction(BLOB_STORE, mode)
          const request = run(tx.objectStore(BLOB_STORE))
          let result: T | undefined
          let done = false
          request.onsuccess = () => {
            result = request.result
            done = true
          }
          tx.oncomplete = () => {
            db.close()
            if (done) resolve(result as T)
            else reject(new Error('Audio cache request did not finish'))
          }
          tx.onerror = () => fail(tx.error ?? request.error ?? new Error('Audio cache transaction failed'))
          tx.onabort = () => fail(tx.error ?? request.error ?? new Error('Audio cache transaction aborted'))
        } catch (error) {
          fail(error)
        }
      })
  )
}

export async function cacheAudioBlob(id: string, blob: Blob): Promise<void> {
  await withStore('readwrite', (store) => store.put(blob, id))
}

export async function readAudioBlob(id: string): Promise<Blob | null> {
  const value = await withStore<unknown>('readonly', (store) => store.get(id))
  return value instanceof Blob ? value : null
}

export async function deleteAudioBlob(id: string): Promise<void> {
  await withStore('readwrite', (store) => store.delete(id))
}
