const apiURL = ""; //only change api URL if the frontend is running on a seperate server from the backend
const preferenceRange = 4; //should be the same as defined in the backends active .env file
const availableLanguages = ["en", "de"]; 
const availableThemes = ["dark","light"]
const localeCache = new Map();
let activeLocale;
let englishLocale;

function parseUtcDateTime(value) {
    const normalized = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value)
        ? value
        : `${value}Z`;
    const date = new Date(normalized);
    if (Number.isNaN(date.getTime())) {
        throw new TypeError(`Invalid UTC date-time: ${value}`);
    }
    return date;
}

function getUtcWeekStart(value) {
    const date = parseUtcDateTime(value);
    const weekStart = new Date(Date.UTC(
        date.getUTCFullYear(),
        date.getUTCMonth(),
        date.getUTCDate()
    ));
    weekStart.setUTCDate(
        weekStart.getUTCDate() - ((weekStart.getUTCDay() + 6) % 7)
    );
    return weekStart;
}

function getUtcWeekIndex(startValue, targetValue) {
    const startWeek = getUtcWeekStart(startValue);
    const targetWeek = getUtcWeekStart(targetValue);
    return Math.floor((targetWeek.getTime() - startWeek.getTime()) / 604800000);
}

function getUtcLastWeekIndex(startValue, endValue) {
    const lastIncludedInstant = new Date(parseUtcDateTime(endValue).getTime() - 1);
    return getUtcWeekIndex(startValue, lastIncludedInstant.toISOString());
}


//useful global functions
async function copyTextToClipboard(text) {
    if (window.isSecureContext && navigator.clipboard?.writeText) {
        try {
            await navigator.clipboard.writeText(text);
            return;
        } catch (error) {
            console.warn("Clipboard API write failed, using fallback:", error);
        }
    }

    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.setAttribute("readonly", "");
    textArea.style.position = "fixed";
    textArea.style.opacity = "0";
    document.body.appendChild(textArea);
    textArea.select();

    const copied = document.execCommand("copy");
    textArea.remove();

    if (!copied) {
        throw new Error("The browser blocked clipboard access");
    }
}

async function setThemeCss(requestedTheme = localStorage.getItem("theme") || "light") {
    let theme = requestedTheme;

    if (!availableThemes.includes(theme)) {
        console.warn(`Could not find theme: ${theme}. Reverting to light mode.`);
        theme = "light";
    }

    const response = await fetch(`/themes/${theme}.json`);
    if (!response.ok) {
        throw new Error(`Could not load theme "${theme}": ${response.status}`);
    }

    const themeJson = await response.json();
    if (!themeJson.colors || typeof themeJson.colors !== "object" || Array.isArray(themeJson.colors)) {
        throw new TypeError(`Theme "${theme}" must contain a colors object`);
    }
    if (typeof themeJson.svgInverted !== "boolean") {
        throw new TypeError(`Theme "${theme}" must contain a boolean svgInverted value`);
    }

    for (const [key, value] of Object.entries(themeJson.colors)) {
        document.documentElement.style.setProperty(key, value);
    }
    document.documentElement.classList.toggle("svg-inverted", themeJson.svgInverted);
    for (const svg of document.querySelectorAll('img[src$=".svg"], svg')) {
        if (svg.classList.contains("no-invert")) {
            svg.classList.remove("inverted");
            continue;
        }
        svg.classList.toggle("inverted", themeJson.svgInverted);
    }
    localStorage.setItem("theme", theme);
    return theme;
}

const themeReady = setThemeCss();

function getPreferredLanguage(){
    if (availableLanguages.includes(localStorage.getItem("language"))) return;
   
    for (const browserLanguage of navigator.languages || [navigator.language]) {
        const languageCode = browserLanguage.split("-")[0].toLowerCase();

        if (availableLanguages.includes(languageCode)) {
            localStorage.setItem("language", languageCode);
            return;
        }
    }
    localStorage.setItem("language", "en");
}

async function loadLocale(language) {
    if (!localeCache.has(language)) {
        localeCache.set(language, fetch(`/locales/${language}.json`).then(async response => {
            if (!response.ok) {
                throw new Error(`Could not load language file: ${language}.json`);
            }
            return response.json();
        }));
    }
    return localeCache.get(language);
}

function getLocaleValue(key) {
    const getValue = locale => key.split(".").reduce((value, part) => value?.[part], locale);
    const value = getValue(activeLocale) ?? getValue(englishLocale);
    if (value === undefined) {
        throw new Error(`Missing locale entry: ${key}`);
    }
    return value;
}

function getLocaleText(key) {
    const value = getLocaleValue(key);
    if (typeof value !== "string") {
        throw new TypeError(`Locale entry is not text: ${key}`);
    }
    return value;
}

function getLocaleArray(key) {
    const value = getLocaleValue(key);
    if (!Array.isArray(value)) {
        throw new TypeError(`Locale entry is not an array: ${key}`);
    }
    return value;
}

function applyLocaleToPage(root = document) {
    for (const element of root.querySelectorAll("[data-i18n]")) {
        element.textContent = getLocaleText(element.dataset.i18n);
    }

    for (const attribute of ["placeholder", "alt", "aria-label"]) {
        for (const element of root.querySelectorAll(`[data-i18n-${attribute}]`)) {
            element.setAttribute(attribute, getLocaleText(element.getAttribute(`data-i18n-${attribute}`)));
        }
    }
}

async function initializeLocalization() {
    getPreferredLanguage();
    englishLocale = await loadLocale("en");
    const preferredLanguage = localStorage.getItem("language");
    activeLocale = preferredLanguage === "en" ? englishLocale : await loadLocale(preferredLanguage);
    applyLocaleToPage();
}

const localeReady = initializeLocalization();
localeReady.catch(error => console.error("Could not initialize page locale", error));

async function renderLanguageButtons(languageButton, languageSelectionPanel) {
    await localeReady;
    languageSelectionPanel.replaceChildren();
    languageSelectionPanel.style.display = "none";

    for (const language of availableLanguages) {
        try {
            const locale = await loadLocale(language);
            if (language === localStorage.getItem("language")) {
                const selectedLanguageImage = document.createElement("img");
                selectedLanguageImage.classList.add("no-invert");
                selectedLanguageImage.alt = getLocaleText("common.language");
                selectedLanguageImage.src = locale.buttonSvg;
                languageButton.replaceChildren(selectedLanguageImage);
            }

            const button = document.createElement("button");
            button.className = "languageButton";
            button.id = language;

            const buttonSvg = document.createElement("img");
            buttonSvg.classList.add("no-invert");
            buttonSvg.alt = getLocaleText(`languages.${language}`);
            buttonSvg.src = locale.buttonSvg;

            button.append(buttonSvg);
            button.addEventListener("click", () => {
                localStorage.setItem("language", language);
                window.location.reload();
            });
            languageSelectionPanel.append(button);
        } catch (error) {
            console.error(`Could not load language file: ${language}.json`, error);
        }
    }
}

function setupUserPanel() {
    const languageButton = document.getElementById("languageButton");
    const languageSelectionPanel = document.getElementById("languageSelectionPanel");
    const userPanel = document.getElementById("userPanel");
    const userButton = document.getElementById("userButton");
    const logoutButton = document.getElementById("logoutButton");
    const themeSlider = document.getElementById("themeModeToggle");

    if (!userPanel || !userButton) return;

    userPanel.style.display = "none";
    if (languageSelectionPanel) {
        languageSelectionPanel.style.display = "none";
    }

    userButton.addEventListener("click", (event) => {
        event.stopPropagation();
        const isOpen = userPanel.style.display === "flex";
        userPanel.style.display = isOpen ? "none" : "flex";
        if (isOpen && languageSelectionPanel) {
            languageSelectionPanel.style.display = "none";
        }
    });

    if (languageButton && languageSelectionPanel) {
        languageButton.addEventListener("click", (event) => {
            event.stopPropagation();
            languageSelectionPanel.style.display =
                languageSelectionPanel.style.display === "flex" ? "none" : "flex";
        });
        renderLanguageButtons(languageButton, languageSelectionPanel).catch(error => {
            console.error("Could not render language buttons", error);
        });
    }

    if (logoutButton) {
        logoutButton.addEventListener("click", async () => {
            try {
                await fetch(apiURL + "/api/v1/auth/sign-out", {
                    method: "POST",
                    credentials: "include"
                });
            } catch (error) {
                console.error("Could not sign out", error);
            }
            window.location.href = "index.html";
        });
    }

    document.addEventListener("click", (event) => {
        if (
            userPanel.style.display === "flex"
            && !userPanel.contains(event.target)
            && !userButton.contains(event.target)
        ) {
            userPanel.style.display = "none";
            if (languageSelectionPanel) {
                languageSelectionPanel.style.display = "none";
            }
        }
    });

    if (languageSelectionPanel) {
        document.addEventListener("click", (event) => {
            if (languageSelectionPanel.style.display !== "flex") return;
            if (
                !languageSelectionPanel.contains(event.target)
                && !languageButton.contains(event.target)
            ) {
                languageSelectionPanel.style.display = "none";
            }
        });
    }
    if (themeSlider){
        themeSlider.checked = localStorage.getItem("theme") !== "dark";
        themeSlider.disabled = true;
        themeReady.then(theme => {
            themeSlider.checked = theme === "light";
        }).catch(error => {
            console.error("Could not initialize theme", error);
        }).finally(() => {
            themeSlider.disabled = false;
        });
        themeSlider.addEventListener("change", async () => {
            const theme = themeSlider.checked ? "light" : "dark";
            themeSlider.disabled = true;
            try {
                await setThemeCss(theme);
            } catch (error) {
                themeSlider.checked = localStorage.getItem("theme") !== "dark";
                console.error("Could not change theme", error);
            } finally {
                themeSlider.disabled = false;
            }
        });
    }
}

setupUserPanel();