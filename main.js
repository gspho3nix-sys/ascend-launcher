
/* ==========================================
   ASCEND LAUNCHER
   COMPLETE MAIN.JS
   OGFN 12.41 ONLY
========================================== */

const {
    app,
    BrowserWindow,
    ipcMain,
    shell,
    safeStorage,
    dialog
} = require("electron");

const crypto = require("crypto");
const http = require("http");
const fs = require("fs/promises");
const path = require("path");

const { CLIENT_ID } = require("./auth/discord");
const { autoUpdater } = require("electron-updater");
autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = true;
/* ==========================================
   1. CONFIGURATION
========================================== */

const REDIRECT_URI =
    "http://localhost:42813/auth/discord/callback";

const SUPPORTED_VERSION = "12.41";

const TOKEN_FILE = () =>
    path.join(app.getPath("userData"), "discord-session.dat");

const BUILD_FILE = () =>
    path.join(app.getPath("userData"), "ascend-builds.json");

let mainWindow = null;
let loginServer = null;
let pendingLogin = null;


/* ==========================================
   2. WINDOW MANAGEMENT
========================================== */

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1280,
        height: 800,
        minWidth: 1000,
        minHeight: 650,
        title: "ASCEND",
        icon: path.join(__dirname, "assets", "ascend.ico"),
        backgroundColor: "#08090C",
        autoHideMenuBar: true,
        show: false,

        webPreferences: {
            preload: path.join(__dirname, "preload.js"),
            contextIsolation: true,
            nodeIntegration: false
        }
    });

    mainWindow.once("ready-to-show", () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.show();
        }
    });

    mainWindow.on("closed", () => {
        mainWindow = null;
    });

    return mainWindow;
}

async function loadLauncher() {
    const user = await getSavedUser();

    if (!mainWindow || mainWindow.isDestroyed()) {
        return;
    }

    const page = user ? "index.html" : "login.html";

    await mainWindow.loadFile(
        path.join(__dirname, page)
    );
}


/* ==========================================
   3. DISCORD SESSION STORAGE
========================================== */

function randomString(length = 64) {
    return crypto.randomBytes(length).toString("base64url");
}


async function saveSession(session) {
    if (!safeStorage.isEncryptionAvailable()) {
        throw new Error("Secure storage is unavailable.");
    }

    const encrypted = safeStorage.encryptString(
        JSON.stringify(session)
    );

    await fs.mkdir(
        path.dirname(TOKEN_FILE()),
        { recursive: true }
    );

    await fs.writeFile(TOKEN_FILE(), encrypted);
}


async function readSession() {
    try {
        if (!safeStorage.isEncryptionAvailable()) {
            return null;
        }

        const encrypted = await fs.readFile(TOKEN_FILE());

        return JSON.parse(
            safeStorage.decryptString(encrypted)
        );

    } catch {
        return null;
    }
}


async function clearSession() {
    await fs.rm(TOKEN_FILE(), { force: true });
}


/* ==========================================
   4. DISCORD API
========================================== */

async function exchangeCode(code, verifier) {
    const response = await fetch(
        "https://discord.com/api/oauth2/token",
        {
            method: "POST",

            headers: {
                "Content-Type": "application/x-www-form-urlencoded"
            },

            body: new URLSearchParams({
                client_id: CLIENT_ID,
                grant_type: "authorization_code",
                code,
                redirect_uri: REDIRECT_URI,
                code_verifier: verifier
            })
        }
    );

    const data = await response.json();

    if (!response.ok) {
        console.error(
            "[ASCEND] Discord token exchange failed:",
            data.error || "Unknown error"
        );

        throw new Error("Discord token exchange failed.");
    }

    return data;
}


async function getDiscordUser(accessToken) {
    const response = await fetch(
        "https://discord.com/api/users/@me",
        {
            headers: {
                Authorization: `Bearer ${accessToken}`
            }
        }
    );

    if (!response.ok) {
        throw new Error("Could not retrieve Discord account.");
    }

    return response.json();
}


async function refreshSession(session) {
    if (!session?.refresh_token) {
        await clearSession();
        return null;
    }

    const response = await fetch(
        "https://discord.com/api/oauth2/token",
        {
            method: "POST",

            headers: {
                "Content-Type": "application/x-www-form-urlencoded"
            },

            body: new URLSearchParams({
                client_id: CLIENT_ID,
                grant_type: "refresh_token",
                refresh_token: session.refresh_token
            })
        }
    );

    const data = await response.json();

    if (!response.ok) {
        console.error(
            "[ASCEND] Discord refresh failed:",
            data.error || "Unknown error"
        );

        await clearSession();
        return null;
    }

    const updated = {
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        expires_at: Date.now() + data.expires_in * 1000
    };

    await saveSession(updated);

    return updated;
}


async function getSavedUser() {
    let session = await readSession();

    if (!session) return null;

    if (
        !session.expires_at ||
        Date.now() > session.expires_at - 60000
    ) {
        session = await refreshSession(session);
    }

    if (!session) return null;

    try {
        return await getDiscordUser(session.access_token);

    } catch (error) {
        console.error(
            "[ASCEND] Saved Discord session invalid:",
            error.message
        );

        await clearSession();
        return null;
    }
}


/* ==========================================
   5. DISCORD LOGIN
========================================== */

function startDiscordLogin() {
    if (pendingLogin) {
        return pendingLogin;
    }

    pendingLogin = new Promise((resolve, reject) => {
        const state = randomString(32);
        const verifier = randomString(64);

        const challenge = crypto
            .createHash("sha256")
            .update(verifier)
            .digest("base64url");

        const authURL = new URL(
            "https://discord.com/oauth2/authorize"
        );

        authURL.search = new URLSearchParams({
            client_id: CLIENT_ID,
            response_type: "code",
            redirect_uri: REDIRECT_URI,
            scope: "identify",
            state,
            code_challenge: challenge,
            code_challenge_method: "S256"
        }).toString();

        let finished = false;

        function finish(error, result) {
            if (finished) return;

            finished = true;

            const server = loginServer;
            loginServer = null;

            if (server) {
                server.close();
            }

            if (error) {
                reject(error);
            } else {
                resolve(result);
            }
        }

        loginServer = http.createServer(async (req, res) => {
            let callbackURL;

            try {
                callbackURL = new URL(req.url, REDIRECT_URI);
            } catch {
                res.writeHead(400);
                res.end("Invalid callback URL.");
                return;
            }

            if (
                callbackURL.pathname !==
                "/auth/discord/callback"
            ) {
                res.writeHead(404);
                res.end("Not found.");
                return;
            }

            if (finished) {
                res.writeHead(409);
                res.end("Login already completed.");
                return;
            }

            const returnedState =
                callbackURL.searchParams.get("state");

            if (returnedState !== state) {
                res.writeHead(400);
                res.end("ASCEND could not verify this login.");

                finish(new Error("Discord OAuth state mismatch."));
                return;
            }

            const oauthError =
                callbackURL.searchParams.get("error");

            if (oauthError) {
                res.writeHead(400);
                res.end("Discord authorization was not completed.");

                finish(
                    new Error(
                        `Discord authorization error: ${oauthError}`
                    )
                );

                return;
            }

            const code = callbackURL.searchParams.get("code");

            if (!code) {
                res.writeHead(400);
                res.end("Missing authorization code.");

                finish(new Error("Missing Discord authorization code."));
                return;
            }

            try {
                const tokens = await exchangeCode(code, verifier);

                const session = {
                    access_token: tokens.access_token,
                    refresh_token: tokens.refresh_token,
                    expires_at:
                        Date.now() + tokens.expires_in * 1000
                };

                await saveSession(session);

                const user = await getDiscordUser(
                    session.access_token
                );

                res.writeHead(200, {
                    "Content-Type": "text/html"
                });

                res.end(`
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <title>ASCEND Login</title>
                    </head>
                    <body style="
                        background:#08090c;
                        color:white;
                        font-family:Arial;
                        text-align:center;
                        padding:60px;
                    ">
                        <h2>ASCEND login successful!</h2>
                        <p>You can return to the ASCEND launcher.</p>
                    </body>
                    </html>
                `);

                finish(null, user);

            } catch (error) {
                console.error(
                    "[ASCEND] Discord callback error:",
                    error
                );

                if (!res.headersSent) {
                    res.writeHead(500);
                    res.end("ASCEND could not complete login.");
                }

                finish(error);
            }
        });

        loginServer.on("error", error => {
            finish(error);
        });

        loginServer.listen(42813, "localhost", async () => {
            try {
                console.log("[ASCEND] Opening Discord login.");

                await shell.openExternal(authURL.toString());

            } catch (error) {
                finish(error);
            }
        });
    }).finally(() => {
        pendingLogin = null;
    });

    return pendingLogin;
}


/* ==========================================
   6. BUILD STORAGE
========================================== */

async function readBuildRegistry() {
    try {
        const contents = await fs.readFile(
            BUILD_FILE(),
            "utf8"
        );

        const builds = JSON.parse(contents);

        return Array.isArray(builds) ? builds : [];

    } catch (error) {
        if (error.code !== "ENOENT") {
            console.error(
                "[ASCEND] Build registry read error:",
                error
            );
        }

        return [];
    }
}


async function saveBuildRegistry(builds) {
    await fs.mkdir(
        path.dirname(BUILD_FILE()),
        { recursive: true }
    );

    await fs.writeFile(
        BUILD_FILE(),
        JSON.stringify(builds, null, 4),
        "utf8"
    );
}


/* ==========================================
   7. BUILD VALIDATION
========================================== */

async function validateBuildFolder(folderPath) {
    try {
        if (
            typeof folderPath !== "string" ||
            !folderPath.trim()
        ) {
            return {
                valid: false,
                message: "No build folder was provided."
            };
        }

        const folderStats = await fs.stat(folderPath);

        if (!folderStats.isDirectory()) {
            return {
                valid: false,
                message: "The selected location is not a folder."
            };
        }

        const enginePath = path.join(folderPath, "Engine");
        const gamePath = path.join(folderPath, "FortniteGame");

        const engineStats = await fs.stat(enginePath);
        const gameStats = await fs.stat(gamePath);

        if (
            !engineStats.isDirectory() ||
            !gameStats.isDirectory()
        ) {
            return {
                valid: false,
                message: "Required game folders are missing."
            };
        }

        const win64Path = path.join(
            gamePath,
            "Binaries",
            "Win64"
        );

        const executablePath = path.join(
            win64Path,
            "FortniteClient-Win64-Shipping.exe"
        );

        const executableStats = await fs.stat(executablePath);

        if (!executableStats.isFile()) {
            return {
                valid: false,
                message: "The main game executable is missing."
            };
        }

        return {
            valid: true,
            message: "Required game files were found.",
            executablePath,
            enginePath,
            gamePath,
            win64Path
        };

    } catch (error) {
        console.error(
            "[ASCEND] Build validation error:",
            error
        );

        return {
            valid: false,
            message:
                "The folder is incomplete or cannot be accessed."
        };
    }
}


/* ==========================================
   8. BUILD VERSION STATUS
========================================== */

function getBuildVersionStatus(build, validation) {
    if (!validation.valid) {
        return "Missing files";
    }

    if (build.version !== SUPPORTED_VERSION) {
        return "Unverified";
    }

    if (build.versionSource !== "user-confirmed") {
        return "Unverified";
    }

    return "Valid";
}


/* ==========================================
   9. LIST BUILDS
========================================== */

ipcMain.handle("build:list", async () => {
    try {
        const builds = await readBuildRegistry();

        const results = await Promise.all(
            builds.map(async build => {
                const validation = await validateBuildFolder(
                    build.path
                );

                const validationStatus =
                    getBuildVersionStatus(build, validation);

                return {
                    ...build,
                    validationStatus,
                    validationMessage: validation.message,
                    versionStatus:
                        validationStatus === "Valid"
                            ? "User confirmed"
                            : validationStatus,
                    executablePath: validation.valid
                        ? validation.executablePath
                        : null
                };
            })
        );

        return {
            success: true,
            builds: results
        };

    } catch (error) {
        console.error(
            "[ASCEND] Could not list builds:",
            error
        );

        return {
            success: false,
            message: "Could not load the build library.",
            builds: []
        };
    }
});


/* ==========================================
   10. IMPORT BUILD
========================================== */

ipcMain.handle("build:import", async () => {
    console.log("[ASCEND] Import request received.");

    try {
        if (!mainWindow || mainWindow.isDestroyed()) {
            throw new Error("ASCEND window is unavailable.");
        }

        const result = await dialog.showOpenDialog(
            mainWindow,
            {
                title: "Import OGFN 12.41 Build",
                buttonLabel: "Select Build",
                properties: ["openDirectory"]
            }
        );

        if (
            result.canceled ||
            !result.filePaths.length
        ) {
            return { canceled: true };
        }

        const selectedPath = await fs.realpath(
            result.filePaths[0]
        );

        const validation = await validateBuildFolder(
            selectedPath
        );

        if (!validation.valid) {
            return {
                success: false,
                message: validation.message
            };
        }

        const builds = await readBuildRegistry();

        const existingBuild = builds.find(build => {
            if (!build.path) return false;

            return (
                path.resolve(build.path).toLowerCase() ===
                path.resolve(selectedPath).toLowerCase()
            );
        });

        if (existingBuild) {
            return {
                success: true,
                alreadyImported: true,
                build: existingBuild
            };
        }

        const confirmation = await dialog.showMessageBox(
            mainWindow,
            {
                type: "question",
                title: "Confirm Game Version",
                message: "Is this build Fortnite OGFN version 12.41?",
                detail:
                    "ASCEND cannot independently verify the version yet. Only confirm if you know this folder contains version 12.41.",
                buttons: [
                    "Yes, this is 12.41",
                    "Cancel"
                ],
                defaultId: 0,
                cancelId: 1,
                noLink: true
            }
        );

        if (confirmation.response !== 0) {
            return {
                canceled: true,
                message: "Build import cancelled."
            };
        }

        const importedBuild = {
            id: crypto.randomUUID(),
            name: "OGFN 12.41",
            version: SUPPORTED_VERSION,
            versionSource: "user-confirmed",
            path: selectedPath,
            executablePath: validation.executablePath,
            importedAt: new Date().toISOString()
        };

        builds.push(importedBuild);

        await saveBuildRegistry(builds);

        console.log(
            "[ASCEND] 12.41 build imported:",
            importedBuild.id
        );

        return {
            success: true,
            build: importedBuild
        };

    } catch (error) {
        console.error(
            "[ASCEND] Import error:",
            error
        );

        return {
            success: false,
            message:
                error.message || "Unknown import error."
        };
    }
});


/* ==========================================
   11. VALIDATE ONE BUILD
========================================== */

ipcMain.handle(
    "build:validate",
    async (event, buildId) => {
        if (
            typeof buildId !== "string" ||
            !buildId
        ) {
            return {
                success: false,
                message: "Invalid build ID."
            };
        }

        const builds = await readBuildRegistry();

        const build = builds.find(
            item => item.id === buildId
        );

        if (!build) {
            return {
                success: false,
                message: "Build not found."
            };
        }

        const validation = await validateBuildFolder(
            build.path
        );

        const validationStatus =
            getBuildVersionStatus(build, validation);

        return {
            success: true,
            valid: validationStatus === "Valid",
            message: validation.message,
            validationStatus
        };
    }
);


/* ==========================================
   12. REMOVE BUILD
========================================== */

ipcMain.handle(
    "build:remove",
    async (event, buildId) => {
        if (
            typeof buildId !== "string" ||
            !buildId
        ) {
            return {
                success: false,
                message: "Invalid build ID."
            };
        }

        const builds = await readBuildRegistry();

        const updatedBuilds = builds.filter(
            build => build.id !== buildId
        );

        if (updatedBuilds.length === builds.length) {
            return {
                success: false,
                message: "Build not found."
            };
        }

        await saveBuildRegistry(updatedBuilds);

        return { success: true };
    }
);


/* ==========================================
   13. LAUNCH CONNECTION
========================================== */

ipcMain.handle(
    "build:launch",
    async (event, buildId) => {
        if (
            typeof buildId !== "string" ||
            !buildId
        ) {
            return {
                success: false,
                message: "Invalid build ID."
            };
        }

        const builds = await readBuildRegistry();

        const build = builds.find(
            item => item.id === buildId
        );

        if (!build) {
            return {
                success: false,
                message:
                    "This build is not registered in ASCEND."
            };
        }

        if (
            build.version !== SUPPORTED_VERSION ||
            build.versionSource !== "user-confirmed"
        ) {
            return {
                success: false,
                message:
                    "This build has not been accepted as OGFN 12.41."
            };
        }

        const validation = await validateBuildFolder(
            build.path
        );

        if (!validation.valid) {
            return {
                success: false,
                message: validation.message
            };
        }

        return {
            success: false,
            status: "ready",
            message:
                "The 12.41 folder passed structural checks. A supported launch configuration is still required."
        };
    }
);


/* ==========================================
   14. DISCORD IPC
========================================== */

ipcMain.handle(
    "auth:get-user",
    async () => {
        return getSavedUser();
    }
);

ipcMain.handle(
    "auth:login",
    async () => {
        return startDiscordLogin();
    }
);

ipcMain.handle(
    "auth:logout",
    async () => {
        await clearSession();

        console.log("[ASCEND] Discord session cleared.");

        return { success: true };
    }
);


/* ==========================================
   15. APP STARTUP AND AUTOMATIC UPDATES
========================================== */

// Send update information to the launcher window
function sendUpdateMessage(channel, data = {}) {
    if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send(channel, data);
    }
}

// Update available
autoUpdater.on("update-available", (info) => {
    console.log(
        "[ASCEND] Update available:",
        info.version
    );

    sendUpdateMessage("ascend:update-available", {
        version: info.version
    });
});

// No update available
autoUpdater.on("update-not-available", (info) => {
    console.log(
        "[ASCEND] ASCEND is up to date."
    );

    sendUpdateMessage("ascend:update-not-available", {
        version: info.version
    });
});

// Download progress
autoUpdater.on("download-progress", (progress) => {
    sendUpdateMessage("ascend:update-progress", {
        percent: Math.round(progress.percent),
        bytesPerSecond: progress.bytesPerSecond,
        transferred: progress.transferred,
        total: progress.total
    });
});

// Update downloaded
autoUpdater.on("update-downloaded", (info) => {
    console.log(
        "[ASCEND] Update downloaded:",
        info.version
    );

    sendUpdateMessage("ascend:update-downloaded", {
        version: info.version
    });
});

// Update errors
autoUpdater.on("error", (error) => {
    console.error(
        "[ASCEND] Update error:",
        error
    );

    sendUpdateMessage("ascend:update-error", {
        message: error.message || "An update error occurred."
    });
});

// Start downloading when the user clicks Download
ipcMain.handle("ascend:update-download", async () => {
    try {
        autoUpdater.downloadUpdate().catch(error => {
            console.error(
                "[ASCEND] Download failed:",
                error
            );

            sendUpdateMessage("ascend:update-error", {
                message: error.message || "Download failed."
            });
        });

        return { success: true };

    } catch (error) {
        console.error(
            "[ASCEND] Could not start update download:",
            error
        );

        return {
            success: false,
            message: error.message || "Could not start download."
        };
    }
});

// Restart and install the downloaded update
ipcMain.handle("ascend:update-restart", () => {
    setImmediate(() => {
        autoUpdater.quitAndInstall();
    });

    return { success: true };
});

// Application startup
app.whenReady().then(async () => {
    try {
        createWindow();

        await loadLauncher();

        // Check for updates only in the installed application
        if (app.isPackaged) {
            setTimeout(() => {
                autoUpdater.checkForUpdates().catch(error => {
                    console.error(
                        "[ASCEND] Update check failed:",
                        error
                    );
                });
            }, 5000);
        }

    } catch (error) {
        console.error(
            "[ASCEND] Startup error:",
            error
        );

        dialog.showErrorBox(
            "ASCEND Startup Error",
            error.message || "The launcher could not start."
        );

        app.quit();
    }
});


/* ==========================================
   16. APP RECREATION
========================================== */

app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();

        loadLauncher().catch(error => {
            console.error(
                "[ASCEND] Window recreation error:",
                error
            );
        });
    }
});


/* ==========================================
   17. APP SHUTDOWN
========================================== */

app.on("before-quit", () => {
    if (loginServer) {
        loginServer.close();
        loginServer = null;
    }
});

app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
        app.quit();
    }
});
