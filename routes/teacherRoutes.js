const express = require('express');
const router = express.Router();

const Submission = require('../models/Submission');
const Allocation = require('../models/Allocation');
const { Program } = require('../models/Program');
const Student = require('../models/Student');
const ExcelJS = require('exceljs');
const { protect, authenticateTeacher } = require('./authRoutes');
const fs = require('fs');
const path = require('path');

// ==========================
// GET UNGRADED SUBMISSIONS
// ==========================
router.get('/submissions/ungraded', protect, authenticateTeacher, async (req, res) => {
    try {
        const ungraded = await Submission.find({ markAwarded: null })
            .populate('student', 'name registerNumber')
            .populate('program', 'name programId');

        res.status(200).json(ungraded);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching ungraded submissions.' });
    }
});

// ==========================
// GET ALL ALLOCATIONS
// ==========================
router.get('/allocations', protect, authenticateTeacher, async (req, res) => {
    try {
        const allocations = await Allocation.find({})
            .populate('student', 'name registerNumber class')
            .populate('program1', 'name programId')
            .populate('program2', 'name programId');

        res.status(200).json(allocations);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching allocation data.' });
    }
});

// ==========================
// GRADE A SUBMISSION
// ==========================
router.put('/grade/:submissionId', protect, authenticateTeacher, async (req, res) => {
    const { markAwarded, teacherComment } = req.body;

    try {
        const submission = await Submission.findByIdAndUpdate(
            req.params.submissionId,
            {
                markAwarded,
                teacherComment,
                gradedBy: req.user._id,
                gradedOn: new Date()
            },
            { new: true }
        ).populate('student program');

        if (!submission) {
            return res.status(404).json({ message: 'Submission not found.' });
        }

        res.json({ message: 'Mark recorded successfully.', submission });

    } catch (error) {
        res.status(500).json({ message: 'Error grading submission.' });
    }
});

// =======================================
// EXPORT RESULTS TO EXCEL
// =======================================
router.get('/export/excel', protect, authenticateTeacher, async (req, res) => {
    try {
        const allocations = await Allocation.find({})
            .populate('student', 'name registerNumber class')
            .populate('program1', 'name programId')
            .populate('program2', 'name programId');

        const submissions = await Submission.find({});
        const map = {};

        submissions.forEach(sub => {
            map[`${sub.student}_${sub.program}`] = sub;
        });

        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet('Results');

        sheet.columns = [
            { header: 'Reg No', key: 'reg' },
            { header: 'Name', key: 'name' },
            { header: 'Class', key: 'class' },
            { header: 'Program 1', key: 'p1' },
            { header: 'P1 Mark', key: 'p1m' },
            { header: 'P1 Comment', key: 'p1c' },
            { header: 'Program 2', key: 'p2' },
            { header: 'P2 Mark', key: 'p2m' },
            { header: 'P2 Comment', key: 'p2c' }
        ];

        allocations.forEach(a => {
            const p1 = map[`${a.student._id}_${a.program1._id}`] || {};
            const p2 = map[`${a.student._id}_${a.program2._id}`] || {};

            sheet.addRow({
                reg: a.student.registerNumber,
                name: a.student.name,
                class: a.student.class,
                p1: a.program1.name,
                p1m: p1.markAwarded ?? 'N/A',
                p1c: p1.teacherComment ?? '',
                p2: a.program2.name,
                p2m: p2.markAwarded ?? 'N/A',
                p2c: p2.teacherComment ?? '',
            });
        });

        res.setHeader('Content-Disposition', 'attachment; filename="Results.xlsx"');
        await workbook.xlsx.write(res);
        res.end();

    } catch (error) {
        res.status(500).json({ message: 'Export failed.' });
    }
});

router.get('/export/json', protect, authenticateTeacher, async (req, res) => {
    try {
        const allocations = await Allocation.find({})
            .populate('student', 'name registerNumber class')
            .populate('program1', 'name programId')
            .populate('program2', 'name programId');
        const submissions = await Submission.find({});
        const result = allocations.map(a => {
            const p1 = submissions.find(s => String(s.student) === String(a.student._id) && String(s.program) === String(a.program1._id));
            const p2 = submissions.find(s => String(s.student) === String(a.student._id) && String(s.program) === String(a.program2._id));
            return {
                reg: a.student.registerNumber,
                name: a.student.name,
                class: a.student.class,
                program1: a.program1.name,
                program1Mark: p1?.markAwarded ?? null,
                program1Comment: p1?.teacherComment ?? '',
                program2: a.program2.name,
                program2Mark: p2?.markAwarded ?? null,
                program2Comment: p2?.teacherComment ?? ''
            };
        });
        res.setHeader('Content-Type', 'application/json');
        res.send(JSON.stringify(result));
    } catch (error) {
        res.status(500).json({ message: 'Export failed.' });
    }
});

router.get('/export/text', protect, authenticateTeacher, async (req, res) => {
    try {
        const allocations = await Allocation.find({})
            .populate('student', 'name registerNumber class')
            .populate('program1', 'name programId')
            .populate('program2', 'name programId');
        const submissions = await Submission.find({});
        const lines = allocations.map(a => {
            const p1 = submissions.find(s => String(s.student) === String(a.student._id) && String(s.program) === String(a.program1._id));
            const p2 = submissions.find(s => String(s.student) === String(a.student._id) && String(s.program) === String(a.program2._id));
            return `${a.student.registerNumber}\t${a.student.name}\t${a.student.class}\t${a.program1.name}\t${p1?.markAwarded ?? ''}\t${p1?.teacherComment ?? ''}\t${a.program2.name}\t${p2?.markAwarded ?? ''}\t${p2?.teacherComment ?? ''}`;
        }).join("\n");
        res.setHeader('Content-Type', 'text/plain');
        res.setHeader('Content-Disposition', 'attachment; filename="Results.txt"');
        res.send(lines);
    } catch (error) {
        res.status(500).json({ message: 'Export failed.' });
    }
});

router.get('/export/docs', protect, authenticateTeacher, async (req, res) => {
    try {
        const allocations = await Allocation.find({})
            .populate('student', 'name registerNumber class')
            .populate('program1', 'name programId')
            .populate('program2', 'name programId');
        const submissions = await Submission.find({});
        const rows = allocations.map(a => {
            const p1 = submissions.find(s => String(s.student) === String(a.student._id) && String(s.program) === String(a.program1._id));
            const p2 = submissions.find(s => String(s.student) === String(a.student._id) && String(s.program) === String(a.program2._id));
            return `<tr><td>${a.student.registerNumber}</td><td>${a.student.name}</td><td>${a.student.class}</td><td>${a.program1.name}</td><td>${p1?.markAwarded ?? ''}</td><td>${p1?.teacherComment ?? ''}</td><td>${a.program2.name}</td><td>${p2?.markAwarded ?? ''}</td><td>${p2?.teacherComment ?? ''}</td></tr>`;
        }).join('');
        const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Results</title></head><body><h2>Lab Results</h2><table border="1" cellspacing="0" cellpadding="4"><thead><tr><th>Reg No</th><th>Name</th><th>Class</th><th>Program 1</th><th>P1 Mark</th><th>P1 Comment</th><th>Program 2</th><th>P2 Mark</th><th>P2 Comment</th></tr></thead><tbody>${rows}</tbody></table></body></html>`;
        res.setHeader('Content-Type', 'application/msword');
        res.setHeader('Content-Disposition', 'attachment; filename="Results.doc"');
        res.send(html);
    } catch (error) {
        res.status(500).json({ message: 'Export failed.' });
    }
});

router.get('/export/dbjson', protect, authenticateTeacher, async (req, res) => {
    try {
        const students = await require('../models/Student').find({}).select('-password');
        const programs = await Program.find({});
        const allocations = await Allocation.find({});
        const submissions = await Submission.find({});
        const db = { students, programs, allocations, submissions };
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', 'attachment; filename="Database.json"');
        res.send(JSON.stringify(db));
    } catch (error) {
        res.status(500).json({ message: 'Export failed.' });
    }
});

router.post('/programs', protect, authenticateTeacher, async (req, res) => {
    try {
        const { programId, name, description } = req.body;
        const exists = await Program.findOne({ programId });
        if (exists) return res.status(400).json({ message: 'Program ID already exists.' });
        const p = await Program.create({ programId, name, description });
        res.status(201).json(p);
    } catch (error) {
        res.status(500).json({ message: 'Failed to add program.' });
    }
});

router.post('/programs/bulk', protect, authenticateTeacher, async (req, res) => {
    try {
        const items = Array.isArray(req.body.programs) ? req.body.programs : [];
        if (!items.length) return res.status(400).json({ message: 'No programs provided.' });
        let inserted = 0; let skipped = 0;
        for (const it of items) {
            const { programId, name, description } = it;
            if (!Number.isInteger(programId) || !name) { skipped++; continue; }
            const exists = await Program.findOne({ programId });
            if (exists) { skipped++; continue; }
            await Program.create({ programId, name, description });
            inserted++;
        }
        res.status(200).json({ inserted, skipped });
    } catch (error) {
        res.status(500).json({ message: 'Bulk import failed.' });
    }
});

router.post('/programs/import-excel', protect, authenticateTeacher, require('express').raw({ type: 'application/octet-stream', limit: '10mb' }), async (req, res) => {
    try {
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(req.body);
        const sheet = workbook.worksheets[0];
        if (!sheet) return res.status(400).json({ message: 'No worksheet found.' });
        let inserted = 0; let skipped = 0;
        sheet.eachRow({ includeEmpty: false }, async (row, rowNumber) => {
            if (rowNumber === 1) return;
            const programId = parseInt(String(row.getCell(1).value).trim(), 10);
            const name = String(row.getCell(2).value || '').trim();
            const description = String(row.getCell(3).value || '').trim();
            if (!Number.isInteger(programId) || !name) { skipped++; return; }
            const exists = await Program.findOne({ programId });
            if (exists) { skipped++; return; }
            await Program.create({ programId, name, description });
            inserted++;
        });
        res.status(200).json({ inserted, skipped });
    } catch (error) {
        res.status(500).json({ message: 'Excel import failed.' });
    }
});

// ==========================
// RESET STUDENTS FROM FILE
// ==========================
router.post('/reset/students', protect, authenticateTeacher, async (req, res) => {
    try {
        const filePath = path.join(__dirname, '..', 'Database_test.json');
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ message: 'Database_test.json not found.' });
        }
        const raw = fs.readFileSync(filePath, 'utf-8');
        const parsed = JSON.parse(raw);
        const students = Array.isArray(parsed.students) ? parsed.students : [];
        const studentItems = students.filter(s => s.role === 'student');

        // pick first 5 unique by registerNumber
        const seen = new Set();
        const top5 = [];
        for (const s of studentItems) {
            if (!s.registerNumber || seen.has(s.registerNumber)) continue;
            seen.add(s.registerNumber);
            top5.push(s);
            if (top5.length >= 5) break;
        }
        if (top5.length < 5) {
            const samples = [
                { name: 'Student One', registerNumber: 'S2001', class: 'CSE-A' },
                { name: 'Student Two', registerNumber: 'S2002', class: 'CSE-B' },
                { name: 'Student Three', registerNumber: 'S2003', class: 'ECE-A' },
                { name: 'Student Four', registerNumber: 'S2004', class: 'MECH-A' },
                { name: 'Student Five', registerNumber: 'S2005', class: 'EEE-A' },
            ];
            for (const s of samples) {
                if (top5.length >= 5) break;
                if (seen.has(s.registerNumber)) continue;
                seen.add(s.registerNumber);
                top5.push(s);
            }
        }

        // Clear existing student data (only students), allocations, submissions
        const Student = require('../models/Student');
        await require('../models/Submission').deleteMany({});
        await require('../models/Allocation').deleteMany({});
        await Student.deleteMany({ role: 'student' });

        // Insert new students with default password
        const inserted = [];
        for (const s of top5) {
            const doc = await Student.create({
                name: s.name || 'Student',
                registerNumber: s.registerNumber,
                class: s.class || 'N/A',
                role: 'student',
                password: 'defaultpass'
            });
            inserted.push(doc);
        }

        // Allocate programs to each student and create submissions
        const programs = await Program.find({}).sort({ programId: 1 });
        if (programs.length < 2) {
            return res.status(400).json({ message: 'Not enough programs to allocate.' });
        }
        for (let i = 0; i < inserted.length; i++) {
            const p1 = programs[i % programs.length];
            const p2 = programs[(i + 1) % programs.length];
            await Allocation.create({ student: inserted[i]._id, program1: p1._id, program2: p2._id });
            await Submission.create({ student: inserted[i]._id, program: p1._id });
            await Submission.create({ student: inserted[i]._id, program: p2._id });
        }

        res.status(200).json({ message: `Reset complete`, inserted: inserted.length });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Reset failed.' });
    }
});

module.exports = router;
router.delete('/students/purge', protect, authenticateTeacher, async (req, res) => {
    try {
        await Submission.deleteMany({});
        await Allocation.deleteMany({});
        const result = await Student.deleteMany({ role: 'student' });
        res.status(200).json({ deleted: result.deletedCount });
    } catch (error) {
        res.status(500).json({ message: 'Purge failed.' });
    }
});
