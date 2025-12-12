const express = require('express');
const router = express.Router();

const Allocation = require('../models/Allocation');
const { Program } = require('../models/Program');
const Student = require('../models/Student');
const { protect, authenticateTeacher } = require('./authRoutes');

// Re-allocate programs
router.put('/reallocate/:studentId', protect, authenticateTeacher, async (req, res) => {
    try {
        const studentId = req.params.studentId;

        const programs = await Program.find({}).sort({ programId: 1 });
        if (programs.length < 2) {
            return res.status(400).json({ message: 'Not enough programs to allocate.' });
        }
        const shuffled = programs.sort(() => 0.5 - Math.random());
        const newProgram1 = shuffled[0];
        const newProgram2 = shuffled[1];

        let allocation = await Allocation.findOne({ student: studentId });
        if (!allocation) {
            allocation = await Allocation.create({ student: studentId, program1: newProgram1._id, program2: newProgram2._id });
        } else {
            allocation.program1 = newProgram1._id;
            allocation.program2 = newProgram2._id;
            await allocation.save();
        }

        const updated = await Allocation.findById(allocation._id).populate('program1 program2 student');

        res.json({
            message: 'Programs reallocated successfully.',
            programs: [
                { programId: newProgram1.programId, name: newProgram1.name },
                { programId: newProgram2.programId, name: newProgram2.name }
            ],
            updated
        });

    } catch (error) {
        res.status(500).json({ message: 'Reallocation failed.', error: String(error && error.message ? error.message : error) });
    }
});

module.exports = router;
