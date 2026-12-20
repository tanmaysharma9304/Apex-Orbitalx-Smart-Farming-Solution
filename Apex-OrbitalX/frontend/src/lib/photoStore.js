// Field photos, kept in this browser's IndexedDB (localStorage is too small).
// Nothing is uploaded. Each key starts with the farmer's id, so two farmers on
// one device do not see each other's photos.
const DB = "apex-photos";
const STORE = "photos";
const MAX_SIDE = 1280;

function run(mode, action) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction(STORE, mode);
      const request = action(tx.objectStore(STORE));
      tx.oncomplete = () => { db.close(); resolve(request.result); };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}

const keyOf = (farmerId, id) => `${farmerId}:${id}`;

// A smaller JPEG copy. Redrawing also drops the camera's hidden details.
async function shrink(file) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
  if (!blob) throw new Error("The photo could not be read");
  return blob;
}

export async function savePhoto(farmerId, id, file) {
  const blob = await shrink(file);
  await run("readwrite", (store) => store.put(blob, keyOf(farmerId, id)));
}
export const loadPhoto = (farmerId, id) => run("readonly", (store) => store.get(keyOf(farmerId, id)));
export const deletePhoto = (farmerId, id) => run("readwrite", (store) => store.delete(keyOf(farmerId, id)));
