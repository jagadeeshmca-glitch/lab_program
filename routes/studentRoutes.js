// routes/studentRoutes.js
const express = require('express');
const router = express.Router();
const Student = require('../models/Student');
const Submission = require('../models/Submission');
const Allocation = require('../models/Allocation');
const { protect, authenticateTeacher, authenticateStudent } = require('./authRoutes');

router.post('/', protect, authenticateTeacher, async (req, res) => {
    try {
        const { name, registerNumber, studentClass, password } = req.body;
        if (await Student.findOne({ registerNumber })) {
             return res.status(400).json({ message: 'Student already exists.' });
        }

        const newStudent = await Student.create({ 
            name, 
            registerNumber, 
            class: studentClass,
            password: password || 'defaultpass',
            role: 'student'
        });

        const programs = await require('../models/Program').Program.find({});
        const shuffled = programs.sort(() => 0.5 - Math.random());
        const program1 = shuffled[0];
        const program2 = shuffled[1];

        const allocation = await Allocation.create({
            student: newStudent._id,
            program1: program1._id,
            program2: program2._id
        });

        await require('../models/Submission').create({
            student: newStudent._id,
            program: program1._id
        });
        await require('../models/Submission').create({
            student: newStudent._id,
            program: program2._id
        });

        res.status(201).json({ 
            message: 'Student added and programs allocated.', 
            student: newStudent,
            allocation: { programs: [program1.name, program2.name], allocation }
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(400).json({ message: 'Register number already exists.' });
        }
        res.status(500).json({ message: 'Error adding student.' });
    }
});

// GET /api/students/my-results - Student view their own marks
router.get('/my-results', protect, authenticateStudent, async (req, res) => {
    const studentId = req.user._id;

    try {
        const allocation = await Allocation.findOne({ student: studentId })
            .populate('program1', 'name')
            .populate('program2', 'name');

        if (!allocation) return res.status(404).json({ message: 'Programs not yet allocated.' });

        const submissions = await Submission.find({ student: studentId });
        
        // ... (Existing result mapping logic, using req.user.name for display) ...

        const results = {
            studentName: req.user.name,
            program1: { name: allocation.program1.name, mark: 'Pending', comment: '' },
            program2: { name: allocation.program2.name, mark: 'Pending', comment: '' }
        };

        submissions.forEach(sub => {
            const programName = allocation.program1._id.equals(sub.program) ? 'program1' :
                                allocation.program2._id.equals(sub.program) ? 'program2' : null;
            
            if (programName) {
                results[programName].mark = sub.markAwarded !== null ? sub.markAwarded : 'Pending';
                results[programName].comment = sub.teacherComment || 'No feedback provided.';
            }
        });

        res.status(200).json(results);

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error retrieving results.' });
    }
});

router.get('/dashboard', protect, authenticateStudent, async (req, res) => {
    const studentId = req.user._id;
    try {
        const allocation = await Allocation.findOne({ student: studentId })
            .populate('program1', 'name description programId')
            .populate('program2', 'name description programId');
        if (!allocation) return res.status(404).json({ message: 'Programs not yet allocated.' });
        const submissions = await Submission.find({ student: studentId });
        const getSub = (progId) => submissions.find(s => String(s.program) === String(progId));
        const p1sub = getSub(allocation.program1._id) || {};
        const p2sub = getSub(allocation.program2._id) || {};
        res.status(200).json({
            studentName: req.user.name,
            program1: {
                id: String(allocation.program1._id),
                programId: allocation.program1.programId,
                name: allocation.program1.name,
                description: allocation.program1.description || '',
                mark: p1sub.markAwarded ?? 'Pending',
                comment: p1sub.teacherComment || '',
                submissionId: p1sub._id ? String(p1sub._id) : null,
                code: p1sub.codeSubmission || ''
            },
            program2: {
                id: String(allocation.program2._id),
                programId: allocation.program2.programId,
                name: allocation.program2.name,
                description: allocation.program2.description || '',
                mark: p2sub.markAwarded ?? 'Pending',
                comment: p2sub.teacherComment || '',
                submissionId: p2sub._id ? String(p2sub._id) : null,
                code: p2sub.codeSubmission || ''
            }
        });
    } catch (error) {
        res.status(500).json({ message: 'Error loading dashboard.' });
    }
});

router.put('/submission/:submissionId', protect, authenticateStudent, async (req, res) => {
    try {
        const { codeSubmission } = req.body;
        const updated = await Submission.findOneAndUpdate(
            { _id: req.params.submissionId, student: req.user._id },
            { codeSubmission },
            { new: true }
        );
        if (!updated) return res.status(404).json({ message: 'Submission not found.' });
        res.json({ message: 'Saved.', submission: updated });
    } catch (error) {
        res.status(500).json({ message: 'Failed to save.' });
    }
});

module.exports = router;
// DELETE /api/students/:id - Remove student and related data
router.delete('/:id', protect, authenticateTeacher, async (req, res) => {
    try {
        const studentId = req.params.id;
        const student = await Student.findByIdAndDelete(studentId);
        if (!student) return res.status(404).json({ message: 'Student not found.' });
        await Allocation.deleteOne({ student: studentId });
        await Submission.deleteMany({ student: studentId });
        res.json({ message: 'Student and related records deleted.' });
    } catch (error) {
        res.status(500).json({ message: 'Failed to delete student.' });
    }
});
