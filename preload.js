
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
