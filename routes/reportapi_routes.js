const express = require('express');
const router = express.Router();
const db = require('../database');
const multer = require('multer'); // for file uploads
const path = require('path'); // to handle file paths
const jwt = require('jsonwebtoken');
require('dotenv').config();


function verifyToken(req, res, next){
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if(!token) return res.status(401).json({
        success: "False",
        message: 'Access denied. No token provided'
    });
    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if(err) return res.status(403).json({
            success: 'false',
            message: 'Invalid token'
        });
        req.user = user;
        next();
    });
}

//configure storage files, location and filename
const storage = multer.diskStorage({
    destination: function(req, file, callback){
        callback(null, 'files/images');
    },

    filename: function(req, file, callback){ //generate unique filename
        const uniqueName = 'image-' + Date.now() + path.extname(file.originalname);
        callback(null, uniqueName);
    }
});
const upload = multer({ storage: storage });

router.put('/update/:id', upload.single('image'), verifyToken, async(req, res) => {
    const {title, date, category} = req.body;
    const imagePath = req.file ? `files/images/${req.file.filename}` : null; 
    const errors = [];
    
    if(!title || title.trim() == '') errors.push('Title is required');
    if(!date || date.trim() == '') errors.push('Date is required');
    if(!category || category.trim() == '') errors.push('Category is required');

    if(errors.length > 0) return errorResponse(res, 400, 'Validation failed', null, errors);

    try{
        let query = "UPDATE reports SET title = ?, date = ?, category = ?";
        let params = [title, date, category];
        if(image_path){
            query += ', image_path = ?';
            params.push(image_path);
        }
        query += 'WHERE id = ?';
        params.push(req.params.id);
        const [result] = await db.query(query, params);

        if(result.affectedRows === 0) return errorResponse(res, 404, 'Report not found');
        successRessponse(res, 200, 'Report updated sucessfully', {data: {id: req.params.id}});

    }catch(err){
        errorResponse(res, 500, 'Server or DB error, Faild to update', err.message);
    }
});

router.post('/add', upload.single('image'), verifyToken, async (req, res) => {
    const {title, date, category, user_id} = req.body;
    let image_path = req.file ? `files/images/${req.file.filename}` : null; 
    const errors = [];

    try{
        let query = 'INSERT INTO reports (title, date, category, user_id';
        let values = ' VALUES (?, ?, ?, ?';
        const params = [title, date, category, user_id];
        if(image_path){
            query += ', image_path';
            values += ', ?';
            params.push(image_path);
        }
        query += ')' + values + ')'; //complete query  
        const [result] = await db.query(query, params);
        const data = {
            id: result.insertId,
        }
        successRessponse(res, 201, 'Report added successfully', data);

    }
    catch(err){
        errorResponse(res, 500, 'Database error. Failed to add report', err.message);
    }
});

//helper functions

function successRessponse(
    res,
    code = 200,
    message = 'Request successful',
    data = null
){ 
    return res.status(code).json({
        status: 'success',
        message,
        data
    }); 
}

function errorResponse(
    res,
    code = 500,
    message = 'Soemething went wrong',
    error = null,
    errors = null
){ 
    return res.status(code).json({
        status: 'error',
        message,
        error,
        errors
    }); 
}

// get all reports
router.get('/', async (req, res) => {
    try{
        const [rows] = await db.query('SELECT * FROM reports');
        successRessponse(res, 200, 'Reports retrieve successfully', rows);
    } catch(err){
        errorResponse(res, 500, 'Database error', err.message);
    }
});

//get report by ID
router.get('/:id', async (req, res) => {
    try{
        const [rows] = await db.query(
            `SELECT
            report.id AS report_id, 
            report.title,
            report.date,
            report.image_path,
            report.user_id,
            user.id AS user_id,
            user.name AS user_name,
            user.email AS user_email
            FROM reports report
            LEFT JOIN users user ON report.user_id = user.id
            WHERE report.id = ?`,
            [req.params.id]
        );

        if(rows.length < 1){
            return errorResponse(res, 404, 'Report not found', err.message);
        }
        const row = rows[0];
        const detailReport = {
            id: row.report_id,
            title: row.title,
            date: row.date,
            category: row.category,
            image_path: row.image_path,
            user: {
                id: row.user_id,
                name: row.user_name,
                email: row.user_email
            }
        };
        successRessponse(res, 200, 'Report details retrieve successfully', detailReport);

    }catch(err){
        errorResponse(res, 500, 'Database error. Get details report fail', err.message);
    }
});

module.exports = router;