// models/Submission.js
const mongoose = require('mongoose');

const submissionSchema = new mongoose.Schema({
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    program: { type: mongoose.Schema.Types.ObjectId, ref: 'Program', required: true },
    codeSubmission: { type: String, default: 'Code written in exam.' }, 
    
    // Grading Fields
    markAwarded: { type: Number, min: 0, max: 100, default: null },
    teacherComment: { type: String, default: '' },
    gradedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', default: null }, // Assuming teachers are students for simplicity
    gradedOn: { type: Date }
});

submissionSchema.index({ student: 1, program: 1 }, { unique: true });

module.exports = mongoose.model('Submission', submissionSchema);
