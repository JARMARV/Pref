// ==================== GLOBAL VARIABLES ====================

const body = document.body;

// ---- Calendar Display Configuration ----
const hourIncrement = 90; // Height in pixels for each hour slot in the calendar

// ---- Event selector panel ----
const panel = document.getElementById("panel");
let eventSelectorPanel = panel;
const mainGrid = document.getElementById("mainGrid");

// ---- Data & State Variables ----
let eventID = ""; // Current event UUID
let eventData = null; // Stores the fetched event data (contains slots, modules, dates)
let currentWeekIndex = 0; // Tracks which week is currently being displayed

// ---- Week Navigation Elements ----
const weekButtonLeft = document.getElementById("weekButtonLeft"); // Button to go to previous week
const weekButtonRight = document.getElementById("weekButtonRight"); // Button to go to next week
const minSwipeDistance = 50;
//---- User Management Elements ----
const usersOfEventButton = document.getElementById("usersOfEventButton"); // Button to open user management panel#
let selectedUsers = [];
let savedUserInfo = new Map();

// ---- Overlay Element ----
const darkenedSite = document.getElementById("darkenedSite"); // Dark overlay when modals are open

// ---- Lookup Arrays ----
let monthsOfTheYear;
let shortMonthsOfTheYear;
let daysOfTheWeek;

// ---- Calendar & Display Elements----
const headerTitle = document.getElementById("headerTitle");
const mainCalendar = document.getElementById("mainCalendar");
const calendarColumns = document.getElementById("calendarColumns"); // Container for day columns
const calendarDateRow = document.getElementById("calendarDateRow"); // Displays day names and dates
const calendarTimeColumn = document.getElementById("calendarTimeColumn"); // Displays time slots on left
const calendarMonth = document.getElementById("calendarMonth"); // Displays current month and year

// ---- Calendar Settings Panel Elements ----
let adminCalendarSettingsPanel = panel; // Shared modal host for creating new events
const selectEventButton = document.getElementById("selectEventButton"); // Button to open event selection

// ---- Slot Creation Panel Elements ----
let adminSlotCreationPanel = panel; // Shared modal host for creating slots
const newSlotButton = document.getElementById("newSlotButton"); // Button to open slot creation

// ---- Slot & Module Editing Panel Elements ----
let SlotAndModuleEditPanel = panel; // Shared modal host for editing slots and modules

//  locks/unlocks the selected event
const eventLockingButton = document.getElementById("eventLockingButton");

function setEventLockingButtonIcon(iconPath, altKey) {
    const icon = document.createElement("img");
    icon.src = iconPath;
    icon.alt = getLocaleText(altKey);
    eventLockingButton.replaceChildren(icon);
}

//the dragzone the cursor is currently hovering when dragging a draggable object
let activeDragZone = null;

function showAdminPanel(templateID, display) {
    if (!panel) return;
    const template = document.getElementById(templateID);
    if (!template) return;
    panel.replaceChildren(template.content.cloneNode(true));
    applyLocaleToPage(panel);
    panel.dataset.panel = templateID;
    panel.style.display = display;
    darkenedSite.style.display = "block";
    body.style.overflowY ="hidden";
    switch (templateID) {
        case "adminCalendarSettingsTemplate":{
            bindCalendarSettings();
            break;
        }
        case "adminSlotCreationTemplate":{
            bindSlotCreation();
            break;
        }
        case "slotAndModuleEditTemplate": {
            bindDisableingSlotChoice();
            bindSlotSaving();
            bindSlotDeleting();
            break;
        }
        case "eventEditingTemplate": {
            bindEventEditing();
            bindEventEditorClosing();
            bindEventDeleting();
            break;
        }
        case "eventLockingTemplate": {
            bindEventLockingPanel();
            break;
        }
        case "userManagementTemplate": {
            bindUserManagementClosing();
            populateUserManagementPanel();
            bindAddUserButton()
            bindSelectAllUsersButtons ()
            break;
        }
    }

}


// ==================== INITIALIZATION ====================

// Initialize the app on page load
localeReady.then(() => {
    monthsOfTheYear = getLocaleArray("calendar.months");
    shortMonthsOfTheYear = getLocaleArray("calendar.shortMonths");
    daysOfTheWeek = getLocaleArray("calendar.weekdays");
    return initialize();
}).catch(error => console.error("Could not initialize admin page", error));

/**
 * Fetches event data from the server and renders the calendar
 */
async function initialize()  {
    if (!localStorage.selectedEventID) renderEventSelector();
    else {
        eventID = localStorage.selectedEventID;
        const result = await getEventData();
        if (result.success === false) {
            console.error(result);
            renderEventSelector()
            return;
        }
        eventData = result.event;
        console.log(eventData);
        renderCalendar();
    }
} 

//fetches all events of the organization of the admin and renders them in the event selection panel
async function renderEventSelector(){

    showAdminPanel("eventSelectorTemplate", "flex");
    eventButtonsContainer = document.getElementById("eventButtonsContainer");
    createEventButton = document.getElementById("createEventButton");
    
    createEventButton.onclick = () => {
        showAdminPanel("adminCalendarSettingsTemplate", "grid");
        const startDate = document.getElementById("startDate");
        const endDate = document.getElementById("endDate");
        const startTime = document.getElementById("startTime");
        const endTime = document.getElementById("endTime");
        darkenedSite.style.display = "block";
        const today = new Date().toISOString().split("T")[0];
        endDate.value = today;
        startDate.value = today;
        startTime.value = "00:00";
        endTime.value = "23:59";
    };

    const response = await fetch(apiURL + "/api/v1/events/", {
        method: "GET",
        credentials: "include",
        headers:{"Content-Type": "application/json"},
    });
    const responseJson = await response.json();
    const events = responseJson.events;
    eventButtonsContainer.replaceChildren();
    for (const event of events){
        const eventContainer = document.createElement("div");
        eventContainer.className = "eventButtonContainer";
        eventContainer.id = event.eventID;

        const eventButton = document.createElement("button");
        eventButton.className = "eventButton";
        eventButton.textContent = event.eventName;

        const openEventEditorButton = document.createElement("button");
        openEventEditorButton.className = "openEventEditorButton";
        const editIcon = document.createElement("img");
        editIcon.src = "icons/edit.svg";
        editIcon.alt = getLocaleText("common.edit");
        openEventEditorButton.append(editIcon);
        eventContainer.append(eventButton, openEventEditorButton);
        eventButtonsContainer.append(eventContainer);
    }
    const openEventEditorButtons = document.getElementsByClassName("openEventEditorButton");
    for (const button of openEventEditorButtons){
        button.addEventListener("click", async () => {

            eventID = button.parentElement.id
            const res = await getEventData()
            eventData = res.event

            const start = eventData.startDate.split("T");
            const end = eventData.endDate.split("T");

            showAdminPanel("eventEditingTemplate", "grid");
            const editEventName = document.getElementById("editEventName");
            const editStartDate = document.getElementById("editStartDate");
            const editEndDate = document.getElementById("editEndDate");
            const editStartTime = document.getElementById("editStartTime");
            const editEndTime = document.getElementById("editEndTime");
            const eventEditingPanel = document.getElementById("panel");
            editEventName.value = eventData.eventName;
            editStartDate.value = start[0];
            editEndDate.value = end[0];
            editStartTime.value = start[1].slice(0, 5);
            editEndTime.value = end[1].slice(0, 5);
            eventEditingPanel.dataset.eventID = eventData.eventID

            eventEditingPanel.dataset.eventID = eventData.eventID;
        })
    }

    eventSelectorPanel.style.display = "flex";
    darkenedSite.style.display = "block"
    for (const child of eventButtonsContainer.children){
        child.children[0].addEventListener("click",async () => {
            currentWeekIndex = 0;
            eventID = child.id;
            const result = await getEventData();
            if (!result.success) {
                console.error(result);
                return;
            }
            eventData = result.event;
            console.log(eventData);
            localStorage.selectedEventID = eventData.eventID;
            eventSelectorPanel.style.display = "none";
            darkenedSite.style.display = "none";
            mainGrid.style.display = "grid";
            body.style.overflowY ="auto";
            renderCalendar();
        })
    }
}
/**
 * Fetches event data from the server API
 * @returns {Promise<object>} Response object with success status, event data, and message
 */
async function getEventData(){
    const response = await fetch(apiURL + "/api/v1/events/event/" + eventID, {
        method: "GET",
        credentials: "include",
        headers:{"Content-Type": "application/json"},
    });
    const responseJson = await response.json();
    return responseJson;
};

// ==================== CALENDAR RENDERING ==================== 

/**
 * Main calendar rendering function - orchestrates all calendar updates
 * Redraws the entire calendar with current event and week data
 */
function renderCalendar() {
    if (!eventData){
        console.log("error event Data not defined")
        return
    }
    drawCalendarHeader()// draw the header
    drawCalendarTimeColumn(); // Draw time labels on left side
    drawDateRow(); // Draw date/day headers
    drawSlots(); // Draw all slots with modules
    makeSlotLogic(); // Add click handlers to slots
    renderWeekChangeButtons(); // Show/hide navigation buttons based on current week
    updateCalendarColumnsWidth();

    if (!eventData.isLocked) {
        setEventLockingButtonIcon("icons/lock_open.svg", "common.open");
    }
}

/**
 * Updates each time slot line to end at the calendar's right edge
 */
function updateCalendarColumnsWidth() {
    if (!calendarColumns || !calendarTimeColumn) return;
    const columnsRight = calendarColumns.getBoundingClientRect().right;
    calendarTimeColumn.querySelectorAll(".calendarTimeSlot").forEach(timeSlot => {
        const width = Math.max(0, columnsRight - timeSlot.getBoundingClientRect().right);
        timeSlot.style.setProperty("--calendarLineWidth", `${width}px`);
    });
}
window.addEventListener('load', updateCalendarColumnsWidth);
window.addEventListener('resize', updateCalendarColumnsWidth);

// ==================== EVENT LISTENERS ==================== 

// ---- Calendar Creation ----
/**
 * Opens the calendar settings panel and sets default date/time values 
*/

if (selectEventButton) {
    selectEventButton.addEventListener("click", () => {
        renderEventSelector();
    })
}
else{
    console.log("error could not find selectEventButton")
};

// ---- Slot Creation ----
/**
 * Opens the slot creation panel
 */
if (newSlotButton) {
    newSlotButton.addEventListener("click", () => {
        showAdminPanel("adminSlotCreationTemplate", "grid");
        if (darkenedSite) darkenedSite.style.display = "block"
    })
}
else{
    console.log("error could not find newSlotButton")
};

/**
 * Submits new slot creation with validation
 * Checks for overlapping slots and invalid time ranges
 * Adds slot to eventData and re-renders calendar
 */
function bindSlotCreation() {
    const submitSlotCreationButton = document.getElementById("submitSlotCreationButton");
    const dayOfSlot = document.getElementById("dayOfSlot");
    const startTimeSlot = document.getElementById("startTimeSlot");
    const endTimeSlot = document.getElementById("endTimeSlot");
    const eventStartTime = eventData.startDate.split("T");
    const eventEndTime = eventData.endDate.split("T");
    dayOfSlot.value = eventStartTime[0];
    startTimeSlot.value = eventStartTime[1].slice(0, 5);
    endTimeSlot.value = eventEndTime[1].slice(0, 5);

    const closeSlotCreationButton= document.getElementById("closeSlotCreationButton");
    if (closeSlotCreationButton){
        closeSlotCreationButton.addEventListener("click", () =>{
            darkenedSite.style.display = "none";
            panel.style.display = "none"
            body.style.overflowY="auto";
        })
    }
    else{
        console.log("error could not find button to close slot creation panel")
    }
    if (submitSlotCreationButton) {
    submitSlotCreationButton.addEventListener("click",async () => {
        const slotDay = dayOfSlot?.value
        const slotStartTime = startTimeSlot?.value
        const slotEndTime = endTimeSlot?.value

        if (!slotDay || !slotStartTime || !slotEndTime) {
            alert(getLocaleText("messages.pleaseFillOutAllInformation"))
            return
        }
        
        // Check for overlapping slots
        for (let i = 0; i < eventData?.slots?.length; i++) {
            if (!(parseUtcDateTime(eventData.slots[i].start) > parseUtcDateTime(`${slotDay}T${slotEndTime}`) || parseUtcDateTime(eventData.slots[i].end) < parseUtcDateTime(`${slotDay}T${slotStartTime}`))){
                alert(getLocaleText("messages.slotOverlap"))
                return
            }
        }
        
        if (!(slotStartTime < slotEndTime) ) {
            alert(getLocaleText("messages.slotStartsAfterItEnds"))
            return
        }

        const slotStart = parseUtcDateTime(`${slotDay}T${slotStartTime}`);
        const slotEnd = parseUtcDateTime(`${slotDay}T${slotEndTime}`);

        const eventStart = parseUtcDateTime(eventData.startDate);
        const eventEnd = parseUtcDateTime(eventData.endDate);

        if (slotStart < eventStart || slotEnd > eventEnd) {
            alert(getLocaleText("messages.slotOutsideEventBounds"));
            return;
        }
        
        
        const response = await fetch(apiURL + "/api/v1/events/create/" + eventID + "/slot", {
            method: "POST",
            credentials: "include",
            headers:{"Content-Type": "application/json"},
            body: JSON.stringify({
                endDate: slotDay + "T" + slotEndTime,
                startDate: slotDay + "T" + slotStartTime,
            })
        });
        const responseJson = await response.json()
        const slotID = responseJson.slotID;
        panel.style.display = "none"
        darkenedSite.style.display = "none"
        body.style.overflowY ="auto";
        
        if (eventData) {
            eventData.slots.push({
                start: slotStart.toISOString(),
                end: slotEnd.toISOString(),
                slotID: slotID,
                modules: []
            })
        }
        renderCalendar()
    })
    }
}

// ---- Slot & Module Editing ----
/**
 * Saves modifications to slot timing and module information
 * Updates both server database and local eventData
 * Creates new modules if they were added in the panel
 */
function bindSlotSaving() {
    const saveSlotAndModuleSettings = document.getElementById("saveSlotAndModuleSettings");
    const dayOfSlotPanel = document.getElementById("dayOfSlotPanel");
    const startTimeSlotPanel = document.getElementById("startTimeSlotPanel");
    const endTimeSlotPanel = document.getElementById("endTimeSlotPanel");
    const adminModulePanel = document.getElementById("adminModulePanel");

    if (saveSlotAndModuleSettings){
        saveSlotAndModuleSettings.addEventListener("click",async () => {
            const selectedSlotUUID = SlotAndModuleEditPanel.dataset.idOfSelectedSlot
            const selectedSlotID = eventData.slots.findIndex(slot => slot.slotID === selectedSlotUUID);
            const startTime = String(dayOfSlotPanel.value + "T" + startTimeSlotPanel.value);
            const endTime = String(dayOfSlotPanel.value + "T" + endTimeSlotPanel.value)
            // Save the slot settings to database
            const response = await fetch(apiURL + "/api/v1/events/update/"+eventID+"/"+selectedSlotUUID, {
                method: "PATCH",
                credentials: "include",
                headers:{"Content-Type": "application/json"},
                body: JSON.stringify({
                    startTime: startTime,
                    endTime: endTime
                })
            });
            responseJson = await response.json()

            // Update local data with new slot times
            eventData.slots[selectedSlotID].start = parseUtcDateTime(startTime).toISOString();
            eventData.slots[selectedSlotID].end = parseUtcDateTime(endTime).toISOString();

            const moduleCount = eventData.slots[selectedSlotID].modules.length;
            
            // Add empty module entries for new modules added in the panel
            for (let i = 0; i < adminModulePanel.children.length - moduleCount; i++){
                eventData.slots[selectedSlotID].modules.push({
                    "locationInfoShort": "",
                    "additionalInfo": "",
                    "name": "",
                    "moduleID": null,
                    "capacity": null
                })
                continue;
            }
            

            // Update all module information for the selected slot
            for (let i = 0; i < adminModulePanel.children.length; i++) {

                const moduleElement = adminModulePanel.children[i];
                const locationInfo = moduleElement.querySelector(".moduleLocationShortPanel").value;
                const moduleInfo = moduleElement.querySelector(".moduleInfoPanel").value;
                const moduleName = moduleElement.querySelector(".moduleNamePanel").value;
                const capacity = moduleElement.querySelector(".moduleCapacityInput").value;
                const isEntangled = moduleElement.querySelector(".entanglementCheckbox").checked;
                const moduleID = moduleElement.id;

                const response = await fetch(
                    apiURL + "/api/v1/events/update/" + eventID + "/" + selectedSlotUUID + "/" + moduleID,
                    {
                        method: "PATCH",
                        credentials: "include",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            locationInfo:locationInfo,
                            generalInfo: moduleInfo,
                            moduleName:moduleName,
                            capacity:capacity,
                            isEntangled:isEntangled
                        })
                    }
                );

                const responseJson = await response.json();

                // Update local module data
                const localModule = eventData.slots[selectedSlotID].modules[i];

                localModule.locationInfoShort = locationInfo;
                localModule.additionalInfo = moduleInfo;
                localModule.name = moduleName;
                localModule.moduleID = responseJson.moduleID;
                localModule.capacity = capacity;
                localModule.isEntangled = isEntangled;
            }

            if (eventData.isLocked) {
                const modules =document.getElementsByClassName("adminModulePanelSlot");
                const moduleIDs = [];
                const assignments = [];

                for (const module of modules) {

                    const moduleID = module.id;
                    moduleIDs.push(moduleID);

                    const moduleData = eventData.slots[selectedSlotID].modules.find(module => module.moduleID === moduleID);
                    moduleData.assignedUsers = [];
    
                    const list = module.querySelector(
                        ".assignedUsersPanel .assignedUsersList"
                    );
                    for (const user of list.children) {
                        assignments.push({
                            moduleID: moduleID,
                            userID: user.dataset.userId
                        });
                    }
                }
                await fetch(apiURL +"/api/v1/events/assignments/" +eventData.eventID +"/" +selectedSlotUUID,
                    {
                        method: "PATCH",
                        credentials: "include",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            moduleIDs,
                            assignments
                        })
                    }
                );
                const result = await getEventData();
                if (!result.success) {
                    console.error(result);
                    return;
                }
                eventData = result.event;
            }

            if (SlotAndModuleEditPanel) SlotAndModuleEditPanel.style.display = "none"
            if (adminModulePanel) adminModulePanel.style.display = "none"
            if (darkenedSite) darkenedSite.style.display = "none"
            adminModulePanel.dataset.idOfSelectedSlot = "null";
            body.style.overflowY="auto";
            renderCalendar();
        })
    }
    else{ console.log("error1")}
}


function closeEventLockingPanel() {
    panel.style.display = "none";
    darkenedSite.style.display = "none";
    body.style.overflowY = "auto";
}

function bindEventLockingPanel() {
    const closeButton = document.getElementById("closeEventLockingPanelButton");
    const confirmButton = document.getElementById("confirmEventLockingButton");

    closeButton.addEventListener("click", closeEventLockingPanel);
    confirmButton.addEventListener("click", async () => {
        confirmButton.disabled = true;
        try {
            const fairnessFactor = parseFloat(document.getElementById("fairnessFactorSlider").value);
            const balancePenaltyWeight = parseFloat(document.getElementById("balancePenaltyWeightSlider").value);
            await toggleEventLock(fairnessFactor, balancePenaltyWeight);
        } finally {
            confirmButton.disabled = false;
        }
    });
}

async function toggleEventLock(fairnessFactor, balancePenaltyWeight) {
    if (!eventData || !eventID) {
        console.error("Cannot lock or unlock without a selected event");
        return;
    }

    if (eventData.isLocked) {
        const moduleIDs = eventData.slots.flatMap(
            slot => slot.modules.map(module => module.moduleID)
        );
        if (moduleIDs.length > 0) {
            const responseDel = await fetch(
                apiURL + "/api/v1/events/assignments/" + eventID,
                {
                    method: "DELETE",
                    credentials: "include",
                    headers: {"Content-Type": "application/json"},
                    body: JSON.stringify({moduleIDs})
                }
            );
            const responseDelJson = await responseDel.json();
            if (!responseDel.ok || responseDelJson.success !== true) {
                console.error("Could not clear event assignments", responseDelJson);
                return;
            }
        }
    }

    const response = await fetch(apiURL + "/api/v1/events/lock/" + eventID, {
        method: "PATCH",
        credentials: "include",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({fairnessFactor, balancePenaltyWeight})
    });
    const responseJson = await response.json();
    if (!response.ok || responseJson.success !== true) {
        console.error("Could not change event lock state", responseJson);
        return;
    }

    eventData.isLocked = !eventData.isLocked;
    setEventLockingButtonIcon(
        eventData.isLocked ? "icons/lock_closed.svg" : "icons/lock_open.svg",
        eventData.isLocked ? "common.closed" : "common.open"
    );
    closeEventLockingPanel();

    const result = await getEventData();
    if (!result.success) {
        console.error(result);
        return;
    }
    eventData = result.event;
    renderCalendar();
}

if (eventLockingButton) {
    eventLockingButton.addEventListener("click", async () => {
        if (!eventData || !eventID) return;
        if (eventData.isLocked) {
            eventLockingButton.disabled = true;
            try {
                await toggleEventLock();
            } finally {
                eventLockingButton.disabled = false;
            }
            return;
        }
        showAdminPanel("eventLockingTemplate", "grid");
    });
} else {
    console.log("error could not find locking button");
}




// ---- Week Navigation ----
/*
 Handles previous/next week navigation
 Updates currentWeekIndex and re-renders calendar
 */
if (weekButtonLeft && weekButtonRight){
    weekButtonLeft.addEventListener("click", () => {
        currentWeekIndex -= 1;
        renderCalendar();     
    });
    weekButtonRight.addEventListener("click", () => {
        currentWeekIndex += 1;
        renderCalendar();
    });
    
}
else{
    console.log("error could not find week change buttons")
};

//Handles creating a new event when the button is clicked
/**
 * Submits the calendar settings and creates a new event on the server
 * Updates local eventData with new dates and re-renders calendar
 */
function bindCalendarSettings() {
    const submitCalendarSettingsButton = document.getElementById("submitCalendarSettingsButton");
    const closeCalendarSettingsButton = document.getElementById("closeCalendarSettingsButton");
    const startTime = document.getElementById("startTime");
    const endTime = document.getElementById("endTime");
    const startDate = document.getElementById("startDate");
    const endDate = document.getElementById("endDate");
    const eventNameInput = document.getElementById("eventNameInput");
    if (closeCalendarSettingsButton) {
        closeCalendarSettingsButton.addEventListener("click", () => {
            renderEventSelector();
        });
    }
    if (submitCalendarSettingsButton) {
    submitCalendarSettingsButton.addEventListener("click",async event => {
        if (!endDate?.value || !startDate?.value || !startTime?.value || !endTime?.value || !eventNameInput?.value) {
            alert(getLocaleText("messages.pleaseFillOutAllInformation"))
            return
        }
        const start = parseUtcDateTime(startDate.value + "T" + startTime.value);
        const end = parseUtcDateTime(endDate.value + "T" + endTime.value);
        if (start > end){
            alert(getLocaleText("messages.eventEndsBeforeStarting"))
            return
        }

        const response = await fetch(apiURL + "/api/v1/events/create/event", {
            method: "POST",
            credentials: "include",
            headers:{"Content-Type": "application/json"},
            body: JSON.stringify({
                endDate: endDate.value + "T" + endTime.value,
                startDate: startDate.value + "T" + startTime.value,
                eventName: eventNameInput.value
            })
        });
        responseJson = await response.json()
        eventID = responseJson.eventID
        
        const result = await getEventData();
            if (!result.success) {
                console.error(result.message);
                return;
            }
        eventData = result.event;
        if (panel) panel.style.display = "none"
        if (darkenedSite) darkenedSite.style.display = "none"
        if (panel) panel.style.display = "none"
        mainGrid.style.display = "grid";
        body.style.overflowY="auto";
        localStorage.selectedEventID = eventID;
        renderCalendar()
    });
    }
}
//sends an api request to delete a slot and its modules , deletes it from the  
//eventData json and closes the panel
function bindSlotDeleting() {
    const deleteSlotAndModules = document.getElementById("deleteSlotAndModules");
    if (deleteSlotAndModules){
    deleteSlotAndModules.addEventListener("click",async event => {
        const selectedSlotUUID = SlotAndModuleEditPanel.dataset.idOfSelectedSlot

        const response = await fetch(apiURL + "/api/v1/events/event/"+eventID+"/"+selectedSlotUUID, {
            method: "DELETE",
            credentials: "include",
            headers:{"Content-Type": "application/json"}
        })
        const responseJson = await response.json();
        console.log(responseJson)
        if (responseJson.success === true){

            eventData.slots = eventData.slots.filter(
                slot => slot.slotID !== selectedSlotUUID
            );

            if (SlotAndModuleEditPanel) SlotAndModuleEditPanel.style.display = "none"
            if (adminModulePanel) adminModulePanel.style.display = "none"
            if (darkenedSite) darkenedSite.style.display = "none"
            adminModulePanel.dataset.idOfSelectedSlot = "null";
            body.style.overflowY="auto";
            renderCalendar()
        }
    })
    }
}
// sends an api request to update the selected event and then moves teh user back to the event selector panel
function bindEventEditing() {
    const editEventSettingsButton = document.getElementById("editEventSettingsButton");
    const editEventName = document.getElementById("editEventName");
    const editStartDate = document.getElementById("editStartDate");
    const editEndDate = document.getElementById("editEndDate");
    const editStartTime = document.getElementById("editStartTime");
    const editEndTime = document.getElementById("editEndTime");
    const eventEditingPanel = panel;
    if (editEventSettingsButton){
        editEventSettingsButton.addEventListener("click",async event => {
            const eventUUID = eventEditingPanel.dataset.eventID;
            if (!editEventName?.value || !editStartDate?.value || !editEndDate?.value || !editStartTime?.value || !editEndTime?.value) {
                alert(getLocaleText("messages.pleaseFillOutAllInformation"))
                return
            }
            const startDate = parseUtcDateTime(editStartDate.value+"T" + editStartTime.value);
            const endDate = parseUtcDateTime(editEndDate.value+"T" + editEndTime.value);
            if (startDate > endDate){
                alert(getLocaleText("messages.eventEndsBeforeStarting"))
                return
            }
            const response = await fetch(apiURL + "/api/v1/events/update/"+eventUUID, {
                method: "PATCH",
                credentials: "include",
                headers:{"Content-Type": "application/json"},
                body: JSON.stringify({
                eventName: editEventName.value,
                startDate: (editStartDate.value+"T" + editStartTime.value),
                endDate: (editEndDate.value+"T" + editEndTime.value)
                })
            })
            const responseJson= await response.json()
            console.log(responseJson)

            eventEditingPanel.style.display = "none"

            renderEventSelector()
        })
    }
}
//closes the event editor
function bindEventEditorClosing() {
    const closeEventEditor = document.getElementById("closeEventEditor");
    const eventEditingPanel = panel;
    if (closeEventEditor){
    closeEventEditor.addEventListener("click",async event => {
        eventEditingPanel.style.display = "none"
        body.style.overflowY ="auto";
        renderEventSelector()
    })
    }
}
//sends an api request to delete a event,closes the editor panel and renders the event selction panel
function bindEventDeleting(){
    const deleteEventButton = document.getElementById("deleteEventButton");
    const eventEditingPanel = panel;
    if(deleteEventButton){
    deleteEventButton.addEventListener("click",async event => {
        const eventUUID = eventEditingPanel.dataset.eventID;

        const response = await fetch(apiURL + "/api/v1/events/event/"+eventUUID, {
            method: "DELETE",
            credentials: "include"
        })
        const responseJson= await response.json()
        console.log(responseJson)
        
        eventEditingPanel.style.display = "none"
        renderEventSelector()
    })
    }
}
//binds the button that closes the panel
function bindUserManagementClosing(){
    const closeUserManagementButton = document.getElementById("closeUserManagementButton");
    const userManagementPanel = panel;
    closeUserManagementButton.addEventListener("click", () => {
        userManagementPanel.style.display = "none";
        darkenedSite.style.display = "none";
        body.style.overflowY ="auto";
    });
}
//renders the panel aka gets the users from backend and draws the info on the panel
async function populateUserManagementPanel (){
    //get the user data
    const response = await  fetch(apiURL + "/api/v1/users/event/"+ eventID, {
        method: "GET",
        credentials: "include"
    })
    const responseJson = await response.json()

    // populating the panel with the user Entrys
    for (const user of responseJson.users){
        if (user.authorization_level === 1){
            standardUserList.append(createUserEntry(user, "standardUserCheckbox"));
        }
        else{
            tempUserList.append(createUserEntry(user, "tempUserCheckbox"));
        }
    }
    //making the checkboxes add / delete the selected users from the selected users array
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

    //creating logic to delete the selected users of the selected users array
    const deleteUsersButton = document.getElementById("deleteUsersButton");
    deleteUsersButton.addEventListener("click", async () => {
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
        showAdminPanel("userManagementTemplate","grid")
    })
}
//adds functionaility to the select all users buttons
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

function syncSelectAllCheckbox(masterID, checkboxClass) {
    const master = document.getElementById(masterID);
    if (!master) return;

    const checkboxes = Array.from(document.getElementsByClassName(checkboxClass));
    master.checked = checkboxes.length > 0 && checkboxes.every(check => check.checked);
}

function bindSelectAllUsersButtons (){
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

if(usersOfEventButton){
    usersOfEventButton.addEventListener("click",async event => {
        showAdminPanel("userManagementTemplate","grid")
    })
}
else{
console.log("error could not find user Management Button")
}

function drawCalendarHeader(){
    if(!headerTitle){ 
        console.log("error could not find calendar title object") 
        return
    }
    headerTitle.textContent = eventData.eventName;

}
/**
 * Renders the time column on the left side of the calendar
 * Calculates height based on event duration
 * Creates hourly time slots (e.g., "09:00", "10:00", etc.)
 */
function drawCalendarTimeColumn() {
    if (!calendarTimeColumn || !mainCalendar) return;

    calendarTimeColumn.replaceChildren();
    if (!eventData){
        console.log("eventData not found");
        return;
    }
    // Extract hours from event start/end times
    const startHour = parseUtcDateTime(eventData.startDate).getUTCHours();
    const endHour = parseUtcDateTime(eventData.endDate).getUTCHours();
    const maxTimeSpan = (endHour + 1) - (startHour - 1);
    
    // Set calendar height based on number of hours
    mainCalendar.style.height = `${(maxTimeSpan * hourIncrement) + 100}px`;

    // Create a time slot for each hour
    for (let i = 0; i < maxTimeSpan; i++) {
        const timeSlot = document.createElement("div");
        timeSlot.className = "calendarTimeSlot";
        timeSlot.textContent = `${startHour + i}:00 `;
        calendarTimeColumn.append(timeSlot);
    }

    calendarTimeColumn.style.gridTemplateRows = `repeat(${maxTimeSpan}, 1fr)`;
};

/**
 * Renders all slots and their modules in the calendar grid
 * Places slots in the correct column and position based on date/time
 * Filters slots to only show those in the current week
 * Shows empty placeholder for slots without modules
 */
function drawSlots() {
    if (!calendarColumns) return;

    if (!eventData) return;

    // Clear all columns
    for (let i = 0; i < calendarColumns.children.length; i++) {
        calendarColumns.children[i].replaceChildren();
    }

    // Render each slot
    for (let i = 0; i < eventData.slots.length; i++) {
        const slotStartDate = parseUtcDateTime(eventData.slots[i].start);
        const columnIndex = (slotStartDate.getUTCDay() + 6) % 7; // Convert Sunday=0 to Monday=0
        const targetColumn = calendarColumns.children[columnIndex];
        if (!targetColumn) continue;

        // Calculate vertical position and height
        const slotStartHours = slotStartDate.getUTCHours() + 0.5 + (slotStartDate.getUTCMinutes() / 60);
        const eventStartHours = parseUtcDateTime(eventData.startDate).getUTCHours();
        const topPosition = (slotStartHours - eventStartHours) * hourIncrement;
        const slotDurationHours = ((parseUtcDateTime(eventData.slots[i].end).getTime() - slotStartDate.getTime()) / 3600000) % 24;
        const slotHeight = slotDurationHours * hourIncrement;

        // Calculate which week this slot belongs to and skip if not current week
        const slotWeekIndex = getUtcWeekIndex(eventData.startDate, eventData.slots[i].start);
        if (slotWeekIndex !== currentWeekIndex) continue;
        
        // Create slot display - different styling for empty vs filled slots
        if (!eventData.slots[i].modules.length) {
            // Empty slot - show placeholder
            const slotButton = document.createElement("button");
            slotButton.id = eventData.slots[i].slotID;
            slotButton.className = "CalendarSlot calendarSlotActive scaleHover";
            slotButton.style.top = `${topPosition}px`;
            slotButton.style.height = `${slotHeight}px`;
            const placeholder = document.createElement("div");
            placeholder.textContent = getLocaleText("admin.clickToSetModules");
            slotButton.append(placeholder);
            targetColumn.append(slotButton);
        }
        else {
            // Slot with modules - display module information
            const slotButton = document.createElement("button");
            slotButton.id = eventData.slots[i].slotID;
            slotButton.className = "CalendarSlot calendarSlotInactive scaleHover";
            slotButton.style.top = `${topPosition}px`;
            slotButton.style.height = `${slotHeight}px`;
            for (let j = 0; j < eventData.slots[i].modules.length; j++) {
                const module = eventData.slots[i].modules[j];
                const moduleElement = document.createElement("div");
                moduleElement.className = "calendarModule";
                moduleElement.id = module.moduleID;

                const moduleName = document.createElement("div");
                moduleName.className = "moduleName";
                moduleName.style.fontSize = "1rem";
                moduleName.textContent = module.name ?? "";

                const moduleInfo = document.createElement("div");
                moduleInfo.className = "moduleGeneralInfo";
                moduleInfo.textContent = module.additionalInfo ?? "";

                const moduleLocation = document.createElement("div");
                moduleLocation.className = "moduleLocationShort";
                moduleLocation.textContent = module.locationInfoShort ?? "";

                moduleElement.append(moduleName, moduleInfo, moduleLocation);
                slotButton.append(moduleElement);
            }
            targetColumn.append(slotButton);
        }
    }
};

/**
 * Adds click handlers to all slots in the calendar
 * Opens the slot editing panel and populates module information
 */
function makeSlotLogic() {
    const slots = document.getElementsByClassName("CalendarSlot");
    for (let i = 0; i < slots.length; i++) {
        slots[i].addEventListener("click", () => {
            
            const selectedSlotID = slots[i].id;
            const selectedSlot = eventData.slots.find(slot => slot.slotID === selectedSlotID);
            SlotAndModuleEditPanel.dataset.idOfSelectedSlot = String(selectedSlotID);

            populateSlotEditingPanel(selectedSlot)
            addSlotEditingPanelLogic();
            sortAssignmentLists();
            deleteModuleButtons();
            addUserDragAndDropLogic();
            copyUserListFromSlotLogic ();
        });
    }
};
function copyUserListFromSlotLogic (){
    const copyUserListButtons = document.getElementsByClassName("copyUserListButton");
    for (const button of copyUserListButtons){
        button.addEventListener("click", async () => {
            const moduleID = button.parentElement.parentElement.id;
            const slotID = SlotAndModuleEditPanel.dataset.idOfSelectedSlot;
            const response = await fetch(apiURL + "/api/v1/users/assigned/" + eventID + "/" + slotID + "/" + moduleID, {
                method: "GET",
                credentials: "include"
            }); 
            
            const responseJson = await response.json();
            const users = responseJson.assignedUsers;

            users.sort((a, b) => a.localeCompare(b));

            await copyTextToClipboard(
                    users.join("\n")
            );
        });
    }
}

function populateSlotEditingPanel(selectedSlot){
    if (!eventData) return;
    // Show editing panels
    showAdminPanel("slotAndModuleEditTemplate", "grid");
    if (adminModulePanel) adminModulePanel.style.display = "flex";
    if (darkenedSite) darkenedSite.style.display = "block";


    // Populate module editing panel with existing modules
    if (adminModulePanel) {
        adminModulePanel.replaceChildren();
        if (selectedSlot && selectedSlot.modules.length) {
            for (const module of selectedSlot.modules) {
                adminModulePanel.append(createAdminModulePanelSlot(module, eventData.isLocked));
            }
        }   
    }

    // Populate slot timing fields
    const dayOfSlotPanel = document.getElementById("dayOfSlotPanel");
    const startTimeSlotPanel = document.getElementById("startTimeSlotPanel");
    const endTimeSlotPanel = document.getElementById("endTimeSlotPanel");

    if (selectedSlot) {
        if (dayOfSlotPanel) dayOfSlotPanel.value = selectedSlot.start.split("T")[0];
        if (startTimeSlotPanel) startTimeSlotPanel.value = selectedSlot.start.slice(11, 16);
        if (endTimeSlotPanel) endTimeSlotPanel.value = selectedSlot.end.slice(11, 16);
    }
}

function createAdminModulePanelSlot(module, isLocked) {
    const modulePanelSlot = document.createElement("div");
    modulePanelSlot.className = "adminModulePanelSlot";
    modulePanelSlot.id = module.moduleID ?? "";
    
    const deleteButton = document.createElement("button");
    deleteButton.className = "deleteModuleButton deleteButton";
    deleteButton.type = "button";
    const deleteIcon = document.createElement("img");
    deleteIcon.src = "icons/delete.svg";
    deleteIcon.alt = getLocaleText("common.close");
    deleteButton.append(deleteIcon);

    const nameEntangleContainer = document.createElement("div");
    nameEntangleContainer.className = "nameEntangleContainer";
    const moduleName = document.createElement("textarea");
    moduleName.className = "moduleNamePanel inputStyle2";
    moduleName.placeholder = getLocaleText("common.moduleNamePlaceholder");
    moduleName.value = module.name ?? "";
    const entanglementCheckbox = document.createElement("input");
    entanglementCheckbox.type = "checkbox";
    entanglementCheckbox.className = "entanglementCheckbox";
    entanglementCheckbox.checked = Boolean(module.isEntangled);
    nameEntangleContainer.append(moduleName, entanglementCheckbox);

    const moduleInfo = document.createElement("textarea");
    moduleInfo.className = "moduleInfoPanel inputStyle2";
    moduleInfo.placeholder = getLocaleText("common.generalInfoPlaceholder");
    moduleInfo.value = module.additionalInfo ?? "";
    const moduleLocation = document.createElement("textarea");
    moduleLocation.className = "moduleLocationShortPanel inputStyle2";
    moduleLocation.placeholder = getLocaleText("common.shortLocationInfoPlaceholder");
    moduleLocation.value = module.locationInfoShort ?? "";
    const moduleCapacity = document.createElement("input");
    moduleCapacity.className = "moduleCapacityInput inputStyle2";
    moduleCapacity.type = "number";
    moduleCapacity.placeholder = getLocaleText("common.capacity");
    moduleCapacity.value = module.capacity ?? "";

    modulePanelSlot.append(deleteButton, nameEntangleContainer, moduleInfo, moduleLocation, moduleCapacity);

    if (isLocked) {
        const assignedUsersPanel = document.createElement("div");
        assignedUsersPanel.className = "assignedUsersPanel";
        const copyButton = document.createElement("button");
        copyButton.className = "copyUserListButton";
        const copyIcon = document.createElement("img");
        copyIcon.src = "icons/copy.svg";
        copyIcon.alt = getLocaleText("common.copy");
        copyButton.append(copyIcon);

        const assignedUsersList = document.createElement("div");
        assignedUsersList.className = "assignedUsersList";
        for (const user of module.assignedUsers ?? []) {
            const userElement = document.createElement("div");
            userElement.className = "assignedUserPanel draggable";
            userElement.draggable = true;
            userElement.dataset.userId = user.userID;
            userElement.dataset.userName = user.userName;
            userElement.textContent = user.userName;
            assignedUsersList.append(userElement);
        }
        assignedUsersPanel.append(copyButton, assignedUsersList);
        modulePanelSlot.append(assignedUsersPanel);
    }

    return modulePanelSlot;
}


function addUserDragAndDropLogic() {
    const draggableObjects = document.querySelectorAll(".draggable");
    const dropZones = document.querySelectorAll(".assignedUsersList");

    draggableObjects.forEach(draggable => {
        draggable.addEventListener("dragstart", (event) => {
            draggable.classList.add("dragging");
        });
    });
    draggableObjects.forEach(draggable => {
        draggable.addEventListener("dragend", (event) => {
            draggable.classList.remove("dragging");
            sortAssignmentLists()
        });
    });

    dropZones.forEach(dropZone => {
        dropZone.addEventListener("dragover", (event) => {
            draggedElement = document.querySelector(".dragging");
            event.preventDefault();
            if (draggedElement.classList.contains("draggable")){
                dropZone.append(draggedElement);
            }
        });
    });
}
function sortAssignmentLists(){
    const assignmentLists = document.querySelectorAll(".assignedUsersList");
    for (const list of assignmentLists){
        const userCards = Array.from(list.children);
        userCards.sort((a, b) => a.dataset.userName.localeCompare(b.dataset.userName));
        list.replaceChildren(...userCards);
    }
}
/**
 * Binds input interactions to module panel elements
 * - Auto-expands textarea height as content grows
 * - Handles close button to dismiss editing panel
 */
function bindModulePanelInteractions() {
    // Auto-expand textareas to fit content
    const textAreas = document.querySelectorAll(".moduleLocationShortPanel, .moduleInfoPanel, .moduleNamePanel");
    for (let i = 0; i < textAreas.length; i++) {
        const area = textAreas[i];
        const resizeArea = () => {
            area.style.height = "auto";
            area.style.height = area.scrollHeight + "px";
        };

        area.oninput = resizeArea;
        resizeArea();
    }

    // Handle close button clicks
    const closeWindowButtons = document.getElementsByClassName("closeModulesWindow");
    for (let i = 0; i < closeWindowButtons.length; i++) {
        closeWindowButtons[i].onclick = () => {
            if (SlotAndModuleEditPanel) SlotAndModuleEditPanel.style.display = "none";
            if (adminModulePanel) adminModulePanel.style.display = "none";
            if (darkenedSite) darkenedSite.style.display = "none";
            body.style.overflowY="auto";
            renderCalendar();
        };
    }
};

/**
 * Sets up interactions for the slot editing panel
 * Binds the "Add Module" button to create new modules in the current slot
 */
function addSlotEditingPanelLogic() {
    bindModulePanelInteractions();
    const addModuleButton = document.getElementById("addModuleButton");
    if (addModuleButton && adminModulePanel) {
        addModuleButton.onclick = async () => {
            if (eventData.isLocked){
                alert(getLocaleText("messages.unlockEventToEditModules"))
                return
            }
            const selectedSlotUUID = SlotAndModuleEditPanel.dataset.idOfSelectedSlot;
            // Create a new module on the server
            const response = await fetch(apiURL + "/api/v1/events/create/" + eventID + "/" + selectedSlotUUID + "/module", {
                method: "POST",
                credentials: "include",
                headers:{"Content-Type": "application/json"},
                body: JSON.stringify({
                    locationInfo: "",
                    generalInfo: "",
                    moduleName: "",
                    capacity:""
                })
            }); 
            const responseJson = await response.json();

            // Add the new module to the panel and eventData if creation was successful
            if (responseJson.success === true){
                const emptyModule = {
                    additionalInfo:"",
                    locationInfoShort:"",
                    moduleID: responseJson.moduleID,
                    name:"",
                    slotID:selectedSlotUUID
                }

                adminModulePanel.append(createAdminModulePanelSlot(emptyModule, false));
               eventData.slots.find(slot => slot.slotID === selectedSlotUUID).modules.push(emptyModule)
            }
            else{
                console.log("could not add module");
            }
            
            bindModulePanelInteractions();
            deleteModuleButtons()
        };
    }
    else {
        console.log("error could not find addModuleButton");
    }
};

/**
 * Renders the date row showing day names and dates
 * Calculates which dates to show based on currentWeekIndex
 * Updates month/year display
 */
function drawDateRow() {
    if (!eventData || !calendarDateRow || !calendarMonth){
        console.log("error data needed to draw the calendar is missing");
        return;
    } 
    const currentDate = new Date().toISOString().split("T")[0];

    const weekStart = getUtcWeekStart(eventData.startDate);
    console.log(weekStart.toISOString().split("T")[0]);
    weekStart.setUTCDate(weekStart.getUTCDate() + (currentWeekIndex * 7));

    // Populate each day column in the header
    for (let i = 0; i < calendarDateRow.children.length; i++) {
        const outputDate = new Date(weekStart);
        outputDate.setUTCDate(weekStart.getUTCDate() + i);
        if (outputDate.toISOString().split("T")[0] === currentDate) {
            calendarDateRow.children[i].classList.add("currentDay");
        }
        else if (calendarDateRow.children[i].classList.contains("currentDay")) {
            calendarDateRow.children[i].classList.remove("currentDay");
        }
        const dayName = document.createElement("div");
        dayName.className = "calendarDayName";
        dayName.textContent = daysOfTheWeek[i];
        const dayNumber = document.createElement("div");
        dayNumber.className = "calendarDayNumber";
        dayNumber.textContent = outputDate.getUTCDate();
        calendarDateRow.children[i].replaceChildren(dayName, dayNumber);

        // Update month display for the first day of the week
        if (i === 0) {
            const monthName = document.createElement("div");
            const fullMonthName = document.createElement("span");
            fullMonthName.className = "calendarMonthFull";
            fullMonthName.textContent = monthsOfTheYear[outputDate.getUTCMonth()];
            const shortMonthName = document.createElement("span");
            shortMonthName.className = "calendarMonthShort";
            shortMonthName.textContent = shortMonthsOfTheYear[outputDate.getUTCMonth()];
            monthName.append(fullMonthName, shortMonthName);
            const year = document.createElement("div");
            year.textContent = outputDate.getUTCFullYear();
            calendarMonth.replaceChildren(monthName, year);
        }
    }
};

/**
 * Shows or hides week navigation buttons based on current position
 * Hides "previous" button on first week
 * Hides "next" button on last week
 * Shows both buttons if there are multiple weeks
 */
function renderWeekChangeButtons() {
    const maxWeekIndex = getUtcLastWeekIndex(eventData.startDate, eventData.endDate);
    
    if (maxWeekIndex === 0){
        // Only one week - hide both buttons
        weekButtonLeft.style.display = "none";
        weekButtonRight.style.display = "none";
    }  
    else if (currentWeekIndex === 0){
        // First week - hide left button
        weekButtonLeft.style.display = "none";
        weekButtonRight.style.display = "block";
    }
    else if (currentWeekIndex === maxWeekIndex){
        // Last week - hide right button
        weekButtonLeft.style.display = "block";
        weekButtonRight.style.display = "none";
    }
    else{
        // Middle weeks - show both buttons
        weekButtonLeft.style.display = "block";
        weekButtonRight.style.display = "block";
    }      
};

function deleteModuleButtons() {
    const deleteButtons = document.getElementsByClassName("deleteModuleButton");
    if (!deleteModuleButtons.boundButtons) {
        deleteModuleButtons.boundButtons = new WeakSet();
    }

    for (const button of deleteButtons) {
        if (deleteModuleButtons.boundButtons.has(button)) {
            continue;
        }
        deleteModuleButtons.boundButtons.add(button);

        button.addEventListener("click", async event => {
            if (eventData.isLocked){
                alert(getLocaleText("messages.unlockEventToEditModules"))
                return
            }
            if (button.dataset.deleting === "true") {
                return;
            }
            button.dataset.deleting = "true";

            const selectedSlotUUID =
                SlotAndModuleEditPanel.dataset.idOfSelectedSlot;

            const selectedModuleUUID =
                event.currentTarget.parentElement.id;

            const selectedSlot = eventData.slots.find(
                slot => slot.slotID === selectedSlotUUID
            );

            try {
                const response = await fetch(
                    apiURL + "/api/v1/events/event/" +eventID + "/" +selectedSlotUUID + "/" +selectedModuleUUID,
                    {
                        method: "DELETE",
                        credentials: "include"
                    }
                );

                const responseJson = await response.json();
                console.log(responseJson);

                if (responseJson.success === true) {
                    // Remove module from local eventData
                    if (selectedSlot) {
                        selectedSlot.modules = selectedSlot.modules.filter(
                            module => module.moduleID !== selectedModuleUUID
                        );
                    }
                    populateSlotEditingPanel(selectedSlot);
                    addSlotEditingPanelLogic()
                    renderCalendar();
                    deleteModuleButtons();
                }
            } finally {
                delete button.dataset.deleting;
            }
        });
    }
}

function bindAddUserButton(){
    const addUsersButton = document.getElementById("addUsersButton")

    addUsersButton.addEventListener("click", async event => {
        const response = await fetch(apiURL + "/api/v1/users/temp/"+eventID, {
            method: "POST",
            credentials: "include",
        });
        const responseJson = await response.json();
        console.log(responseJson);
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
        showAdminPanel("userManagementTemplate", "grid");
    })
}

function bindDisableingSlotChoice(){
    const disableUserChoiceButton = document.getElementById("disableUserChoiceButton")
    const selectedSlotUUID = SlotAndModuleEditPanel.dataset.idOfSelectedSlot;
    disableUserChoiceButton.addEventListener("click", async event => {
        const response = await fetch(apiURL + "/api/v1/events/disable-user-choice/" + eventID + "/" + selectedSlotUUID, {
            method: "PATCH",
            credentials: "include",
        });
        const responseJson = await response.json();
        console.log(responseJson);
    })
}




let touchStartX = 0;
let touchEndX = 0;

document.addEventListener("touchstart", (event) => {
    touchStartX = event.changedTouches[0].screenX;
});

document.addEventListener("touchend", (event) => {
    touchEndX = event.changedTouches[0].screenX;

    const distance = touchEndX - touchStartX;

    if (distance > minSwipeDistance) {
        if (getComputedStyle(weekButtonLeft).display !== "none") {
            weekButtonLeft.click();
        }
    }
    else if (distance < -minSwipeDistance) {
        if (getComputedStyle(weekButtonRight).display !== "none") {
            weekButtonRight.click();
        }
    }
});