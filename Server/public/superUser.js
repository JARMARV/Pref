const body = document.body;
const panel = document.getElementById("panel"); // panel displaying all kinds of information
let organizations = [];
let selectedOrganizationUUID = "";
let selectedUsers = [];
let savedUserInfo = new Map();

async function init(){
    await getAllOrganizations();
    showPanel("organizationsTemplate","flex","");
}

async function showPanel(templateID, display, panelData) {
    if (!panel) {
        console.log("panel not found")
        return
    }

    const template = document.getElementById(templateID);
    if (!template) {
        console.log("template not found")
        return
    }
    panel.replaceChildren(template.content.cloneNode(true));
    applyLocaleToPage(panel);
    panel.dataset.panel = templateID;
    panel.style.display = display;
    body.style.overflowY ="hidden";
    switch (templateID) {
        case "organizationsTemplate":{
            renderOrganizationsPanel();
            addOrganizationsPanelLogic();
            sortOrganizationList()
            break;
        }
        case "organizationManagementTemplate":{
            await renderOrganizationPanel(panelData);
            addOrganizationManagementPanelLogic(panelData);
            break;
        }
        case "organizationEditingTemplate":{
            addOrganizationEditingPanelLogic(panelData);
            break;
        }
        case "createOrganizationTemplate":{
            addOrganizationCreationPanelLogic()
            break;
        }
    }
}

async function getAllOrganizations(){

    const response = await fetch(apiURL + "/api/v1/organization/organizations", {
        method: "GET",
        credentials: "include"
    });
    const responseJson = await response.json();
    if (!responseJson || !responseJson.success){
        console.warn("cannot get organizations");
        return;
    };
    organizations = responseJson.organizations;

}




function renderOrganizationsPanel(){
    const organizationButtonsContainer = document.getElementById("organizationButtonsContainer")
    organizationButtonsContainer.replaceChildren();
    for (const organization of organizations){
        const organizationContainer = document.createElement("div");
        organizationContainer.className = "organizationButtonContainer";
        organizationContainer.id = organization.organization_id;
        const organizationButton = document.createElement("button");
        organizationButton.className = "organizationButton";
        organizationButton.textContent = organization.organization_name;

        const openOrganizationEditorButton = document.createElement("button");
        openOrganizationEditorButton.className = "openOrganizationEditorButton";
        const editIcon = document.createElement("img");
        editIcon.src = "icons/edit.svg";
        editIcon.alt = getLocaleText("common.edit");
        openOrganizationEditorButton.append(editIcon);

        organizationContainer.append(organizationButton, openOrganizationEditorButton);
        organizationButtonsContainer.append(organizationContainer);
    }
}
function addOrganizationsPanelLogic(){
    const organizationButtons = document.getElementsByClassName("organizationButton");
    for(const button of organizationButtons){
        button.addEventListener("click", () => {
            selectedOrganizationUUID = button.parentElement.id;
            panel.dataset.organizationName = button.textContent;
            showPanel("organizationManagementTemplate", "flex",button.parentElement.id);
        })
    }

    const openOrganizationEditorButtons = document.getElementsByClassName("openOrganizationEditorButton");
    for (const button of openOrganizationEditorButtons) {
        button.addEventListener("click", () => {
            const organizationID = button.parentElement.id;
            const organization = organizations.find(item => item.organization_id === organizationID);
            if (!organization) return;

            showPanel("organizationEditingTemplate", "grid", organization);
        });
    }

    const createOrganizationButton = document.getElementById("createOrganizationButton");
    createOrganizationButton.addEventListener("click", () => {
        showPanel("createOrganizationTemplate", "grid","");
    })
}

function addOrganizationEditingPanelLogic(organization) {
    const organizationEditingPanel = document.getElementById("panel");
    const organizationNameInput = document.getElementById("editOrganizationName");
    const closeOrganizationEditor = document.getElementById("closeOrganizationEditor");
    const saveOrganizationButton = document.getElementById("editOrganizationSettingsButton");
    const deleteOrganizationButton = document.getElementById("deleteOrganizationButton");

    organizationEditingPanel.dataset.organizationID = organization.organization_id;
    organizationNameInput.value = organization.organization_name;

    closeOrganizationEditor.addEventListener("click", () => {
        showPanel("organizationsTemplate", "flex", "");
    });

    saveOrganizationButton.addEventListener("click", async () => {
        const organizationName = organizationNameInput.value.trim();
        if (!organizationName) {
            alert(getLocaleText("messages.organizationNameRequired"));
            return;
        }

        const response = await fetch(
            `${apiURL}/api/v1/organization/organization/${organizationEditingPanel.dataset.organizationID}`,
            {
                method: "PATCH",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ organizationName })
            }
        );
        const responseJson = await response.json();
        if (!responseJson.success) {
            alert(getLocaleText("messages.couldNotUpdateOrganization"));
            return;
        }

        const updatedOrganization = organizations.find(
            item => item.organization_id === organizationEditingPanel.dataset.organizationID
        );
        if (updatedOrganization) {
            updatedOrganization.organization_name = organizationName;
        }
        showPanel("organizationsTemplate", "flex", "");
    });

    deleteOrganizationButton.addEventListener("click", async () => {
        if (!confirm(getLocaleText("messages.deleteOrganizationConfirmation").replace("{organizationName}", organization.organization_name))) return;

        const response = await fetch(
            `${apiURL}/api/v1/organization/organization/${organizationEditingPanel.dataset.organizationID}`,
            {
                method: "DELETE",
                credentials: "include"
            }
        );
        const responseJson = await response.json();
        if (!responseJson.success) {
            alert(getLocaleText("messages.couldNotDeleteOrganization"));
            return;
        }

        organizations = organizations.filter(
            item => item.organization_id !== organizationEditingPanel.dataset.organizationID
        );
        selectedOrganizationUUID = "";
        showPanel("organizationsTemplate", "flex", "");
    });
}




async function renderOrganizationPanel(organizationID){
    const organizationManagementPanel = document.getElementById("organizationManagementPanel");
    organizationManagementPanel.dataset.organizationid = organizationID;

    const response = await fetch(apiURL + "/api/v1/users/organization/"+organizationID, {
        method: "GET",
        credentials: "include",
    });
    const responseJson = await response.json();
    for (const user of responseJson){
        if (user.authorization_level === 2){
            standardUserList.append(createUserEntry(user, "standardUserCheckbox"));
        }
        else{
            tempUserList.append(createUserEntry(user, "tempUserCheckbox"));
        }
    }
    const adminManagementTitle = document.getElementById("adminManagementTitle");
    adminManagementTitle.textContent = panel.dataset.organizationName;
}

function syncSelectAllCheckbox(masterID, checkboxClass) {
    const master = document.getElementById(masterID);
    if (!master) return;

    const checkboxes = Array.from(document.getElementsByClassName(checkboxClass));
    master.checked = checkboxes.length > 0 && checkboxes.every(check => check.checked);
}

function createUserEntry(user, checkboxClass) {
    const entry = document.createElement("div");
    entry.className = "userEntry";

    const userButton = document.createElement("button");
    userButton.className = "buttonBase userEntryButton userName strongHover";
    userButton.dataset.userId = user.user_id;
    userButton.textContent = user.name;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = `userCheckbox ${checkboxClass}`;
    checkbox.dataset.userId = user.user_id;

    entry.append(userButton, checkbox);
    return entry;
}

function addOrganizationManagementPanelLogic(organizationID){
    const closeOrganizationManagementButton = document.getElementById("closeOrganizationManagementButton");
    if ( closeOrganizationManagementButton){
        closeOrganizationManagementButton.addEventListener("click", () => {
            showPanel("organizationsTemplate","flex","");
        })
    }
    else{
        console.log("error could not find organization panel close button")
    }
    const addAdminButton = document.getElementById("addAdminButton")
    if (addAdminButton){
        addAdminButton.addEventListener("click", async event => {
            const response = await fetch(apiURL + "/api/v1/users/temp/"+organizationID, {
                method: "POST",
                credentials: "include",
            });
            const responseJson = await response.json();
            if (responseJson.success === true) {
                const tempUserID = responseJson.userID;
                const tempUserInfo = {
                    password: responseJson.password,
                    name: responseJson.userName,
                    passwordID: responseJson.passwordID,
                    organizationName: responseJson.organizationName
                };
                savedUserInfo.set(tempUserID, tempUserInfo);
            }
            console.log(responseJson);
            showPanel("organizationManagementTemplate","grid",selectedOrganizationUUID);
        })
    }
    else{console.log("error could not find add user button")}

    //creating logic to delete the selected users of the selected users array
    const deleteAdminsButton = document.getElementById("deleteAdminsButton");
    if (deleteAdminsButton){
        deleteAdminsButton.addEventListener("click", async () => {
            if (selectedUsers.length === 0){
                alert(getLocaleText("messages.noUsersSelectedForDeletion"))
                return
            }
            const response2 = await fetch(apiURL + "/api/v1/users/", {
                method: "DELETE",
                credentials: "include",
                headers:{"Content-Type": "application/json"},
                body: JSON.stringify({selectedUsers})
            })
            const responseJson2 = await response2.json();
            console.log(responseJson2);
            if (responseJson2.success === false){
                alert(getLocaleText("messages.couldNotDeleteUsers"))
                return
            }
            selectedUsers = [];
            showPanel("organizationManagementTemplate","grid",selectedOrganizationUUID);
        })
    }
    else{
        console.log("error could not find delete admin button")
    }

    //making the temp users Buttons add the temp users information to the admins clipboard
    const userEntryButtons = document.getElementsByClassName("userEntryButton");
    for (const button of userEntryButtons) {
        button.addEventListener("click", async () => {
            try {
                const userID = button.dataset.userId;
                let user = savedUserInfo.get(userID);
                let needsNewPassword = false;

                // Check whether we need new credentials
                if (!user || user === null || user === undefined) {
                    needsNewPassword = true;
                }
                
                if (user) {
                    const response = await fetch(
                        `${apiURL}/api/v1/users/passwordID/${userID}`,
                        {
                            method: "GET",
                            credentials: "include"
                        }
                    );

                    if (!response.ok) throw new Error("Could not retrieve password ID");

                    const data = await response.json();

                    if (!data.success) throw new Error("Password ID retrieval failed");

                    needsNewPassword = data.passwordID !== user.passwordID;
                }

                // Generate new credentials if necessary
                if (needsNewPassword) {
                    const response = await fetch(
                        `${apiURL}/api/v1/users/newPassword/${userID}`,
                        {
                            method: "POST",
                            credentials: "include"
                        }
                    );

                    if (!response.ok) throw new Error("Password generation failed");

                    const data = await response.json();

                    if (!data.success) throw new Error("Password generation failed");

                    user = {
                        password: data.password,
                        name: data.userName,
                        passwordID: data.passwordID,
                        organizationName: data.organizationName
                    };

                    savedUserInfo.set(userID, user);
                }

                // Copy credentials
                await copyTextToClipboard(
                    `Username: ${user.name}\n` +
                    `Password: ${user.password}\n` +
                    `Organization: ${user.organizationName}`
                );

                button.style.backgroundColor = "green";

            } catch (error) {
                console.error("Failed to copy:", error);
            }
        });
    }

    const userCheckboxes = document.getElementsByClassName("userCheckbox");
    for (const checkbox of userCheckboxes) {
        checkbox.addEventListener("change", () => {
            const userID = checkbox.dataset.userId;
            if (checkbox.checked) {
                if (!selectedUsers.includes(userID)) selectedUsers.push(userID);
            } else {
                const index = selectedUsers.findIndex(id => id === userID);
                if (index !== -1) {
                    selectedUsers.splice(index, 1);
                }
            }
            syncSelectAllCheckbox(checkbox.classList.contains("standardUserCheckbox") ? "selectAllUsers" : "selectAllTempUsers",
                checkbox.classList.contains("standardUserCheckbox") ? "standardUserCheckbox" : "tempUserCheckbox");
        });
    }

    const standardUsersCheckbox = document.getElementById("selectAllUsers");
    const tempUsersCheckbox = document.getElementById("selectAllTempUsers");

    function setGroupSelection(checkboxes, shouldSelect) {
        for (const check of checkboxes) {
            check.checked = shouldSelect;
            const userID = check.dataset.userId;
            if (shouldSelect) {
                if (!selectedUsers.includes(userID)) selectedUsers.push(userID);
            } else {
                const index = selectedUsers.indexOf(userID);
                if (index !== -1) selectedUsers.splice(index, 1);
            }
        }
    }

    if (standardUsersCheckbox) {
        standardUsersCheckbox.addEventListener("change", () => {
            setGroupSelection(document.getElementsByClassName("standardUserCheckbox"), standardUsersCheckbox.checked);
        });
    }
    if (tempUsersCheckbox) {
        tempUsersCheckbox.addEventListener("change", () => {
            setGroupSelection(document.getElementsByClassName("tempUserCheckbox"), tempUsersCheckbox.checked);
        });
    }
}




function addOrganizationCreationPanelLogic(){
    const closeOrganizationCreationButton = document.getElementById("closeOrganizationCreationButton");
    if ( closeOrganizationCreationButton){
        closeOrganizationCreationButton.addEventListener("click", () => {
            showPanel("organizationsTemplate","flex","");
        })
    }
    else{
        console.log("error could not find organization panel close button")
    }

    const submitOrganizationCreationButton = document.getElementById("submitOrganizationCreationButton");
    const organizationnameInput = document.getElementById("organizationnameInput");
    if (submitOrganizationCreationButton){
        submitOrganizationCreationButton.addEventListener("click", async () => {
            const organizationName = organizationnameInput.value.trim();

            if (!organizationName){
                alert(getLocaleText("messages.organizationNameRequiredForCreation"));
                return;
            }
            const response = await fetch(apiURL + "/api/v1/organization/organization/"+organizationName, {
                method: "POST",
                credentials: "include"
            });
            const responseJson = await response.json()
            console.log(responseJson)
            if (!responseJson.success){
                alert(getLocaleText("messages.couldNotCreateOrganization").replace("{organizationName}", organizationName));
                return;
            }
            organizations.push(responseJson.organization);
            showPanel("organizationsTemplate","flex","");
        })
    }
    else{
        console.log("error could not find submit org creation button")
    }
}

function sortOrganizationList() {
    const organizationsList = document.getElementById("organizationButtonsContainer");
    const organizationContainers = Array.from(organizationsList.children);
    organizationContainers.sort((a, b) => {
        const nameA = a.querySelector(".organizationButton").textContent;
        const nameB = b.querySelector(".organizationButton").textContent;

        return nameA.localeCompare(nameB);
    });
    organizationsList.replaceChildren(...organizationContainers);
}



localeReady.then(() => init()).catch(error => console.error("Could not initialize superuser page", error));