const RELOAD_FLAG = "chass:chunk-reload";

function sessionStorageOrNull() {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

// After a deploy, an open tab may request route chunks whose hashed names no
// longer exist. Reload once to fetch the current build; if the import still
// fails, surface the error instead of reloading forever.
export function importWithReload(
  load,
  { storage = sessionStorageOrNull(), reload = () => window.location.reload() } = {}
) {
  return load().then(
    (module) => {
      storage?.removeItem(RELOAD_FLAG);
      return module;
    },
    (error) => {
      if (!storage || storage.getItem(RELOAD_FLAG)) throw error;
      storage.setItem(RELOAD_FLAG, "1");
      reload();
      return new Promise(() => {});
    }
  );
}

// A lazily loaded page that can also be fetched ahead of a visit. Pass `load`
// to React.lazy. Once the chunk is in memory, `load` hands it over through a
// thenable that settles synchronously, which React renders without suspending,
// so the page appears in the same frame instead of after a loading skeleton.
export function createRouteLoader(importPage, { importer = importWithReload } = {}) {
  let loaded = null;
  let pending = null;
  const remember = (module) => {
    loaded = module;
    return module;
  };
  return {
    // A failed preload is forgotten; the real visit retries with reload recovery.
    preload() {
      if (loaded) return Promise.resolve(loaded);
      pending ??= importPage().then(remember, () => {
        pending = null;
        return null;
      });
      return pending;
    },
    load() {
      if (loaded) return { then: (resolve) => resolve(loaded) };
      return importer(importPage).then(remember);
    },
  };
}
