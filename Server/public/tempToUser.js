const createAccountButton = document.getElementById("createAccountButton");
const userNameInput = document.getElementById("userName");
const passwordInput = document.getElementById("password");
const confirmPasswordInput = document.getElementById("confirmPassword");
const authSites = ["tempToUser.html", "user.html", "admin.html" , "superUser.html"];

createAccountButton.addEventListener("click", async event => {
    await localeReady;
    if (!(passwordInput && userNameInput && confirmPasswordInput)){
        console.log("could not find html objects");
        return;
    }
    //checking if the user has assigned information to each input
    if (!(passwordInput.value && userNameInput.value && confirmPasswordInput.value)){
        alert(getLocaleText("messages.pleaseFillOutAllInformationCapitalized"));
        return;
    }
    //password confirmation check
    if (confirmPasswordInput .value !== passwordInput.value){
        alert(getLocaleText("messages.passwordsDoNotMatch"));
        return;
    }
    const response = await fetch(apiURL + "/api/v1/users/user", {
        method: "POST",
        credentials: "include",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({
            name: userNameInput.value,
            password: passwordInput.value
        })
    })
    const resJson = await response.json();
    console.log(resJson);
    if (resJson.success === true){
        window.location.href = authSites[resJson.userAuth];
    }

});