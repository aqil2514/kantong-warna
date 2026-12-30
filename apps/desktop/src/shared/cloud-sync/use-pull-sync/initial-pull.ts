let resolve: () => void = () => {};

/** Selesai setelah tarikan pertama sejak aplikasi dibuka, berhasil atau tidak. */
export const initialPull = new Promise<void>((done) => {
  resolve = done;
});

export const markInitialPullDone = () => resolve();
