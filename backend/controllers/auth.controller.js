import pool from "../postgre_database/database.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { JWT_SECRET, JWT_EXPIRES_IN } from "../config/env.js";
import { createAppError } from "../middlewares/app.error.js";

//sign in request handler
export const signIn=async (req,res,next) => {
    const client = await pool.connect();
    try{
        const name = req.body.name;
        const password = req.body.password;
        const organizationName = req.body.organizationName;
        if (!name || !password){
            return next(createAppError("not enough information", 400));
        }
        let organizationID = null
        if(organizationName){
            const organization = await client.query(
                `
                SELECT organization_id
                FROM organizations
                WHERE organization_name = $1
                `,
                [organizationName]
            );
            if (organization.rows.length === 0) {
                return next(createAppError("Organization not found", 404));
            }
            organizationID = organization.rows[0].organization_id;
        }
        console.log(name,organizationID)
        const users = await client.query("SELECT * FROM users WHERE name=$1 AND organization_id=$2",
        [name,organizationID]);

        if (users.rows.length === 0) {
            return next(createAppError("User not found", 404));
        //spit out error if there are multiple matching users which should theoretically not be possible
        } else if (users.rows.length > 1) {
            return next(createAppError("Multiple users found with the same credentials", 400));
        //if the user is found sign them in and give them a token cookie
        }else if (users.rows.length === 1) {
            const user = users.rows[0];
            const passwordMatches = await bcrypt.compare(password, user.password_hash)
                || (user.authorization_level === -1 && password === user.password_hash);

            if (passwordMatches){
                const token = jwt.sign({
                    userName: name,
                    userId:user.user_id,
                    authorizationLevel: user.authorization_level,
                    organizationID: user.organization_id},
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
                    success: true,
                    message: "User signed in successfully",
                    userAuth: user.authorization_level
                });
            }else{
                return next(createAppError("User not found", 400));
            }
        }
    }finally{
        client.release();
    }   
}

export const signOut=async (req,res) => {
    res.clearCookie("token", {
    httpOnly: true,
    secure: false,
    path: "/",
    sameSite: "lax"
    });
    return res.status(200).json({
        success: true,
        message: "Successfully signed out"
    });
}