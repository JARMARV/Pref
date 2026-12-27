const apiURL = ""; //only change api URL if the frontend is running on a seperate server from the backend
const preferenceRange = 4; //should be the same as defined in the backends active .env file
const availableLanguages = ["en", "de"]; 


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
//get users preferred language
function getPreferredLanguage(){
    if(!availableLanguages.includes(localStorage.language)){
        localStorage.language = ""
    }

    if(localStorage.language){
        return
    }
   
    for (const browserLanguage of navigator.languages || [navigator.language]) {
        const languageCode = browserLanguage.split("-")[0].toLowerCase();

        if (availableLanguages.includes(languageCode)) {
            localStorage.language = languageCode;
            return languageCode;
        }
    }
    localStorage.language = "en";
}

async function renderLanguageButtons(languageButton, languageSelectionPanel) {
    getPreferredLanguage();
    languageSelectionPanel.replaceChildren();
    languageSelectionPanel.style.display = "none";

    const selectedLanguage = availableLanguages.includes(localStorage.language)
        ? localStorage.language
        : availableLanguages[0];

    for (const language of availableLanguages) {
        try {
            const response = await fetch(`/locales/${language}.json`);
            if (!response.ok) {
                console.error(`Could not load language file: ${language}.json`);
                continue;
            }

            const locale = await response.json();
            if (language === selectedLanguage) {
                languageButton.innerHTML = `<img src="${locale.buttonSvg}" alt="Language">`;
            }

            const button = document.createElement("button");
            button.className = "languageButton";
            button.id = language;

            const buttonSvg = document.createElement("img");
            buttonSvg.alt = language;
            buttonSvg.src = locale.buttonSvg;

            button.append(buttonSvg);
            button.addEventListener("click", () => {
                localStorage.setItem("language", language);
                languageButton.innerHTML = `<img src="${locale.buttonSvg}" alt="Language">`;
                languageSelectionPanel.style.display = "none";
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
        renderLanguageButtons(languageButton, languageSelectionPanel);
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
}

setupUserPanel();