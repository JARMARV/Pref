import pool from "../postgre_database/database.js";
import { createAppError } from "../middlewares/app.error.js";


export const getAllOrganizations = async (req, res, next) => {
    const client = await pool.connect();
    try {
        const result = await client.query(`
            SELECT * FROM organizations 
            WHERE organization_id != $1`,
            ["11111111-1111-1111-1111-111111111111"]
        );

        return res.status(200).json({
            success: true,
            organizations: result.rows
        });
    } catch (error) {
        return next(error);
    } finally {
        if (client) {
            client.release();
        }
    }
};

export const createOrganization = async (req, res, next) => {
    const client = await pool.connect();
    const organizationName = req.params.name;
    try {
        if (!organizationName) {
            return next(createAppError("Organization name is required", 400));
        }

        const response = await client.query(`
            INSERT INTO organizations
            (organization_name) VALUES($1)
            RETURNING organization_id,organization_name`,
            [organizationName]
        );
        return res.status(200).json({success:true,message:"created new organization with name: " + organizationName, organization:response.rows[0]});
    } catch (error) {
        return next(error);
    } finally {
        if (client) {
            client.release();
        }
    }
}

export const deleteOrganization = async (req, res, next) => {
    const client = await pool.connect();
    try {
        const organizationID = req.params.organizationID;
        if (!organizationID) {
            return next(createAppError("Organization ID is required", 400));
        }
        if (organizationID === "11111111-1111-1111-1111-111111111111") {
            return next(createAppError("The default organization cannot be deleted", 403));
        }

        const response = await client.query(`
            DELETE FROM organizations
            WHERE organization_id = $1
            RETURNING organization_id, organization_name`,
            [organizationID]
        );
        if (response.rows.length === 0) {
            return next(createAppError("Organization not found", 404));
        }
        return res.status(200).json({
            success: true,
            organization: response.rows[0]
        });
    } catch (error) {
        return next(error);
    } finally {
        if (client) {
            client.release();
        }
    }
}

export const updateOrganization = async (req, res, next) => {
    const client = await pool.connect();
    try {
        const organizationID = req.params.organizationID;
        const organizationName = req.body.organizationName;
        if (!organizationID) {
            return next(createAppError("Organization ID is required", 400));
        }
        if (!organizationName || !organizationName.trim()) {
            return next(createAppError("Organization name is required", 400));
        }
        if (organizationID === "11111111-1111-1111-1111-111111111111") {
            return next(createAppError("The default organization cannot be updated", 403));
        }

        const response = await client.query(`
            UPDATE organizations
            SET organization_name = $1
            WHERE organization_id = $2
            RETURNING organization_id, organization_name`,
            [organizationName.trim(), organizationID]
        );
        if (response.rows.length === 0) {
            return next(createAppError("Organization not found", 404));
        }
        return res.status(200).json({
            success: true,
            organization: response.rows[0]
        });
    } catch (error) {
        return next(error);
    } finally {
        if (client) {
            client.release();
        }
    }
}
