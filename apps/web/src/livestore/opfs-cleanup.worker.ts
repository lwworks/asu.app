/**
 * Frees OPFS pool slots held by state databases of previous schema versions.
 *
 * LiveStore's OPFS VFS (AccessHandlePoolVFS) uses a fixed pool of 6 files per
 * store. After each schema change it creates a new `state<hash>.db`, but
 * never releases the old one. After a few schema changes the pool is full
 * and boot fails with "unable to open database file".
 *
 * State databases are derived from the eventlog, so releasing old ones is
 * safe. The eventlog and the current state database are never touched.
 * Files locked by another tab's running leader are skipped.
 *
 * Header layout mirrors @livestore/sqlite-wasm's AccessHandlePoolVFS.
 */

const HEADER_MAX_PATH_SIZE = 512;
const HEADER_CORPUS_SIZE = HEADER_MAX_PATH_SIZE + 4;
const HEADER_OFFSET_DIGEST = HEADER_CORPUS_SIZE;
const HEADER_OFFSET_DATA = 4096;
/** Digest the VFS uses for an unassociated (empty) header. */
const EMPTY_DIGEST = new Uint32Array([0xfe_cc_5f_80, 0xac_ce_c0_37]);

const STATE_FILE = /^\/state[^/]*\.db(-journal|-wal)?$/;

// Worker-only OPFS APIs, missing from the DOM lib this project compiles with.
type SyncAccessHandle = {
  read(buffer: Uint8Array, options: { at: number }): number;
  write(buffer: ArrayBufferView, options: { at: number }): number;
  truncate(size: number): void;
  flush(): void;
  close(): void;
};
type FileHandle = {
  kind: "file";
  createSyncAccessHandle(): Promise<SyncAccessHandle>;
};
type DirHandle = {
  kind: "directory";
  entries(): AsyncIterable<[string, FileHandle | DirHandle]>;
};

type Request = { currentStateFile: string };
type Response = { released: string[] };

const releaseOldStateFiles = async (currentStateFile: string) => {
  const released: string[] = [];
  const root = (await navigator.storage.getDirectory()) as unknown as DirHandle;
  const decoder = new TextDecoder();

  for await (const [dirName, dir] of root.entries()) {
    if (dir.kind !== "directory" || !dirName.startsWith("livestore-")) continue;

    for await (const [, file] of dir.entries()) {
      if (file.kind !== "file") continue;
      let handle: SyncAccessHandle | undefined;
      try {
        handle = await file.createSyncAccessHandle();
        const corpus = new Uint8Array(HEADER_CORPUS_SIZE);
        handle.read(corpus, { at: 0 });
        const end = corpus.indexOf(0);
        const path = decoder.decode(corpus.subarray(0, end === -1 ? undefined : end));
        if (!STATE_FILE.test(path) || path.startsWith(`/${currentStateFile}`)) {
          continue;
        }
        handle.write(new Uint8Array(HEADER_CORPUS_SIZE), { at: 0 });
        handle.write(EMPTY_DIGEST, { at: HEADER_OFFSET_DIGEST });
        handle.truncate(HEADER_OFFSET_DATA);
        handle.flush();
        released.push(`${dirName}${path}`);
      } catch {
        // Locked by a running LiveStore leader in another tab: leave it.
      } finally {
        handle?.close();
      }
    }
  }
  return released;
};

self.onmessage = async (event: MessageEvent<Request>) => {
  let released: string[] = [];
  try {
    released = await releaseOldStateFiles(event.data.currentStateFile);
  } catch (error) {
    console.warn("OPFS cleanup failed", error);
  }
  self.postMessage({ released } satisfies Response);
};
