// routes/authRoutes.js
const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const Student = require('../models/Student');
const { Program } = require('../models/Program');
const Allocation = require('../models/Allocation');
const Submission = require('../models/Submission');

// Helper function to generate JWT token
const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '30d' });
};

// POST /api/auth/register
router.post('/register', async (req, res) => {
    const { name, registerNumber, password, role, studentClass } = req.body;

    try {
        const userExists = await Student.findOne({ registerNumber });
        if (userExists) {
            return res.status(400).json({ message: 'User already exists with this Register Number.' });
        }

        const user = await Student.create({
            name,
            registerNumber,
            password,
            role: role || 'student', 
            class: studentClass || 'N/A'
        });

        if (user.role === 'student') {
            const programs = await Program.find({}).sort({ programId: 1 });
            if (programs.length >= 2) {
                const program1 = programs[0];
                const program2 = programs[1];
                await Allocation.create({ student: user._id, program1: program1._id, program2: program2._id });
                await Submission.create({ student: user._id, program: program1._id });
                await Submission.create({ student: user._id, program: program2._id });
                user.isAllocated = true;
                await user.save();
            }
        }

        res.status(201).json({
            name: user.name,
            role: user.role,
            token: generateToken(user._id),
            message: 'Registration successful.'
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error during registration.' });
    }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
    const { registerNumber, password } = req.body;

    try {
        const user = await Student.findOne({ registerNumber });

        if (user && (await user.matchPassword(password))) {
            res.json({
                name: user.name,
                registerNumber: user.registerNumber,
                role: user.role,
                token: generateToken(user._id),
                message: 'Login successful.'
            });
        } else {
            res.status(401).json({ message: 'Invalid Register Number or Password.' });
        }
    } catch (error) {
        res.status(500).json({ message: 'Server error during login.' });
    }
});

module.exports = router;

// --- MIDDLEWARE for Protecting Routes ---

const protect = async (req, res, next) => {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        try {
            token = req.headers.authorization.split(' ')[1];
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            
            // Attach user object to the request (without password)
            req.user = await Student.findById(decoded.id).select('-password');
            if (!req.user) {
                return res.status(401).json({ message: 'Not authorized, user not found.' });
            }
            next();
        } catch (error) {
            return res.status(401).json({ message: 'Not authorized, token failed.' });
        }
    }

    if (!token) {
        return res.status(401).json({ message: 'Not authorized, no token.' });
    }
};

const authenticateTeacher = (req, res, next) => {
    if (req.user && req.user.role === 'teacher') {
        next();
    } else {
        res.status(403).json({ message: 'Forbidden: Teacher access required.' });
    }
};

const authenticateStudent = (req, res, next) => {
    if (req.user && req.user.role === 'student') {
        next();
    } else {
        res.status(403).json({ message: 'Forbidden: Student access required.' });
    }
};

module.exports.protect = protect;
module.exports.authenticateTeacher = authenticateTeacher;
module.exports.authenticateStudent = authenticateStudent;
