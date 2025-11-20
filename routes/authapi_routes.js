const express = require('express');
const router = express.Router();
const db = require('../database');
const multer = require('multer'); // also use for multi platform from data
const bcrypt = require('bcrypt'); // for password hashing
const upload = multer();
require('dotenv').config();
const jwt = require('jsonwebtoken');


router.post('/login', upload.none(), async(req, res)=>{
    const data = {...req.body, ...req.query};
    const {email, password} = data;
    try{
        const [rows] = await db.query(
            'SELECT * FROM users WHERE email = ? AND type = ?',
            [email, 'admin']
        );
        if(rows.length < 1){
            return res.status(401).json({
                status: 'Failed',
                message: 'Invalid email or password',
            });
        }
        const admin = rows[0];
        const isMatch = await bcrypt.compare(password, admin.hash_password);
        if(!isMatch){
            return res.status(401).json({
                status: 'Failed',
                message: 'Invalid email or password'
            });
        }
        const token = jwt.sign(
            {id: admin.id, email: admin.email},
            {expiresIn: '1h'}
        );
        res.json({
            status: 'Success',
            message: 'Login successful',
            token,
            user: {
                id: admin.id,
                name: admin.name,
                email: admin.email
            }
        })
    }
    catch(err){
        console.error(err);
        res.status(500).json({
            status: 'error',
            message: 'Registration failed',
            error: err.message
        });
    }
});

//POST - Resgister
router.post('/register', upload.none(), async (req, res)=>{
    const data = {...req.body, ...req.query}; //merge data from body and query
    const {name, email, password} = data;
    const errors = [];

    //validation
    if(!name || name.trim() == ''){
        errors.push('Name is required');
    }
    if(!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
        errors.push('Please enter valid email');
    }
    if(!password || !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/.test(password)){
        errors.push('Password must be at least 8 characters long and include uppercase, lowercase, number, and special character');
    }
    if(errors.length > 0){
        return res.status(400).json({
            status: 'error',
            message: 'Validation errors',
            errors
        });
    }

    try{
        const [existingUser] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
        if(existingUser.length > 0){
            return res.status(409).json({
                status: 'error',
                message: 'Email is already registered'
            });
        }

        // 
        const hashedPassword = await bcrypt.hash(password, 10);// 10 rounds of salt, it is used for security
        const type = 'admin';
        const [result] = await db.query('INSERT INTO users (name, email, hash_password, type) VALUES (?, ?, ?, ?)', [name, email, hashedPassword, type]);

        res.status(201).json({
            status: 'success',
            message: 'User registered successfully',
            data: {
                id: result.insertId,
            }
        });

    }catch(err){
        console.error(err);
        res.status(500).json({
            status: 'error',
            message: 'Registration failed',
            error: err.message
        });
    }
});

module.exports = router;
