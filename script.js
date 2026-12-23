
/* ==========================================
   ASCEND LAUNCHER
   COMPLETE SCRIPT.JS
========================================== */


/* ==========================================
   1. HELPER FUNCTIONS
========================================== */

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);

function getSaved(key, fallback = null) {
    try {
        const value = localStorage.getItem(key);
        return value !== null ? value : fallback;
    } catch (error) {
        console.error("ASCEND storage read error:", error);
        return fallback;
    }
}

function saveValue(key, value) {
    try {
        localStorage.setItem(key, value);
    } catch (error) {
        console.error("ASCEND storage save error:", error);
    }
}

function removeValue(key) {
    try {
        localStorage.removeItem(key);
    } catch (error) {
        console.error("ASCEND storage remove error:", error);
    }
}

function setSelectValue(selector, value) {
    const element = $(selector);

    if (!element || value === null || value === undefined) return;

    const exists = Array.from(element.options).some(
        option => option.value === value
    );

    if (exists) element.value = value;
}


/* ==========================================
   2. APPEARANCE SETTINGS
========================================== */

const accentColors = {
    blue: "#75bfff",
    purple: "#ad8bff",
    red: "#ff7777",
    green: "#72d6a0"
};

function applyTheme(theme) {
    if (!["dark", "midnight"].includes(theme)) {
        theme = "dark";
    }

    document.body.dataset.theme = theme;
    saveValue("ascendTheme", theme);

    const selector = $("#launcher-theme");

    if (selector) selector.value = theme;
}

function applyAccent(color) {
    const selectedColor = accentColors[color];

    if (!selectedColor) return;

    document.documentElement.style.setProperty(
        "--user-accent",
        selectedColor,
        "important"
    );

    document.documentElement.style.setProperty(
        "--accent",
        selectedColor,
        "important"
    );

    document.body.style.setProperty("--user-accent", selectedColor);
    document.body.style.setProperty("--accent", selectedColor);

    saveValue("ascendAccent", color);

    const selector = $("#accent-color");

    if (selector) selector.value = color;
}

function initializeAppearance() {
    applyTheme(getSaved("ascendTheme", "dark"));
    applyAccent(getSaved("ascendAccent", "blue"));

    $("#launcher-theme")?.addEventListener("change", event => {
        applyTheme(event.target.value);
    });

    $("#accent-color")?.addEventListener("change", event => {
        applyAccent(event.target.value);
    });
}


/* ==========================================
   3. GAME VERSION SETTINGS
========================================== */

function initializeGameVersion() {
    const mainSelector = $("#game-version");
    const settingsSelector = $("#settings-game-version");

    const savedVersion = getSaved("ascendGameVersion");

    if (savedVersion) {
        setSelectValue("#game-version", savedVersion);
        setSelectValue("#settings-game-version", savedVersion);
    }

    function updateVersion(version) {
        saveValue("ascendGameVersion", version);

        if (mainSelector) mainSelector.value = version;
        if (settingsSelector) settingsSelector.value = version;
    }

    mainSelector?.addEventListener("change", () => {
        updateVersion(mainSelector.value);
    });

    settingsSelector?.addEventListener("change", () => {
        updateVersion(settingsSelector.value);
    });
}


/* ==========================================
   4. MAIN PAGE NAVIGATION
========================================== */

function switchPage(pageName) {
    const validPages = ["home", "library", "versions"];

    if (!validPages.includes(pageName)) return;

    $$(".app-page").forEach(page => {
        page.hidden = page.id !== `${pageName}-page`;
    });

    $$(".main-nav a").forEach(link => {
        link.classList.toggle(
            "active",
            link.dataset.page === pageName
        );
    });

    saveValue("ascendCurrentPage", pageName);
}

function initializeNavigation() {
    $$(".main-nav a[data-page]").forEach(link => {
        link.addEventListener("click", event => {
            event.preventDefault();
            switchPage(link.dataset.page);
        });
    });

    $("#explore-library-button")?.addEventListener("click", () => {
        switchPage("library");
    });

    $("#versions-import-button")?.addEventListener("click", () => {
        switchPage("library");
        openBuildImport();
    });

    const savedPage = getSaved("ascendCurrentPage", "home");

    switchPage(savedPage);
}


/* ==========================================
   5. SETTINGS WINDOW
========================================== */

const settingsOverlay = $("#settings-overlay");

function openSettings() {
    if (!settingsOverlay) return;

    settingsOverlay.classList.add("show");
    document.body.style.overflow = "hidden";
}

function closeSettings() {
    if (!settingsOverlay) return;

    settingsOverlay.classList.remove("show");
    document.body.style.overflow = "";
}

$("#open-settings")?.addEventListener("click", openSettings);
$("#close-settings")?.addEventListener("click", closeSettings);

settingsOverlay?.addEventListener("click", event => {
    if (event.target === settingsOverlay) {
        closeSettings();
    }
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeSettings();
});


/* ==========================================
   6. SETTINGS TAB NAVIGATION
========================================== */

function switchSettingsTab(tabName) {
    $$(".settings-tab").forEach(tab => {
        tab.classList.toggle("active", tab.dataset.tab === tabName);
    });

    $$(".settings-page").forEach(page => {
        page.classList.toggle("active", page.id === `tab-${tabName}`);
    });
}

function initializeSettingsTabs() {
    $$(".settings-tab").forEach(tab => {
        tab.addEventListener("click", () => {
            if (tab.dataset.tab) {
                switchSettingsTab(tab.dataset.tab);
            }
        });
    });
}


/* ==========================================
   7. PERFORMANCE SETTINGS
========================================== */

function updatePerformanceSaveStatus(message) {
    const status = $("#performance-save-status");

    if (status) {
        status.textContent = message;
    }
}

function applyAnimationSetting(setting) {
    document.body.dataset.animations =
        setting === "disabled" ? "disabled" : "enabled";
}

function savePerformanceSetting(selector, storageKey) {
    const element = $(selector);

    if (!element) return;

    const savedValue = getSaved(storageKey);

    if (savedValue !== null) {
        setSelectValue(selector, savedValue);
    }

    element.addEventListener("change", () => {
        saveValue(storageKey, element.value);

        if (selector === "#launcher-animations") {
            applyAnimationSetting(element.value);
        }

        updatePerformanceSaveStatus("Settings saved");
    });
}


/* ==========================================
   8. PERFORMANCE PRESETS
========================================== */

const performancePresets = {
    balanced: {
        backgroundActivity: "normal",
        animations: "enabled"
    },

    performance: {
        backgroundActivity: "reduced",
        animations: "enabled"
    },

    maximum: {
        backgroundActivity: "reduced",
        animations: "disabled"
    }
};

function applyPerformancePreset(presetName) {
    const preset = performancePresets[presetName];

    if (!preset) return;

    saveValue("ascendPerformancePreset", presetName);

    setSelectValue(
        "#background-activity",
        preset.backgroundActivity
    );

    setSelectValue(
        "#launcher-animations",
        preset.animations
    );

    saveValue("ascendBackgroundActivity", preset.backgroundActivity);
    saveValue("ascendAnimations", preset.animations);

    applyAnimationSetting(preset.animations);

    $$(".preset-card").forEach(card => {
        card.classList.toggle(
            "active",
            card.dataset.preset === presetName
        );
    });

    updatePerformanceSaveStatus(
        `${presetName.toUpperCase()} preset selected`
    );
}

function initializePerformancePresets() {
    $$(".preset-card").forEach(card => {
        card.addEventListener("click", () => {
            applyPerformancePreset(card.dataset.preset);
        });
    });

    applyPerformancePreset(
        getSaved("ascendPerformancePreset", "balanced")
    );
}

function initializePerformanceSettings() {
    savePerformanceSetting("#display-mode", "ascendDisplayMode");
    savePerformanceSetting("#game-resolution", "ascendResolution");

    savePerformanceSetting(
        "#background-activity",
        "ascendBackgroundActivity"
    );

    savePerformanceSetting(
        "#launcher-animations",
        "ascendAnimations"
    );

    applyAnimationSetting(
        getSaved("ascendAnimations", "enabled")
    );

    initializePerformancePresets();
}


/* ==========================================
   9. HARDWARE INFORMATION
========================================== */

function initializeSystemInformation() {
    const cpu = $("#system-cpu");
    const gpu = $("#system-gpu");
    const ram = $("#system-ram");
    const os = $("#system-os");

    if (cpu) cpu.textContent = "Detection unavailable";
    if (gpu) gpu.textContent = "Detection unavailable";
    if (ram) ram.textContent = "Detection unavailable";
    if (os) os.textContent = navigator.platform || "Unknown";
}


/* ==========================================
   10. PROFILE DROPDOWN
========================================== */

const profileButton = $("#profile-button");
const profileMenu = $("#profile-menu");

function closeProfileMenu() {
    profileMenu?.classList.remove("show");
}

profileButton?.addEventListener("click", event => {
    event.stopPropagation();
    profileMenu?.classList.toggle("show");
});

profileMenu?.addEventListener("click", event => {
    event.stopPropagation();
});

document.addEventListener("click", closeProfileMenu);


/* ==========================================
   11. PROFILE PICTURE
========================================== */

const avatarUpload = $("#avatar-upload");
const profileImage = $("#profile-image");
const profileLetter = $("#profile-letter");

function loadSavedAvatar() {
    const savedAvatar = getSaved("ascendAvatar");

    if (!savedAvatar || !profileImage) return;

    profileImage.src = savedAvatar;
    profileImage.style.display = "block";

    if (profileLetter) {
        profileLetter.style.display = "none";
    }
}

$("#quick-change-avatar")?.addEventListener("click", () => {
    avatarUpload?.click();
});

avatarUpload?.addEventListener("change", () => {
    const file = avatarUpload.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
        alert("Please select a valid image.");
        avatarUpload.value = "";
        return;
    }

    const reader = new FileReader();

    reader.onload = () => {
        if (typeof reader.result !== "string") return;

        saveValue("ascendAvatar", reader.result);

        if (profileImage) {
            profileImage.src = reader.result;
            profileImage.style.display = "block";
        }

        if (profileLetter) {
            profileLetter.style.display = "none";
        }
    };

    reader.readAsDataURL(file);
});


/* ==========================================
   12. DISCORD PROFILE
========================================== */

async function initializeDiscordProfile() {
    if (!window.ascendAuth?.getUser) {
        console.warn("ASCEND authentication API unavailable.");
        return;
    }

    try {
        const user = await window.ascendAuth.getUser();

        if (!user) return;

        const displayName =
            user.global_name || user.username || "Discord User";

        const nameElement = $("#profile-name");

        if (nameElement) {
            nameElement.textContent = displayName;
        }

        if (profileLetter) {
            profileLetter.textContent =
                displayName.charAt(0).toUpperCase();
        }

        if (user.avatar && profileImage) {
            profileImage.src =
                `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=128`;

            profileImage.style.display = "block";

            if (profileLetter) {
                profileLetter.style.display = "none";
            }
        } else if (profileImage) {
            profileImage.style.display = "none";
        }

        loadSavedAvatar();

    } catch (error) {
        console.error("Could not load Discord profile:", error);
    }
}


/* ==========================================
   13. SIGN OUT
========================================== */

function initializeSignOut() {
    const signOutButton = $("#sign-out");

    if (!signOutButton) {
        console.warn("ASCEND Sign Out button was not found.");
        return;
    }

    signOutButton.addEventListener("click", async event => {
        event.preventDefault();
        event.stopPropagation();

        closeProfileMenu();

        if (!window.ascendAuth?.logout) {
            console.error("ASCEND logout API unavailable.");
            alert("Sign out is currently unavailable.");
            return;
        }

        signOutButton.disabled = true;

        try {
            const result = await window.ascendAuth.logout();

            if (result?.success === false) {
                throw new Error(result.message || "Logout failed.");
            }

            console.log("ASCEND: Successfully signed out.");

            // Return to the Discord login page.
            window.location.replace("login.html");

        } catch (error) {
            console.error("Sign out failed:", error);

            alert(
                error.message || "Unable to sign out. Please try again."
            );

            signOutButton.disabled = false;
        }
    });
}


/* ==========================================
   14. BUILD MANAGER STORAGE
========================================== */

function getBuilds() {
    try {
        return JSON.parse(getSaved("ascendBuilds", "[]")) || [];
    } catch (error) {
        console.error("Could not read imported builds:", error);
        return [];
    }
}

function saveBuilds(builds) {
    saveValue("ascendBuilds", JSON.stringify(builds));
}


/* ==========================================
   15. BUILD MANAGER DISPLAY
========================================== */

function get1241Build() {
    return getBuilds().find(
        build => build.version === "12.41"
    );
}

function updateHomePlayButton() {
    const button = $("#play-now-button");

    if (!button) return;

    const build = get1241Build();

    button.textContent = build ? "PLAY" : "IMPORT BUILD";
    button.dataset.action = build ? "play" : "import";
}

function createBuildCard(build) {
    const card = document.createElement("article");
    card.className = "build-card";

    const top = document.createElement("div");
    top.className = "build-card-top";

    const icon = document.createElement("div");
    icon.className = "build-card-icon";
    icon.textContent = "▣";

    const status = document.createElement("span");
    status.className = "build-card-status";
    status.textContent = "IMPORTED";

    top.append(icon, status);

    const title = document.createElement("h3");
    title.textContent = build.name || "OGFN Build";

    const version = document.createElement("p");
    version.textContent = `Version: ${build.version || "Unknown"}`;

    const folder = document.createElement("p");
    folder.textContent = build.path || "Imported folder";

    const actions = document.createElement("div");
    actions.className = "build-card-actions";

    const play = document.createElement("button");
    play.className = "play-button";
    play.textContent = "PLAY";

    play.addEventListener("click", () => {
        launchBuild(build.id);
    });

    const remove = document.createElement("button");
    remove.className = "secondary-button";
    remove.textContent = "REMOVE";

    remove.addEventListener("click", () => {
        removeBuild(build.id);
    });

    actions.append(play, remove);

    card.append(top, title, version, folder, actions);

    return card;
}

function renderBuilds() {
    const builds = getBuilds();

    const list = $("#build-list");
    const emptyState = $("#build-empty-state");
    const count = $("#build-count");

    if (list) {
        list.replaceChildren();

        builds.forEach(build => {
            list.appendChild(createBuildCard(build));
        });
    }

    if (emptyState) {
        emptyState.hidden = builds.length > 0;
    }

    if (count) {
        count.textContent =
            `${builds.length} ${builds.length === 1 ? "BUILD" : "BUILDS"}`;
    }

    updateHomePlayButton();
}


/* ==========================================
   16. IMPORT BUILD
========================================== */

async function openBuildImport() {
    closeProfileMenu();

    if (!window.ascendBuilds?.importBuild) {
        alert(
            "The build importer isn't connected yet. We'll connect the Windows folder selector next."
        );
        return;
    }

    const importButtons = [
        $("#import-build-button"),
        $("#select-build-folder"),
        $("#empty-import-button"),
        $("#versions-import-button"),
        $("#play-now-button")
    ].filter(Boolean);

    importButtons.forEach(button => {
        button.disabled = true;
    });

    try {
        const result = await window.ascendBuilds.importBuild();

        if (!result || result.canceled) return;

        if (!result.success || !result.build) {
            alert(result.message || "ASCEND couldn't import this build.");
            return;
        }

        const importedBuild = result.build;

        if (!importedBuild.id || !importedBuild.path) {
            alert("The importer returned incomplete build information.");
            return;
        }

        const builds = getBuilds();

        const alreadyImported = builds.some(
            build =>
                build.id === importedBuild.id ||
                build.path === importedBuild.path
        );

        if (alreadyImported) {
            alert("This build is already in your ASCEND library.");
            return;
        }

        builds.push(importedBuild);
        saveBuilds(builds);

        renderBuilds();

        if (importedBuild.version) {
            setSelectValue("#game-version", importedBuild.version);
            setSelectValue("#settings-game-version", importedBuild.version);
            saveValue("ascendGameVersion", importedBuild.version);
        }

        alert(`${importedBuild.name || "Build"} was added to your library!`);

    } catch (error) {
        console.error("Build import failed:", error);
        alert("Something went wrong while importing the build.");
    } finally {
        importButtons.forEach(button => {
            button.disabled = false;
        });

        updateHomePlayButton();
    }
}

function initializeBuildManager() {
    $("#import-build-button")?.addEventListener("click", openBuildImport);
    $("#select-build-folder")?.addEventListener("click", openBuildImport);
    $("#empty-import-button")?.addEventListener("click", openBuildImport);

    renderBuilds();
}


/* ==========================================
   17. REMOVE BUILD
========================================== */

function removeBuild(buildId) {
    const confirmed = confirm(
        "Remove this build from your ASCEND library? Your original game folder will not be deleted."
    );

    if (!confirmed) return;

    const updatedBuilds = getBuilds().filter(
        build => build.id !== buildId
    );

    saveBuilds(updatedBuilds);
    renderBuilds();
}


/* ==========================================
   18. HOME IMPORT / PLAY BUTTON
========================================== */

async function handleHomePlayButton() {
    const build = get1241Build();

    if (!build) {
        await openBuildImport();
        return;
    }

    await launchBuild(build.id);
}

$("#play-now-button")?.addEventListener(
    "click",
    handleHomePlayButton
);


/* ==========================================
   19. GAME LAUNCH
========================================== */

async function launchBuild(buildId) {
    const build = getBuilds().find(
        item => item.id === buildId
    );

    if (!build) {
        alert("This build could not be found.");
        renderBuilds();
        return;
    }

    if (!window.ascendBuilds?.launchBuild) {
        alert(
            "The game launch connection isn't ready yet. We'll connect it after the folder importer."
        );
        return;
    }

    try {
        const result = await window.ascendBuilds.launchBuild(build.id);

        if (!result?.success) {
            alert(result?.message || "ASCEND couldn't launch this build.");
        }

    } catch (error) {
        console.error("Game launch failed:", error);
        alert("An error occurred while launching the build.");
    }
}


/* ==========================================
   20. INITIALIZE ASCEND
========================================== */

async function initializeAscend() {
    console.log("Initializing ASCEND Launcher...");

    initializeAppearance();
    initializeGameVersion();
    initializeNavigation();
    initializeSettingsTabs();
    initializePerformanceSettings();
    initializeSystemInformation();
    initializeBuildManager();
    initializeSignOut();

    loadSavedAvatar();

    await initializeDiscordProfile();

    console.log("ASCEND Launcher initialized successfully.");
}


/* ==========================================
   21. STARTUP
========================================== */

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeAscend);
} else {
    initializeAscend();
}
/* ==========================================
   ASCEND UPDATE CENTER
========================================== */

(() => {
    const updater = window.ascendUpdater;

    const overlay = document.getElementById("update-overlay");
    const status = document.getElementById("update-status");
    const title = document.getElementById("update-title");
    const description = document.getElementById("update-description");
    const version = document.getElementById("update-version");

    const progress = document.getElementById("update-progress-container");
    const progressFill = document.getElementById("update-progress-fill");
    const progressLabel = document.getElementById("update-progress-label");
    const progressPercent = document.getElementById("update-progress-percent");

    const primaryButton = document.getElementById("update-primary-button");
    const laterButton = document.getElementById("update-later-button");

    if (
        !updater ||
        !overlay ||
        !primaryButton ||
        !laterButton
    ) {
        console.error("[ASCEND] Update center could not initialize.");
        return;
    }

    let updateState = "available";

    function showUpdateCenter() {
        overlay.classList.add("active");
    }

    function hideUpdateCenter() {
        overlay.classList.remove("active");
    }

    updater.onAvailable((info) => {
        updateState = "available";

        status.textContent = "UPDATE AVAILABLE";
        title.textContent = "A new update awaits.";
        description.textContent =
            "A new version of ASCEND is ready. Download it now to get the latest improvements.";

        version.textContent = info.version || "AVAILABLE";

        progress.classList.remove("visible");
        progressFill.style.width = "0%";

        primaryButton.disabled = false;
        primaryButton.textContent = "DOWNLOAD UPDATE";
        laterButton.textContent = "REMIND ME LATER";

        showUpdateCenter();
    });

    primaryButton.addEventListener("click", async () => {
        if (updateState === "downloaded") {
            await updater.restart();
            return;
        }

        primaryButton.disabled = true;
        primaryButton.textContent = "STARTING DOWNLOAD...";

        const result = await updater.download();

        if (!result || !result.success) {
            updateState = "available";

            status.textContent = "DOWNLOAD ERROR";
            title.textContent = "Download couldn't start.";
            description.textContent =
                result?.message || "Please try downloading the update again.";

            primaryButton.disabled = false;
            primaryButton.textContent = "TRY AGAIN";
        } else {
            updateState = "downloading";

            status.textContent = "DOWNLOADING";
            primaryButton.textContent = "DOWNLOADING...";
            progress.classList.add("visible");
        }
    });

    laterButton.addEventListener("click", () => {
        hideUpdateCenter();
    });

    updater.onProgress((info) => {
        updateState = "downloading";

        const percent = Math.max(
            0,
            Math.min(100, Number(info.percent) || 0)
        );

        status.textContent = "DOWNLOADING";
        progress.classList.add("visible");

        progressFill.style.width = `${percent}%`;
        progressPercent.textContent = `${percent}%`;
        progressLabel.textContent = "Downloading update...";

        primaryButton.disabled = true;
        primaryButton.textContent = "DOWNLOADING...";
    });

    updater.onDownloaded((info) => {
        updateState = "downloaded";

        status.textContent = "UPDATE READY";
        title.textContent = "Ready to restart.";
        description.textContent =
            "ASCEND has finished downloading the update. Restart the launcher to install it.";

        version.textContent = info.version || version.textContent;

        progress.classList.add("visible");
        progressFill.style.width = "100%";
        progressPercent.textContent = "100%";
        progressLabel.textContent = "Download complete";

        primaryButton.disabled = false;
        primaryButton.textContent = "RESTART & INSTALL";
        laterButton.textContent = "LATER";

        showUpdateCenter();
    });

    updater.onError((info) => {
        updateState = "available";

        status.textContent = "UPDATE ERROR";
        title.textContent = "Something went wrong.";
        description.textContent =
            info.message || "ASCEND couldn't complete the update.";

        primaryButton.disabled = false;
        primaryButton.textContent = "TRY AGAIN";

        showUpdateCenter();
    });

    console.log("[ASCEND] Update center initialized.");
})();
