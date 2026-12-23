
const {
    contextBridge,
    ipcRenderer
} = require("electron");

/* ==========================================
   ASCEND AUTHENTICATION
========================================== */

contextBridge.exposeInMainWorld("ascendAuth", {
    getUser: () =>
        ipcRenderer.invoke("auth:get-user"),

    login: () =>
        ipcRenderer.invoke("auth:login"),

    logout: () =>
        ipcRenderer.invoke("auth:logout")
});


/* ==========================================
   ASCEND BUILD MANAGER
========================================== */

contextBridge.exposeInMainWorld("ascendBuilds", {
    listBuilds: () =>
        ipcRenderer.invoke("build:list"),

    importBuild: () =>
        ipcRenderer.invoke("build:import"),

    validateBuild: (buildId) =>
        ipcRenderer.invoke("build:validate", buildId),

    removeBuild: (buildId) =>
        ipcRenderer.invoke("build:remove", buildId),

    launchBuild: (buildId) =>
        ipcRenderer.invoke("build:launch", buildId)
});


/* ==========================================
   ASCEND AUTOMATIC UPDATES
========================================== */

contextBridge.exposeInMainWorld("ascendUpdater", {
    download: () =>
        ipcRenderer.invoke("ascend:update-download"),

    restart: () =>
        ipcRenderer.invoke("ascend:update-restart"),

    onAvailable: (callback) => {
        const listener = (_event, data) => callback(data);
        ipcRenderer.on("ascend:update-available", listener);

        return () => {
            ipcRenderer.removeListener(
                "ascend:update-available",
                listener
            );
        };
    },

    onProgress: (callback) => {
        const listener = (_event, data) => callback(data);
        ipcRenderer.on("ascend:update-progress", listener);

        return () => {
            ipcRenderer.removeListener(
                "ascend:update-progress",
                listener
            );
        };
    },

    onDownloaded: (callback) => {
        const listener = (_event, data) => callback(data);
        ipcRenderer.on("ascend:update-downloaded", listener);

        return () => {
            ipcRenderer.removeListener(
                "ascend:update-downloaded",
                listener
            );
        };
    },

    onError: (callback) => {
        const listener = (_event, data) => callback(data);
        ipcRenderer.on("ascend:update-error", listener);

        return () => {
            ipcRenderer.removeListener(
                "ascend:update-error",
                listener
            );
        };
    }
});
