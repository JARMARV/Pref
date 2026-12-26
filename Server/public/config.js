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