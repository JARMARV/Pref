import pool from "../postgre_database/database.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { JWT_SECRET, JWT_EXPIRES_IN ,TEMP_USER_DELETION_INTERVAL} from "../config/env.js";

export const getAllUsers = async (req, res) => {
    const client = await pool.connect();
    try{
        const organizationId = req.params.organizationID;
        const authlevelPos = (req.user.authorizationLevel - 1);
        const authlevelNeg = (authlevelPos * (-1));
        const users = await client.query(`
            SELECT name,user_id,organization_id,authorization_level FROM users
            WHERE organization_id = $1
            AND authorization_level IN ($2,$3)
            `,
            [organizationId,authlevelPos,authlevelNeg]
        );
        res.json(users.rows);

    }catch(error){
        console.error(error);
        res.status(500).send('Database error');
    }finally{
        client.release();
    }
}

export const newTempUser = async (req, res) => {
    const client = await pool.connect();

    const reqID = req.params.ID;
    const organizationID = req.user?.organizationID;


    try {
        // Ownership check
        if (req.user.authorizationLevel === 2) {
            if (!reqID || !organizationID) {
                return res.status(400).json({ message: "Missing event or organization" });
            }
            
            const result = await pool.query(
                `SELECT 1 FROM events
                    WHERE event_id = $1 AND organization_id = $2`,
                [reqID, organizationID]
            );

            if (result.rowCount === 0) {
                return res.status(404).json({ message: "Event not found" });
            }
        } else if (req.user.authorizationLevel === 3) {
            if (!reqID) {
                return res.status(400).json({ message: "Missing organization" });
            }
        }
        // User data is already validated and attached by middleware
        const reqAuthLevel = req.user.authorizationLevel;
        let organizationID = "";
        if (reqAuthLevel === 3){organizationID = req.params.ID;}
        else{organizationID = req.user.organizationID;};

        let userName;
        while (true) {
            userName = generateRandomString(8);

            const password = generateRandomString(12);
            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash(password, salt);

            const authorizationLevel = 1 - reqAuthLevel ;
            if(!organizationID){
                return res.status(400).json({success:false , message:"no organization id"})
            };
            try {
                await client.query("BEGIN");
                const result = await client.query(
                    `
                    INSERT INTO users
                    (name, password_hash, organization_id, authorization_level, expires_at)
                    VALUES ($1, $2, $3, $4, NOW() + $5::interval)
                    RETURNING user_id,password_id;
                    `,
                    [
                        userName,
                        hashedPassword,
                        organizationID,
                        authorizationLevel,
                        TEMP_USER_DELETION_INTERVAL
                    ]
                );
                const userID = result.rows[0].user_id;
                const passwordID = result.rows[0].password_id;
                if (authorizationLevel === -1){
                    const eventID = req.params.ID;
                    await client.query(
                        `
                        INSERT INTO users_in_events (user_id, event_id)
                        VALUES($1, $2);
                        `,
                        [
                            userID,
                            eventID
                        ]
                    )
                }
                const orgNameQuery = await client.query(`
                    SELECT organization_name FROM organizations 
                    WHERE organization_id = $1
                    `,
                    [organizationID]
                )
                const orgName = orgNameQuery.rows[0].organization_name
                await client.query("COMMIT");
                res.status(201).json({
                    success: true,
                    message: "Temporary user created successfully",
                    userName: userName,
                    password: password,
                    passwordID: passwordID,
                    userID: userID,
                    organizationName: orgName
                });
                break;

            } catch (error) {
                await client.query("ROLLBACK");
                if (error.code === "23505") {
                    continue;
                }
                throw error;
            }
        }

    } catch(error) {
        console.error(error);
        return res.status(500).json({message:"Database error"});

    } finally {
        client.release();
    }
};

export const newUser = async (req, res) => {
    const client = await pool.connect();
    // check for valid token in the request cookies
    let transactionStarted = false;
    try{
        // User data is already validated and attached by middleware
        const userID = req.user.userId;
        const organizationID = req.user.organizationID;
        const tempAuthLevel = req.user.authorizationLevel;
        const newUserName = req.body.name;
        const newUserPassword = req.body.password;

        if(!newUserName || !newUserPassword){
            return res.status(400).json({message: "Missing username or password"});
        };

        const salt = await bcrypt.genSalt(10);
        const newHashedPassword = await bcrypt.hash(newUserPassword, salt);
        const existing = await client.query(`SELECT * FROM users WHERE name = $1 AND organization_id = $2`,
            [newUserName, organizationID]
        );

        if (existing.rows.length > 0) {
            return res.status(409).json({
                message: "Username already exists"
            });
        };
        
        await client.query("BEGIN");
        transactionStarted = true;
        const newAuthLevel = tempAuthLevel*(-1);
        console.log(newUserName,newHashedPassword,newAuthLevel,userID,organizationID)
        const result = await client.query(`UPDATE users
            SET name = $1, 
            password_hash = $2, 
            authorization_level = $3,
            expires_at = NULL
            WHERE user_id = $4 AND organization_id = $5 AND authorization_level < 0
            RETURNING user_id`,
            [newUserName,newHashedPassword,newAuthLevel,userID,organizationID]
        );
        if (result.rowCount !== 1) {
            throw new Error("Temporary user not found");
        }
        await client.query("COMMIT");
        transactionStarted = false;
        const token = jwt.sign({
            userName: newUserName,
            userId: userID,
            authorizationLevel: newAuthLevel,
            organizationID: organizationID},
            JWT_SECRET,
            { expiresIn: JWT_EXPIRES_IN }
        );
        res.cookie("token",token,{
            httpOnly: true, 
            path: "/",
            secure: false, // Set to true in production
            sameSite: "lax", // Set to "strict" in production
            maxAge: 1000 * 60 * 60 * 24
        });
        return res.status(200).json({
            message: "User successfully created and signed in",
            success: true,   
            userAuth: newAuthLevel
        });
    }catch(error){
        if (transactionStarted) {
            await client.query("ROLLBACK");
        }
        if (error.code === "23505") {
            return res.status(409).json({
                message: "Username already exists"
            });
        }
        console.error(error);
        return res.status(500).send('Database error');
    }finally{
        client.release();
    }
}

//deletes the users given in the request selectedUsers array from the database
export const deleteUsers = async (req,res) => {
    const {selectedUsers} = req.body;
    if (!Array.isArray(selectedUsers) || selectedUsers.length === 0) {
        return res.status(400).json({
            success: false,
            message: "No users selected"
        });
    }
    const maxDeletionLevelPos = req.user.authorizationLevel - 1;
    const maxDeletionLevelNeg = maxDeletionLevelPos * (-1);
    console.log(selectedUsers,req.user.organizationID,maxDeletionLevelPos,maxDeletionLevelNeg);
    let organizationID ="";
    if (maxDeletionLevelPos === 1){
        organizationID = req.user.organizationID;
    }
    else if (maxDeletionLevelPos === 2){
        organizationID = req.params.organizationID;
    }

    const client = await pool.connect();

    try{
        const result = await client.query(
            `
            DELETE FROM users
            WHERE user_id = ANY($1::uuid[])
            AND organization_id = $2
            AND authorization_level BETWEEN $4 AND $3
            RETURNING user_id;
            `,
            [selectedUsers,organizationID,maxDeletionLevelPos,maxDeletionLevelNeg]
        );
        if (result.rowCount !== selectedUsers.length) {
            return res.status(200).json({
                success: false,
                message: `couldnt delete ${selectedUsers.length - result.rowCount} user/s`
            });
        }
        return res.status(200).json({success:true, message:"deleted users from database"});


    }catch(error){
        console.error(error);
        return res.status(500).send('Database error');
    }finally{
        client.release();
    }
}

//returns all users in a specified event to the client
export const getEventUsers = async (req, res) => {
    const client = await pool.connect();

    try {
        const eventId = req.params.eventID;

        const authlevelPos = req.user.authorizationLevel - 1;
        const authlevelNeg = authlevelPos * (-1);

        const users = await client.query(`
            SELECT name, user_id, organization_id, authorization_level
            FROM users
            WHERE user_id IN (
                SELECT user_id
                FROM users_in_events
                WHERE event_id = $1
            )
            AND authorization_level IN ($2, $3)
        `, [eventId, authlevelPos, authlevelNeg]);

        return res.status(200).json({ users: users.rows });

    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: "Database error" });

    } finally {
        client.release();
    }
};

export const savePref = async (req,res) => { //saves the user preference to database using a list of json objects called userPref which contains pref value and module id
    const {userId} = req.user;
    let {userPref} = req.body;
    const {eventID} = req.params;
    let moduleIDs = [];
    let preferenceValues = [];
    if (!Array.isArray(userPref)) {
        return res.status(400).json({
            success: false,
            message: "userPref must be an array"
        });
    }
    const client = await pool.connect();

    try {
        const moduleIdValidationQuery = await client.query( `
            SELECT m.module_id FROM modules m
            JOIN slots s ON m.slot_id = s.slot_id
            WHERE m.module_id = ANY($1::uuid[]) AND s.event_id = $2`,
            [userPref.map(pref => pref.moduleID), eventID]);
    
        if (moduleIdValidationQuery.rows.length !== userPref.length) {
            return res.status(400).json({
                success: false,
                message: "One or more moduleIDs are invalid for the given eventID"
            });
        }
        
        const result = await client.query(`
            SELECT m.module_id
            FROM events e
            JOIN slots s ON e.event_id = s.event_id
            JOIN modules m ON s.slot_id = m.slot_id
            WHERE s.choice_enabled = false AND e.event_id = $1
            `,[eventID]);
        console.log(userPref);

        for (const row of result.rows) {
            const index = userPref.findIndex(pref => pref.moduleID === row.module_id);
            if (index !== -1) {
                userPref[index].preferenceValue = 3;
            }
        }
        for (const row of result.rows) {

        }
        


        for (const { moduleID, preferenceValue } of userPref) {
            moduleIDs.push(moduleID);
            preferenceValues.push(preferenceValue);
        }


        await client.query(`
            INSERT INTO user_preferences (user_id, module_id, preference_value)
            SELECT $1,module_id,preference_value
            FROM unnest($2::uuid[], $3::integer[])
            AS t(module_id, preference_value)
            ON CONFLICT (user_id, module_id)
            DO UPDATE SET preference_value = EXCLUDED.preference_value
            `,
            [userId,moduleIDs,preferenceValues]
        )

        return res.status(200).json({success:true,message:"updated the preference settings of the user"+ userId})

    } catch(error) {
        console.error(error);
        return res.status(500).json({message:"Database error"});

    } finally {
        client.release();
    }
}

export const getAssignedUsers = async (req, res) => {
    const eventID = req.params.eventID;
    const slotID = req.params.slotID;
    const moduleID = req.params.moduleID;
    const client = await pool.connect();

    try {
        const userResult = await client.query(`
            SELECT u.name
            FROM assignments a
            JOIN users u
                ON u.user_id = a.user_id
            JOIN modules m
                ON m.module_id = a.module_id
            WHERE a.module_id = $1
                AND m.slot_id = $2
                AND a.event_id = $3
        `, [moduleID, slotID, eventID]);
        
        const users = userResult.rows.map(row => row.name)

        return res.status(200).json({success: true,assignedUsers: users});

    } catch (error) {

        console.error(error);
        return res.status(500).json({success: false,message: "Database error"});

    } finally {
        client.release();
    }
};

export const newUserPassword = async (req, res) => {

    const userID = req.params.userID;
    const reqUserID = req.user.userId;

    if (!userID || !reqUserID){
        return res.status(400).json({success: false, message: "Missing userID"});
    }

    const client = await pool.connect();
    try {
        if (req.user.authorizationLevel < 3){
            const userOrg = await client.query(`SELECT organization_id FROM users WHERE user_id = $1`,[userID]);
            const reqUserOrg = await client.query(`SELECT organization_id FROM users WHERE user_id = $1`,[reqUserID]);
            if (userOrg.rows[0].organization_id !== reqUserOrg.rows[0].organization_id) {
                return res.status(403).json({success: false, message: "Access denied"});
            }
        }



        const userquery = await client.query(`
            SELECT * FROM users
            WHERE user_id = $1`,
            [userID]
        )

        if (!userquery.rows[0]){
            return res.status(404).json({success: false});
        };
        if ((req.user.authorizationLevel - 1) < userquery.rows[0].authorization_level){
            return res.status(403).json({success: false});
        };

        const organizationID = userquery.rows[0].organization_id;
        
        const password = generateRandomString(12);
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        await client.query(`
            UPDATE users 
            SET password_hash = $1,
                password_id = $3
            WHERE user_id = $2
        `,
        [hashedPassword, userID, crypto.randomUUID()]);

        const orgNameQuery = await client.query(`
            SELECT organization_name FROM organizations 
            WHERE organization_id = $1
            `,
            [organizationID]
        );
        const orgName = orgNameQuery.rows[0].organization_name;
        return res.status(200).json({
            success: true,
            password:password,
            userName: userquery.rows[0].name,
            password: password,
            passwordID: userquery.rows[0].password_id,
            userID: userID,
            organizationName: orgName
        });

    } catch (error) {

        console.error(error);
        return res.status(500).json({success: false,message: "Database error"});

    } finally {
        client.release();
    }
}

export const getUserPasswordID = async (req, res) => {
    const userID = req.params.userID;
    const reqUserID = req.user.userId;
    if (!userID || !reqUserID){
        return res.status(400).json({success: false, message: "Missing userID"});
    }
    const client = await pool.connect();
    try{
        if (req.user.authorizationLevel < 3){
            const userOrg = await client.query(`SELECT organization_id FROM users WHERE user_id = $1`,[userID]);
            const reqUserOrg = await client.query(`SELECT organization_id FROM users WHERE user_id = $1`,[reqUserID]);
            if (userOrg.rows[0].organization_id !== reqUserOrg.rows[0].organization_id) {
                return res.status(403).json({success: false, message: "Access denied"});
            }
        }

        const result = await client.query(`SELECT password_id,authorization_level FROM users WHERE user_id = $1`,[userID]);
        if (result.rows.length === 0) {
            return res.status(404).json({success: false, message: "User not found"});
        }
        if (req.user.authorizationLevel <= result.rows[0].authorization_level) {
            return res.status(403).json({success: false});
        }
        return res.status(200).json({success: true, passwordID: result.rows[0].password_id});
    } catch (error) {

        console.error(error);
        return res.status(500).json({success: false,message: "Database error"});

    } finally {
        client.release();
    }
}


//generates a random string of specified length with the characters in "chars"
function generateRandomString(length) {
    const chars =
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    let password = "";

    for (let i = 0; i < length; i++) {
        password += chars[Math.floor(Math.random() * chars.length)];
    }

    return password;
}
