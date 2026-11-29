import pool from "../postgre_database/database.js";
import solver from "javascript-lp-solver";
//creation
export const newEvent = async (req, res) => {
    const client = await pool.connect();
    try{
        // User data is already validated and attached by middleware
        const organizationID = req.user.organizationID;
        
        //adding new event to event table
        const startDate = req.body.startDate;
        const endDate = req.body.endDate;
        const eventName = req.body.eventName;
        const response = await client.query(`INSERT INTO events (organization_id, event_name, start_date, end_date) 
            VALUES($1,$2,$3::timestamp AT TIME ZONE 'Europe/Berlin',$4::timestamp AT TIME ZONE 'Europe/Berlin')
            RETURNING event_id
            `,
            [organizationID,eventName,startDate,endDate]
            
        );
        return res.status(200).json({success:true,message:"Created new event",eventID:response.rows[0].event_id})
    }catch(error){
        console.error(error);
        res.status(500).json({success:false,message:'Database error'});
    }finally{
        client.release();
    }
};

export const newSlot = async (req, res) => {
    const client = await pool.connect();
    try{
        // User data is already validated and attached by middleware
        //adding new slot to slots table
        const startDate = req.body.startDate;
        const endDate = req.body.endDate;
        const eventID = req.params.eventID;

        const result = await client.query(`INSERT INTO 
            slots (event_id, start_time, end_time) 
            VALUES($1,$2::timestamp AT TIME ZONE 'Europe/Berlin',$3::timestamp AT TIME ZONE 'Europe/Berlin')
            RETURNING slot_id
            `,
            [eventID,startDate,endDate]
        );
        
        const slotID = result.rows[0].slot_id;
        return res.status(200).json({success:true,message:"Created new Slot",slotID:slotID})

    }catch(error){
        console.error(error);
        res.status(500).json({success:false,message:'Database error'});
    }finally{
        client.release();
    }

};

export const newModule = async (req, res) => {
    const client = await pool.connect();
    try{
        // User data is already validated and attached by middleware
        //adding new module to modules table
        const slotID = req.params.slotID;
        const locationInfo = req.body.locationInfo;
        const generalInfo = req.body.generalInfo;
        const moduleName = req.body.moduleName;
        const result = await client.query(`INSERT INTO modules (slot_id, location_info, general_info, module_name) 
            VALUES($1,$2,$3,$4)
            RETURNING module_id
            `,
            [slotID,locationInfo,generalInfo,moduleName]
        );
        const moduleID = result.rows[0].module_id;
        return res.status(200).json({success:true,message:"Created new module",moduleID:moduleID})

    }catch(error){
        console.error(error);
        res.status(500).json({success:false,message:'Database error'});
    }finally{
        client.release();
    }

};

//updation
export const updateEvent = async (req,res) => {
     const client = await pool.connect();
    try{
        // User data is already validated and attached by middleware
        const eventID = req.params.eventID;
        const startDate = req.body.startDate;
        const endDate = req.body.endDate;
        const eventName = req.body.eventName;

        if (!eventID||!startDate||!endDate||!eventName){
            return res.status(400).json({ success:false, message:"missing information"})
        }
        const adminCheck = await client.query("SELECT organization_id FROM events WHERE event_id = $1",[eventID]);
        if (!adminCheck.rows[0] || !adminCheck.rows[0].organization_id){
            return res.status(403).json({success:false,message:"user is not an admin of any organization"})
        }
        if (adminCheck.rows[0].organization_id !== req.user.organizationID){
            return res.status(403).json({success:false,message:"user is not an admin of the organization that owns this event"})
        }

        const result = await client.query(`UPDATE events SET 
            start_date = $1::timestamp AT TIME ZONE 'Europe/Berlin',
            end_date = $2::timestamp AT TIME ZONE 'Europe/Berlin',
            event_name = $3
            WHERE event_id = $4
            RETURNING event_id
            `,
            [startDate,endDate,eventName,eventID]
        );
        if (result.rowCount === 0) {
            return res.status(404).json({
                success: false,
                message: "Event not found"
            });
        }
        return res.status(200).json({success:true,message:"Updated event" ,eventID: result.rows[0].event_id})

    }catch(error){
        console.error(error);
        res.status(500).json({success:false,message:'Database error'});
    }finally{
        client.release();
    }
};

export const updateSlot = async (req,res) => {
     const client = await pool.connect();
    try{
        // User data is already validated and attached by middleware
        if (! req.params.slotID || ! req.params.eventID){
            return res.status(400).json({success:false,message:"false parameters for this request"})
        };
        const slotID = req.params.slotID;
        const eventID = req.params.eventID;
        const startTime = req.body.startTime;
        const endTime = req.body.endTime;


        if (!slotID || !eventID){
            return res.status(400).json({ success:false, message:"missing information"})
        }
        const result = await client.query(`UPDATE slots SET 
            start_time = $1::timestamp AT TIME ZONE 'Europe/Berlin',
            end_time = $2::timestamp AT TIME ZONE 'Europe/Berlin'
            WHERE slot_id = $3 AND event_id = $4
            RETURNING slot_id
            `,
            [startTime,endTime,slotID,eventID]
        );
        if (result.rowCount === 0) {
            return res.status(404).json({
                success: false,
                message: "Slot not found"
            });
        }
        return res.status(200).json({success:true,message:"Updated slot" ,slotID: result.rows[0].slot_id})

    }catch(error){
        console.error(error);
        res.status(500).json({success:false,message:'Database error'});
    }finally{
        client.release();
    }
};

export const updateModule = async (req,res) =>{
    const client = await pool.connect();
    try{
        // User data is already validated and attached by middleware
        const slotID = req.params.slotID;
        const locationInfo = req.body.locationInfo;
        const generalInfo = req.body.generalInfo;
        const moduleName = req.body.moduleName;
        const moduleID = req.params.moduleID;
        let capacity = req.body.capacity;
        const isEntangled = req.body.isEntangled;
        if (!slotID || !moduleID){
            return res.status(404).json({ success:false, message:"missing information"})
        }
        if (!capacity){
            capacity = 0
        }
        const result = await client.query(`UPDATE modules SET 
            slot_id = $1,
            location_info = $2,
            general_info = $3,
            module_name= $4,
            capacity= $6,
            is_entangled = $7
            WHERE module_id = $5
            `,
            [slotID,locationInfo,generalInfo,moduleName,moduleID,capacity,isEntangled]
        );
        return res.status(200).json({success:true,message:"Updated module" ,moduleID: moduleID})

    }catch(error){
        console.error(error);
        res.status(500).json({success:false,message:'Database error'});
    }finally{
        client.release();
    }
};

export const lockEvent = async (req,res) =>{
    const eventID = req.params.eventID
    const client = await pool.connect();
    try{
        await client.query("BEGIN");
        const isLocked = await client.query(`
            SELECT * FROM events
            WHERE event_id = $1;
            `,
            [eventID]
        );
        if (!isLocked.rows[0].is_locked){

            const assignments = await assignUsersToModules(client, eventID);
            if (!assignments.success){
                await client.query("ROLLBACK");
                return res.status(400).json({success:false , message:'found no feasible assignment with the current contraints '});
            }
            if (assignments.assignments === "noUsers"){
                const result = await client.query(`
                    UPDATE events
                    SET is_locked = NOT is_locked
                    WHERE event_id = $1
                    RETURNING is_locked;
                    `,
                    [eventID]
                );
                if (result.rowCount !== 1){
                    await client.query("ROLLBACK");
                    return res.status(500).json({success:false,message:'Database error'});
                }

                await client.query("COMMIT");
                return res.status(200).json({success:true,message:"set is_locked of event to: "+ result.rows[0].is_locked + " but no users to assign were found"})
            }
            if (assignments.assignments.length < 1) {
                await client.query("ROLLBACK");
                return res.status(400).json({success: false,message: 'user assignment error'});
            }

            const values = [];
            const placeholders = [];
            assignments.assignments.forEach((assignment, i) => {
                const offset = i * 3;

                placeholders.push(
                    `($${offset + 1}, $${offset + 2}, $${offset + 3})`
                );

                values.push(
                    assignment.moduleID,
                    assignment.userID,
                    eventID,
                );
            });

            const query = `
                INSERT INTO assignments
                    (module_id, user_id, event_id)
                    VALUES ${placeholders.join(", ")}
                    ON CONFLICT (user_id, module_id)
                    DO NOTHING
                    RETURNING *
            `;

            const result = await client.query(query, values);
            if (result.rows.length !== placeholders.length){
                console.warn("something fishy with the user assignments")
            }
        }

        const result = await client.query(`
            UPDATE events
            SET is_locked = NOT is_locked
            WHERE event_id = $1
            RETURNING is_locked;
            `,
            [eventID]
        );
        if (result.rowCount !== 1){
            await client.query("ROLLBACK");
            return res.status(500).json({success:false,message:'Database error'});
        }

        await client.query("COMMIT");
        return res.status(200).json({success:true,message:"set is_locked of event to: "+ result.rows[0].is_locked})
    }catch(error){
        console.error(error);
        await client.query("ROLLBACK");
        res.status(500).json({success:false,message:'Database error'});
    }finally{
        client.release();
    }
};

export const disableUserChoiceInSlot = async (req,res) =>{
    const slotID = req.params.slotID;
    const client = await pool.connect();
    try{
        const result = await client.query(`
            UPDATE slots
            SET choice_enabled = NOT choice_enabled
            WHERE slot_id = $1
            RETURNING choice_enabled;
            `,
            [slotID]
        );
        return res.status(200).json({success:true,message:"set choice_enabled of slot to: "+ result.rows[0].choice_enabled , choiceEnabled: result.rows[0].choice_enabled})

    }catch(error){
        console.error(error);
        res.status(500).json({success:false,message:'Database error'});
    }finally{
        client.release();
    }
};

export const changeSlotAssignments = async (req,res) => {
    const { moduleIDs, assignments } = req.body ?? {};
    const { eventID, slotID } = req.params;
    const organizationID = req.user.organizationID;

    if (!Array.isArray(moduleIDs) || moduleIDs.length === 0 ||
        !Array.isArray(assignments)) {
        return res.status(400).json({
            success: false,
            message: "moduleIDs and assignments must be arrays, and moduleIDs cannot be empty"
        });
    }

    if (moduleIDs.some(id => typeof id !== "string") ||
        new Set(moduleIDs).size !== moduleIDs.length ||
        assignments.some(assignment =>
            !assignment || typeof assignment.moduleID !== "string" ||
            typeof assignment.userID !== "string"
        )) {
        return res.status(400).json({ success: false, message: "Invalid or duplicate assignment IDs" });
    }

    const assignmentModuleIDs = assignments.map(assignment => assignment.moduleID);
    const assignmentUserIDs = assignments.map(assignment => assignment.userID);
    const moduleIDSet = new Set(moduleIDs);

    if (assignmentModuleIDs.some(moduleID => !moduleIDSet.has(moduleID)) ||
        new Set(assignmentUserIDs).size !== assignmentUserIDs.length) {
        return res.status(400).json({
            success: false,
            message: "Assignments must use the selected modules and each user can only be assigned once per slot"
        });
    }

    const client = await pool.connect();
    let transactionStarted = false;
    try {
        await client.query("BEGIN");
        transactionStarted = true;

        const moduleResult = await client.query(`
            SELECT module_id, capacity
            FROM modules
            WHERE slot_id = $1
              AND module_id = ANY($2::uuid[])
            FOR UPDATE
        `, [slotID, moduleIDs]);

        if (moduleResult.rowCount !== moduleIDs.length) {
            await client.query("ROLLBACK");
            transactionStarted = false;
            return res.status(400).json({ success: false, message: "Every selected module must belong to this slot" });
        }

        const moduleByID = new Map(moduleResult.rows.map(module => [module.module_id, module]));
        if (assignments.some(assignment => !moduleByID.has(assignment.moduleID))) {
            await client.query("ROLLBACK");
            transactionStarted = false;
            return res.status(400).json({ success: false, message: "Every assignment must use a module in this slot" });
        }

        if (assignmentUserIDs.length > 0) {
            const userResult = await client.query(`
                SELECT DISTINCT u.user_id
                FROM users u
                JOIN users_in_events uie ON uie.user_id = u.user_id
                WHERE uie.event_id = $1
                  AND u.organization_id = $2
                  AND u.authorization_level = 1
                  AND u.user_id = ANY($3::uuid[])
            `, [eventID, organizationID, assignmentUserIDs]);

            if (userResult.rowCount !== new Set(assignmentUserIDs).size) {
                await client.query("ROLLBACK");
                transactionStarted = false;
                return res.status(400).json({ success: false, message: "Every assigned user must be an attendee in this event" });
            }
        }

        const assignedCountByModule = new Map();
        for (const assignment of assignments) {
            assignedCountByModule.set(
                assignment.moduleID,
                (assignedCountByModule.get(assignment.moduleID) ?? 0) + 1
            );
        }
        for (const [moduleID, assignedCount] of assignedCountByModule) {
            const capacity = Number(moduleByID.get(moduleID).capacity);
            if (capacity > 0 && assignedCount > capacity) {
                await client.query("ROLLBACK");
                transactionStarted = false;
                return res.status(400).json({ success: false, message: "An assignment exceeds its module capacity" });
            }
        }

        await client.query(`
            DELETE FROM assignments
            WHERE event_id = $2
            AND module_id = ANY($1::uuid[])
        `, [moduleIDs, eventID]);

        await client.query(`
            INSERT INTO assignments
            (module_id,user_id,event_id)
             SELECT
                module_id,
                user_id,
                $3
            FROM unnest(
                $1::uuid[],
                $2::uuid[]
            ) AS t(module_id, user_id)
            `,
            [assignmentModuleIDs,assignmentUserIDs,eventID ]
        );
        await client.query("COMMIT");
        transactionStarted = false;
        return res.status(200).json({success:true,message:""})

    } catch(error) {
        if (transactionStarted) {
            await client.query("ROLLBACK");
        }
        console.error(error);
        res.status(500).json({success:false,message:'Database error'});
    } finally {
        client.release();
    }
};



//deletion
export const deleteEvent = async (req,res) => {
    const client = await pool.connect();
    
    try{
        // User data is already validated and attached by middleware
        const eventID = req.params.eventID
        await client.query("BEGIN");

        //deletes modules of each slot in the event
        const slots = await client.query("SELECT * FROM slots WHERE event_id = $1",
        [eventID]
        )
        for(const slot of slots.rows){
            await client.query("DELETE FROM modules WHERE slot_id = $1",
            [slot.slot_id]
            )
        }
        // deletes all slots of the event
        await client.query("DELETE FROM slots WHERE event_id = $1",
        [eventID]
        )
        //deletes the event itself
        const result = await client.query("DELETE FROM events WHERE event_id = $1",
        [eventID]
        )
        //checks if the event was found and thereby deleted
        if (result.rowCount === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                success: false,
                message: "Event not found"
            });
        }

        await client.query("COMMIT");

        return res.status(200).json({
            success:true,
            message:"event deleted successfully"
        })

    }catch(error){
        await client.query("ROLLBACK");
        console.error(error);
        res.status(500).json({success:false,message:'Database error'});
    }finally{
        client.release();
    }
};

export const deleteSlot = async (req,res) => {
    const client = await pool.connect();
    try{
        // User data is already validated and attached by middleware
        const slotID = req.params.slotID

        await client.query("BEGIN");

        await client.query("DELETE FROM modules WHERE slot_id = $1",
        [slotID]
        )

        const result = await client.query("DELETE FROM slots WHERE slot_id = $1",
        [slotID]
        )
        
        if (result.rowCount === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                success: false,
                message: "Slot not found"
            });
        }

        await client.query("COMMIT");

        return res.status(200).json({
            success:true,
            message:"slot deleted successfully"
        })

    }catch(error){
        await client.query("ROLLBACK");
        console.error(error);
        res.status(500).json({success:false,message:'Database error'});
    }finally{
        client.release();
    }
};

export const deleteModule = async (req,res) => {
    const client = await pool.connect();
    try{
        // User data is already validated and attached by middleware
        const moduleID = req.params.moduleID

        const result = await client.query("DELETE FROM modules WHERE module_id = $1",
        [moduleID]
        )

        if (result.rowCount === 0) {
            return res.status(404).json({
                success: false,
                message: "module not found"
            });
        }

        return res.status(200).json({
            success:true,
            message:"module deleted successfully"
        })


    }catch(error){
        console.error(error);
        res.status(500).json({success:false,message:'Database error'});
    }finally{
        client.release();
    }
};

export const deleteAssignments = async (req,res) => {
    const moduleIDs = req.body.moduleIDs;
    const eventID = req.params.eventID;
    const client = await pool.connect();
    try{
        //check moduleIDs
        const slotIDs = await client.query(`
            SELECT DISTINCT slot_id FROM modules
            WHERE module_id = ANY($1::uuid[])`,
            [moduleIDs]
        )
        const eventCheck = await client.query(`
            SELECT DISTINCT event_id FROM slots
            WHERE slot_id = ANY($1::uuid[])`,
            [slotIDs.rows.map(row => row.slot_id)]
        )
        if (eventCheck.rows.length !== 1 || eventCheck.rows[0].event_id !== eventID){
            return res.status(400).json({success:false,message:"invalid ID's for this request"})
        }

        const result = await client.query(`
            SELECT * FROM events
            WHERE event_id = $1`,
            [eventID]
        )
        if (result.rows.length !== 1){
            return res.status(500).json({success:false, message:"Database error" })
        }
        await client.query(`
            DELETE FROM assignments 
            WHERE module_id = ANY($1 :: uuid[])
            AND event_id = $2`,
            [moduleIDs, eventID]
        )
        return res.status(200).json({success:true, message:"Deleted assignments from database" , modules:moduleIDs})

    }catch(error){
        console.error(error);
        return res.status(500).json({success:false,message:'Database error'});
    }finally{
        client.release();
    }
}

//aquisition
export const getEventJson = async (req, res)=>{
    // User data is already validated and attached by middleware
    const userID = req.user.userId;
    const authorizationLevel = req.user.authorizationLevel;
    const organizationID = req.user.organizationID;

    //checking if there is a event id
    if (!req.params.eventID){
        return res.status(400).json({success:false,message:"wrong api request"})
    };

    if (authorizationLevel !== 1 && authorizationLevel !== 2 && authorizationLevel !== 3){
        console.log("Authorization failed. Temp user tried eventData access");
        return res.status(403).json({message: "Authorization failed"});
    };
    const client = await pool.connect();
    if (authorizationLevel === 1){
        if (await checkEventAccess(client, userID, req) === false){
            console.log("Authorization failed. User not connected to event");
            return res.status(403).json({message: "Authorization failed"});
        }
    }
    const eventID = req.params.eventID;

    try{
        // get event data from database
        const result = await client.query(
            `
            SELECT
                e.event_id,
                e.start_date,
                e.end_date,
                e.organization_id,
                e.event_name,
                e.is_locked,

                s.slot_id,
                s.start_time,
                s.end_time,
                s.choice_enabled,

                m.module_id,
                m.module_name,
                m.location_info,
                m.capacity,
                m.general_info,
                m.is_entangled

            FROM events e

            LEFT JOIN slots s
                ON s.event_id = e.event_id

            LEFT JOIN modules m
                ON m.slot_id = s.slot_id


            WHERE e.event_id = $1
              AND e.organization_id = $2

            ORDER BY s.start_time,m.module_id
            `,
            [eventID,organizationID]
        );

        //convert to json format
        const moduleIDs = result.rows
            .filter(row => row.module_id !== null)
            .map(row => row.module_id);

        const assignmentsResult = await client.query(`
            SELECT 
                a.module_id,
                a.user_id,

                u.name

            FROM assignments a

            LEFT JOIN users u
                ON u.user_id = a.user_id
            
            WHERE module_id = ANY($1 :: uuid[])
            `,
            [moduleIDs]
        );

        const assignmentsByModule = new Map();
        if (req.user.authorizationLevel > 1){
            for (const assignment of assignmentsResult.rows) {
                if (!assignmentsByModule.has(assignment.module_id)) {
                    assignmentsByModule.set(assignment.module_id, []);
                }

                assignmentsByModule.get(assignment.module_id).push(
                    {userID: assignment.user_id, userName: assignment.name}            
                );
            }
        }
        const event = {
            startDate: berlinDateTime(result.rows[0].start_date),
            endDate: berlinDateTime(result.rows[0].end_date),
            eventID: result.rows[0].event_id,
            eventName: result.rows[0].event_name,
            isLocked: result.rows[0].is_locked,
            slots: []
        };
        for (const row of result.rows) {
            // Find whether this slot already exists
            let slot = event.slots.find(
                slot => slot.slotID === row.slot_id
            );
            // Create slot if necessary
            if (!slot && row.slot_id !== null) {

                slot = {
                    start: berlinDateTime(row.start_time),
                    end: berlinDateTime(row.end_time),
                    slotID: row.slot_id,
                    modules: [],
                    choiceEnabled: row.choice_enabled
                };
                event.slots.push(slot);
            }
            // Add module
            if (row.module_id !== null) {
                slot.modules.push({
                    slotID:row.slot_id,
                    locationInfoShort: row.location_info,
                    additionalInfo: row.general_info,
                    name: row.module_name,
                    moduleID: row.module_id,
                    capacity:row.capacity,
                    isEntangled:row.is_entangled,
                    assignedUsers: assignmentsByModule.get(row.module_id) ?? []
                });
            }
        }

        // return only assigned modules to the users,when the event is locked
        if (result.rows[0].is_locked && authorizationLevel === 1){
            const query = `
                SELECT * FROM assignments
                WHERE event_id = $1
                AND user_id = $2
            
            `;
            const parameters = [eventID,userID];
            const assignments = await client.query(query,parameters);

            const assignedModuleIDs = assignments.rows.map(assignment => assignment.module_id)
            //console.log(assignedModuleIDs)

            for (const slot of event.slots) {
                slot.modules = slot.modules.filter(module =>
                    assignedModuleIDs.includes(module.moduleID)
                );
            }
        };

        //return if successful
        return res.status(200).json({
            success: true,
            event: event
        });
    }catch(error){
        console.error(error);
        return res.status(500).json({success:false,message:'Database error'});
    }finally{
        client.release();
    }
};

export const getEventPref = async (req, res)=>{
    const userID = req.user.userId;
    const eventID = req.params.eventID;

    const client = await pool.connect();
    try{
        // get event data from database
        const result = await client.query(`
            SELECT 
                m.module_id,
                p.preference_value 
            FROM events e

            JOIN slots s
                ON s.event_id = e.event_id

            JOIN modules m 
                ON m.slot_id = s.slot_id

            LEFT JOIN user_preferences p
                ON p.module_id = m.module_id
                AND p.user_id = $2

            WHERE e.event_id = $1
            `,
            [eventID,userID]
        );
        const pref = result.rows
        //convert to json format
        
        return res.status(200).json({
            success: true,
            preferences: pref
        });
    }catch(error){
        console.error(error);
        return res.status(500).json({success:false,message:'Database error'});
    }finally{
        client.release();
    }
}

export const getOrganizationEvents = async (req,res)=>{

    // User data is already validated and attached by middleware
    const authorizationLevel = req.user.authorizationLevel;
    const organizationID = req.user.organizationID;
    
    if (authorizationLevel < 2){
        return res.status(403).json({message: "Authorization failed"});
    };

    const client = await pool.connect();

    try{
        const result = await client.query(`
            SELECT * FROM events
            WHERE $1 = organization_id
            `,
            [organizationID]
        )
        let response = [];
        for (const row of result.rows){
            response.push({
                eventName: row.event_name,
                eventID:row.event_id
            })
        }
        return res.status(200).json({success:true,message:"sucessfully gethered all events of the given organization",events:response})
    }catch(error){
        console.error(error);
        res.status(500).json({success:false,message:'Database error'});
    }finally{
        client.release();
    }
};

export const getEventsConnectedToUser = async (req,res) =>{
    const userID = req.user.userId
    const client = await pool.connect();

    try{
        const result = await client.query(`
            SELECT events.*
            FROM users_in_events
            JOIN events
                ON events.event_id = users_in_events.event_id
            JOIN users
                ON users.user_id = users_in_events.user_id
            WHERE users_in_events.user_id = $1
            AND events.organization_id = users.organization_id;
            `,
            [userID]   
        )

        let response = [];
        for (const row of result.rows){
            response.push({
                eventName: row.event_name,
                eventID:row.event_id
            })
        }
        return res.status(200).json({success:true,message:"gathered all events connected to the requesting user", events:response})
    }catch(error){
        console.error(error);
        res.status(500).json({success:false,message:'Database error'});
    }finally{
        client.release();
    }
};

//function to do some timezone magic
function berlinDateTime(utcString) {
    const date = new Date(utcString);

    const parts = new Intl.DateTimeFormat("sv-SE", {
        timeZone: "Europe/Berlin",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
    }).formatToParts(date);

    const get = type => parts.find(p => p.type === type).value;

    return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}
// checks if the requested event is connected to the user in the users_in_events table and return true or false
async function checkEventAccess(client, userID, req){
    const result = await client.query(
        "SELECT * FROM users_in_events WHERE user_id = $1",
        [userID]
    );
    for (const row of result.rows){
        if (row.event_id === req.params.eventID){
            return true;
        }
    }
    return false;
}

async function getUserPreferenceData(client, eventID) {

    const pref = await client.query(`
        SELECT 
            m.module_id,
            p.preference_value,
            p.user_id,
            s.slot_id
        FROM events e

        JOIN slots s
            ON s.event_id = e.event_id

        JOIN modules m 
            ON m.slot_id = s.slot_id

        LEFT JOIN user_preferences p
            ON p.module_id = m.module_id

        WHERE e.event_id = $1
    `, [eventID]);

    const slotsAndModules = await client.query(`
        SELECT 
            m.capacity,
            m.module_id,
            m.module_name,
            m.is_entangled,
            s.slot_id
        FROM events e
        
        JOIN slots s
            ON s.event_id = e.event_id
        
        LEFT JOIN modules m 
            ON m.slot_id = s.slot_id

        WHERE e.event_id = $1
    `, [eventID]);

    const userIDResult = await client.query(`
        SELECT u.user_id
        FROM users u
        JOIN users_in_events uie
            ON uie.user_id = u.user_id
        WHERE uie.event_id = $1 AND u.authorization_level = 1
    `, [eventID]);

    const userIDs = userIDResult.rows.map(row => row.user_id);

    const slotIDs = [
        ...new Set(
            slotsAndModules.rows.map(row => row.slot_id)
        )
    ];

    const preferenceMap = new Map(
        pref.rows
            .filter(row => row.user_id !== null)
            .map(row => [
                `${row.user_id}:${row.module_id}`,
                row.preference_value
            ])
    );

    const modulesBySlot = new Map();
    for (const module of slotsAndModules.rows) {
        if (module.module_id === null) continue;
        if (!modulesBySlot.has(module.slot_id)) {
            modulesBySlot.set(module.slot_id, []);
        }
        modulesBySlot.get(module.slot_id).push(module);
    }

    // Create users
    const users = userIDs.map(userID => {
        // Create slots for this user
        const slots = slotIDs.map(slotID => ({
            slotID: slotID,
            // Find all modules belonging to this slot
            modules: (modulesBySlot.get(slotID) ?? [])
                .map(module => {
                    // Look up this user's preference for this module
                    const preference = preferenceMap.get(
                        `${userID}:${module.module_id}`
                    );
                    return {
                        moduleID: module.module_id,
                        preference: preference ?? 0,
                        capacity: module.capacity,
                        moduleName: module.module_name,
                        isEntangled: module.is_entangled
                    };
                })
        }));
        return {
            userID: userID,
            slots: slots
        };
    });

   
    return(users);
}


const BALANCE_PENALTY_WEIGHT = 5;
async function assignUsersToModules(client, eventID) {

    const userData = await getUserPreferenceData(client, eventID);

    let entangledFamilys = {};
    if (userData.length === 0) {
        return{success: true,assignments:"noUsers"};
    };
    for (const slot of userData[0].slots) {
        for (const module of slot.modules) {
            if (!module.isEntangled) {continue;}

            if (module.moduleName in entangledFamilys) {
                entangledFamilys[module.moduleName].push(module.moduleID);
            }
            else {
                entangledFamilys[module.moduleName] = [module.moduleID];
            }
        }
    }

    const satisfactionModel = buildSatisfactionModel(userData,entangledFamilys);

    const satisfactionMaxxing = solver.Solve(satisfactionModel);

    if (!satisfactionMaxxing.feasible) {
        return {success: false,assignments: []};
    }

    const {fairnessModel,variableMap} = buildFairnessModel(userData,0.9,satisfactionMaxxing.result,entangledFamilys);

    const fairnessMaxxing = solver.Solve(fairnessModel);

    if (!fairnessMaxxing.feasible) {
        return {success: false,assignments: []};
    }

    const assignments =Object.entries(fairnessMaxxing)
            .filter(([key, value]) =>
                value === 1 &&
                variableMap.has(key)
            )
            .map(([key]) =>
                variableMap.get(key)
            );
    return {success: true,assignments:assignments};
}

/*
 * Creates the soft-balance groups.
 *
 * There are two types of groups:
 *
 * 1. Every slot:
 *      All modules with capacity 0 should
 *      share the remaining users equally.
 *
 * 2. Every entangled family:
 *      All modules with capacity 0 in that family
 *      should share the remaining family users equally.
 *
 * The resulting deviation is only PENALIZED.
 * It is not a hard constraint.
 */
function buildSoftBalanceGroups(users, entangledFamilys) {
    const groups = [];
    /*
     * Map module IDs to module objects.
     * This lets us find the modules belonging
     * to entangled families.
     */
    const moduleByID = new Map();
    for (const slot of users[0].slots) {
        for (const module of slot.modules) {
            moduleByID.set(
                module.moduleID,
                module
            );
        }
    }

    for (const slot of users[0].slots) {
        const softModules =
            slot.modules.filter(
                module => Number(module.capacity) === 0
            );
        if (softModules.length === 0) {
            continue;
        }

        const hardCapacity =
            slot.modules
                .filter(
                    module => Number(module.capacity) > 0
                )
                .reduce(
                    (sum, module) =>
                        sum + Number(module.capacity),
                    0
                );

        /*
         * These are the users which would have
         * to go to soft-capacity modules if all
         * hard capacities were filled.
         */
        const remainingUsers = Math.max(0,users.length - hardCapacity);

        const targetPerModule = remainingUsers / softModules.length;

        groups.push({
            groupID: `slot_${slot.slotID}`,

            modules: softModules.map(module => ({
                moduleID: module.moduleID,
                target: targetPerModule
            }))
        });
    }

    for (
        const [familyName, moduleIDs]
        of Object.entries(entangledFamilys)
    ) {
        const familyModules =
            moduleIDs
                .map(moduleID =>
                    moduleByID.get(moduleID)
                )
                .filter(Boolean);

        const softModules =
            familyModules.filter(
                module => Number(module.capacity) === 0
            );

        /*
         * No soft modules -> nothing to balance.
         */
        if (softModules.length === 0) {
            continue;
        }

        /*
         * Sum HARD capacities in the family.
         */
        const hardCapacity = familyModules.filter(module => Number(module.capacity) > 0)
                .reduce(
                    (sum, module) =>
                        sum + Number(module.capacity),
                    0
                );

        const remainingUsers = Math.max(0,users.length - hardCapacity);
        const targetPerModule = remainingUsers / softModules.length;

        groups.push({
            groupID: `family_${familyName}`,

            modules: softModules.map(module => ({
                moduleID: module.moduleID,
                target: targetPerModule
            }))
        });
    }

    return groups;
}

function buildSatisfactionModel(users,entangledFamilys) {
    const model = {
        optimize: "satisfaction",
        opType: "max",
        constraints: {},
        variables: {},
        binaries: {}
    };

    for (const user of users) {
        for (const name of Object.keys(entangledFamilys)) {
            const entangledFamilyConstraint =`user_${user.userID}_moduleFamily_${name}`;
            model.constraints[entangledFamilyConstraint] = {equal: 1};
        }

        for (const slot of user.slots) {
            if (slot.modules.length === 0) {
                continue;
            }

            const userSlotConstraint =`user_${user.userID}_slot_${slot.slotID}`;

            model.constraints[userSlotConstraint] = {equal: 1};

            for (const module of slot.modules) {
                const variableName =`${user.userID}_${slot.slotID}_${module.moduleID}`;

                /*
                 * Binary decision variable.
                 */

                model.variables[variableName] = {satisfaction:module.preference ?? 3};
                model.binaries[variableName] = 1;
                /*
                 * User / slot constraint.
                 */

                model.variables[variableName][
                    userSlotConstraint
                ] = 1;
                /*
                 * ------------------------------------------------
                 * HARD CAPACITY
                 * ------------------------------------------------
                 *
                 * capacity > 0:
                 *     real maximum
                 *
                 * capacity === 0:
                 *     SOFT capacity -> no hard constraint
                 */

                if (Number(module.capacity) > 0) {

                    const capacityConstraint =
                        `capacity_${slot.slotID}_${module.moduleID}`;

                    if (!model.constraints[capacityConstraint]) {
                        model.constraints[capacityConstraint] = {
                            max: Number(module.capacity)
                        };
                    }

                    model.variables[variableName][
                        capacityConstraint
                    ] = 1;
                }


                /*
                 * ------------------------------------------------
                 * ENTANGLEMENT
                 * ------------------------------------------------
                 */

                if (
                    module.moduleName &&
                    entangledFamilys[module.moduleName] &&
                    module.isEntangled
                ) {
                    const familyConstraint =
                        `user_${user.userID}_moduleFamily_${module.moduleName}`;

                    model.variables[variableName][
                        familyConstraint
                    ] = 1;
                }
            }
        }
    }
    return model;
}

function buildFairnessModel(users,fairnessFactor,maxSatisfaction,entangledFamilys,balancePenaltyWeight) {

    const avgSatisfaction = maxSatisfaction / users.length;
    const variableMap =new Map();
    const model = {
        optimize: "unfairness",
        opType: "min",

        constraints: {},
        variables: {},
        binaries: {}
    };

    model.constraints.minimumTotalSatisfaction = {min: maxSatisfaction * fairnessFactor};

    for (const user of users) {
        for (const name of Object.keys(entangledFamilys)) {

            const entangledFamilyConstraint =
                `user_${user.userID}_moduleFamily_${name}`;

            model.constraints[entangledFamilyConstraint] = {
                equal: 1
            };
        }
    

        const positiveDeviation =`positiveDeviation_${user.userID}`;

        model.constraints[positiveDeviation] = {max: avgSatisfaction};

        const negativeDeviation = `negativeDeviation_${user.userID}`;

        model.constraints[negativeDeviation] = {max: -avgSatisfaction};
        /*
         * Absolute deviation variable.
         *
         * This becomes:
         *
         * |userSatisfaction - average|
         */
        const deviationVariable = `deviation_${user.userID}`;

        model.variables[deviationVariable] = {
            /*
             * Normal user fairness penalty.
             */
            unfairness: 1,

            /*
             * Deviation constraints.
             */
            [positiveDeviation]: -1,
            [negativeDeviation]: -1
        };

        /*
         * ------------------------------------------------
         * USER SLOTS / MODULES
         * ------------------------------------------------
         */

        for (const slot of user.slots) {

            if (slot.modules.length === 0) {
                continue;
            }

            const userSlotConstraint =
                `user_${user.userID}_slot_${slot.slotID}`;

            model.constraints[
                userSlotConstraint
            ] = {
                equal: 1
            };

            for (const module of slot.modules) {

                const variableName = `${user.userID}_${slot.slotID}_${module.moduleID}`;
                const preference = module.preference ?? 0;


                /*
                 * Decision variable.
                 */

                model.variables[variableName] = {

                    /*
                     * Keeps total satisfaction >=
                     * required minimum.
                     */
                    minimumTotalSatisfaction:
                        preference,

                    /*
                     * User fairness.
                     */
                    [positiveDeviation]:
                        preference,

                    [negativeDeviation]:
                        -preference,

                    /*
                     * One module per slot.
                     */
                    [userSlotConstraint]: 1
                };

                model.binaries[variableName] = 1;
                /*
                 * ------------------------------------------------
                 * HARD CAPACITY
                 * ------------------------------------------------
                 */

                if (Number(module.capacity) > 0) {

                    const capacityConstraint =
                        `capacity_${slot.slotID}_${module.moduleID}`;

                    if (
                        !model.constraints[
                            capacityConstraint
                        ]
                    ) {

                        model.constraints[
                            capacityConstraint
                        ] = {
                            max: Number(module.capacity)
                        };
                    }

                    model.variables[variableName][
                        capacityConstraint
                    ] = 1;
                }


                /*
                 * Needed later to extract assignments
                 * from the solver result.
                 */

                variableMap.set(
                    variableName,
                    {
                        userID: user.userID,
                        moduleID: module.moduleID
                    }
                );
                /*
                 * ------------------------------------------------
                 * ENTANGLEMENT
                 * ------------------------------------------------
                 */

                if (module.moduleName && entangledFamilys[module.moduleName] && module.isEntangled) {
                    const familyConstraint =
                        `user_${user.userID}_moduleFamily_${module.moduleName}`;

                    model.variables[variableName][
                        familyConstraint
                    ] = 1;
                }
            }
        }
    }
    /*
     * ------------------------------------------------
     * SOFT CAPACITY BALANCING
     * ------------------------------------------------
     */
    const softBalanceGroups = buildSoftBalanceGroups(
            users,
            entangledFamilys
        );

    /*
     * For every soft-capacity module we create:
     *
     *     deviation >= actual - target
     *     deviation >= target - actual
     *
     * Therefore:
     *
     *     deviation = |actual - target|
     *
     * This deviation is NOT a hard limit.
     * It simply adds a penalty to the objective.
     */

    const balanceConstraintsByModule = new Map();

    for (let groupIndex = 0; groupIndex < softBalanceGroups.length; groupIndex++) {
        const group = softBalanceGroups[groupIndex];

        for (const moduleInfo of group.modules) {

            const moduleID =moduleInfo.moduleID;
            const target =moduleInfo.target;

            const upperConstraint =`balanceUpper_${groupIndex}_${moduleID}`;
            const lowerConstraint =`balanceLower_${groupIndex}_${moduleID}`;
            /*
             * actual - deviation <= target
             */
            model.constraints[
                upperConstraint
            ] = {
                max: target
            };
            /*
             * -actual - deviation <= -target
             */
            model.constraints[
                lowerConstraint
            ] = {
                max: -target
            };
            /*
             * The deviation variable is continuous.
             *
             * javascript-lp-solver variables are non-negative
             * by default, so deviation cannot become negative.
             */
            const balanceDeviationVariable =
                `balanceDeviation_${groupIndex}_${moduleID}`;

            model.variables[
                balanceDeviationVariable
            ] = {
                /*
                 * Add the balance penalty to the same
                 * objective as user unfairness.
                 */
                unfairness:
                    balancePenaltyWeight,

                /*
                 * actual - deviation <= target
                 */
                [upperConstraint]: -1,

                /*
                 * -actual - deviation <= -target
                 */
                [lowerConstraint]: -1
            };
            /*
             * A module can participate in more than one
             * balance group:
             *
             * e.g.:
             *
             *     slot balancing
             *     +
             *     entangled-family balancing
             */

            if (
                !balanceConstraintsByModule.has(moduleID)
            ) {
                balanceConstraintsByModule.set(
                    moduleID,
                    []
                );
            }
            balanceConstraintsByModule
                .get(moduleID)
                .push({
                    upperConstraint,
                    lowerConstraint
                });
        }
    }
    /*
     * Add the module-count coefficients to the
     * assignment variables.
     */

    for (const user of users) {
        for (const slot of user.slots) {
            for (const module of slot.modules) {

                const variableName =
                    `${user.userID}_${slot.slotID}_${module.moduleID}`;

                const balanceConstraints =
                    balanceConstraintsByModule.get(
                        module.moduleID
                    );

                if (!balanceConstraints) {
                    continue;
                }

                for (const balanceConstraint of balanceConstraints) {

                    model.variables[variableName][
                        balanceConstraint.upperConstraint
                    ] = 1;

                    model.variables[variableName][
                        balanceConstraint.lowerConstraint
                    ] = -1;
                }
            }
        }
    }
    return {
        fairnessModel: model,
        variableMap: variableMap
    };
}
