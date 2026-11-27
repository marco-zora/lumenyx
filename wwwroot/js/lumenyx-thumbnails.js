// ============================================================
// LUMENYX THUMBNAILS
//
// - Generazione thumbnail video
// - Salvataggio .thumb su Nextcloud
// - Cache thumbnail in IndexedDB
// - Lettura thumbnail da IndexedDB
// - Creazione URL blob: per CloudLibrary
// ============================================================


// ============================================================
// CONFIGURAZIONE INDEXEDDB
// ============================================================

const LUMENYX_DB_NAME = "LumenyxCache";

const LUMENYX_DB_VERSION = 1;

const LUMENYX_THUMBNAIL_STORE = "thumbnails";


// ============================================================
// APRE / CREA INDEXEDDB
// ============================================================

function openLumenyxDatabase() {

    return new Promise((resolve, reject) => {

        const request =
            indexedDB.open(
                LUMENYX_DB_NAME,
                LUMENYX_DB_VERSION
            );


        request.onupgradeneeded = event => {

            const database =
                event.target.result;


            if (
                !database.objectStoreNames.contains(
                    LUMENYX_THUMBNAIL_STORE
                )
            ) {

                database.createObjectStore(
                    LUMENYX_THUMBNAIL_STORE,
                    {
                        keyPath: "key"
                    }
                );
            }
        };


        request.onsuccess = () => {

            resolve(
                request.result
            );
        };


        request.onerror = () => {

            reject(
                request.error ||
                new Error(
                    "Apertura IndexedDB fallita."
                )
            );
        };
    });
}


// ============================================================
// SALVA THUMBNAIL IN INDEXEDDB
// ============================================================

async function saveThumbnailToIndexedDb(
    key,
    thumbnailBlob
) {

    const database =
        await openLumenyxDatabase();


    try {

        await new Promise((resolve, reject) => {

            const transaction =
                database.transaction(
                    LUMENYX_THUMBNAIL_STORE,
                    "readwrite"
                );


            const store =
                transaction.objectStore(
                    LUMENYX_THUMBNAIL_STORE
                );


            store.put({
                key: key,

                blob: thumbnailBlob,

                contentType:
                    thumbnailBlob.type ||
                    "image/webp",

                size:
                    thumbnailBlob.size,

                savedAt:
                    Date.now()
            });


            transaction.oncomplete = () => {

                resolve();
            };


            transaction.onerror = () => {

                reject(
                    transaction.error ||
                    new Error(
                        "Salvataggio IndexedDB fallito."
                    )
                );
            };


            transaction.onabort = () => {

                reject(
                    transaction.error ||
                    new Error(
                        "Transazione IndexedDB annullata."
                    )
                );
            };
        });

    }
    finally {

        database.close();
    }
}


// ============================================================
// LEGGE UN RECORD DA INDEXEDDB
// ============================================================

async function getThumbnailFromIndexedDb(
    key
) {

    const database =
        await openLumenyxDatabase();


    try {

        return await new Promise((resolve, reject) => {

            const transaction =
                database.transaction(
                    LUMENYX_THUMBNAIL_STORE,
                    "readonly"
                );


            const store =
                transaction.objectStore(
                    LUMENYX_THUMBNAIL_STORE
                );


            const request =
                store.get(key);


            request.onsuccess = () => {

                resolve(
                    request.result || null
                );
            };


            request.onerror = () => {

                reject(
                    request.error ||
                    new Error(
                        "Lettura IndexedDB fallita."
                    )
                );
            };
        });

    }
    finally {

        database.close();
    }
}


// ============================================================
// VERIFICA ESISTENZA THUMBNAIL IN INDEXEDDB
// ============================================================

async function thumbnailExistsInIndexedDb(
    key
) {

    const database =
        await openLumenyxDatabase();


    try {

        return await new Promise((resolve, reject) => {

            const transaction =
                database.transaction(
                    LUMENYX_THUMBNAIL_STORE,
                    "readonly"
                );


            const store =
                transaction.objectStore(
                    LUMENYX_THUMBNAIL_STORE
                );


            const request =
                store.getKey(key);


            request.onsuccess = () => {

                resolve(
                    request.result !== undefined
                );
            };


            request.onerror = () => {

                reject(
                    request.error ||
                    new Error(
                        "Controllo IndexedDB fallito."
                    )
                );
            };
        });

    }
    finally {

        database.close();
    }
}


// ============================================================
// API JAVASCRIPT PUBBLICA PER BLAZOR
// ============================================================

window.lumenyxThumbnails = {


    // ========================================================
    // GENERA THUMBNAIL VIDEO
    // ========================================================

    createVideoThumbnail: async function (
        videoUrl,
        thumbnailUrl,
        username,
        password
    ) {

        let video = null;


        try {

            console.log(
                "================================="
            );

            console.log(
                "LUMENYX THUMBNAIL"
            );

            console.log(
                "Video:",
                videoUrl
            );

            console.log(
                "Thumbnail:",
                thumbnailUrl
            );


            // =================================================
            // STEP 1 - CREA VIDEO TEMPORANEO
            // =================================================

            console.log(
                "STEP 1 - CREAZIONE VIDEO"
            );


            video =
                document.createElement(
                    "video"
                );


            video.muted = true;

            video.playsInline = true;

            video.preload = "metadata";

            video.crossOrigin =
                "use-credentials";

            video.src =
                videoUrl;


            // =================================================
            // STEP 2 - CARICA METADATI
            // =================================================

            console.log(
                "STEP 2 - CARICAMENTO METADATI"
            );


            await new Promise((resolve, reject) => {

                const timeout =
                    setTimeout(() => {

                        reject(
                            new Error(
                                "Timeout durante il caricamento " +
                                "dei metadati video."
                            )
                        );

                    }, 30000);


                video.onloadedmetadata = () => {

                    clearTimeout(
                        timeout
                    );

                    resolve();
                };


                video.onerror = () => {

                    clearTimeout(
                        timeout
                    );


                    const mediaError =
                        video.error
                            ? " codice " +
                            video.error.code
                            : "";


                    reject(
                        new Error(
                            "Errore durante il caricamento " +
                            "del video." +
                            mediaError
                        )
                    );
                };


                video.load();
            });


            console.log(
                "Durata:",
                video.duration
            );

            console.log(
                "Dimensioni:",
                video.videoWidth,
                "x",
                video.videoHeight
            );


            // =================================================
            // STEP 3 - SCEGLIE FRAME
            // =================================================

            console.log(
                "STEP 3 - SCELTA FOTOGRAMMA"
            );


            let captureTime = 1;


            if (
                Number.isFinite(
                    video.duration
                ) &&
                video.duration > 0 &&
                video.duration < 1
            ) {

                captureTime =
                    Math.max(
                        0.01,
                        video.duration * 0.25
                    );
            }


            if (
                Number.isFinite(
                    video.duration
                ) &&
                captureTime >=
                video.duration
            ) {

                captureTime =
                    Math.max(
                        0.01,
                        video.duration * 0.50
                    );
            }


            console.log(
                "Fotogramma richiesto a:",
                captureTime,
                "secondi"
            );


            // =================================================
            // STEP 4 - SEEK
            // =================================================

            console.log(
                "STEP 4 - SEEK"
            );


            await new Promise((resolve, reject) => {

                const timeout =
                    setTimeout(() => {

                        reject(
                            new Error(
                                "Timeout durante la ricerca " +
                                "del fotogramma."
                            )
                        );

                    }, 30000);


                video.onseeked = () => {

                    clearTimeout(
                        timeout
                    );

                    resolve();
                };


                video.onerror = () => {

                    clearTimeout(
                        timeout
                    );


                    const mediaError =
                        video.error
                            ? " codice " +
                            video.error.code
                            : "";


                    reject(
                        new Error(
                            "Errore durante il seek " +
                            "del video." +
                            mediaError
                        )
                    );
                };


                video.currentTime =
                    captureTime;
            });


            console.log(
                "Fotogramma raggiunto:",
                video.currentTime
            );


            // =================================================
            // STEP 5 - DIMENSIONI
            // =================================================

            const sourceWidth =
                video.videoWidth;


            const sourceHeight =
                video.videoHeight;


            if (
                sourceWidth <= 0 ||
                sourceHeight <= 0
            ) {

                throw new Error(
                    "Dimensioni video non disponibili."
                );
            }


            // =================================================
            // STEP 6 - CANVAS
            // =================================================

            console.log(
                "STEP 6 - CREAZIONE CANVAS"
            );


            const targetWidth = 320;

            const targetHeight = 180;


            const canvas =
                document.createElement(
                    "canvas"
                );


            canvas.width =
                targetWidth;

            canvas.height =
                targetHeight;


            const context =
                canvas.getContext(
                    "2d",
                    {
                        alpha: false
                    }
                );


            if (!context) {

                throw new Error(
                    "Canvas 2D non disponibile."
                );
            }


            context.fillStyle =
                "#000000";


            context.fillRect(
                0,
                0,
                targetWidth,
                targetHeight
            );


            // =================================================
            // STEP 7 - CROP
            // =================================================

            const sourceRatio =
                sourceWidth /
                sourceHeight;


            const targetRatio =
                targetWidth /
                targetHeight;


            let cropX = 0;

            let cropY = 0;

            let cropWidth =
                sourceWidth;

            let cropHeight =
                sourceHeight;


            if (
                sourceRatio >
                targetRatio
            ) {

                cropWidth =
                    sourceHeight *
                    targetRatio;


                cropX =
                    (
                        sourceWidth -
                        cropWidth
                    ) / 2;
            }
            else {

                cropHeight =
                    sourceWidth /
                    targetRatio;


                cropY =
                    (
                        sourceHeight -
                        cropHeight
                    ) / 2;
            }


            // =================================================
            // STEP 8 - DISEGNA FRAME
            // =================================================

            console.log(
                "STEP 8 - ESTRAZIONE FRAME"
            );


            context.drawImage(
                video,

                cropX,
                cropY,

                cropWidth,
                cropHeight,

                0,
                0,

                targetWidth,
                targetHeight
            );


            // =================================================
            // STEP 9 - CREA WEBP
            // =================================================

            console.log(
                "STEP 9 - CONVERSIONE WEBP"
            );


            const thumbnailBlob =
                await new Promise(
                    (resolve, reject) => {

                        try {

                            canvas.toBlob(

                                blob => {

                                    if (blob) {

                                        resolve(
                                            blob
                                        );

                                    }
                                    else {

                                        reject(
                                            new Error(
                                                "Conversione WebP fallita."
                                            )
                                        );
                                    }
                                },

                                "image/webp",

                                0.80
                            );

                        }
                        catch (error) {

                            reject(
                                error
                            );
                        }
                    }
                );


            console.log(
                "Thumbnail generata:",
                thumbnailBlob.size,
                "bytes"
            );


            // =================================================
            // STEP 10 - PUT SU NEXTCLOUD
            // =================================================

            console.log(
                "STEP 10 - PUT THUMBNAIL"
            );


            let uploadResponse;


            try {

                uploadResponse =
                    await fetch(
                        thumbnailUrl,
                        {
                            method:
                                "PUT",

                            credentials:
                                "include",

                            cache:
                                "no-store",

                            headers: {

                                "Content-Type":
                                    "image/webp",

                                "X-Nextcloud-Username":
                                    username,

                                "X-Nextcloud-Password":
                                    password
                            },

                            body:
                                thumbnailBlob
                        }
                    );

            }
            catch (error) {

                console.error(
                    "ERRORE PUT:",
                    error
                );


                throw new Error(
                    "PUT della thumbnail fallita: " +
                    error
                );
            }


            console.log(
                "Risposta PUT:",
                uploadResponse.status,
                uploadResponse.statusText
            );


            if (!uploadResponse.ok) {

                let responseText =
                    "";


                try {

                    responseText =
                        await uploadResponse.text();

                }
                catch {
                }


                throw new Error(
                    "Salvataggio thumbnail fallito: HTTP " +
                    uploadResponse.status +
                    " " +
                    uploadResponse.statusText +
                    (
                        responseText
                            ? " - " +
                            responseText
                            : ""
                    )
                );
            }


            // =================================================
            // STEP 11 - SALVA IN INDEXEDDB
            // =================================================

            console.log(
                "STEP 11 - SALVATAGGIO INDEXEDDB"
            );


            await saveThumbnailToIndexedDb(
                thumbnailUrl,
                thumbnailBlob
            );


            console.log(
                "Thumbnail salvata in IndexedDB:",
                thumbnailUrl
            );


            console.log(
                "THUMBNAIL COMPLETATA"
            );


            console.log(
                "================================="
            );


            return true;
        }
        catch (error) {

            console.error(
                "LUMENYX THUMBNAIL - ERRORE:",
                error
            );


            throw error;
        }
        finally {

            if (video) {

                video.pause();

                video.removeAttribute(
                    "src"
                );

                video.load();

                video.remove();
            }
        }
    },


    // ========================================================
    // COPIA IN INDEXEDDB UN .thumb ESISTENTE SU NEXTCLOUD
    // ========================================================

    cacheRemoteThumbnail: async function (
        thumbnailUrl,
        username,
        password
    ) {

        try {

            const alreadyCached =
                await thumbnailExistsInIndexedDb(
                    thumbnailUrl
                );


            if (alreadyCached) {

                console.log(
                    "Thumbnail già in IndexedDB:",
                    thumbnailUrl
                );


                return "already-cached";
            }


            console.log(
                "Scarico thumbnail da Nextcloud:",
                thumbnailUrl
            );


            let response;


            try {

                response =
                    await fetch(
                        thumbnailUrl,
                        {
                            method:
                                "GET",

                            credentials:
                                "include",

                            cache:
                                "no-store",

                            headers: {

                                "X-Nextcloud-Username":
                                    username,

                                "X-Nextcloud-Password":
                                    password
                            }
                        }
                    );

            }
            catch (error) {

                throw new Error(
                    "Download thumbnail fallito: " +
                    error
                );
            }


            if (!response.ok) {

                throw new Error(
                    "Download thumbnail fallito: HTTP " +
                    response.status +
                    " " +
                    response.statusText
                );
            }


            const thumbnailBlob =
                await response.blob();


            if (
                thumbnailBlob.size === 0
            ) {

                throw new Error(
                    "Thumbnail ricevuta vuota."
                );
            }


            console.log(
                "Thumbnail scaricata:",
                thumbnailBlob.size,
                "bytes"
            );


            await saveThumbnailToIndexedDb(
                thumbnailUrl,
                thumbnailBlob
            );


            console.log(
                "Thumbnail copiata in IndexedDB:",
                thumbnailUrl
            );


            return "cached";
        }
        catch (error) {

            console.error(
                "Errore cache thumbnail:",
                thumbnailUrl,
                error
            );


            throw error;
        }
    },


    // ========================================================
    // CONTROLLA SE ESISTE IN INDEXEDDB
    // ========================================================

    hasCachedThumbnail: async function (
        thumbnailUrl
    ) {

        return await thumbnailExistsInIndexedDb(
            thumbnailUrl
        );
    },


    // ========================================================
    // RESTITUISCE UN URL blob: DELLA THUMBNAIL LOCALE
    //
    // CloudLibrary usa questo URL direttamente in:
    //
    // img src="blob:..."
    // ========================================================

    getCachedThumbnailUrl: async function (
        thumbnailUrl
    ) {

        const record =
            await getThumbnailFromIndexedDb(
                thumbnailUrl
            );


        if (
            !record ||
            !record.blob
        ) {

            return null;
        }


        const objectUrl =
            URL.createObjectURL(
                record.blob
            );


        return objectUrl;
    },


    // ========================================================
    // LIBERA UN URL blob:
    //
    // Necessario quando cambiamo cartella o chiudiamo
    // CloudLibrary per evitare di accumulare memoria.
    // ========================================================

    revokeObjectUrl: function (
        objectUrl
    ) {

        if (
            objectUrl &&
            objectUrl.startsWith(
                "blob:"
            )
        ) {

            URL.revokeObjectURL(
                objectUrl
            );
        }
    }
};